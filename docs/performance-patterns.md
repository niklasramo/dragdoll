# Performance Patterns

These patterns come from DragDoll’s source. Code excerpts omit surrounding class members, imports and unrelated checks.

---

### 1. Event Object Pooling

**Rule:** Never allocate a new event payload object in **hot paths** (e.g., `move` events, which fire 60–120× per second). Reuse a single object allocated earlier and **mutate it in place**. Listeners receive the same reference each tick so they must not hold onto it across async boundaries.

It is perfectly fine — and often preferred — to allocate a fresh object for **non-hot paths** (e.g., `start`, `end`, `destroy` events that fire at most once per interaction). Do not over-optimize these.

```ts
// ✅ CORRECT – fresh allocation on start (non-hot path, fine!)
protected _onStart(e: PointerEvent) {
  this._eventData = {
    type: SensorEventType.Start,
    x: e.clientX,
    y: e.clientY,
    srcEvent: e,
  };
  this._emitter.emit(this._eventData.type, this._eventData);
}

// ✅ CORRECT – mutate in place on move (HOT PATH – no allocation)
protected _onMove(e: PointerEvent) {
  const eventData = this._eventData;
  eventData.type = SensorEventType.Move;
  eventData.x = e.clientX;
  eventData.y = e.clientY;
  eventData.srcEvent = e;
  this._emitter.emit(eventData.type, eventData);
}

// ❌ WRONG – allocates a new object 120× per second at 120 Hz (hot path)
protected _onMove(e: PointerEvent) {
  this._emitter.emit('move', { ...this.drag, type: 'move', srcEvent: e });
}
```

> If `start` and `move` events have the same shape, the same object can be reused across both. If their shapes differ, allocate separate objects — one at start (fresh each drag), one reused per-move.

---

### 2. `Writeable<T>` Cast for Readonly Public Properties

**Rule:** Declare public state as `readonly` to enforce correct external usage. Internally bypass `readonly` via the `Writeable<T>` utility type (a mapped type that strips `readonly` from all keys). Never use `as any` for this purpose.

```ts
// types.ts
export type Writeable<T> = { -readonly [P in keyof T]: T[P] };

// usage
class Foo {
  readonly isDestroyed: boolean = false;
  readonly drag: DragData | null = null;

  destroy() {
    (this as Writeable<this>).isDestroyed = true; // ✅
    (this as Writeable<this>).drag = null;
  }
}
```

---

### 3. Bound Methods as Class Properties

**Rule:** For methods that are passed as event listener callbacks, declare them as arrow-function class properties _or_ bind them in the constructor. This avoids creating a new closure per `addEventListener` call and ensures correct `this`. Prefer binding in constructor to keep the class body readable; use arrow properties only for short inline handlers.

```ts
class PointerSensor {
  // Short inline handlers – arrow property is fine
  protected _preventNativeDragHandler = (e: Event) => e.preventDefault();
  protected _visibilityChangeHandler = () => this.cancel();

  constructor() {
    // Longer methods – bind in constructor
    this._onStart = this._onStart.bind(this);
    this._onMove = this._onMove.bind(this);
    this._onEnd = this._onEnd.bind(this);
  }
}
```

---

### 4. Module-Level Pre-allocated Mutable Objects (Shared Scratchpads)

**Rule:** For computations that happen every frame (e.g., matrix math, position deltas, rects), pre-allocate a single module-level mutable object as a scratchpad instead of allocating a new one each call. The object is reused across calls. Never store references to such objects beyond the current synchronous call stack.

```ts
// Shared scratch values from draggable.ts. Guard browser-only constructors.
const POSITION_CHANGE = { x: 0, y: 0 };
const ELEMENT_MATRIX = IS_BROWSER ? new DOMMatrix() : null;
```

---

### 5. Bounded reuse in AutoScroll

AutoScroll groups requests by scroll target in a map. Each target gets one action per frame, with at most one request per axis. This keeps grouping linear in the number of requests.

AutoScroll uses two stacks of inactive objects. Acquire with `pop()` and allocate on a miss. Reset every object before deciding whether to retain it. Request reset fires `onStop` when needed, and action reset unlinks both axes. The caps of 200 requests and 20 actions only limit idle retention. They never limit concurrent scrolling. Destroy clears both stacks.

```ts
const request = this._requestPool.pop() || new AutoScrollRequest();
// Release after unlinking the request from its action and map.
request.reset();
if (this._requestPool.length < MAX_CACHED_REQUESTS) this._requestPool.push(request);
```

Read geometry fields directly so callbacks can return native points and rectangles. The ticker controls speed and deceleration. Use an instant scroll step even when the target has CSS smooth scrolling.

---

### 6. `ObjectArena` – Bump Allocator for Per-Frame Data

`CollisionDetector` keeps a separate `ObjectArena` for each active draggable. A collision record is reused across misses and committed to the result only on a hit. Rewind the arena after sorting the results. The next pass may overwrite those records, even within the same frame.

