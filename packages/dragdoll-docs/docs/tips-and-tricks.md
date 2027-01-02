# Tips and Tricks

## Server-Side Rendering (SSR)

DragDoll is designed to work only in a browser environment, but it can be _imported_ in a non-browser environment without throwing an error. Just make sure that you don't try to actually use it in a non-browser environment and you're good to go.

## Handling Natively Draggable Elements

Browsers can start native drags on images and links when the [`draggable`](https://developer.mozilla.org/en-US/Web/HTML/Global_attributes/draggable) attribute is omitted. This can interrupt a pointer drag.

PointerSensor handles this automatically via the [`preventNativeDrag`](/pointer-sensor#preventnativedrag) setting, which is **enabled by default**. It prevents native drag by calling `preventDefault()` on the window's `dragstart` event when a pointer interaction starts.

**Alternative:** If you prefer to use the HTML attribute instead, set `preventNativeDrag: false` on the PointerSensor and add `draggable="false"` to the image and link elements that use it.

## Dragging clickable elements

When dragging an anchor (`<a>`) element or any other element that is clickable (e.g. has a click handler), a click event would normally fire after the drag ends, triggering unintended navigation or actions.

DragDoll handles this automatically via the [`preventClickOnEnd`](/draggable#preventclickonend) setting, which is **enabled by default**: when a drag ends, the next trusted click that reaches the sensor element is blocked via `preventDefault()` + `stopPropagation()` in the capture phase. Note that with the **default** start predicate a plain tap/click on a link or button never commits a drag in the first place (movement threshold on clickable elements, long-press on touch), so normal clicks keep working out of the box — the blocker only ever fires for gestures that actually became drags.

**Key features:**

- **Event-driven cleanup**: The click blocker removes itself immediately after blocking a click, or when a new pointer interaction starts. No arbitrary timeouts.
- **Programmatic clicks allowed**: Only native browser-generated clicks (`e.isTrusted`) are blocked. Programmatic clicks (e.g., from testing frameworks) still work.
- **Works with start thresholds**: When using a [start threshold](/examples#draggable-start-threshold), clicking without exceeding the threshold works normally, while dragging blocks the subsequent click.
- **Customizable**: Pass a function (`({ draggable, drag }) => boolean`) instead of a boolean to define your own "was this a drag or a click" rule — e.g. suppress only if the pointer actually moved: `({ drag }) => drag.moveEvent.type === 'move'`. See [`preventClickOnEnd`](/draggable#preventclickonend).

**Disabling click prevention:**

If you need clicks to fire after drag (rare), you can disable this behavior:

```ts
new Draggable([pointerSensor], {
  elements: () => [element],
  preventClickOnEnd: false,
});
```

## Text selection during dragging

DragDoll prevents text selection during drag by default via the [`preventTextSelection`](/draggable#preventtextselection) setting (enabled by default). It suppresses native selection (and the iOS long-press callout) **document-wide** for the duration of the drag — and, with the default predicate, for the whole gesture including the pre-commit threshold / long-press window.

Two deliberate design choices:

- **It never clears an existing selection.** A selection the user made before the drag stays intact (clearing unrelated selections is hostile UX). This is a change from older versions, which cleared the selection on drag start.
- **It uses lib-owned, ref-counted styles** on the owner document and actual observable source/drag shadow roots — not inline `user-select` styles. It never reads, clobbers, or has to restore your own styles. This works with iframes by using the dragged element's owner document.

It is best-effort, JS-managed CSS rather than undefeatable prevention: higher-priority styles, a restrictive style CSP, or cross-origin iframe boundaries can still win. See [Shadow DOM](/shadow-dom) for root-specific details.

**Disabling text selection prevention:**

```ts
new Draggable([pointerSensor], {
  elements: () => [element],
  preventTextSelection: false,
});
```

**Driving it yourself.** The same mechanism is exported as the [`lockTextSelection`](/text-selection-lock) / [`resetTextSelectionLock`](/text-selection-lock#resettextselectionlock) utilities, so you can suppress selection from a [custom start predicate](/draggable-helpers#adding-your-own-rules-composing-with-the-default) (or any other code) — useful when a fully custom predicate needs to cover a gesture phase the built-in handling doesn't. See the [`lockTextSelection`](/text-selection-lock) reference for usage and the manual-reset safety valve.

## Dragging on Touch Devices

On touch devices the browser's native scrolling competes with dragging — a drag gesture and a scroll gesture have to be told apart. DragDoll handles this for you out of the box, but you can opt into other strategies depending on your UX.

### Choosing a `touch-action` value

The CSS [`touch-action`](https://developer.mozilla.org/en-US/docs/Web/CSS/touch-action) property on the draggable element controls which native touch gestures the browser keeps handling. Picking the right value is the key decision, and it depends on whether the element should also scroll:

| Value                          | Native pan/zoom on the element                                              | When to use                                                                                                                                                                                                                         |
| ------------------------------ | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `manipulation` _(recommended)_ | Pan + pinch-zoom kept; **double-tap-zoom and the legacy tap delay removed** | Draggables that should also scroll. Pairs with the default long-press predicate, which disambiguates drag from scroll and prevents scrolling itself once a drag starts. This is what the example base styles use.                   |
| `auto`                         | Everything, **including** double-tap-zoom and the tap delay                 | Rarely the best fit for a draggable — `manipulation` is strictly better (same scrolling, no double-tap-zoom, snappier taps). Use only if you specifically need double-tap-zoom on the element.                                      |
| `none`                         | Nothing — all panning and zoom disabled                                     | Dedicated, non-scrolling elements (a drag handle, or small fixed items). Pair it with an **immediate** start (`startPredicate: () => true`): there's no scroll to disambiguate, so the long press would only add a pointless delay. |

Rule of thumb: **keep scrolling on (`manipulation`) and let the long-press default do the disambiguation**; only reach for `none` (plus an immediate start) on elements that should never scroll.

### 1. Long press to drag (default)

By default, the [`startPredicate`](/draggable#startpredicate) ([`createDefaultStartPredicate`](/draggable-helpers#createdefaultstartpredicate)) starts a drag on touch after a short **long press**, while leaving native scrolling available until then — and it prevents scrolling itself during an active drag. So in most cases you don't need to do anything special, and you should **not** set `touch-action: none` (it would block the very scrolling the long press is meant to allow). The example base styles use `touch-action: manipulation`. Reference `createDefaultStartPredicate` explicitly only to tune the `touchStartDelay`:

```ts
startPredicate: createDefaultStartPredicate({ touchStartDelay: 500 });
```

This pattern is familiar from mobile home screens. Keep in mind that users may not always expect a long press to drag an item.

**Caution**: Preventing native scroll _after_ the `touchstart` event is tricky and can be unreliable, especially inside iframes. Test thoroughly across devices and platforms.

### 2. Start drag immediately

If a draggable is dedicated to dragging and should never scroll, set `touch-action: none` on it _and_ start the drag immediately — there's no scroll to disambiguate from, so the long press would just add a pointless delay:

```ts
new Draggable([pointerSensor], {
  elements: () => [element],
  startPredicate: () => true,
});
```

**Downside**: that element no longer scrolls natively on touch. Fine for small/dedicated elements, poor UX for large ones.

### 3. Use a Drag Handle

Add a smaller, explicit drag handle that activates the drag, leaving the larger element free to scroll natively. Put `touch-action: none` on the handle and start the drag immediately (`startPredicate: () => true`); see the [drag handle example](/examples#draggable-drag-handle).

### 4. Use an Edit Mode

A more controlled approach is to disable dragging by default and offer an "edit mode" that users can toggle on or off. When edit mode is activated, instantiate your `Draggable` instances. When it's off, destroy them. This approach avoids conflicts with native scrolling while making user interactions more predictable.

### Other touch gotchas

A few native touch behaviors are the browser's to control, not the library's — DragDoll prevents native scroll _during_ an active drag, but these are best handled with CSS/layout in your app:

- **Pull-to-refresh & scroll chaining.** A downward drag near the top of the page (or a scroll container) can trigger pull-to-refresh or chain the scroll to the parent. Set [`overscroll-behavior`](https://developer.mozilla.org/en-US/docs/Web/CSS/overscroll-behavior) (e.g. `overscroll-behavior: contain` on the scroll container, or `overscroll-behavior-y: none` on the root) to contain it.
- **Edge-swipe back/forward navigation.** On mobile, horizontal drags starting near the screen edge can be hijacked by the browser's back/forward gesture before a drag commits. There's no fully reliable cross-browser fix; for full-screen/app-like UIs, keep draggable content away from the very edges, or — for a dedicated non-scrolling drag surface — use `touch-action: none` (see strategy 2 above).
- **Pinch-zoom on a single draggable.** Two fingers on the _same_ draggable can start a pinch, which the browser may resolve by cancelling the drag. `touch-action: manipulation` keeps pinch-zoom enabled by design; use `touch-action: none` on a dedicated drag surface if you want to suppress it there.

### Dragging two items independently

Give each item its own [`PointerSensor`](/pointer-sensor) and [`Draggable`](/draggable). Each sensor tracks one pointer. Lifting one finger ends only its drag. Keep preview and drop state per drag, for example on [`drag.data`](/draggable-drag#data). Returning several elements from one draggable moves them together under one pointer.

Try dragging two cards with two fingers in the [Core](/examples#dndobserver-basic), [React](/react/examples#dndobserver-basic) or [Solid](/solid/examples#dndobserver-basic) example. These cards are dedicated drag surfaces, so they use `touch-action: none` and start immediately. The surrounding area still allows pinch zoom. On scrollable content the default long press works with separate sensors, though the browser can take over a gesture to scroll or zoom.

The [sortable list](/examples#sortable-list-accessible) accepts one reorder at a time because its rows share a single pending order. This restriction belongs to the example.

## Per-drag custom data

A common pattern with virtualized or list-style UIs is to back many UI items with a single shared [`Draggable`](/draggable) instance (to avoid the per-item hook cost in framework wrappers). To know _which_ item is being dragged at every callback site without crawling the DOM, attach metadata directly to the drag:

- [`drag.data`](/draggable-drag#data) — a `{ [key: string]: any }` bag scoped to the whole drag. A fresh empty object is created at the start of every drag, so there's no leakage between drags.
- [`drag.items[i].data`](/draggable-drag-item#data) — same shape, scoped to a single drag item.

`drag.data` doesn't exist yet inside [`startPredicate`](/draggable#startpredicate) (the drag is constructed _after_ the predicate resolves to `true`). Bridge that gap with a small closure variable, then write the resolved identity onto `drag.data` from [`elements`](/draggable#elements) onwards:

```ts
let pendingItemKey: string | null = null;

const draggable = new Draggable<PointerSensor>([pointerSensor], {
  startPredicate: ({ event }) => {
    const target = event.target;
    if (!(target instanceof Element)) return false;
    const itemEl = target.closest('[data-key]');
    if (!itemEl) return false;
    pendingItemKey = itemEl.getAttribute('data-key');
    return true;
  },
  elements: ({ drag }) => {
    // Write once — every later callback can read it without
    // crawling the DOM or maintaining an external Map.
    drag.data.itemKey = pendingItemKey;
    pendingItemKey = null;
    const state = items.get(drag.data.itemKey as string);
    return state ? [state.element] : null;
  },
  onMove: (drag) => {
    const state = items.get(drag.data.itemKey as string);
    // …
  },
  onEnd: (drag) => {
    const state = items.get(drag.data.itemKey as string);
    // …
  },
});
```

Since there is at most one drag per `Draggable` at a time, the closure variable is safe — no need for per-instance bookkeeping.

## Layout-reactive droppables

By default, [`DndObserver`](/dnd-observer) refreshes droppable rects at drag start, on observed scrolls and when the owning window resizes. For sortable-style UIs where non-dragged items animate to new positions during a drag (to "make space" for the dragged item), the cached rects go stale and collision detection picks the wrong target.

Two primitives handle this:

- [`droppable.updateClientRect()`](/droppable#updateclientrect) — refresh the cached rect for a single droppable by re-running its `computeClientRect`.
- [`dndObserver.detectCollisions()`](/dnd-observer#detectcollisions) — queue a fresh collision pass. Detection is scheduled to the next ticker `read` phase, so any layout effects that ran before this call land in time.

Call them together from a layout effect after a layout change commits:

```ts
useLayoutEffect(() => {
  // For each item that moved during this layout pass:
  for (const droppable of changedDroppables) droppable.updateClientRect();

  // Force collision detection to re-run against the fresh rects.
  // Without this, collisions only update on the next move/scroll
  // event — items can flicker for one frame.
  dndObserver.detectCollisions();
}, [layoutVersion]);
```

If you have a small number of droppables and don't want to track which ones moved, [`dndObserver.updateDroppableClientRects()`](/dnd-observer#updatedroppableclientrects) refreshes them all in one call.
