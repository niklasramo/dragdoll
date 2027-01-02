[Draggable](/draggable) →

# Draggable Helpers

A collection of official helper functions for creating custom draggable logic.

## `createDefaultStartPredicate`

This helper creates a custom version of [`defaultStartPredicate`](#defaultstartpredicate), the built-in [`startPredicate`](/draggable#startpredicate). It classifies presses from [`PointerSensor`](/pointer-sensor) using the first exposed element in the event path.

Behavior:

- **Touch** → starts the drag after a long press, whose duration is configurable via `touchStartDelay`. If scrolling is detected before the long press finishes, the drag does not start. For the duration of the gesture it suppresses the native `contextmenu` (long-press menu) and — unless `preventTextSelection` is `false` — the native long-press text selection / iOS callout (which would otherwise hijack the pointer and cancel the drag).
- **Mouse / pen on a natively click-activated element** (`a[href]`, `area[href]`, `button`, `summary`, `label`, and submit, reset, button, image, checkbox, radio, color or file inputs) → requires a small movement (`distanceThreshold`, default `5px`) before starting, so plain clicks still fire.
- **Any pointer on a natively pointerdown-activated element** (text inputs, `select`, `textarea`, `[contenteditable]`, range inputs, media controls) → never starts a drag, so the native interaction keeps working.
- **Mouse / pen on any other element** → starts immediately by default.
- **Non-pointer sensors** such as [`KeyboardSensor`](/keyboard-sensor) start immediately, including on a focused button.

For **any** pointer gesture (touch long-press, mouse/pen threshold or immediate), the predicate suppresses two native behaviors for the gesture's duration (restored when the gesture ends):

- The **`contextmenu`** — the touch long-press menu (before commit) and the right-click menu during an active mouse/pen drag, so neither interrupts a drag.
- Native **text selection** — unless [`preventTextSelection`](/draggable#preventtextselection) is `false`. This is preventive and document-wide (a ref-counted `user-select: none` lock that never clears an existing selection), so a press-drag never leaves a text-selection flash, and on touch it stops the long-press selection gesture from hijacking the pointer and cancelling the drag. See [`lockTextSelection`](/text-selection-lock) to drive the same mechanism from a custom predicate.

(All of this is scoped to the gesture's own document/window, so it also works inside iframes. The sensor-level [`preventContextMenu`](/pointer-sensor#preventcontextmenu) option is therefore unnecessary with this predicate.)

This predicate pairs with [`startOffsetModifier`](/draggable-start-offset-modifier), which is **on by default**, so the dragged element stays glued to the pointer even when the drag starts after a movement threshold or long press.

Moving a different finger by itself does not cancel a pending long press or cause DragDoll to prevent that finger's movement. The browser can still cancel a gesture to handle native scrolling or zooming.

> [!DANGER]
> The touch long-press behavior is experimental. Preventing native scroll on touch devices _after_ the touchstart event is finicky and doesn't always work reliably, especially within iframes. Consider it a best effort — use with caution and test thoroughly.

> [!WARNING]
> Do **not** set `touch-action: none` on the draggable element when relying on the touch long-press — it would disable the native scroll the long-press is supposed to allow. Use `touch-action: manipulation` so the browser handles scroll/zoom natively until the predicate's internal `touchmove` handler takes over after the delay. See [Choosing a `touch-action` value](/tips-and-tricks#choosing-a-touch-action-value) for when each value (`manipulation` / `auto` / `none`) is appropriate.

### Examples

Since this is the default, you only need to reference it explicitly when you want to customize the timings:

```ts
import { Draggable } from 'dragdoll/draggable';
import { PointerSensor } from 'dragdoll/sensors/pointer';
import { createDefaultStartPredicate } from 'dragdoll/draggable/helpers/create-default-start-predicate';

const element = document.querySelector('.draggable') as HTMLElement;
const pointerSensor = new PointerSensor(element);

const draggable = new Draggable([pointerSensor], {
  elements: () => [element],
  startPredicate: createDefaultStartPredicate({
    // Long-press duration (ms) before a touch drag starts. Default 250.
    touchStartDelay: 500,
    // Require 5 px of movement for every eligible mouse or pen press.
    distanceThreshold: 5,
  }),
});
```

### Syntax

```ts
function createDefaultStartPredicate(options?: {
  touchStartDelay?: number;
  distanceThreshold?: number;
}): <S extends Sensor>(
  data: Parameters<Draggable<S>['settings']['startPredicate']>[0],
) => boolean | undefined;

function createDefaultStartPredicate<S extends Sensor>(options?: {
  touchStartDelay?: number;
  distanceThreshold?:
    number | ((data: Parameters<Draggable<S>['settings']['startPredicate']>[0]) => number);
}): Draggable<S>['settings']['startPredicate'];
```

With a numeric threshold or no options, one predicate works across different sensor types. If your threshold callback reads pointer-specific fields, pass `createDefaultStartPredicate<PointerSensor>(...)` or create the predicate inline in a pointer draggable's settings.

### Parameters

1. **options**
   - An optional configuration object with the following properties:
     - **`touchStartDelay`**
       - The amount of time in milliseconds to wait before starting the drag after the user has touched the pointer sensor element (touch events only). The delay lets users scroll normally if they don't intend to drag, starting the drag only after a long press — a common mobile pattern.
       - Default is `250`. A value of `0` waits for the first cancelable touch move, so a stationary tap still works.
     - **`distanceThreshold`**
       - The movement distance in pixels required to start an eligible mouse or pen drag. An explicit value also applies to plain elements. Can be a number, or a function receiving the predicate data and returning a number.
       - Default behavior returns `5` for click-activated targets and `0` otherwise.

### Returns

A start predicate function that can be provided to the [`startPredicate`](/draggable#startpredicate) option of the [`Draggable`](/draggable) constructor. Per-gesture state lives on the sensor's [`predicateData`](/draggable#startpredicate) scratch object (managed by the `Draggable`), so the returned predicate is stateless and safe to share across instances.

## `defaultStartPredicate`

A ready-made instance of `createDefaultStartPredicate()` with the default options. This is the value `Draggable` uses when no `startPredicate` is supplied — exported so you can compose or wrap it.

## Adding your own rules (composing with the default)

A common need is to keep the default behavior (touch long-press, mouse/pen threshold, leaving native interactive elements alone) but add an extra rule — e.g. "don't start while this item is animating". You do that by wrapping the default predicate in your own `startPredicate` and calling it.

First, the one thing you must understand about how it behaves inside a custom predicate:

> [!IMPORTANT]
> **The default predicate is stateful per gesture, and it must be entered from the gesture's _start_ event.** On the `start` event it classifies the press target (caching the threshold) and, for touch, records the start time and sets up the long-press timer + `touchmove`/`contextmenu` listeners (stored on the sensor's [`predicateData`](/draggable#startpredicate) scratch). On later `move` events it just reads that cached state.
>
> The `Draggable` always calls your `startPredicate` on the `start` event, every `move` while pending, and any explicit pending recheck (including the default touch long-press timer) — so as long as you call the default predicate **consistently from the start of the gesture onward**, it works. The thing to avoid is feeding it a `move` first: if it is never called on `start` but is called on a later `move`, the touch branch stays pending forever (nothing was set up) and the mouse branch sees no cached threshold (starts immediately).

### Blocking rules → short-circuit (recommended)

To **prevent** a drag under some condition, check your condition first and **return `false` to reject**; otherwise defer to the default:

```ts
const defaultPredicate = createDefaultStartPredicate();

const draggable = new Draggable([pointerSensor], {
  elements: () => [element],
  startPredicate: (data) =>
    element.classList.contains('animating') ? false : defaultPredicate(data),
});
```

Why this is the right shape for blocking:

- When you block **at the start**, the default predicate is **never called**, so it never sets up the touch long-press timer/listeners for a gesture you're going to reject — no wasted work.
- Returning `false` **rejects** the gesture, so the `Draggable` won't call your predicate again until the gesture restarts. That means whenever you _do_ defer to the default, you defer from the start onward — satisfying the contract above.
- If your condition flips to "blocked" on a **later** move (after you deferred on the start), returning `false` makes the `Draggable` reset the scratch and fire the default's `onReset`, cleaning up the listeners/timer it had set up.

### Refine / delay rules → call it every time

If instead you want to keep the default's decision flowing but _refine_ it (e.g. add an extra gate that further delays the start, while still intending to drag), call the default on **every** event so its state machine stays fed, and adjust the return value:

```ts
const defaultPredicate = createDefaultStartPredicate();

startPredicate: (data) => {
  const result = defaultPredicate(data); // always called → always set up from the start
  // Only allow the start the default proposes once our own gate is also open.
  if (result === true && !myExtraConditionMet()) return undefined; // keep pending
  return result;
};
```

Note the trade-off: because the default is always called, on a touch `start` it will set up the long-press timer/listeners even if you ultimately keep the gesture pending or block it. That's fine when you intend to drag (you want it set up); for pure "prevent the drag" rules, prefer the short-circuit form above so you don't set up machinery you'll immediately tear down.

When the default touch long-press delay elapses, it re-enters the configured `startPredicate`; it does not bypass your wrapper. If your wrapper returns `undefined`, the gesture stays pending until a later move or an explicit [`evaluateStartPredicate`](/draggable#evaluatestartpredicate) call lets it resolve.

### Anti-pattern

Do **not** return `undefined` to "skip" the default on the start and then call it on a later move:

```ts
// ❌ Broken: the default is first entered on a move, never the start.
startPredicate: (data) => (notReadyYet() ? undefined : defaultPredicate(data));
```

If `notReadyYet()` is true on the `start` event, the default never sees the start, and when it's finally called on a `move` the touch long-press never engages and the mouse threshold is lost. Use the short-circuit (reject with `false`) or always-call forms instead.

> [!TIP]
> The default predicate keeps all per-gesture state on the sensor's `predicateData` (managed by the `Draggable`), so it's stateless across gestures and across sensors — define one instance (e.g. at module scope) and reuse it for every draggable.
