# useDraggable

Creates and maintains a [`Draggable`](/draggable) instance using Solid's lifecycle. The hook keeps the instance synchronized with sensors, options, and the current [`DndObserver`](/dnd-observer) context.

## Usage

```tsx
/** @jsxImportSource solid-js */
import { render } from 'solid-js/web';
import {
  useDraggable,
  useDraggableDrag,
  useKeyboardMotionSensor,
  usePointerSensor,
} from 'dragdoll-solid';

function Card() {
  let element: HTMLDivElement | null = null;
  const [pointerSensor, setPointerSensorRef] = usePointerSensor();
  const [keyboardSensor, setKeyboardSensorRef] = useKeyboardMotionSensor();

  const draggable = useDraggable([pointerSensor, keyboardSensor], () => ({
    elements: () => (element ? [element] : []),
    onStart: ({ sensor }) => {
      console.log('drag started with', sensor?.constructor.name);
    },
  }));

  const drag = useDraggableDrag(draggable);

  const setRefs = (node: HTMLDivElement | null) => {
    element = node;
    setPointerSensorRef(node);
    setKeyboardSensorRef(node);
  };

  return (
    <div ref={setRefs} class={`card draggable ${drag() ? 'dragging' : ''}`} tabIndex={0}>
      Drag me
    </div>
  );
}

render(() => <Card />, document.getElementById('root')!);
```

## Signature

```ts
function useDraggable<E extends readonly (Accessor<Sensor | null> | null)[]>(
  sensors: E,
  settings?: MaybeAccessor<UseDraggableSettings<SensorsOf<E>> | undefined>,
): Accessor<Draggable<SensorsOf<E>> | null>;
```

The hook derives the sensor type `S` from the array using `SensorsOf<E>`. The settings must match that type.

- A single sensor type (e.g. `[pointerSensor]`) narrows `S` to that concrete class.
- Mixed sensor arrays (e.g. `[pointerSensor, keyboardSensor]`) widen `S` to a union of the passed sensor classes.
- Empty arrays or all-`null` entries fall back to the default `Sensor`.

Callbacks like `startPredicate` and modifiers like `positionModifiers` are typed against the inferred `S`, so `event.pointerType` is available without casts when the array contains only a pointer sensor.

## Parameters

### sensors

Pass the accessors returned by the sensor hooks. Entries may also be `null`. The hook creates a draggable when at least one sensor becomes available and destroys it when none remain. It updates the sensor list in place while the list stays nonempty. Removing the active sensor stops the current drag.

### settings

