# useDraggableCallback

A Solid hook for attaching event listeners to a [`Draggable`](/draggable) instance. You can check all the available event types in the `Draggable` [events](/draggable#events) section.

## Usage

```tsx
/** @jsxImportSource solid-js */
import { useDraggable, useDraggableCallback, usePointerSensor } from 'dragdoll-solid';
import { DraggableEventType } from 'dragdoll';

function DraggableBox() {
  let element: HTMLDivElement | null = null;
  const [pointerSensor, setPointerSensorRef] = usePointerSensor();
  const draggable = useDraggable([pointerSensor], () => ({
    elements: () => (element ? [element] : []),
  }));

  useDraggableCallback(draggable, DraggableEventType.Start, (drag, draggable) => {
    console.log('Drag started', drag, draggable);
  });
  useDraggableCallback(draggable, DraggableEventType.Move, (drag, draggable) => {
    console.log('Drag moved', drag, draggable);
  });
  useDraggableCallback(draggable, DraggableEventType.End, (drag, draggable) => {
    console.log('Drag ended', drag, draggable);
  });

  return (
    <div
      ref={(node) => {
        element = node;
        setPointerSensorRef(node);
      }}
      style={{ position: 'relative', width: '100px', height: '100px', 'background-color': 'red' }}
    >
      Drag me
    </div>
  );
}
```

## Signature

```ts
function useDraggableCallback<
  S extends Sensor = Sensor,
  K extends keyof DraggableEventCallbacks<S> = keyof DraggableEventCallbacks<S>,
>(
  draggable: MaybeAccessor<Draggable<S> | null>,
  eventType: K,
  callback: MaybeAccessor<DraggableEventCallback<S, K> | undefined>,
): void;
```

## Parameters

### draggable

```ts
type draggable = MaybeAccessor<Draggable<S> | null>;
```

The [`Draggable`](/draggable) instance to attach the listener to. Can be `null` if not yet initialized. Accepts a plain value or an accessor function.

- Required.

### eventType

```ts
type eventType = keyof DraggableEventCallbacks<S>;
```

The event type to listen for. See [Draggable events](/draggable.html#events) for the available event names.

- Required.

### callback

```ts
type callback = MaybeAccessor<DraggableEventCallback<S, K> | undefined>;
```

Pass a handler or an accessor that returns the current handler. The hook calls zero-argument functions only when an event arrives. If the function returns another function, the hook forwards the event to it. A regular handler should return nothing.

Pass `undefined` to skip subscribing. An accessor can return `undefined` to ignore the current event.

A `destroy` handler receives the event when the same component owns and disposes the instance. If the component subscribes to an external instance, unmounting removes the subscription and leaves that instance alone.

## Return Value

```ts
type returnValue = void;
```

This hook does not return a value.

## Types

### MaybeAccessor

```ts
// Import
import type { MaybeAccessor } from 'dragdoll-solid';

// Type
type MaybeAccessor<T> = T | Accessor<T>;
```

### DraggableEventCallback

```ts
// Import
import type { DraggableEventCallback } from 'dragdoll';

// Type — see Draggable events for the full callback signatures.
type DraggableEventCallback<
  S extends Sensor = Sensor,
  K extends keyof DraggableEventCallbacks<S> = keyof DraggableEventCallbacks<S>,
> = DraggableEventCallbacks<S>[K];
```

## Notes

- The hook automatically unsubscribes when the component unmounts or when dependencies change.
- The `callback` parameter accepts a `MaybeAccessor`, so you can pass either a plain function or an accessor that returns a function. This lets you derive handlers from signals or stores.
- If the resolved `draggable` is `null`, the callback is ignored until the instance exists.
- Settings can be passed as plain objects or accessor functions — no memoization is needed.
