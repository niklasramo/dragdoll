# Getting Started

`dragdoll-react` is distributed as ES modules via subpath exports. Each module has its own entry point so you can import only what you need. That being said, _everything_ is also exported via the root `dragdoll-react` module to provide a bit better developer experience.

## Installation

See the [core installation guide](/getting-started#install) for local builds before v2 is published.

```bash
npm install dragdoll-react@2
```

With peer dependencies:

```bash
npm install dragdoll-react@2 dragdoll@2 eventti tikki react react-dom
```

## Peer Dependencies

- [`dragdoll`](https://github.com/niklasramo/dragdoll) (^2.0.0)
  - Core library for drag and drop functionality. Brings its own peer dependencies ([`eventti`](https://github.com/niklasramo/eventti) and [`tikki`](https://github.com/niklasramo/tikki)) that you will also need to install.
- [`react`](https://github.com/facebook/react) (>=18.0.0)
- [`react-dom`](https://github.com/facebook/react) (>=18.0.0)

## Basic Usage

Here's a simple example of making a draggable element:

```tsx
import { useRef, useCallback, useMemo } from 'react';
import { usePointerSensor, useDraggable } from 'dragdoll-react';

function DraggableRedBox() {
  const elementRef = useRef<HTMLDivElement | null>(null);
  const [pointerSensor, setPointerSensorElementRef] = usePointerSensor();
  const draggableSettings = useMemo(
    () => ({
      elements: () => (elementRef.current ? [elementRef.current] : []),
    }),
    [],
  );
  const draggable = useDraggable([pointerSensor], draggableSettings);
  const setRefs = useCallback(
    (node: HTMLDivElement | null) => {
      elementRef.current = node;
      setPointerSensorElementRef(node);
    },
    [setPointerSensorElementRef],
  );

  return (
    <div
      ref={setRefs}
      style={{
        position: 'relative',
        width: '100px',
        height: '100px',
        backgroundColor: 'red',
      }}
    />
  );
}
```

## Callback Errors

`dragdoll-react` does not add an error boundary around callbacks. Follow the core [callback error contract](/getting-started#callback-errors): callbacks must return successfully for lifecycle and cleanup guarantees to apply.

Guidance that callbacks need no special handling refers only to React memoization and reference management, not error handling.