Configuration settings for the [`Draggable`](/draggable) instance. Extends core [`DraggableOptions`](/draggable#draggableoptions) (excluding [`container`](/draggable#container)) with additional Solid-specific settings.

Settings can be a plain object or a `MaybeAccessor` (function returning the settings object). When provided as a function, the hook reacts to changes automatically via Solid's fine-grained tracking.

Settings are always merged with the [default settings](/draggable#settings) and provided to the [`Draggable`](/draggable) instance. This way there is no cumulative effect of settings changes over time — old settings are completely overridden by new settings.

Option objects are diffed via a deep comparison; only real changes call `draggable.updateSettings`. When `dndGroups` or `computeClientRect` change, the hook automatically triggers collision detection updates in the associated `DndObserver`.

#### dragPreview

```ts
type dragPreview = boolean | undefined;
```

When enabled, DragDoll moves a proxy for each source element into the [preview container](#dragpreviewcontainer). The source elements stay in place. Changes to `dragPreview` or `elements` apply on the next drag. Use [`<DragPreview>`](/solid/drag-preview) to render the proxy content.

- Optional.
- Default is `undefined`.

#### dragPreviewContainer

```ts
type dragPreviewContainer = DragContainer | (() => DragContainer);

type DragContainer = HTMLElement | ShadowRoot;
```

The container to reparent drag preview proxy elements into during drag. Both regular elements and open or retained closed shadow roots are accepted. Only used when [`dragPreview`](#dragpreview) is `true`.

This is useful when you need the proxy to live in a specific stacking context or shadow tree. The target must be connected and owned by the source element's document. The core must be able to resolve the proxy’s positioning origin. A container with `display: none` can prevent this. A rejected start removes temporary proxies before any preview content mounts. After the gesture ends, show, connect or replace the target and try again. Preview errors follow the same [reporting rules as drag containers](/draggable#container). See [Shadow DOM](/shadow-dom) for the styling and accessibility consequences of crossing a shadow boundary.

- Optional.
- Default is the source element's `ownerDocument.body`.

#### dragPreviewExitTimeout

```ts
type dragPreviewExitTimeout = number | undefined;
```

If set to a positive number, enables exit animation for drag previews. When the drag ends, the proxy element stays alive in an "exiting" state instead of being removed immediately. The [`<DragPreview>`](/solid/drag-preview) render function receives `exiting: true` and a `done()` callback. Call `done()` when all exit animations finish to clean up the preview. The callback is shared by all proxies for this drag.

The proxy is removed automatically when the timeout expires. Starting another preview for the same draggable finishes the previous exit immediately. A later call to the old `done()` has no effect.

Destroying the draggable ends the preview immediately, even during an exit animation. The proxy nodes are removed on the next task.

Only used when [`dragPreview`](#dragpreview) is `true`.

- Optional.
- Default is `undefined` (no exit animation).

#### id

```ts
type id = DraggableId;
```

The `id` is a unique identifier for the draggable that is assigned as the draggable's [`id`](/draggable#id) property.

> [!IMPORTANT]
> The `Draggable` instance will be _automatically recreated_ when the `id` setting is explicitly provided and changed.

- Optional.
- Default is a unique symbol.

#### dndObserver

```ts
type dndObserver = DndObserver<any> | null;
```

If this setting is not provided, the draggable will be registered to the [DndObserver](/dnd-observer) instance from the [DndObserverContext](/solid/dnd-observer-context) automatically (if available).

You can explicitly provide a [DndObserver](/dnd-observer) instance to register the draggable with. This setting takes precedence over the context observer.

Set to `null` to explicitly opt out of the automatic context observer registration.

- Optional.
- Default is `undefined`.

#### container

> [!WARNING]
> The core [`container`](/draggable#container) setting is **not available** in `useDraggable`. It has been removed to prevent framework errors caused by the core library reparenting Solid-controlled DOM nodes during drag.
>
> Solid maintains internal position tracking for all DOM nodes it manages. Moving a Solid-managed node to a different parent (reparenting) desynchronizes this internal state, causing `removeChild` errors, lost reactivity, and broken component behavior.
>
> If you need to reparent elements during drag, use [`dragPreview: true`](#dragpreview) combined with [`dragPreviewContainer`](#dragpreviewcontainer) instead. The drag preview system creates non-Solid proxy elements that can be safely reparented without conflicting with Solid's internal DOM tracking.

#### startPredicate

```ts
type startPredicate = (data: {
  draggable: Draggable<S>;
  sensor: S;
  event: S['_events_type']['start'] | S['_events_type']['move'];
  predicateData: DraggablePredicateData;
}) => boolean | undefined;
```

Check the [`startPredicate`](/draggable#startpredicate) core docs for more info.

- Optional.
- Default is the predicate returned by [`createDefaultStartPredicate()`](/draggable-helpers#createdefaultstartpredicate).

#### elements

```ts
type elements = (data: {
  draggable: Draggable<S>;
  drag: DraggableDrag<S>;
}) => (HTMLElement | SVGSVGElement)[] | null;
```

A function that should return all the elements you want to move during the drag. The function is called when the drag is starting so you can dynamically change the returned array of elements.

In Solid, you can capture element references via `let` variables set through `ref` callbacks, and return them from within this function.

> [!IMPORTANT]
> During a direct drag, let DragDoll control the element’s inline `transform`. When [`dragPreview`](#dragpreview) is enabled, DragDoll applies the transform to the proxy and leaves the original in place.

Check the [`elements`](/draggable#elements) core docs for more info.

- Optional.
- Default is `() => null`.

#### frozenStyles

```ts
type frozenStyles = (data: {
  draggable: Draggable<S>;
  drag: DraggableDrag<S>;
  item: DraggableDragItem<S>;
  style: CSSStyleDeclaration;
}) => CSSProperties | (keyof CSSProperties)[] | null;
```

> [!IMPORTANT]
> The core [`Draggable`](/draggable) class will modify the element's inline styles based on the [`frozenStyles`](#frozenstyles) setting. Make sure you don't modify the element's affected inline styles during the drag.

Check the [`frozenStyles`](/draggable#frozenstyles) core docs for more info.

- Optional.
- Default is `() => null`.

#### applyPosition

```ts
type applyPosition = (data: {
  draggable: Draggable<S>;
  drag: DraggableDrag<S>;
  item: DraggableDragItem<S>;
  phase: DraggableApplyPositionPhase;
}) => void;
```

Check the [`applyPosition`](/draggable#applyposition) core docs for more info.

- Optional.
- Default is a (very involved) function that applies the position, container offset, alignment offset and matrix transform offsets to the element's transform property, while respecting the element's original transform and transform origin.

#### computeClientRect

```ts
type computeClientRect = (data: {
  draggable: Draggable<S>;
  drag: DraggableDrag<S>;
}) => Readonly<Rect> | null;
```

Check the [`computeClientRect`](/draggable#computeclientrect) core docs for more info.

- Optional.
- Default is `({ drag }) => drag.items[0]?.clientRect ?? null`.

#### positionModifiers

```ts
type positionModifiers = DraggableModifier<S>[];
```

Check the [`positionModifiers`](/draggable#positionmodifiers) core docs for more info.

- Optional.
- Default is `[startOffsetModifier]`.

#### sensorProcessingMode

```ts
type sensorProcessingMode = DraggableSensorProcessingMode;
```

Check the [`sensorProcessingMode`](/draggable#sensorprocessingmode) core docs for more info.

- Optional.
- Default is `'sampled'`.

#### dndGroups

```ts
type dndGroups = Set<DraggableDndGroup> | undefined;
```

Check the [`dndGroups`](/draggable#dndgroups) core docs for more info.

- Optional.
- Default is `undefined` (no groups, meaning the draggable won't match any droppables that use Set-based matching).

#### preventClickOnEnd

See [`preventClickOnEnd`](/draggable#preventclickonend). The default suppresses the click after a committed pointer drag. Pass `false` or a callback to change that behavior.

#### preventTextSelection

See [`preventTextSelection`](/draggable#preventtextselection). The default locks text selection during a drag. Pass `false` to opt out.

#### capturePointer

See [`capturePointer`](/draggable#capturepointer). With Pointer Events, the default requests capture on the body of the first item's document. Pass `false` to disable capture or a callback to choose the target.

#### onPrepareStart

```ts
type onPrepareStart = (drag: DraggableDrag<S>, draggable: Draggable<S>) => void;
```

Check the [`onPrepareStart`](/draggable#onpreparestart) core docs for more info.

- Optional.
- Default is `undefined`.

#### onStart

```ts
type onStart = (drag: DraggableDrag<S>, draggable: Draggable<S>) => void;
```

Check the [`onStart`](/draggable#onstart) core docs for more info.

- Optional.
- Default is `undefined`.

#### onPrepareMove

```ts
type onPrepareMove = (drag: DraggableDrag<S>, draggable: Draggable<S>) => void;
```

Check the [`onPrepareMove`](/draggable#onpreparemove) core docs for more info.

- Optional.
- Default is `undefined`.

#### onMove

```ts
type onMove = (drag: DraggableDrag<S>, draggable: Draggable<S>) => void;
```

Check the [`onMove`](/draggable#onmove) core docs for more info.

- Optional.
- Default is `undefined`.

#### onEnd

```ts
type onEnd = (drag: DraggableDrag<S>, draggable: Draggable<S>) => void;
```

Check the [`onEnd`](/draggable#onend) core docs for more info.

- Optional.
- Default is `undefined`.

#### onDestroy

```ts
type onDestroy = (draggable: Draggable<S>) => void;
```

Check the [`onDestroy`](/draggable#ondestroy) core docs for more info.

- Optional.
- Default is `undefined`.

## Return Value

```ts
type returnValue = Accessor<Draggable<S> | null>;
```

Returns an accessor to the [`Draggable`](/draggable) instance, or `null` if there are no sensors ready yet. Access with `draggable()`.

## Types

### UseDraggableSettings

```ts
import type { UseDraggableSettings } from 'dragdoll-solid';
```

```ts
interface UseDraggableSettings<S extends Sensor = Sensor> extends Omit<
  Partial<DraggableOptions<S>>,
  'container'
> {
  dndObserver?: DndObserver<any> | null;
  dragPreview?: boolean;
  dragPreviewContainer?: DragContainer | (() => DragContainer);
  dragPreviewExitTimeout?: number;
}
```

Extends the core [`DraggableOptions`](/draggable#draggableoptions) with Solid-specific fields. `container` is omitted because reparenting Solid-managed DOM is unsafe — use [`dragPreview`](#dragpreview) if you need a separate render surface. Use this type when you want to extract your settings object into a reusable helper; for one-shot usage, pass the settings inline and let the hook infer `S` for you.

### MaybeAccessor

```ts
import type { MaybeAccessor } from 'dragdoll-solid';
```

```ts
type MaybeAccessor<T> = T | Accessor<T>;
```

A reactive input that may be either a plain value or a Solid [`Accessor`](https://docs.solidjs.com/concepts/signals) returning that value. For `useDraggable`, pass a settings object for fixed options or an accessor that reads signals for reactive updates.

The exported `MaybeAccessorValue<T>` type unwraps an accessor’s return type and leaves plain values unchanged.

## Notes

- The draggable is destroyed automatically when the component is disposed.
- Changing `id` replaces the instance. Switching observers moves the existing registration.
- Updating the sensor list keeps the instance while at least one sensor remains. Removing the active sensor ends its drag. Removing the last sensor destroys the instance.
- Pass new values when changing settings. Mutating a previously supplied object in place can leave changes undetected.
- SSR-safe: returns `() => null` on the server.
