# useDraggable

A React hook that creates a [`Draggable`](/draggable) instance for orchestrating sensors and moving DOM elements.

## Usage

```tsx
import { useRef, useMemo, useCallback } from 'react';
import { usePointerSensor, useKeyboardSensor, useDraggable } from 'dragdoll-react';

function DraggableBox() {
  const elementRef = useRef<HTMLDivElement | null>(null);
  const [pointerSensor, setPointerSensorElementRef] = usePointerSensor();
  const [keyboardSensor, setKeyboardSensorElementRef] = useKeyboardSensor();
  const draggableSettings = useMemo(
    () => ({
      elements: () => (elementRef.current ? [elementRef.current] : []),
    }),
    [],
  );
  const draggable = useDraggable([pointerSensor, keyboardSensor], draggableSettings);
  const setRefs = useCallback(
    (node: HTMLDivElement | null) => {
      elementRef.current = node;
      setPointerSensorElementRef(node);
      setKeyboardSensorElementRef(node);
    },
    [setPointerSensorElementRef, setKeyboardSensorElementRef],
  );

  return (
    <div
      ref={setRefs}
      tabIndex={0}
      style={{ position: 'relative', width: '100px', height: '100px', backgroundColor: 'red' }}
    >
      Drag me
    </div>
  );
}
```

## Signature

```ts
function useDraggable<S extends Sensor = Sensor>(
  sensors: readonly (S | null)[],
  settings?: UseDraggableSettings<S>,
): Draggable<S> | null;
```

## Parameters

### sensors

Pass the instances returned by the sensor hooks. The first render returns `null` for the draggable. After mount, the hook creates an instance even if the array is empty or all entries are `null`. It filters out `null` entries and updates the sensor list in place. Removing the active sensor stops the current drag.

### settings

Configuration settings for the [`Draggable`](/draggable) instance. Extends core [`DraggableOptions`](/draggable#draggableoptions) (excluding [`container`](/draggable#container)) with additional React-specific settings.

Memoization is optional. Reuse expensive configuration and keep modifier functions stable to avoid unnecessary settings updates. Pass a new object when changing options.

As per React's declarative nature, these settings are always merged with the [default settings](/draggable#settings) and then provided to the [`Draggable`](/draggable) instance. This way there will be no cumulative effect of settings changes over time meaning that the old settings will be completely overridden by the new settings.

Treat these as live settings that can be updated dynamically without recreating the draggable (except for `id`, which will cause the draggable to be recreated). When `dndGroups` or `computeClientRect` change, the hook will automatically trigger collision detection updates in the associated `DndObserver`.

#### dragPreview

```ts
type dragPreview = boolean | undefined;
```

When enabled, DragDoll moves a proxy for each source element into the [preview container](#dragpreviewcontainer). The source elements stay in place. Changes to `dragPreview` or `elements` apply on the next drag. Use [`<DragPreview>`](/react/drag-preview) to render the proxy content.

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

If set to a positive number, enables exit animation for drag previews. When the drag ends, the proxy element stays alive in an "exiting" state instead of being removed immediately. The [`<DragPreview>`](/react/drag-preview) render function receives `exiting: true` and a `done()` callback. Call `done()` when all exit animations finish to clean up the preview. The callback is shared by all proxies for this drag.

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

If this setting is not provided, the draggable will be registered to the [DndObserver](/dnd-observer) instance from the [DndObserverContext](/react/dnd-observer-context) automatically (if available).

However, here you can explicitly provide a [DndObserver](/dnd-observer) instance to register the draggable with. This setting will take precedence over the context observer.

Set to `null` to explicitly opt out of the automatic context observer registration, if you e.g. don't want this draggable to be registered with any dnd observer.

- Optional.
- Default is `undefined`.

#### container

> [!WARNING]
> The core [`container`](/draggable#container) setting is **not available** in `useDraggable`. It has been removed to prevent React unmount errors caused by the core library reparenting React-controlled DOM nodes during drag.
>
> If you need to reparent elements during drag, use [`dragPreview: true`](#dragpreview) combined with [`dragPreviewContainer`](#dragpreviewcontainer) instead. The drag preview system creates non-React proxy elements that can be safely reparented without conflicting with React's virtual DOM.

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

Read your element refs inside this callback so each drag uses the current DOM nodes.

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
> The core [`Draggable`](/draggable) class will modify the element's inline styles based on the [`frozenStyles`](#frozenstyles) setting. So it's important that you don't modify the element's inline styles via React during the drag, at least not the ones that are affected by the [`frozenStyles`](#frozenstyles) setting.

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
- The default applies movement and alignment to the element's transform while preserving its original transform and transform origin.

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
type returnValue = Draggable<S> | null;
```

Returns `null` on the first render, then the [`Draggable`](/draggable) instance after mount, even when the sensor list is empty.

## Types

### UseDraggableSettings

```ts
import type { UseDraggableSettings } from 'dragdoll-react';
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
