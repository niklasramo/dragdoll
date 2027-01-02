[Draggable Plugins](/draggable-plugins) →

# AutoScroll Plugin

Adds autoscrolling superpowers to a Draggable instance.

## Example

```ts
import { Draggable } from 'dragdoll/draggable';
import { PointerSensor } from 'dragdoll/sensors/pointer';
import { KeyboardSensor } from 'dragdoll/sensors/keyboard';
import { autoScrollPlugin } from 'dragdoll/draggable/plugins/auto-scroll';

const element = document.querySelector('.draggable') as HTMLElement;
const pointerSensor = new PointerSensor(element);
const keyboardSensor = new KeyboardSensor(element);
const draggable = new Draggable([pointerSensor, keyboardSensor], {
  elements: () => [element],
}).use(
  autoScrollPlugin({
    targets: [
      {
        // Autoscroll the window.
        element: window,
        // Vertically only.
        axis: 'y',
        // When the dragged element's edge is 100 pixels (or less) from the
        // window's edge.
        threshold: 100,
      },
    ],
  }),
);

// Update settings later if needed.
draggable.plugins.autoscroll.updateSettings({
  targets: [
    {
      element: window,
      axis: 'x',
      threshold: 200,
    },
  ],
});
```

## Syntax

```ts
function autoScrollPlugin<S extends Sensor, P extends DraggablePluginMap>(
  options?: DraggableAutoScrollOptions<S>,
): (draggable: Draggable<S, P>) => Draggable<S, P> & {
  plugins: {
    autoscroll: DraggableAutoScroll<S>;
  };
};
```

The `autoScrollPlugin` function is a plugin factory that creates a plugin for a [`Draggable`](/draggable) instance. It returns a function that can be used to register the plugin to a [`Draggable`](/draggable) instance.

## Usage

Using the AutoScroll plugin is very simple:

