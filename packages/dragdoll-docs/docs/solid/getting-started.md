# Getting Started

`dragdoll-solid` ships as ES modules. Import the public API from `dragdoll-solid` or use the subpaths shown in the reference. Import the types `MaybeAccessor` and `MaybeAccessorValue` from the package root.

## Installation

See the [core installation guide](/getting-started#install) for local builds before v2 is published.

```bash
npm install dragdoll-solid@2
```

With peer dependencies:

```bash
npm install dragdoll-solid@2 dragdoll@2 eventti@^4.1.0 tikki@^3.0.2 solid-js@^1.9.4
```

## Peer Dependencies

- [`dragdoll`](https://github.com/niklasramo/dragdoll) (^2.0.0)
  - Core library for drag and drop functionality. See the [core peer dependencies](/getting-started#peer-dependencies) for compatible `eventti` and `tikki` versions.
- [`solid-js`](https://github.com/solidjs/solid) (^1.9.4). This integration uses Solid 1. Use a JSX compiler compatible with your Solid version. Solid 2 is currently unsupported.

## TypeScript / JSX Configuration

If your project relies on a global `tsconfig`, make sure the Solid runtime is enabled:

```jsonc
{
  "compilerOptions": {
    "jsx": "preserve",
    "jsxImportSource": "solid-js",
  },
}
```

Alternatively, add `/** @jsxImportSource solid-js */` at the top of individual files.

## Basic Usage

Solid may call a sensor or droppable ref before it inserts a template clone into the page. In that case the hook creates the instance on mount, when the element belongs to the page. Pass the accessor to other hooks and read it reactively.

Here's a simple example of making a draggable element:

```tsx
/** @jsxImportSource solid-js */
import { render } from 'solid-js/web';
import {
  usePointerSensor,
  useKeyboardMotionSensor,
  useDraggable,
  useDraggableDrag,
} from 'dragdoll-solid';

function DraggableRedBox() {
  let element: HTMLDivElement | null = null;
  const [pointerSensor, setPointerSensorRef] = usePointerSensor();
  const [keyboardSensor, setKeyboardSensorRef] = useKeyboardMotionSensor();

  const draggable = useDraggable([pointerSensor, keyboardSensor], () => ({
    elements: () => (element ? [element] : []),
  }));

  const drag = useDraggableDrag(draggable);

  return (
    <div
      ref={(node) => {
        element = node;
        setPointerSensorRef(node);
        setKeyboardSensorRef(node);
      }}
      class={`draggable ${drag() ? 'dragging' : ''}`}
      style={{
        position: 'relative',
        width: '100px',
        height: '100px',
        'background-color': 'red',
      }}
      tabIndex={0}
    >
      Drag me
    </div>
  );
}

render(() => <DraggableRedBox />, document.getElementById('root')!);
```

## Callback Errors

`dragdoll-solid` does not add an error boundary around callbacks. Follow the core [callback error contract](/getting-started#callback-errors): callbacks must return successfully for lifecycle and cleanup guarantees to apply.

Guidance that callbacks need no special handling refers only to memoization and reference management, not error handling.

## Solid-Specific Notes

- **Reactive settings.** Pass a plain object for fixed settings. For options that depend on signals, pass an accessor such as `() => ({ moveDistance: step() })` to `useKeyboardSensor`.
- **Ref pattern.** Use `let element: HTMLDivElement | null = null` and set it in a `ref` callback: `ref={(node) => { element = node; setPointerSensorRef(node); }}`.
- **Accessor returns.** Read instances with `sensor()` and `draggable()`. Sensor and droppable hooks pair their accessor with a ref callback. Event subscription hooks return `void`.
- **Server rendering.** The integration skips DOM setup on the server. Instance accessors can return `null`, so check the value before calling instance methods.
