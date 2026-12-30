# useKeyboardMotionSensor

A React hook that creates a [`KeyboardMotionSensor`](/keyboard-motion-sensor) instance for handling keyboard-based motion events with continuous movement.

## Usage

```tsx
import { useRef, useMemo, useCallback } from 'react';
import { useKeyboardMotionSensor, useDraggable } from 'dragdoll-react';

function DraggableItem() {
  const elementRef = useRef<HTMLDivElement | null>(null);
  const [keyboardMotionSensor, setKeyboardMotionSensorElementRef] = useKeyboardMotionSensor();
  const draggableSettings = useMemo(
    () => ({
      elements: () => (elementRef.current ? [elementRef.current] : []),
    }),
    [],
  );
  const draggable = useDraggable([keyboardMotionSensor], draggableSettings);
  const setRefs = useCallback(
    (node: HTMLDivElement | null) => {
      elementRef.current = node;
      setKeyboardMotionSensorElementRef(node);
    },
    [setKeyboardMotionSensorElementRef],
  );

  return (
    <div ref={setRefs} tabIndex={0} style={{ position: 'relative' }}>
      Content
    </div>
  );
}
```

## Signature

```ts
function useKeyboardMotionSensor<E extends KeyboardMotionSensorEvents = KeyboardMotionSensorEvents>(
  settings?: UseKeyboardMotionSensorSettings<E>,
  element?: Element | null,
): readonly [KeyboardMotionSensor<E> | null, (node: Element | null) => void];
```

## Parameters

### settings

```ts
type settings = UseKeyboardMotionSensorSettings<E>;
```

Configuration settings for the keyboard motion sensor. See core [KeyboardMotionSensor settings](/keyboard-motion-sensor#settings) for all available settings.

Pass a new settings object to change options. The hook compares individual sensor options and restores defaults for omitted or `undefined` values. Event callbacks update separately. Memoization is optional.

In addition to the core settings, the following event callback props are supported:

#### onStart

```ts
type onStart = (e: E['start']) => void;
```

A callback function that is called when the sensor starts. Optional.

#### onMove

```ts
type onMove = (e: E['move']) => void;
```

A callback function that is called when the sensor moves. Optional.

#### onCancel

```ts
type onCancel = (e: E['cancel']) => void;
```

A callback function that is called when the sensor is cancelled. Optional.

#### onEnd

```ts
type onEnd = (e: E['end']) => void;
```

A callback function that is called when the sensor ends. Optional.

#### onDestroy

```ts
type onDestroy = (e: E['destroy']) => void;
```

A callback function that is called when the sensor is destroyed. Optional.

#### onTick

```ts
type onTick = (e: E['tick']) => void;
```

A callback function that is called on each tick during continuous motion. This is specific to motion sensors. Optional.

> [!IMPORTANT]
> The callbacks do not have to be memoized, you can pass new functions every time. Internally, the hook will store the latest callback in a ref and bind a proxy callback to the event listener, which in turn will call the latest callback.

- Optional.
- Default: `{}`.

### element

```ts
type element = Element | null;
```

Use the returned ref for a React element, or pass an explicit target as the second argument. Providing a target disables the ref callback. Passing `null` explicitly creates a document-level keyboard sensor with no associated element. Provide a custom `startPredicate` because the default requires a focused element.

- Optional.
- Default: `undefined`.

## Return Value

```ts
type returnValue = readonly [KeyboardMotionSensor<E> | null, (node: Element | null) => void];
```

Returns a read-only array with two elements:

1. **keyboardMotionSensor**
   - The [`KeyboardMotionSensor`](/keyboard-motion-sensor) instance, or `null` if not yet initialized.
2. **setKeyboardMotionSensorElementRef**
   - A ref callback to attach sensor to an element. This is the recommended way to attach the sensor to an element. You can alternatively provide an explicit element as the second parameter to the hook.

## Notes

- The sensor instance is automatically destroyed when the component unmounts.
- Settings can be updated dynamically and will be applied to the sensor.
- Changing the explicit target recreates the sensor. Passing `null` to the ref detaches it and destroys the sensor.
- The first render returns `null` for the sensor.
- Make sure the element is focusable (e.g., with `tabIndex={0}`).

## Types

### UseKeyboardMotionSensorSettings

```ts
import type { UseKeyboardMotionSensorSettings } from 'dragdoll-react';
```

```ts
interface UseKeyboardMotionSensorSettings<
  E extends KeyboardMotionSensorEvents = KeyboardMotionSensorEvents,
> extends Partial<KeyboardMotionSensorSettings<E>> {
  onStart?: (e: E['start']) => void;
  onMove?: (e: E['move']) => void;
  onCancel?: (e: E['cancel']) => void;
  onEnd?: (e: E['end']) => void;
  onDestroy?: (e: E['destroy']) => void;
  onTick?: (e: E['tick']) => void;
}
```