1. Import and invoke the plugin with the [`options`](#settings) you wish.
2. Provide the return value to [`Draggable`](/draggable) instance's [`use`](/draggable#use) method.
3. The plugin will get registered to [`Draggable`](/draggable) instance as `"autoscroll"` (accessible via `draggable.plugins.autoscroll`).

```ts
import { autoScrollPlugin, Draggable, PointerSensor } from 'dragdoll';

const card = document.querySelector<HTMLElement>('.card')!;
const draggable = new Draggable([new PointerSensor(card)], {
  elements: () => [card],
}).use(autoScrollPlugin({ targets: [{ element: window }] }));
```

You can read and update the plugin's settings anytime you want.

```ts
// Read current speed setting.
const currentSpeed = draggable.plugins.autoscroll.settings.speed;

// Update current speed setting.
draggable.plugins.autoscroll.updateSettings({
  speed: 1000,
});
```

## Settings

### targets

```ts
type targets = AutoScrollItemTarget[] | ((draggable: Draggable) => AutoScrollItemTarget[]);

type AutoScrollItemTarget = {
  element: Window | Element;
  axis?: 'x' | 'y' | 'xy';
  priority?: number;
  threshold?: number;
  padding?: {
    left?: number;
    right?: number;
    top?: number;
    bottom?: number;
  };
  scrollPadding?: {
    left?: number;
    right?: number;
    top?: number;
    bottom?: number;
  };
};
```

Define the autoscroll targets that should be scrolled during drag. This can either be an array of autoscroll targets or a getter function that returns an array of autoscroll targets. If there are no targets defined there will be no autoscrolling happening.

**Autoscroll target:**

- **`element`**:
  - The DOM element (or window) to autoscroll.
  - Required.
- **`axis`**
  - The axis or axes to autoscroll. Use `"x"` to autoscroll horizontally, `"y"` to autoscroll vertically or `"xy"` to autoscroll both horizontally and vertically.
  - Default: `"xy"`.
- **`priority`**
  - A dragged item can only scroll one element horizontally and one element vertically simultaneously. This is an artificial limit to fend off unnecessary complexity, and to avoid awkward situations. In the case where the dragged item overlaps multiple scrollable elements simultaneously and exceeds their scroll thresholds we pick the one that the dragged item overlaps most. However, that's not always the best choice. This is where priority comes in. Here you can manually control which element to prefer over another in these scenarios. The element with highest priority always wins the fight, in matches with equal priority we determine the winner by the amount of overlap.
  - Default: `0`.
- **`threshold`**
  - Defines the distance (in pixels) from the edge of the target element when autoscrolling should start. If this value is `0` the scrolling will start when the dragged element reaches the target element's edge. Do note that the target element's edge is adjusted dynamically for the calculations in some scenarios, so this value is not always used as an absolute measure.
  - Default: `50`.
- **`padding`**
  - By default the dragged element needs to overlap the target element for autoscrolling to start/continue. However, sometimes you might want to start/continue autoscrolling even if the dragged element is outside the target element, and this option allows you to do just that. Here you can define additional **virtual** padding for the target element, which is added to the element's dimensions when considering if it overlaps the dragged element or not. One practical use case for this is when you want to scroll the window, you most likely want to have infinite (use `Infinity` as padding value) padding on all sides for the window element.
  - Negative padding is not allowed.
  - Default: `{ left: 0, right: 0, top: 0, bottom: 0 }`.
- **`scrollPadding`**
  - This works identically to the `padding` option, but is only used while the element is being auto-scrolled. If you don't define this then `padding` option's value will be used for both the start and scroll scenarios. You might want to use this in scenarios where you want to extend the auto-scrolled element's activation area after it has started auto-scrolling.
  - Negative padding is not allowed.
  - Default: `{ left: 0, right: 0, top: 0, bottom: 0 }`.

Default is `[]`.

### inertAreaSize

```ts
type inertAreaSize = number;
```

Defines the size of the minimum area in the center of the target element that will be guaranteed not trigger autoscrolling regardless of autoscroll target's threshold size and the dragged item's size. This value is a percentage of the target element's size (width and/or height depending on the scroll axes), and should be something between `0` and `1`. For example, if you set this to `0.5` the inert area would be 50% of the scrollable element's width and/or height.

The main reason an inert area is needed in first place is to balance the autoscrolling UX when having different sized target elements, and especially really small ones. Without this there would be a good chance that the smaller target elements would not have a neutral zone at all and would always autoscroll to some direction. However, if you completely want to disable this feature just set the value to `0`.

Default is `0.2`.

### speed

```ts
type speed = number | SpeedCallback;

type SpeedCallback = (scrollElement: Window | Element, scrollData: ScrollData) => number;

type ScrollData = {
  direction: 'none' | 'left' | 'right' | 'up' | 'down';
  threshold: number;
  distance: number;
  value: number;
  maxValue: number;
  duration: number;
  speed: number;
  deltaTime: number;
  isEnding: boolean;
};
```

Defines the scrolling speed in pixels per second. You can provide either static speed with a number or dynamic speed with a function. The function is called before every autoscroll operation and should return the speed (as pixels per second) for the next autoscroll operation. The function receives the following arguments:

- **`scrollElement`**
  - The scrolled element or window.
- **`scrollData`**
  - Additional data about the current state of the autoscroll process.
  - **`direction`**
    - The direction of the scroll.
  - **`threshold`**
    - The current threshold in pixels.
  - **`distance`**
    - The dragged element's current distance from the edge of the target element.
  - **`value`**
    - The current scroll position in pixels. On the horizontal axis, this runs from 0 at the left edge to `maxValue` at the right edge, including in right-to-left layouts. The directions `left` and `right` always refer to physical edges.
  - **`maxValue`**
    - The target element's maximum scroll value on the scrolled axis.
  - **`duration`**
    - How long (in ms) this specific autoscroll operation has lasted so far.
  - **`speed`**
    - The current speed as pixels per second.
  - **`deltaTime`**
    - Current frame's delta time (in ms).
  - **`isEnding`**
    - Is the autoscroll process ending? When this is `true` it means that the associated drag element does not satisfy the threshold anymore. You should now start decreasing the speed towards `0` to allow the item to come to rest smoothly.

The default `autoScrollSmoothSpeed()` callback scales the target speed with distance from the edge. Its arguments are maximum speed in pixels per second (500), time to accelerate from rest to maximum speed in seconds (0.5), and time to decelerate back to rest in seconds (0.25).

```ts
import { autoScrollPlugin, autoScrollSmoothSpeed } from 'dragdoll';

const scrollWindow = autoScrollPlugin({
  targets: [{ element: window }],
  speed: autoScrollSmoothSpeed(800, 0.4, 0.2),
  smoothStop: true,
});
```

AutoScroll applies each step immediately, including on targets with CSS `scroll-behavior: smooth`. Use the speed function and `smoothStop` to control acceleration and deceleration.

### smoothStop

```ts
type smoothStop = boolean;
```

When a dragged element is moved out of the threshold area the autoscroll process is set to ending state. However, it's up to you to decide if the actual scrolling motion is stopped gradually or instantly. By default, when this is `false`, scrolling will stop immediately. If you set this to `true` scrolling will continue until speed drops to `0`. When this option is enabled you must handle decelerating the speed to `0` manually within speed function, so do not enable this option if you use a static speed value. The default speed function handles the deceleration automatically.

Default is `false`.

### getPosition

```ts
type getPosition = (draggable: Draggable<S>) => { x: number; y: number };
```

The callback can return a plain point or a `DOMPoint`. It supplies the relative position of the dragged element. Relative here means that the position does not have to be any actual position of the dragged element, just a position that reflects the element's movement during the drag. The returned coordinates are used only for detecting the element's current movement direction and nothing else.

By default, the plugin reads [the first item's position](/draggable-drag-item#position). If the drag has no items, it uses the sensor event's `x` and `y` coordinates. Before the first move these are the start coordinates.

### getClientRect

```ts
type getClientRect = (draggable: Draggable<S>) => {
  x: number;
  y: number;
  width: number;
  height: number;
};
```

Return a plain rectangle or a `DOMRect` in viewport coordinates. AutoScroll queries it repeatedly while dragging. Prefer cached geometry so the callback can avoid measuring layout on every call.

The default calls [`draggable.getClientRect()`](/draggable#getclientrect), which respects a custom [`computeClientRect`](/draggable#computeclientrect). Normally this is the first item's cached rectangle. If the result is `null`, the plugin centers a 50 × 50 px rectangle on the sensor event's `x` and `y` coordinates.

Note that the DraggableDragItem has an [`updateSize`](/draggable-drag-item#updatesize) method which you can use to update the cached client rect data if the dragged element's size changes during the drag.

### onStart

```ts
type onStart =
  | ((
      scrollElement: Window | Element,
      scrollDirection: 'none' | 'left' | 'right' | 'up' | 'down',
    ) => void)
  | null;
```

A callback that will be called when an [autoscroll target](#targets) starts autoscrolling.

Default is `null`.

### onStop

```ts
type onStop =
  | ((
      scrollElement: Window | Element,
      scrollDirection: 'none' | 'left' | 'right' | 'up' | 'down',
    ) => void)
  | null;
```

A callback that will be called when an [autoscroll target](#targets) stops autoscrolling.

Default is `null`.

## Shared and standalone scrolling

The plugin registers an `AutoScrollItem` with the shared `autoScroll` instance on drag start and removes it on drag end. Use `autoScroll.updateSettings({ overlapCheckInterval: 100 })` to change the interval for checking new overlaps across all users of that instance. The default is 150 ms. Active scrolling still advances on ticker frames.

For independent control, create `new AutoScroll(options)`. Pass an item with current `position`, `clientRect`, `targets` and scrolling settings to `addItem(item)`. Use `isItemScrolling(item)`, `isItemScrollingX(item)` or `isItemScrollingY(item)` to check activity. Pass the same object to `removeItem(item)`. This cancels any pending scroll for that item, even between the read and write phases. Another item can keep scrolling the same target on the other axis. Call `destroy()` on your own instance when finished. `isDestroyed()` reports whether it has been destroyed.

`AutoScrollOptions` is a partial `AutoScrollSettings`. The module also exports numeric direction constants (`AUTO_SCROLL_AXIS`, `AUTO_SCROLL_AXIS_DIRECTION` and `AUTO_SCROLL_DIRECTION`). The plugin’s target and callback options use strings. `AutoScrollItemEffectCallback` is a type alias for `() => void`.

## Exports

### DraggableAutoScroll

The plugin registers under the name `autoscroll`. Read its `version` and `settings` on `draggable.plugins.autoscroll`. Pass a partial settings object to `updateSettings` to change individual values while retaining the rest.

```ts
import { DraggableAutoScroll } from 'dragdoll/draggable/plugins/auto-scroll';
```

```ts
declare class DraggableAutoScroll<S extends Sensor = Sensor> {
  constructor(draggable: Draggable<S>, options?: DraggableAutoScrollOptions<S>);
}
```

## Types

### DraggableAutoScrollSettings

```ts
import type { DraggableAutoScrollSettings } from 'dragdoll/draggable/plugins/auto-scroll';
```

```ts
interface DraggableAutoScrollSettings<S extends Sensor> {
  targets: AutoScrollItemTarget[] | ((draggable: Draggable<S>) => AutoScrollItemTarget[]);
  inertAreaSize: number;
  speed: number | AutoScrollItemSpeedCallback;
  smoothStop: boolean;
  getPosition: ((draggable: Draggable<S>) => { x: number; y: number }) | null;
  getClientRect:
    ((draggable: Draggable<S>) => { x: number; y: number; width: number; height: number }) | null;
  onStart: AutoScrollItemEventCallback | null;
  onStop: AutoScrollItemEventCallback | null;
}
```

### DraggableAutoScrollOptions

```ts
import type { DraggableAutoScrollOptions } from 'dragdoll/draggable/plugins/auto-scroll';
```

```ts
type DraggableAutoScrollOptions<S extends Sensor> = Partial<DraggableAutoScrollSettings<S>>;
```
