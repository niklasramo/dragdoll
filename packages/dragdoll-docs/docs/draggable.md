# Draggable

Draggable class acts as an orchestrator for any amount of sensors and moves DOM elements based on drag events emitted by sensors.

## Example

```ts
import { Draggable } from 'dragdoll/draggable';
import { PointerSensor } from 'dragdoll/sensors/pointer';
import { KeyboardSensor } from 'dragdoll/sensors/keyboard';

const element = document.querySelector('.draggable') as HTMLElement;
const pointerSensor = new PointerSensor(element);
const keyboardSensor = new KeyboardSensor(element);
const draggable = new Draggable([pointerSensor, keyboardSensor], {
  elements: () => [element],
});
```

## Class

```ts
declare class Draggable<S extends Sensor = Sensor, P extends DraggablePluginMap = {}> {
  constructor(sensors: readonly S[], options?: DraggableOptions<S>);
}
```

### Type Variables

1. **S**
   - A union type representing the sensor types that the Draggable will use as inputs for moving the provided elements around.
   - This is inferred from the constructor's `sensors` argument, so you don't have to manually specify this, unless you use this as a type constraint.
   - The order of sensors in the array is insignificant for type inference - `[PointerSensor, KeyboardSensor]` and `[KeyboardSensor, PointerSensor]` will both infer `S` as `PointerSensor | KeyboardSensor`.
   - Default: `Sensor`.
2. **P**
   - The types of the plugins that the Draggable will use.
   - This is mainly used for automatic type inference so you don't have to manually specify this, unless you use this as a type constraint.
   - Default: `{}`.

### Constructor Parameters

