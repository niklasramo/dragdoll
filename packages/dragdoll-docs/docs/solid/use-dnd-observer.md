# useDndObserver

A Solid hook that creates and returns a [`DndObserver`](/dnd-observer) instance for observing collisions between `Draggable` and `Droppable` instances.

The observer is automatically destroyed when the component is disposed.

## Usage

```tsx
/** @jsxImportSource solid-js */
import { render } from 'solid-js/web';
import { DndObserverContext, useDndObserver } from 'dragdoll-solid';

function App() {
  const observer = useDndObserver({
    onEnter: ({ draggable, addedContacts }) => {
      for (const target of addedContacts) console.log(draggable.id, 'entered', target.id);
    },
    onLeave: ({ draggable, removedContacts }) => {
      for (const target of removedContacts) console.log(draggable.id, 'left', target.id);
    },
  });

  return (
    <DndObserverContext.Provider value={observer}>
      <main>{/* Your draggables and droppables */}</main>
    </DndObserverContext.Provider>
  );
}

render(() => <App />, document.getElementById('root')!);
```

## Signature

```ts
function useDndObserver<T extends CollisionData = CollisionData>(
  settings?: MaybeAccessor<UseDndObserverSettings<T> | undefined>,
): Accessor<DndObserver<T> | null>;
```

## Parameters

### settings

```ts
type settings = MaybeAccessor<UseDndObserverSettings<T> | undefined>;
```

Configuration settings for the `DndObserver`.

Settings can be a plain object or an accessor function returning the settings object. When provided as an accessor, the hook reacts to changes automatically via Solid's fine-grained tracking.

#### collisionDetector

```ts
type collisionDetector = (observer: DndObserver<T>) => CollisionDetector<T>;
```

A factory function that receives the `DndObserver` instance and returns a [`CollisionDetector`](/collision-detector). By default, if `undefined`, a default `CollisionDetector` will be created.

> [!IMPORTANT]
> The `DndObserver` will be recreated whenever this setting changes. If you provide the setting via an accessor, make sure the returned function reference is stable when no actual change is intended.

See the [CollisionDetector](/collision-detector) docs for subclassing examples.

- Optional.
- Default is `undefined`.

#### onStart

```ts
type onStart = DndObserverEventCallbacks<T>['start'];
```

A callback function that is called when a draggable starts being dragged.

> [!IMPORTANT]
> Callbacks do not need memoization. The hook stores a reference to the latest callback internally.

- Optional.
- Default is `undefined`.

#### onMove

```ts
type onMove = DndObserverEventCallbacks<T>['move'];
```

A callback function that is called when a draggable is moved.

> [!IMPORTANT]
> Callbacks do not need memoization. The hook stores a reference to the latest callback internally.

- Optional.
- Default is `undefined`.

#### onEnter

```ts
type onEnter = DndObserverEventCallbacks<T>['enter'];
```

A callback function that is called when a draggable enters a droppable.

> [!IMPORTANT]
> Callbacks do not need memoization. The hook stores a reference to the latest callback internally.

- Optional.
- Default is `undefined`.

#### onLeave

```ts
type onLeave = DndObserverEventCallbacks<T>['leave'];
```

A callback function that is called when a draggable leaves a droppable.

> [!IMPORTANT]
> Callbacks do not need memoization. The hook stores a reference to the latest callback internally.

- Optional.
- Default is `undefined`.

#### onCollide

```ts
type onCollide = DndObserverEventCallbacks<T>['collide'];
```

A callback function that is called when a draggable collides with a droppable.

> [!IMPORTANT]
> Callbacks do not need memoization. The hook stores a reference to the latest callback internally.

- Optional.
- Default is `undefined`.

#### onEnd

```ts
type onEnd = DndObserverEventCallbacks<T>['end'];
```

A callback function that is called when a draggable stops being dragged.

> [!IMPORTANT]
> Callbacks do not need memoization. The hook stores a reference to the latest callback internally.

- Optional.
- Default is `undefined`.

#### onAddDraggables

```ts
type onAddDraggables = DndObserverEventCallbacks<T>['addDraggables'];
```

A callback function that is called when a draggable is added to the observer.

> [!IMPORTANT]
> Callbacks do not need memoization. The hook stores a reference to the latest callback internally.

- Optional.
- Default is `undefined`.

#### onRemoveDraggables

```ts
type onRemoveDraggables = DndObserverEventCallbacks<T>['removeDraggables'];
```

A callback function that is called when a draggable is removed from the observer.

> [!IMPORTANT]
> Callbacks do not need memoization. The hook stores a reference to the latest callback internally.

- Optional.
- Default is `undefined`.

#### onAddDroppables

```ts
type onAddDroppables = DndObserverEventCallbacks<T>['addDroppables'];
```

A callback function that is called when a droppable is added to the observer.

> [!IMPORTANT]
> Callbacks do not need memoization. The hook stores a reference to the latest callback internally.

- Optional.
- Default is `undefined`.

#### onRemoveDroppables

```ts
type onRemoveDroppables = DndObserverEventCallbacks<T>['removeDroppables'];
```

A callback function that is called when a droppable is removed from the observer.

> [!IMPORTANT]
> Callbacks do not need memoization. The hook stores a reference to the latest callback internally.

- Optional.
- Default is `undefined`.

#### onDestroy

```ts
type onDestroy = () => void;
```

Called once without arguments when the observer is destroyed, including when the component unmounts.

> [!IMPORTANT]
> Callbacks do not need memoization. The hook stores a reference to the latest callback internally.

- Optional.
- Default is `undefined`.

## Return Value

```ts
type returnValue = Accessor<DndObserver<T> | null>;
```

Returns an accessor to the [`DndObserver`](/dnd-observer) instance, or `null` if not yet initialized. Access with `observer()`.

## Types

### UseDndObserverSettings

```ts
import type { UseDndObserverSettings } from 'dragdoll-solid';
```

```ts
interface UseDndObserverSettings<T extends CollisionData = CollisionData> {
  collisionDetector?: DndObserverOptions<T>['collisionDetector'];
  onStart?: DndObserverEventCallbacks<T>['start'];
  onMove?: DndObserverEventCallbacks<T>['move'];
  onEnter?: DndObserverEventCallbacks<T>['enter'];
  onLeave?: DndObserverEventCallbacks<T>['leave'];
  onCollide?: DndObserverEventCallbacks<T>['collide'];
  onEnd?: DndObserverEventCallbacks<T>['end'];
  onAddDraggables?: DndObserverEventCallbacks<T>['addDraggables'];
  onRemoveDraggables?: DndObserverEventCallbacks<T>['removeDraggables'];
  onAddDroppables?: DndObserverEventCallbacks<T>['addDroppables'];
  onRemoveDroppables?: DndObserverEventCallbacks<T>['removeDroppables'];
  onDestroy?: DndObserverEventCallbacks<T>['destroy'];
}
```

## Notes

- The observer is destroyed automatically when the component is disposed.
- Creating a new `collisionDetector` reference triggers recreation of the whole observer.
- Callbacks are ready as soon as the hook returns, including for registrations made during component setup.
- For reactive callbacks, pass a settings accessor that returns the current handlers.
- SSR-safe: returns `() => null` on the server.
