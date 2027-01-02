# useSensorCallback

A Solid hook for attaching an event listener to a [`Sensor`](/sensor) instance. You can check all the available event types in the [`Sensor`](/sensor) docs.

## Usage

```tsx
/** @jsxImportSource solid-js */
import { usePointerSensor, useSensorCallback } from 'dragdoll-solid';

function DraggableItem() {
  let element: HTMLDivElement | null = null;
  const [pointerSensor, setPointerSensorRef] = usePointerSensor();

  useSensorCallback(pointerSensor, 'start', (e) => {
    console.log('Sensor started at', e.x, e.y);
  });
  useSensorCallback(pointerSensor, 'move', (e) => {
    console.log('Sensor moved to', e.x, e.y);
  });
  useSensorCallback(pointerSensor, 'end', (e) => {
    console.log('Sensor ended at', e.x, e.y);
  });

  return (
    <div
      ref={(node) => {
        element = node;
        setPointerSensorRef(node);
      }}
    >
      Drag me
    </div>
  );
}
```

## Signature

```ts
function useSensorCallback<E extends SensorEvents = SensorEvents, K extends keyof E = keyof E>(
  sensor: MaybeAccessor<Sensor<E> | null>,
  eventType: K,
  callback?: MaybeAccessor<((eventData: E[K]) => void) | undefined>,
): void;
```

## Parameters

### sensor

```ts
type sensor = MaybeAccessor<Sensor<E> | null>;
```

The sensor instance to attach the listener to. Accepts either an accessor (e.g. the first element of the tuple returned by `usePointerSensor`) or a raw `Sensor` instance. Can be `null` if not yet initialized.

- Required.

### eventType

```ts
type eventType = keyof E;
```

The event type to listen for. The available event types depend on the sensor type:

- **All sensors**: `'start'`, `'move'`, `'cancel'`, `'end'`, `'destroy'`
- **Motion sensors** (e.g. `KeyboardMotionSensor`): also `'tick'`

- Required.

### callback

```ts
type callback = MaybeAccessor<((eventData: E[K]) => void) | undefined>;
```

Pass a handler or an accessor that returns the current handler. The hook calls zero-argument functions only when an event arrives. If the function returns another function, the hook forwards the event to it. A regular handler should return nothing.

Pass `undefined` to skip subscribing. An accessor can return `undefined` to ignore the current event.

A `destroy` handler receives the event when the same component owns and disposes the instance. If the component subscribes to an external instance, unmounting removes the subscription and leaves that instance alone.

- Optional.
- Default is `undefined`.
