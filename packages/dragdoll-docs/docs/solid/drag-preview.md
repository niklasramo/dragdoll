# DragPreview

When a [`Draggable`](/draggable) has `dragPreview: true`, `<DragPreview>` renders your content directly into each proxy element that moves during the drag. The component follows changes to the `draggable` prop.

The proxy is `inert` during the drag and its exit animation. It keeps preview controls out of the tab order and accessibility tree. Keep interactive controls and focus on the original item.

## Usage

### Render function (recommended)

Use a render function to access drag metadata and render dynamic content per proxy element. This is especially useful for multi-element drags.

```tsx
/** @jsxImportSource solid-js */
import { usePointerSensor, useDraggable, DragPreview } from 'dragdoll-solid';

function DraggableBox() {
  let element: HTMLDivElement | null = null;
  const [pointerSensor, setPointerSensorRef] = usePointerSensor();

  const draggable = useDraggable([pointerSensor], () => ({
    elements: () => (element ? [element] : []),
    dragPreview: true,
    dragPreviewExitTimeout: 200, // Show the gray exit state for up to 200 ms.
  }));

  return (
    <>
      <div
        ref={(node) => {
          element = node;
          setPointerSensorRef(node);
        }}
        style={{ width: '100px', height: '100px', background: 'red' }}
      >
        Drag me
      </div>
      <DragPreview draggable={draggable}>
        {({ sourceElement, exiting }) => (
          <div style={{ padding: '10px', background: exiting ? 'gray' : 'blue', color: 'white' }}>
            Dragging: {sourceElement.textContent}
          </div>
        )}
      </DragPreview>
    </>
  );
}
```

### Static children

If you don't need access to drag metadata, you can pass static children. The same content is rendered into every proxy element.

```tsx
<DragPreview draggable={draggable}>
  <div style={{ padding: '10px', background: 'blue', color: 'white' }}>
    I am rendering inside the proxy!
  </div>
</DragPreview>
```

## Props

### draggable

```ts
type draggable = MaybeAccessor<AnyDraggable | null>;
```

The [`Draggable`](/draggable) instance to track. Pass the accessor returned by [`useDraggable`](/solid/use-draggable). Accepts either an accessor or a raw value. The component renders nothing when `null` or when the draggable has no active drag preview.

- Required.

### children

```ts
type children = ((props: DragPreviewRenderProps) => JSX.Element) | JSX.Element;
```

Static children stay mounted during the exit animation. To transition the same element, style it with `[data-drag-preview-proxy][data-exiting="true"]` on its parent.

Give your render function a parameter to receive [`DragPreviewRenderProps`](#dragpreviewrenderprops) for each proxy. Solid treats zero-argument functions as reactive accessors, including those returned by `<Show>` and `<For>`.

The render function runs once per proxy when the preview appears. It runs again when the preview starts exiting, with `exiting` set to `true` and `item` set to `null`. Read signals inside the returned JSX to update content without recreating the preview. Reads in the render function itself do not subscribe it to signal changes.

- Optional.

## Types

### DragPreviewProps

```ts
import type { DragPreviewProps } from 'dragdoll-solid';
```

```ts
interface DragPreviewProps {
  draggable: MaybeAccessor<AnyDraggable | null>;
  children?: ((props: DragPreviewRenderProps) => JSX.Element) | JSX.Element;
}
```

### DragPreviewRenderProps

```ts
import type { DragPreviewRenderProps } from 'dragdoll-solid';
```

```ts
interface DragPreviewRenderProps {
  draggable: AnyDraggable;
  item: DraggableDragItem | null;
  index: number;
  sourceElement: HTMLElement | SVGSVGElement;
  exiting: boolean;
  done: () => void;
}
```

#### draggable

The active [`Draggable`](/draggable) instance.

#### item

The [`DraggableDragItem`](/draggable-drag-item) for this proxy element. Contains position data, client rect, and per-item drag state. `null` if the drag has ended (during exit animation).

#### index

The index of this proxy element in the items array. Useful for multi-element drags to differentiate between items.

#### sourceElement

The original DOM element that this proxy represents. This is the element returned by the [`elements`](/solid/use-draggable#elements) setting that stays in place while its proxy moves.

#### exiting

`true` when the drag has ended but the proxy is still alive for exit animation (requires [`dragPreviewExitTimeout`](/solid/use-draggable#dragpreviewexittimeout)). Use this to trigger CSS transitions or animations.

#### done

All proxies in a preview share the same `done()` callback. Call it when the last exit animation finishes to clean up the whole preview. Repeated calls are safe. The configured timeout ends the preview automatically if no one calls `done()`.

## How It Works

[`useDragPreview`](/solid/use-drag-preview) tracks the active proxies. Solid’s `insert()` mounts the children directly in each proxy, preserving the surrounding context without an extra wrapper element. The component disposes the previous content when the preview changes or the component unmounts.
