# PointerSensor

PointerSensor listens to pointer events, touch events and mouse events and normalizes them into unified drag events.

## Example

```ts
import { PointerSensor } from 'dragdoll/sensors/pointer';
import { Draggable } from 'dragdoll/draggable';

const dragElement = document.querySelector<HTMLElement>('.dragElement')!;
const pointerSensor = new PointerSensor(dragElement);

// Listen to events.
pointerSensor.on('start', (e) => console.log('drag started', e));
pointerSensor.on('move', (e) => console.log('drag move', e));
pointerSensor.on('end', (e) => console.log('drag ended', e));
pointerSensor.on('cancel', (e) => console.log('drag canceled', e));

// Use the sensor to move an element.
const draggable = new Draggable([pointerSensor], {
  elements: () => [dragElement],
});
```

## Class

```ts
declare class PointerSensor<E extends PointerSensorEvents = PointerSensorEvents> {
  constructor(element: Element | Window, options?: Partial<PointerSensorSettings>);
}
```

The PointerSensor class is a generic that implements the [`Sensor`](/sensor) interface.

### Type Variables

1. **E**
   - The type of the events that the sensor will emit.
   - Default: [`PointerSensorEvents`](#pointersensorevents).

### Constructor Parameters

1. **element**
   - The element or window that receives the initial press. For touch input, use the handle or a common ancestor of the draggable elements. On iPhone Safari, a page with only a window listener can miss the first press. Once the press starts, the sensor tracks movement and release on the window.
2. **options**
   - An optional [`PointerSensorSettings`](#pointersensorsettings) object, which you can also change later via [`updateSettings`](#updatesettings) method.
   - You only need to provide the options you want to change, the rest will be left as default.
   - Default: `{}`.

## Settings

The settings object follows the [`PointerSensorSettings`](#pointersensorsettings) interface. You can pass the settings object to the constructor or update them later via [`updateSettings`](#updatesettings) method.

### listenerOptions

```ts
type listenerOptions = {
  capture?: boolean;
  passive?: boolean;
};
```

This object will be propagated to the source event listeners' [`options`](https://developer.mozilla.org/en-US/Web/API/EventTarget/addEventListener). You can use it to define whether the source event listeners should be passive and/or use capture.

Default: `{ capture: true, passive: true }`

### sourceEvents

```ts
type sourceEvents = 'pointer' | 'touch' | 'mouse' | 'auto';
```

Define which type of events will be listened to and used as source events:

- `"pointer"` -> [`PointerEvents`](https://developer.mozilla.org/en-US/Web/API/PointerEvent)
- `"touch"` -> [`TouchEvents`](https://developer.mozilla.org/en-US/Web/API/TouchEvent)
- `"mouse"` -> [`MouseEvents`](https://developer.mozilla.org/en-US/Web/API/MouseEvent)
- `"auto"` -> Detect the best choice automatically (pointer > touch > mouse) based on what browser supports.

Default: `"auto"`

### startPredicate

```ts
type startPredicate = (e: PointerEvent | TouchEvent | MouseEvent) => boolean;
```

This function is called when drag process is starting up with the initial event as the argument. You can use it to define whether the drag process should be allowed to start (return `true`) or not (return `false`).

Default: `(e) => ('button' in e && e.button > 0 ? false : true)`

### cancelOnVisibilityChange

```ts
type cancelOnVisibilityChange = boolean;
```

Cancel the drag when the sensor’s document fires `visibilitychange`, for example when switching tabs.

Default: `true`

### cancelOnEscape

```ts
type cancelOnEscape = boolean;
```

Cancel the drag when the Escape key is pressed.

Default: `true`

### cancelOnResize

```ts
type cancelOnResize = boolean;
```

Cancel the drag when the window is resized. A resize during a drag (orientation change, window resize, virtual keyboard, etc.) invalidates the cached layout the drag relies on, so cancelling is the safe default. The listener is only active while a drag is in progress. Note that during an active drag native scrolling is already suppressed, so the mobile URL-bar show/hide (a common `resize` source) does not normally fire mid-drag.

Default: `true`

### preventNativeDrag

```ts
type preventNativeDrag = boolean;
```

Prevent the browser's native HTML5 drag behavior (e.g. for images and links) by calling `preventDefault()` on the window's `dragstart` event when a pointer interaction starts. This lets you avoid setting `draggable="false"` on individual elements.

Default: `true`

### preventContextMenu

```ts
type preventContextMenu = boolean;
```

Prevent the browser's context menu (right-click menu) from appearing during an active drag by calling `preventDefault()` on the window's `contextmenu` event. Useful to avoid jarring UX when the user right-clicks (mouse/pen) while dragging.

> [!NOTE]
> This is a low-level, sensor-scoped option (a `PointerSensor` may also be used purely for observing, so it defaults off). If you use the default [`startPredicate`](/draggable#startpredicate) ([`createDefaultStartPredicate`](/draggable-helpers#createdefaultstartpredicate)) you don't need it: that predicate already suppresses the `contextmenu` for the whole pointer gesture — the touch long-press menu (before commit) **and** the right-click menu during an active mouse/pen drag. Reach for this option only with a custom predicate, or to suppress the menu independently of any `Draggable`.

Default: `false`

## Properties

### element

```ts
type element = Element | Window;
```

The observed element or window. Read-only.

### drag

```ts
type drag = PointerSensorDragData | null;
```

Current drag data or `null` when drag is inactive. The drag data follows the
[`PointerSensorDragData`](#pointersensordragdata) interface. Read-only.

`deltaX`/`deltaY` represent the difference between the previous and current
position, not the start and current position.

### isDestroyed

```ts
type isDestroyed = boolean;
```

Is sensor destroyed or not? Read-only.

## Methods

### on

```ts
type on<T extends keyof E> = (
  type: T,
  listener: (e: E[T]) => void,
  listenerId?: SensorEventListenerId,
) => SensorEventListenerId;
```

Adds a listener to a sensor event. Returns a [listener id](/sensor#sensoreventlistenerid), which can be used to remove this specific listener. By default this will always be a symbol unless manually provided.

Please check the [Events](#events) section for more information about the events and their payloads.

**Example**

```ts
pointerSensor.on('start', (e) => {
  console.log('start', e);
});
```

### off

```ts
type off<T extends keyof E> = (type: T, listenerId: SensorEventListenerId) => void;
```

Removes a listener (based on [listener id](/sensor#sensoreventlistenerid)) from a sensor event.

**Example**

```ts
const id = pointerSensor.on('start', (e) => console.log('start', e));
pointerSensor.off('start', id);
```

### updateElement

```ts
type updateElement = (element: Element | Window) => void;
```

Moves the press listener to another element or window. Changing targets within the same window keeps an active gesture. Changing windows cancels it and moves the document listeners to the new window’s document.

### updateSettings

```ts
type updateSettings = (options: Partial<PointerSensorSettings>) => void;
```

Pass only the [settings](#settings) to change. Changing the effective `sourceEvents` or listener options cancels an active gesture and rebinds the press listener. If you supply `listenerOptions`, omitted fields in that object default to `true`.

**Example**

```ts
pointerSensor.updateSettings({
  startPredicate: () => Math.random() > 0.5,
});
```

### cancel

```ts
type cancel = () => void;
```

Forcibly cancel the sensor's current drag process. The purpose of this method is to have a manual way of aborting the drag procedure at all times.

**Example**

```ts
pointerSensor.cancel();
```

### preventClickOnEnd

```ts
type preventClickOnEnd = () => void;
```

Cancels the next trusted click that reaches the sensor element and stops its propagation. This is useful for blocking clicks after a drag ends to avoid triggering click handlers on draggable elements (e.g., links, buttons).

The blocker automatically removes itself after blocking a click or when a new pointer interaction starts on this sensor.

**Features:**

- Only blocks native browser-generated clicks (`e.isTrusted`). Programmatic clicks (e.g., `element.click()`) are not blocked.
- Uses both `preventDefault()` and `stopPropagation()` in the capture phase.
- Self-cleaning: no arbitrary timeouts needed.

> [!NOTE]
> This method is typically called automatically by [`Draggable`](/draggable) when the [`preventClickOnEnd`](/draggable#preventclickonend) setting is enabled (which is the default). You usually don't need to call this manually unless you're using PointerSensor without Draggable.

**Example**

```ts
// Manual usage (rare - usually handled by Draggable)
pointerSensor.on('end', () => {
  pointerSensor.preventClickOnEnd();
});
```

### destroy

```ts
type destroy = () => void;
```

Destroy the sensor. Disposes all allocated memory and removes all bound event listeners.

**Example**

```ts
pointerSensor.destroy();
```

## Events

> [!NOTE]
> Sensors can reuse event objects and update them in place. Treat each event as read-only and copy any values you need after the callback returns.

### start

Emitted when the sensor starts dragging.

Payload follows the [`PointerSensorStartEvent`](#pointersensorstartevent) interface.

### move

Emitted when the sensor is moved during the drag.

Payload follows the [`PointerSensorMoveEvent`](#pointersensormoveevent) interface.

### cancel

Emitted when the drag is canceled.

Payload follows the [`PointerSensorCancelEvent`](#pointersensorcancelevent) interface.

### end

Emitted when the drag ends without being canceled.

Payload follows the [`PointerSensorEndEvent`](#pointersensorendevent) interface.

### destroy

Emitted when the sensor is destroyed.

Payload follows the [`PointerSensorDestroyEvent`](#pointersensordestroyevent) interface.

## Exports

Here's a list of additional exports that are available in the `dragdoll/sensors/pointer` package.

### PointerSensorDefaultSettings

```ts
import { PointerSensorDefaultSettings } from 'dragdoll/sensors/pointer';
```

```ts
declare const PointerSensorDefaultSettings: PointerSensorSettings;
```

## Types

### PointerSensorDragData

```ts
import type { PointerSensorDragData } from 'dragdoll/sensors/pointer';
```

```ts
type PointerSensorDragData = {
  readonly pointerId: number;
  readonly pointerType: 'mouse' | 'pen' | 'touch';
  readonly startX: number;
  readonly startY: number;
  readonly x: number;
  readonly y: number;
  readonly deltaX: number;
  readonly deltaY: number;
};
```

### PointerSensorSettings

```ts
import type { PointerSensorSettings } from 'dragdoll/sensors/pointer';
```

```ts
interface PointerSensorSettings {
  listenerOptions: { capture?: boolean; passive?: boolean };
  sourceEvents: 'pointer' | 'touch' | 'mouse' | 'auto';
  startPredicate: (e: PointerEvent | TouchEvent | MouseEvent) => boolean;
  cancelOnVisibilityChange?: boolean;
  cancelOnEscape?: boolean;
  cancelOnResize?: boolean;
  preventNativeDrag?: boolean;
  preventContextMenu?: boolean;
}
```

### PointerSensorStartEvent

```ts
import type { PointerSensorStartEvent } from 'dragdoll/sensors/pointer';
```

```ts
interface PointerSensorStartEvent {
  type: 'start';
  startX: number;
  startY: number;
  x: number;
  y: number;
  deltaX: number;
  deltaY: number;
  pointerId: number;
  pointerType: 'mouse' | 'pen' | 'touch';
  srcEvent: PointerEvent | TouchEvent | MouseEvent;
  target: EventTarget | null;
}
```

### PointerSensorMoveEvent

```ts
import type { PointerSensorMoveEvent } from 'dragdoll/sensors/pointer';
```

```ts
interface PointerSensorMoveEvent {
  type: 'move';
  startX: number;
  startY: number;
  x: number;
  y: number;
  deltaX: number;
  deltaY: number;
  pointerId: number;
  pointerType: 'mouse' | 'pen' | 'touch';
  srcEvent: PointerEvent | TouchEvent | MouseEvent;
  target: EventTarget | null;
}
```

### PointerSensorCancelEvent

```ts
import type { PointerSensorCancelEvent } from 'dragdoll/sensors/pointer';
```

```ts
interface PointerSensorCancelEvent {
  type: 'cancel';
  startX: number;
  startY: number;
  x: number;
  y: number;
  deltaX: number;
  deltaY: number;
  pointerId: number;
  pointerType: 'mouse' | 'pen' | 'touch';
  srcEvent: PointerEvent | TouchEvent | MouseEvent | null;
  target: EventTarget | null;
}
```

### PointerSensorEndEvent

```ts
import type { PointerSensorEndEvent } from 'dragdoll/sensors/pointer';
```

```ts
interface PointerSensorEndEvent {
  type: 'end';
  startX: number;
  startY: number;
  x: number;
  y: number;
  deltaX: number;
  deltaY: number;
  pointerId: number;
  pointerType: 'mouse' | 'pen' | 'touch';
  srcEvent: PointerEvent | TouchEvent | MouseEvent | null;
  target: EventTarget | null;
}
```

### PointerSensorDestroyEvent

```ts
import type { PointerSensorDestroyEvent } from 'dragdoll/sensors/pointer';
```

```ts
interface PointerSensorDestroyEvent {
  type: 'destroy';
}
```

### PointerSensorEvents

```ts
import type { PointerSensorEvents } from 'dragdoll/sensors/pointer';
```

```ts
interface PointerSensorEvents {
  start: PointerSensorStartEvent;
  move: PointerSensorMoveEvent;
  cancel: PointerSensorCancelEvent;
  end: PointerSensorEndEvent;
  destroy: PointerSensorDestroyEvent;
}
```