```ts
// Inside detectCollisions, with a nonempty target map.
const cdArena = this._getCollisionDataArena(draggable);
let collisionData: T | null = null;
for (const droppable of targets.values()) {
  collisionData = collisionData || cdArena.allocate();
  if (this._checkCollision(draggable, droppable, collisionData)) {
    collisions.push(collisionData);
    collisionData = null;
  }
}
if (collisions.length > 1) this._sortCollisions(draggable, collisions);
cdArena.reset();
```

When observation ends, the detector trims the arena to at most 20 records and returns it to the pool. Active drags can still have more than 20 collisions.

---

### 7. Per-drag measurement caches

`DraggableDrag` owns the matrix and client offset caches. Its items share them, so an item can reuse a measurement made for another item in the same container. Use the coordinate element as the matrix key. A literal parent can be a `ShadowRoot`, and a slotted element can have a different layout parent.

```ts
// DraggableDragItem._updateContainerMatrices()
[this._elementContainerElement, this._dragContainerElement].forEach((container) => {
  if (this._matrixCache.has(container)) return;
  const matrix = getWorldTransformMatrix(container);
  this._matrixCache.set(container, [matrix, matrix.inverse()]);
});
```

Each drag owns two maps. A cache hit skips the measurement. Ordinary scroll alignment adjusts `alignmentOffset` without changing the cached values. A new drag starts with fresh maps.

---

### 8. Read / Write Phase Batching via `ticker`

During drag preparation, read clipping ancestors from the proposed drag container. The element is still in its source parent until the write phase. When gathering shadow roots for scroll listeners, share a visited set across the batch so items in the same subtree walk their common ancestors only once.

**Rule:** All DOM reads should happen in `tickerPhases.read` and all DOM writes in `tickerPhases.write`. **Avoid interleaving reads and writes** — this causes forced synchronous layouts (layout thrashing).

**Exception:** Sometimes a forced reflow is intentional and necessary. For example, after reparenting elements back to their original container at drag end, a `getBoundingClientRect()` call is required to measure where the element actually landed so the alignment can be corrected. In those cases, batch all DOM writes first (in separate loops), then do all DOM reads (in a separate loop), then apply the resulting writes. The key is: **separate read loops from write loops**, even when you can't avoid the reflow entirely.

```ts
// ✅ PREFERRED – tick-phase-separated read and write
protected _prepareStart() {
  ticker.once(tickerPhases.read, () => {
    this._cachedRect = this.element.getBoundingClientRect();
  });
}
protected _applyStart() {
  ticker.once(tickerPhases.write, () => {
    this.element.style.transform = `translate(${this._cachedRect.x}px, ${this._cachedRect.y}px)`;
  });
}

// ✅ ACCEPTABLE – intentional forced reflow at drag end, reads batched separately
stop() {
  // Loop 1: DOM writes
  for (const item of drag.items) {
    moveBefore(item.elementContainer, item.element);       // write
    applyPosition({ phase: 'end', item });                 // write
  }
  // Loop 2: DOM reads (forced reflow – intentional, unavoidable)
  for (const item of drag.items) {
    const rect = item.element.getBoundingClientRect();     // read after writes
    item.alignmentOffset.x = item.clientRect.x - rect.x;
    item.alignmentOffset.y = item.clientRect.y - rect.y;
  }
  // Loop 3: DOM writes again with corrected alignment
  for (const item of drag.items) {
    applyPosition({ phase: 'end-align', item });           // write
  }
}

// ❌ WRONG – interleaved reads and writes can force layout for each item
for (const item of drag.items) {
  applyPosition({ phase: 'end', item });                   // write
  const rect = item.element.getBoundingClientRect();       // read → forced reflow!
  applyPosition({ phase: 'end-align', item });             // write
}

// For persistent per-frame work (e.g., collision detection):
ticker.on(tickerPhases.read, this._onReadPhase, this._listenerId);
ticker.on(tickerPhases.write, this._onWritePhase, this._listenerId);
// Cleanup:
ticker.off(tickerPhases.read, this._listenerId);
ticker.off(tickerPhases.write, this._listenerId);
```

Set a custom ticker before scheduling work. Pass its read and write phase symbols to `setTicker` in the same order they run. The ticker can include other phases.

Tikki 4 snapshots all phases at the start of each tick. Queue a read and its matching write together. Removing a listener cannot cancel a callback already in that snapshot. Check that the drag or scroll request is still active before applying its work.

In sampled mode the ticker schedules a separate start and a coalesced move. While pending, the start predicate runs on every sensor start or move. Immediate mode runs each prepare/apply pair synchronously. Ending a drag completes any pending start and cancels queued moves. In both modes read the previous processed position in `preparemove`, before it is updated for `move`. If a sensor sends new input during preparation, preserve the current sample before updating `moveEvent` in place. Ordinary moves need no extra copy. In immediate mode, finish the current write and its callbacks before processing any new input they send.

#### Framework subscriptions and settings

Subscribe to previews by draggable identity. React reads the same snapshot until that entry changes. Solid switches subscriptions when the input changes and disposes the previous listener. An unrelated drag must leave the other previews alone.