1. **sensors**
   - An array of [sensors](/sensor) that the Draggable will use as inputs for moving the provided elements around. The sensors can be dynamically modified after instantiation by setting the [`sensors`](#sensors) property.
2. **options**
   - An optional [`DraggableOptions`](#draggableoptions) object. The provided options (except for `id`) will be merged with the default options and the result will be used as the draggable's [`settings`](#settings) property.
   - The `id` option is special as it's not part of the `settings` object unlike all the other options. It's a unique identifier for the draggable that is assigned as the draggable's [`id`](#id) property and _should not_ be changed after instantiation. Default is a unique symbol.
   - Default: `{}`.

## Settings

Here you can find a more in-depth explanation about the [`DraggableSettings`](#draggablesettings) object with all the available options.

### container

```ts
type container =
  | DragContainer
  | null
  | ((data: {
      draggable: Draggable<S>;
      drag: DraggableDrag<S>;
      element: HTMLElement | SVGSVGElement;
    }) => DragContainer | null);

type DragContainer = HTMLElement | ShadowRoot;
```

The container the dragged elements should be appended to for the duration of the drag. Both regular elements and open or retained closed shadow roots are accepted. If set to `null`, each element stays in its literal current parent (`HTMLElement` or `ShadowRoot`), including a direct child of a shadow root.

You can also provide a function that returns a different container for each dragged element. An explicit container must be connected and owned by the same document as the dragged element. Choose a container outside that element, including outside its shadow tree.

An invalid container cancels the start before any item moves. In the default `sampled` mode, the browser reports the error through `window.reportError` so other drags can continue in the same frame. In `immediate` mode, preparation throws synchronously. After the sensor ends, you can start a new gesture with a valid container.

DragDoll restores a reparented item to its original parent and sibling position when the drag ends. Moving an item across a shadow boundary also moves it into a different native styling and accessibility context for the duration of the drag. See [Shadow DOM](/shadow-dom) for examples, guarantees, consequences, and intended gaps.

Default is `null`.

::: info
When a custom container reparents an item, the dragged element must be either `absolute` or `fixed` positioned. You can overcome this limitation by changing the element's CSS position to `absolute` or `fixed` just before the drag starts (e.g. using [`elements`](#elements)) and then back to the original position after the drag ends. Additionally you will need to offset the element's position to match the original position before the drag starts, e.g. by using `transform: translate(x, y)`.
:::

### startPredicate

```ts
type startPredicate = (data: {
  draggable: Draggable<S>;
  sensor: S;
  event: S['_events_type']['start'] | S['_events_type']['move'];
  predicateData: DraggablePredicateData;
}) => boolean | undefined;
```

A function that determines if drag should start or not. An important thing to note is that each sensor attached to the draggable has their own start predicate state. So if you reject the predicate for sensorA then sensorB can still keep trying to resolve its start predicate. However, once any sensor's start predicate is resolved the other sensors' start predicates are automatically rejected.

Return:

- `true` to resolve the predicate and start drag.
- `false` to reject the predicate and prevent drag from starting during the sensor's current drag process.
- `undefined` to keep the predicate in pending state and try resolving it again after the next "move" event from the sensor, or after an explicit [`evaluateStartPredicate`](#evaluatestartpredicate) call.

#### `predicateData`

Each call receives a `predicateData` object — a per-sensor scratch space the `Draggable` creates and owns. Use it to cache per-gesture data (e.g. the press target classification) so move events don't recompute it. Its lifecycle:

- It is the **same object** across a gesture's `start` + `move` events for a given sensor.
- The `Draggable` **resets** it (replaces it with a fresh object) on every transition back to a pending/rejected state — that is, when a gesture ends, is cancelled, or is rejected — as well as when the sensor is unbound and when [`startPredicate`](#startpredicate) is swapped via [`updateSettings`](#updatesettings).
- Before resetting, it invokes the optional reserved **`onReset`** callback on the object (`predicateData.onReset?.()`). Assign a function there to tear down any resources your predicate set up for the gesture (listeners, timers). The active (resolved) sensor keeps its `predicateData` until the drag actually ends.

```ts
type DraggablePredicateData = { onReset?: () => void; [key: PropertyKey]: unknown };
```

#### Async or external gates

The `startPredicate` return value is synchronous; do not return a `Promise`. For async checks, return `undefined` to keep the predicate pending, store the async state in `predicateData`, and call [`evaluateStartPredicate`](#evaluatestartpredicate) when the async result is ready.

```ts
type AsyncPredicateData = DraggablePredicateData & {
  status?: 'checking' | 'allowed' | 'rejected';
  token?: object;
};

declare function canStartDrag(event: unknown): Promise<boolean>;

const draggable = new Draggable([pointerSensor], {
  elements: () => [element],
  startPredicate: (data) => {
    const predicateData = data.predicateData as AsyncPredicateData;

    if (predicateData.status === 'allowed') return true;
    if (predicateData.status === 'rejected') return false;

    if (predicateData.status !== 'checking') {
      const token = {};
      predicateData.status = 'checking';
      predicateData.token = token;
      predicateData.onReset = () => {
        if (predicateData.token === token) predicateData.token = undefined;
      };

      canStartDrag(data.event)
        .catch(() => false)
        .then((allowed) => {
          if (predicateData.token !== token) return;
          predicateData.status = allowed ? 'allowed' : 'rejected';
          data.draggable.evaluateStartPredicate(data.sensor);
        });
    }

    return undefined;
  },
});
```

This pattern keeps all final decisions flowing through your `startPredicate`, so wrappers and other conditions still run. If your async code has already made the final decision and you intentionally want to bypass the predicate on completion, call [`resolveStartPredicate`](#resolvestartpredicate) or [`rejectStartPredicate`](#rejectstartpredicate) instead.

Default is [`defaultStartPredicate`](/draggable-helpers#createdefaultstartpredicate) — an opinionated predicate handling touch long-press, a distance threshold on click-activated elements, and preserving native controls that activate on press. Keyboard sensors start immediately. See [`createDefaultStartPredicate`](/draggable-helpers#createdefaultstartpredicate).

### elements

```ts
type elements = (data: {
  draggable: Draggable<S>;
  drag: DraggableDrag<S>;
}) => (HTMLElement | SVGSVGElement)[] | null;
```

A function that should return all the elements you want to move during the drag.

> [!IMPORTANT]
> This is the single most important setting to define! Unless you explicitly provide a function that returns an array of element(s), no elements will be moved during the drag, but the drag operation will still be carried out.

There are a few use cases where you might not want to move any elements during the drag:

1. You trigger auto-scrolling via the [`autoScrollPlugin`](/draggable-auto-scroll-plugin) without moving any elements.

2. You can define a _virtual_ box for the draggable using the [`computeClientRect`](#computeclientrect) setting without moving any elements. This might be handy if you want to use collision detection without moving any elements.

Default is `() => null`.

### frozenStyles

```ts
type frozenStyles = (data: {
  draggable: Draggable<S>;
  drag: DraggableDrag<S>;
  item: DraggableDragItem<S>;
  style: CSSStyleDeclaration;
}) => CSSProperties | (keyof CSSProperties)[] | null;
```

A function that should return an array of CSS properties that should be frozen during the drag. By "frozen" we mean that the current computed value of the property is stored and applied to the element's inline styles during the drag. This is usually only needed if you have a drag container and the dragged element has percentage based values for some of its properties. The frozen properties are automatically unfrozen (restored to the original values) when drag ends.

You can also return an object with key-value pairs where the key is the CSS property you want to freeze and the value is the explicit value you want it to be frozen to. This is useful if you want to freeze a property to a specific value instead of the current computed value.

By default nothing is frozen.

### applyPosition

```ts
type applyPosition = (data: {
  draggable: Draggable<S>;
  drag: DraggableDrag<S>;
  item: DraggableDragItem<S>;
  phase: DraggableApplyPositionPhase;
}) => void;
```

A function that should apply the current [`position`](/draggable-drag-item#position) to a dragged [`element`](/draggable-drag-item#element).

Default is a (very involved) function that applies the position, container offset, alignment offset and matrix transform offsets the element's transform property, while respecting the element's original transform and transform origin.

Also note that the `phase` argument is provided to the function to help you determine what phase of the drag process you are in:

- `start`: Called when the drag starts.
- `start-align`: Called during the start process after `start` phase if the element is moved within a drag container AND the drag container and the element container have different world matrices.
- `move`: Called on every "move" event emitted by the currently tracked sensor during the drag.
- `align`: Called when the element's position is realigned (via [`align`](#align) method).
- `end`: Called when the drag ends.
- `end-align`: Called after the `end` phase if the element was moved back to the original container from the drag container AND the element's position needs to be realigned to match the current client position.

### computeClientRect

```ts
type computeClientRect = (data: {
  draggable: Draggable<S>;
  drag: DraggableDrag<S>;
}) => Readonly<Rect> | null;
```

A function that should return the current bounding client rectangle of the draggable during drag operations. This rectangle is used for collision detection, auto-scrolling, and other features that need to know the draggable's current bounds.

The default path is cache-backed. Each [`DraggableDragItem`](/draggable-drag-item#clientrect) measures its element when the drag starts, then Draggable updates that cached rectangle's `x` and `y` arithmetically as position modifiers process movement. Collision detection therefore reads the expected viewport rectangle before the corresponding transform is written; it does not repeatedly measure the dragged element.

`getClientRect()` invokes this callback whenever a consumer requests the rectangle. Keep custom callbacks suitable for hot paths: return an existing drag-item rectangle, a precomputed rectangle, or a rectangle derived arithmetically from cached state. Avoid calling `getBoundingClientRect()` here. If a custom rectangle depends on layout, measure and cache it separately in a controlled read phase, then return that cached object from this callback.

The returned rectangle should have the following properties:

- `x`: The x-coordinate of the rectangle's left edge
- `y`: The y-coordinate of the rectangle's top edge
- `width`: The width of the rectangle
- `height`: The height of the rectangle

**When to customize:** You might want to customize this function when:

- You're dragging multiple elements and want to use a specific element's bounds
- You want to use a custom bounding area (e.g., smaller or larger than the actual element)
- You're implementing custom collision detection logic
- You need to account for transforms or scaling that affect the visual bounds

**Example:**

```ts
const draggable = new Draggable([pointerSensor], {
  elements: () => [element1, element2, element3],
  // Use the bounds of the second element instead of the first
  computeClientRect: ({ drag }) => {
    const secondItem = drag.items[1];
    return secondItem?.clientRect || null;
  },
});

// The draggable's client rect can be accessed anytime during drag
draggable.on('move', () => {
  const rect = draggable.getClientRect();
  console.log('Current draggable bounds:', rect);
});
```

**Default behavior:** By default, this returns the cached [`clientRect`](/draggable-drag-item#clientrect) object of the first drag item, or `null` if no items exist.

### positionModifiers

```ts
type positionModifiers = DraggableModifier<S>[];
```

An array of position modifier functions that should return the position change of a dragged element. Checkout the [Draggable Modifiers](/draggable-modifiers) page for detailed information.

Default is `[startOffsetModifier]`. The [`startOffsetModifier`](/draggable-start-offset-modifier) keeps the dragged element glued to the pointer when a drag starts after a movement threshold or long press (as the default [`startPredicate`](#startpredicate) does). If you override `positionModifiers`, re-include `startOffsetModifier` (typically first) to keep that behavior.

### sensorProcessingMode

```ts
type sensorProcessingMode = DraggableSensorProcessingMode;
```

This setting controls when DragDoll prepares and applies a drag. A pending [`startPredicate`](#startpredicate) still runs synchronously on the sensor’s start and move events in either mode.

- `'sampled'` schedules start and movement separately. The ticker batches reads before writes and combines moves received before preparation into a single update. Input received during `preparemove` waits for the next frame.
- `'immediate'` prepares and applies each start or move synchronously. If a callback sends more input during `preparemove`, DragDoll finishes the current move before processing the latest input. Frequent inputs can cause repeated layout work.

Changing the mode applies to future sensor input. A move already received keeps its original mode.

Ending a drag is synchronous in both modes. If a valid start is still queued, DragDoll finishes it before emitting `end`. Queued moves are canceled, so the latest sensor position may differ from the last applied position.

Default is `'sampled'`.

### dndGroups

```ts
type dndGroups = Set<DraggableDndGroup> | undefined;
```

A set of [`DraggableDndGroup`](#draggabledndgroup) identifiers used by [`DndObserver`](/dnd-observer) when matching a `Draggable` to [`Droppable`](/droppable).

If a `Droppable` includes any of these identifiers in its [`accept`](/droppable#accept) set, the `Draggable` will be matched to the `Droppable` and there will be collision detection enabled between the two.

Default is `undefined` (no groups, meaning the draggable won't match any droppables that use Set-based matching).

### onPrepareStart

```ts
type onPrepareStart = (drag: DraggableDrag<S>, draggable: Draggable<S>) => void;
```

A callback that is called at the end of drag start preparation phase. In this phase the draggable item instances are created and the initial position is computed. All the required DOM reading (for drag start) is also done in this phase.

This callback is called immediately after any `preparestart` events that are added via [`on`](#on) method.

### onStart

```ts
type onStart = (drag: DraggableDrag<S>, draggable: Draggable<S>) => void;
```

A callback that is called at the end of drag start phase. This phase handles applying the initial positions to the dragged elements, setting up the frozen styles and any other initial setup that require writing to the DOM.

This callback is called immediately after any `start` events that are added via [`on`](#on) method.

### onPrepareMove

```ts
type onPrepareMove = (drag: DraggableDrag<S>, draggable: Draggable<S>) => void;
```

A callback that is called at the end of drag move preparation phase. This phase handles computing the new position of the dragged elements based on the sensor data.

This callback is called immediately after any `preparemove` events that are added via [`on`](#on) method.

### onMove

```ts
type onMove = (drag: DraggableDrag<S>, draggable: Draggable<S>) => void;
```

A callback that is called at the end of drag move phase. This phase applies the new positions to the dragged elements.

This callback is called immediately after any `move` events that are added via [`on`](#on) method.

### onEnd

```ts
type onEnd = (drag: DraggableDrag<S>, draggable: Draggable<S>) => void;
```

A callback that is called at the very end of drag process after all the required cleanup has been done. You will still have access to the drag data when this callback is called, but it will be removed from the draggable instance right after this callback.

This callback is called immediately after any `end` events that are added via [`on`](#on) method.

### onDestroy

```ts
type onDestroy = (draggable: Draggable<S>) => void;
```

A callback that is called when the draggable is destroyed via [`destroy`](#destroy) method. This is the last callback that is called before the draggable instance is completely disposed. If there is an active drag when the draggable is destroyed, the [`onEnd`](#onend) callback will be called before this callback.

This callback is called immediately after any `destroy` events that are added via [`on`](#on) method.

### preventClickOnEnd

```ts
type preventClickOnEnd =
  boolean | ((data: { draggable: Draggable<S>; drag: DraggableDrag<S> }) => boolean);
```

Controls whether the click event that fires after a pointer drag ends is suppressed. This is useful when dragging clickable elements like anchors (`<a>`) or buttons (`<button>`) to avoid triggering unintended navigation or actions. Only applies to [`PointerSensor`](/pointer-sensor) drags — other sensors don't produce a trailing click.

| Value              | Behavior                                                                                                                                                                                      |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `true` _(default)_ | Suppress the click whenever a drag was committed.                                                                                                                                             |
| `false`            | Never suppress the click.                                                                                                                                                                     |
| `function`         | Custom logic: called at drag end with `{ draggable, drag }`; return `true` to suppress the click, `false` to let it through. Use this when the boolean doesn't fit your "click vs drag" rule. |

For example, to suppress the click only when the pointer actually moved during the drag (so a zero-movement press on an immediate-start draggable still fires its click handler):

```ts
new Draggable([pointerSensor], {
  elements: () => [element],
  // `drag.moveEvent` starts as the gesture's start event and is overwritten by
  // each move event, so a 'move' type means at least one move occurred.
  preventClickOnEnd: ({ drag }) => drag.moveEvent.type === 'move',
});
```

Default is `true`.

The click is blocked by adding a capture-phase listener on the sensor element that calls both `preventDefault()` and `stopPropagation()` on the next trusted click that reaches the sensor element. The blocker is armed at drag **end** (so a custom function sees the whole drag) and automatically removes itself after blocking a click or when a new pointer interaction starts.

::: tip Wrap clickable content? The default predicate already handles it.
The blocker is armed only for a committed drag. A [`startPredicate`](#startpredicate) that stays pending or rejects the gesture leaves clicks alone. The **default** predicate ([`createDefaultStartPredicate`](/draggable-helpers#createdefaultstartpredicate)) requires a small movement threshold before starting a drag on click-activated elements (links, buttons, etc.), so a plain tap never commits a drag and its click fires normally. On touch it uses a long-press instead. You don't need to do anything special for the common case.

You only need a custom `startPredicate` to tune the timings or change the behavior — see [`createDefaultStartPredicate`](/draggable-helpers#createdefaultstartpredicate) and the [start-threshold example](/examples#draggable-start-threshold):

```ts
import { Draggable, PointerSensor, createDefaultStartPredicate } from 'dragdoll';

const element = document.querySelector<HTMLElement>('.draggable')!;
new Draggable([new PointerSensor(element)], {
  elements: () => [element],
  // Require 5 px of movement for mouse and pen, or a 500 ms hold for touch.
  startPredicate: createDefaultStartPredicate({ distanceThreshold: 5, touchStartDelay: 500 }),
});
```

:::

**Features:**

- Only blocks native browser-generated clicks (`e.isTrusted`). Untrusted events such as those from `element.click()` pass through.
- Works with [`PointerSensor`](/pointer-sensor) only. Other sensor types that don't generate click events are unaffected.
- Event-driven cleanup with no arbitrary timeouts.

Default is `true`.

### preventTextSelection

```ts
type preventTextSelection = boolean;
```

When enabled, suppresses native text selection (and the iOS long-press callout) across the owner document and the actual source/drag shadow roots for the duration of the drag. It uses lib-owned styles and never reads or overwrites your own `user-select` styles. It **never clears an existing selection**: a selection the user made before the drag stays intact. Uses the dragged element's owner document for iframe support.

The default [start predicate](/draggable-helpers#createdefaultstartpredicate) applies the same suppression for the whole gesture (including the pre-commit threshold / long-press window), so a press-drag does not leave a selection flash and touch selection is less likely to interrupt the drag. Document and root locks are ref-counted so overlapping gestures compose cleanly. The document-level mechanism is exposed as the [`lockTextSelection`](/text-selection-lock) / [`resetTextSelectionLock`](/text-selection-lock#resettextselectionlock) utilities for use in custom predicates.

This is JS-managed CSS, not undefeatable prevention: higher-priority CSS, a restrictive style CSP, or cross-origin iframe boundaries can still win.

Default is `true`.

### capturePointer

```ts
type capturePointer =
  boolean | ((data: { draggable: Draggable<S>; drag: DraggableDrag<S> }) => Element | null);
```

When a `PointerSensor` drag starts, DragDoll can request pointer capture before moving the elements into the drag container.

- `true` (default) requests capture on the first item’s `ownerDocument.body`. An itemless drag has no default target.
- `false` skips capture.
- A function returns a custom element or `null` to skip capture.

A stable target helps keep events flowing across iframes or when the source DOM node moves. If the browser rejects the capture request, the drag continues without it. DragDoll releases a successful capture from the same element at drag end.

```ts
const preview = document.createElement('div');

new Draggable([pointerSensor], {
  elements: () => {
    document.body.appendChild(preview);
    return [preview];
  },
  // Pointer events follow `preview` for the rest of the drag.
  capturePointer: ({ drag }) => drag.items[0]?.element ?? null,
  onEnd: () => preview.remove(),
});
```

Capture requires an active pointer ID. Use [`PointerSensor`](/pointer-sensor) with pointer events. When capture is active, `pointerenter`/`pointerleave` events on other elements are suppressed per the [Pointer Events spec](https://www.w3.org/TR/pointerevents3/#dfn-pointer-capture). This does not affect DragDoll's collision detection, which is rect-based.

Default is `true`.

## Properties

### id

```ts
type id = DraggableId;
```

The unique identifier for this draggable. Default is a unique symbol. Read-only.

### sensors

```ts
type sensors = ReadonlyArray<Sensor>;
```

An array of all the sensors attached to the Draggable instance. The getter returns a readonly array that cannot be mutated directly. To modify sensors, use the setter with a new array.

When you set this property, the draggable will automatically:

- Unbind event listeners from sensors that are being removed
- Bind event listeners to sensors that are being added
- Stop any active drag if the sensor that initiated the drag is being removed

**Example:**

```ts
import { PointerSensor } from 'dragdoll/sensors/pointer';
import { KeyboardSensor } from 'dragdoll/sensors/keyboard';
import { Draggable } from 'dragdoll/draggable';

const pointerSensor = new PointerSensor(document.body);
const keyboardSensor = new KeyboardSensor(document.body);

// Allow providing pointer and keyboard sensors to the draggable, start with
// only the pointer sensor. If we are going to add/remove sensors dynamically,
// we need to let the draggable know about the possible sensor types.
const draggable = new Draggable<PointerSensor | KeyboardSensor>([pointerSensor]);

// Add a keyboard sensor dynamically.
draggable.sensors = [...draggable.sensors, keyboardSensor];

// Remove the pointer sensor.
draggable.sensors = [keyboardSensor];

// The getter is readonly in TypeScript. Assign a new array to add a sensor.
draggable.sensors = [...draggable.sensors, pointerSensor];
```

> [!NOTE]
> The sensors array returned from the getter is readonly and cannot be mutated. The setter compares arrays by reference, so if you set the same array reference, no changes will be made. To modify sensors, always provide a new array with the desired sensors.

### settings

```ts
type settings = DraggableSettings<S>;
```

Current [`settings`](#settings) of the Draggable instance. Read-only.

### drag

```ts
type drag = DraggableDrag<S> | null;
```

Current drag data or `null` if drag is not active.

### plugins

```ts
type plugins = DraggablePluginMap;
```

An object containing all of the Draggable instance's plugins.

### isDestroyed

```ts
type isDestroyed = boolean;
```

Is the Draggable instance destroyed or not?

## Methods

### on

```ts
type on<T extends keyof DraggableEventCallbacks<S>> = (
  type: T,
  listener: DraggableEventCallbacks<S>[T],
  listenerId?: SensorEventListenerId,
) => SensorEventListenerId;

// Usage
draggable.on('start', (e) => {
  console.log('start', e);
});
```

Adds a listener to a draggable event. Returns a [listener id](/sensor#sensoreventlistenerid), which can be used to remove this specific listener. By default this will always be a symbol unless manually provided.

Please check the [Events](#events) section for more information about the events and their payloads.

### off

```ts
type off<T extends keyof DraggableEventCallbacks<S>> = (
  type: T,
  listenerId: SensorEventListenerId,
) => void;

// Usage
const id = draggable.on('start', (e) => console.log('start', e));
draggable.off('start', id);
```

Removes a listener (based on [listener id](/sensor#sensoreventlistenerid)) from a draggable event.

### evaluateStartPredicate

```ts
type evaluateStartPredicate = (
  sensor: S,
  event?: S['_events_type']['start'] | S['_events_type']['move'],
) => boolean | undefined;

// Usage: re-check a pending predicate after external state changes.
ready = true;
draggable.evaluateStartPredicate(pointerSensor);
```

Re-runs the configured [`startPredicate`](#startpredicate) for a sensor whose predicate is still pending. If `event` is omitted, the latest pending start/move event for that sensor is reused. Returns the predicate result: `true` if the predicate resolved and the drag was started, `false` if it rejected, and `undefined` if it stayed pending or could not be evaluated.

Use this when a predicate intentionally returns `undefined` while waiting for external state, then needs to be checked again before another sensor move event arrives. This keeps wrapper predicates in control.

### resolveStartPredicate

```ts
type resolveStartPredicate = (
  sensor: S,
  event?: S['_events_type']['start'] | S['_events_type']['move'],
) => void;
```

Force-resolves a pending start predicate for the provided sensor. If `event` is omitted, the latest pending start/move event for that sensor is reused. This bypasses the configured [`startPredicate`](#startpredicate), so use it only when external async logic has already made the final "start" decision.

### rejectStartPredicate

```ts
type rejectStartPredicate = (sensor: S) => void;
```

Rejects a pending start predicate for the provided sensor and resets its [`predicateData`](#predicatedata). Use this when external async logic has made the final "do not start" decision.

### stop

```ts
type stop = () => void;

draggable.stop();
```

Ends the active drag synchronously. Calling `stop()` directly leaves [`drag.endEvent`](/draggable-drag#endevent) at `null`. A [`DndObserver`](/dnd-observer#end) reports this as a cancellation.

> [!IMPORTANT]  
> You can't call this method within the `preparestart` or `start` event listeners nor within the `onPrepareStart` or `onStart` callbacks. An error will be thrown if you try to do so. The reason for this is that the drag start process can't be interrupted during the prepare/apply phases. You can call this method before, after and between those phases though.

### align

```ts
type align = (instant?: boolean) => void;

// In sampled mode, align on the next frame. In immediate mode, align now.
draggable.align();

// Usage: update instantly. May cause extra reflows (jank).
draggable.align(true);
```

Recomputes the positions of all dragged elements if they have drifted due to e.g. scrolling. This should be called if a dragged element's position goes out of sync inadvertently. Draggable is smart enough to call this automatically when scrolling occurs during dragging, but if you need to realign the elements manually you can call this method.

### getClientRect

```ts
type getClientRect = () => Readonly<{ x: number; y: number; width: number; height: number }> | null;

// Usage
const rect = draggable.getClientRect();
if (rect) {
  console.log(`Draggable is at ${rect.x}, ${rect.y} with size ${rect.width}x${rect.height}`);
}
```

Returns the current bounding client rectangle of the draggable during drag operations, or `null` if no drag is active or [`computeClientRect`](#computeclientrect) returns `null`. With the default setting, an active drag with no items returns `null`.

This method is commonly used by:

- Collision detection systems
- Auto-scroll plugins
- Custom drag logic that needs to know the draggable's current bounds

### updateSettings

```ts
type updateSettings = (options: Partial<DraggableSettings<S>>) => void;

// Usage
draggable.updateSettings({
  startPredicate: () => Math.random() > 0.5,
});
```

Pass a partial [`DraggableSettings`](#draggablesettings) object. Omitted settings keep their current values.

Changing `startPredicate` resets pending predicate data and runs its cleanup. The sensor driving an active drag keeps its data until the drag ends. Disabling `capturePointer` releases any current capture immediately.

### use

```ts
type use = (plugin: (draggable: Draggable) => Draggable) => Draggable;

// Usage
const draggable = new Draggable(
  [
    // Sensors here...
  ],
  {
    // Options here...
  },
)
  // Plugins here...
  .use(myPlugin)
  .use(myOtherPlugin);
```

Registers a plugin to the Draggable instance. Returns the Draggable instance so you can chain the method and get updated typings for the instance based on how the plugin(s) extend the Draggable type.

The plugin system is designed to be used so that you register the plugins right away when you instantiate the Draggable. This way you'll get the correct typings to the variable holding the instance. Also, there's no mechanism to unregister a plugin because there really should be no need for that.

Check out the [plugin guide](/draggable-plugins) to learn how to build custom plugins.

### destroy

```ts
type destroy = () => void;

// Usage
draggable.destroy();
```

Destroy the draggable. Disposes all allocated memory and removes all bound event listeners.

## Events

> [!NOTE]
> Each drag gets a new [`DraggableDrag`](/draggable-drag) object. Listeners for that drag share the same object. Its positions and movement data change in place, so copy the values you need for later.

These are all the events that the Draggable instance can emit via the [`on`](#on) method.

The listener functions receive the sensor event that triggered the Draggable event. See the [Sensor](/sensor) docs for the exact event shapes.

### preparestart

```ts
type preparestart = (drag: DraggableDrag<S>, draggable: Draggable<S>) => void;
```

Emitted at the end of the drag start preparation phase, just before the [`onPrepareStart`](#onpreparestart) callback is called.

This is the read phase of a start. Measure the items and compute initial positions. Avoid DOM writes here. See [`sensorProcessingMode`](#sensorprocessingmode) for timing.

**Parameters:**

1. **`drag`**
   — The drag data.
   - You can read the [`drag.startEvent`](/draggable-drag#startevent) from the drag data, which is the sensor event that started the drag.
2. **`draggable`**
   — The draggable instance.

### start

```ts
type start = (drag: DraggableDrag<S>, draggable: Draggable<S>) => void;
```

Emitted at the end of the drag start apply phase, just before the [`onStart`](#onstart) callback is called.

This is the write phase of a start. DragDoll applies the initial positions and frozen styles here. Avoid layout reads in this phase. See [`sensorProcessingMode`](#sensorprocessingmode) for timing.

**Parameters:**

1. **`drag`**
   — The drag data.
   - You can read the [`drag.startEvent`](/draggable-drag#startevent) from the drag data, which is the sensor event that started the drag.
2. **`draggable`**
   — The draggable instance.

### preparemove

```ts
type preparemove = (drag: DraggableDrag<S>, draggable: Draggable<S>) => void;
```

Emitted at the end of the drag move preparation phase, just before the [`onPrepareMove`](#onpreparemove) callback is called.

This is the read phase of a move. DragDoll computes the new position from the latest sensor data. Avoid DOM writes here. See [`sensorProcessingMode`](#sensorprocessingmode) for timing.

**Parameters:**

1. **`drag`**
   — The drag data.
   - [`drag.moveEvent`](/draggable-drag#moveevent) holds the latest sensor input. [`drag.prevMoveEvent`](/draggable-drag#prevmoveevent) holds the previous processed position.
2. **`draggable`**
   — The draggable instance.

### move

```ts
type move = (drag: DraggableDrag<S>, draggable: Draggable<S>) => void;
```

Emitted at the end of the drag move apply phase, just before the [`onMove`](#onmove) callback is called.

This is the write phase of a move. DragDoll applies the new positions here. Avoid layout reads in this phase. See [`sensorProcessingMode`](#sensorprocessingmode) for timing.

**Parameters:**

1. **`drag`**
   — The drag data.
   - Read [`drag.prevMoveEvent`](/draggable-drag#prevmoveevent) for the sensor position used for this move. [`drag.moveEvent`](/draggable-drag#moveevent) may already contain newer input.
2. **`draggable`**
   — The draggable instance.

### end

```ts
type end = (drag: DraggableDrag<S>, draggable: Draggable<S>) => void;
```

Emitted at the end of the drag end procedure, just before the [`onEnd`](#onend) callback is called.

Cleanup and the `end` event run synchronously. The drag remains available through `onEnd`, then `draggable.drag` becomes `null`.

**Parameters:**

1. **`drag`**
   — The drag data.
   - You can read the [`drag.endEvent`](/draggable-drag#endevent) from the drag data, which is the sensor event that caused this event to be emitted.
   - The `drag.endEvent` will be `null` if the drag was stopped programmatically using [`stop`](#stop) method without a sensor event.
2. **`draggable`**
   — The draggable instance.

### destroy

```ts
type destroy = () => void;
```

Emitted when the Draggable instance is destroyed via [`destroy`](#destroy) method.

## Exports

Here's a list of additional exports that are available in the `dragdoll/draggable` package.

### DraggableModifierPhase

```ts
import { DraggableModifierPhase } from 'dragdoll/draggable';
```

```ts
const DraggableModifierPhase = {
  Start: 'start',
  Move: 'move',
  End: 'end',
} as const;
```

### DraggableSensorProcessingMode

```ts
import { DraggableSensorProcessingMode } from 'dragdoll/draggable';
```

```ts
const DraggableSensorProcessingMode = {
  Immediate: 'immediate',
  Sampled: 'sampled',
} as const;
```

### DraggableApplyPositionPhase

```ts
import { DraggableApplyPositionPhase } from 'dragdoll/draggable';
```

```ts
const DraggableApplyPositionPhase = {
  Start: 'start',
  StartAlign: 'start-align',
  Move: 'move',
  Align: 'align',
  End: 'end',
  EndAlign: 'end-align',
} as const;
```

### DraggableEventType

```ts
import { DraggableEventType } from 'dragdoll/draggable';
```

```ts
const DraggableEventType = {
  PrepareStart: 'preparestart',
  Start: 'start',
  PrepareMove: 'preparemove',
  Move: 'move',
  End: 'end',
  Destroy: 'destroy',
} as const;
```

### DraggableDefaultSettings

```ts
import { DraggableDefaultSettings } from 'dragdoll/draggable';
```

```ts
declare const DraggableDefaultSettings: DraggableSettings<any>;
```

## Types

### DragContainer

```ts
import type { DragContainer } from 'dragdoll/draggable';
```

```ts
type DragContainer = HTMLElement | ShadowRoot;
```

A literal DOM container accepted by [`container`](#container). See [Shadow DOM](/shadow-dom) before moving elements across a shadow boundary.

### DraggableId

```ts
import type { DraggableId } from 'dragdoll/draggable';
```

```ts
type DraggableId = string | number | symbol;
```

### DraggableDndGroup

```ts
import type { DraggableDndGroup } from 'dragdoll/draggable';
```

```ts
type DraggableDndGroup = string | number | symbol;
```

### DraggableModifierPhase

```ts
import type { DraggableModifierPhase } from 'dragdoll/draggable';
```

```ts
type DraggableModifierPhase = 'start' | 'move' | 'end';
```

### DraggableSensorProcessingMode

```ts
import type { DraggableSensorProcessingMode } from 'dragdoll/draggable';
```

```ts
type DraggableSensorProcessingMode = 'sampled' | 'immediate';
```

### DraggableApplyPositionPhase

```ts
import type { DraggableApplyPositionPhase } from 'dragdoll/draggable';
```

```ts
type DraggableApplyPositionPhase = 'start' | 'start-align' | 'move' | 'align' | 'end' | 'end-align';
```

### DraggableModifierData

```ts
import type { DraggableModifierData } from 'dragdoll/draggable';
```

```ts
type DraggableModifierData<S extends Sensor> = {
  draggable: Draggable<S>;
  drag: DraggableDrag<S>;
  item: DraggableDragItem<S>;
  phase: DraggableModifierPhase;
};
```

### DraggableModifier

```ts
import type { DraggableModifier } from 'dragdoll/draggable';
```

```ts
type DraggableModifier<S extends Sensor> = (
  change: { x: number; y: number },
  data: DraggableModifierData<S>,
) => { x: number; y: number };
```

### DraggableSettings

```ts
import type { DraggableSettings } from 'dragdoll/draggable';
```

```ts
export interface DraggableSettings<S extends Sensor> {
  container:
    | DragContainer
    | null
    | ((data: {
        draggable: Draggable<S>;
        drag: DraggableDrag<S>;
        element: HTMLElement | SVGSVGElement;
      }) => DragContainer | null);
  startPredicate: (data: {
    draggable: Draggable<S>;
    sensor: S;
    event: S['_events_type']['start'] | S['_events_type']['move'];
    predicateData: DraggablePredicateData;
  }) => boolean | undefined;
  elements: (data: {
    draggable: Draggable<S>;
    drag: DraggableDrag<S>;
  }) => (HTMLElement | SVGSVGElement)[] | null;
  frozenStyles: (data: {
    draggable: Draggable<S>;
    drag: DraggableDrag<S>;
    item: DraggableDragItem<S>;
    style: CSSStyleDeclaration;
  }) => CSSProperties | (keyof CSSProperties)[] | null;
  positionModifiers: DraggableModifier<S>[];
  applyPosition: (data: {
    draggable: Draggable<S>;
    drag: DraggableDrag<S>;
    item: DraggableDragItem<S>;
    phase: DraggableApplyPositionPhase;
  }) => void;
  computeClientRect?: (data: {
    draggable: Draggable<S>;
    drag: DraggableDrag<S>;
  }) => Readonly<Rect> | null;
  sensorProcessingMode?: DraggableSensorProcessingMode;
  dndGroups?: Set<DraggableDndGroup>;
  onPrepareStart?: (drag: DraggableDrag<S>, draggable: Draggable<S>) => void;
  onStart?: (drag: DraggableDrag<S>, draggable: Draggable<S>) => void;
  onPrepareMove?: (drag: DraggableDrag<S>, draggable: Draggable<S>) => void;
  onMove?: (drag: DraggableDrag<S>, draggable: Draggable<S>) => void;
  onEnd?: (drag: DraggableDrag<S>, draggable: Draggable<S>) => void;
  onDestroy?: (draggable: Draggable<S>) => void;
  preventClickOnEnd?:
    boolean | ((data: { draggable: Draggable<S>; drag: DraggableDrag<S> }) => boolean);
  preventTextSelection?: boolean;
  capturePointer?:
    boolean | ((data: { draggable: Draggable<S>; drag: DraggableDrag<S> }) => Element | null);
}
```

### DraggableOptions

```ts
import type { DraggableOptions } from 'dragdoll/draggable';
```

```ts
export interface DraggableOptions<S extends Sensor> extends Partial<DraggableSettings<S>> {
  id?: DraggableId;
}
```

### DraggablePlugin

```ts
import type { DraggablePlugin } from 'dragdoll/draggable';
```

```ts
interface DraggablePlugin {
  name: string;
  version: string;
}
```

### DraggablePluginMap

```ts
import type { DraggablePluginMap } from 'dragdoll/draggable';
```

```ts
type DraggablePluginMap = Record<string, DraggablePlugin | undefined>;
```

### DraggableEventType

```ts
import type { DraggableEventType } from 'dragdoll/draggable';
```

```ts
type DraggableEventType = 'preparestart' | 'start' | 'preparemove' | 'move' | 'end' | 'destroy';
```

### DraggableEventCallbacks

```ts
import type { DraggableEventCallbacks } from 'dragdoll/draggable';
```

```ts
interface DraggableEventCallbacks<S extends Sensor> {
  [DraggableEventType.PrepareStart]: (drag: DraggableDrag<S>, draggable: Draggable<S>) => void;
  [DraggableEventType.Start]: (drag: DraggableDrag<S>, draggable: Draggable<S>) => void;
  [DraggableEventType.PrepareMove]: (drag: DraggableDrag<S>, draggable: Draggable<S>) => void;
  [DraggableEventType.Move]: (drag: DraggableDrag<S>, draggable: Draggable<S>) => void;
  [DraggableEventType.End]: (drag: DraggableDrag<S>, draggable: Draggable<S>) => void;
  [DraggableEventType.Destroy]: () => void;
}
```

### DraggableEventCallback

```ts
import type { DraggableEventCallback } from 'dragdoll/draggable';
```

```ts
type DraggableEventCallback<
  S extends Sensor = Sensor,
  K extends keyof DraggableEventCallbacks<S> = keyof DraggableEventCallbacks<S>,
> = DraggableEventCallbacks<S>[K];
```