React sensor constructors apply the initial options. On updates, compare only core settings with their defaults and send the changed values. Event handlers have separate subscriptions. Avoid refreshing a droppable rectangle or clearing observer targets when the instance already has the requested callback or accept setting.

#### Collision rectangle ownership

The advanced detector rejects disjoint rectangles before walking clipping ancestors. Clipping can only shrink a rectangle. Keep this check inside the overlap detector so custom detectors can still implement proximity-based matching.

The collision pipeline uses authoritative rectangle caches so collision reads do not depend on DOM writes landing first:

- `DraggableDragItem` stores its initial measurement in a mutable `clientRect`. When reparenting across different transforms, `_applyStart()` may measure again to correct alignment after the move.
- During move preparation (the read phase in sampled mode), `Draggable._applyModifiers()` updates both the item's position and the cached rectangle's `x`/`y` values arithmetically. The `preparemove` event then lets DndObserver compute collisions from that updated cache before the write phase applies the element transform.
- Scroll alignment may measure the element to detect visual drift, but it adjusts `alignmentOffset`; it does not replace the authoritative cached position.
- Each `Droppable` owns a cached rectangle. DndObserver refreshes droppable caches at the beginning of a drag process, on observed scrolls and on owner-window resizes. Layout-driven changes outside those events require an explicit `droppable.updateClientRect()` or `dndObserver.updateDroppableClientRects()` call.

The default `Draggable.getClientRect()` callback returns the first item's cached rectangle, so repeated queries are property lookups rather than layout reads. Custom `computeClientRect` callbacks must preserve this invariant: return cached, precomputed, or arithmetic data and never call `getBoundingClientRect()` from the collision hot path.

#### Shadow DOM discovery and listeners

Flat-tree ancestry is discovered during drag/observer setup and supported invalidation paths, never
because an ordinary move frame ran. Keep literal DOM ownership (`HTMLElement | ShadowRoot`)
separate from the coordinate element used for matrices and offsets. This preserves exact
restoration while allowing shared coordinate elements to hit the existing caches.

Root scroll listeners are deduplicated with `Set<ShadowRoot>` and `Set<Window>` collections. Setup
is linear in items, ancestor depth, and distinct roots; listener count is O(distinct roots). Do not
add per-item listeners, a global root registry, `slotchange` observers, or mutation observers unless
profiling and a new support contract justify their ongoing cost.

---

### 9. Local Variable Aliasing for Hot Paths

Reuse local references when a hot path reads the same property several times. For example, `PointerSensor._onMove` first checks the active drag and its reusable event object, then updates both from the tracked pointer.

```ts
protected _onMove(e: PointerSensorSourceEvent) {
  const drag = this.drag;
  const eventData = this._eventData;
  if (!drag || !eventData) return;

  const pointerEventData = this._getTrackedPointerEventData(e);
  if (!pointerEventData) return;

  const clientX = pointerEventData.clientX;
  const clientY = pointerEventData.clientY;

  (drag.deltaX as Writeable<number>) = clientX - drag.x;
  (drag.deltaY as Writeable<number>) = clientY - drag.y;
  (drag.x as Writeable<number>) = clientX;
  (drag.y as Writeable<number>) = clientY;

  eventData.type = SensorEventType.Move;
  eventData.srcEvent = e;
  eventData.target = pointerEventData.target;
  eventData.x = clientX;
  eventData.y = clientY;
  eventData.deltaX = drag.deltaX;
  eventData.deltaY = drag.deltaY;

  this._emitter.emit(eventData.type, eventData);
}
```

---

### 10. `const` Object + Type Alias for Enums (Const Enum Pattern)

Use a `const` object for runtime values and derive the type from it. Callers can compare a phase against `'start'` directly or import `DraggableApplyPositionPhase.Start`. Only the type alias disappears during compilation.

```ts
export const DraggableApplyPositionPhase = {
  Start: 'start',
  StartAlign: 'start-align',
  Move: 'move',
  Align: 'align',
  End: 'end',
  EndAlign: 'end-align',
} as const;

export type DraggableApplyPositionPhase =
  (typeof DraggableApplyPositionPhase)[keyof typeof DraggableApplyPositionPhase];
```

> Internal (non-exported) state machine enums (e.g., `DragStartPhase`, `DraggableStartPredicateState`) may use TypeScript `enum` for compactness since they are not part of the public API.

---

### 11. Destructuring and minification

Minifiers can shorten local variable names in both destructuring and direct assignments. The property names need to match the original object in either form. For example, `const { width, height } = item.clientRect` can become `const { width: w, height: h } = t.clientRect`.

Prefer the clearest expression for a single read. When several properties are reused, destructuring can keep the code concise. The following excerpt comes from `DraggableDragItem._updateContainerOffset()`.

```ts
const {
  elementOffsetContainer,
  dragOffsetContainer,
  containerOffset,
  _clientOffsetCache,
  _matrixCache,
} = this;
```

If a choice matters for performance, compare the emitted bundle and measure the hot path with representative data.
