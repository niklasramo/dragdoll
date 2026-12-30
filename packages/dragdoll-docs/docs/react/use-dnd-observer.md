# useDndObserver

A React hook that creates and returns a [`DndObserver`](/dnd-observer) instance for observing collisions between `Draggable` and `Droppable` instances.

The observer is automatically destroyed when the component unmounts.

## Usage

```tsx
import { DndObserverContext, useDndObserver } from 'dragdoll-react';

function App() {
  const dndObserver = useDndObserver({
    onEnter: ({ draggable, addedContacts }) => {
      for (const target of addedContacts) console.log(draggable.id, 'entered', target.id);
    },
    onLeave: ({ draggable, removedContacts }) => {
      for (const target of removedContacts) console.log(draggable.id, 'left', target.id);
    },
  });

  return (
    <DndObserverContext.Provider value={dndObserver}>
      <main>{/* Your draggables and droppables */}</main>
    </DndObserverContext.Provider>
  );
}
```

## Signature

```ts
function useDndObserver<T extends CollisionData = CollisionData>(
  settings?: UseDndObserverOptions<T>,
): DndObserver<T> | null;
```

## Parameters

### settings

```ts
type settings = UseDndObserverSettings<T>;
```

Configuration settings for the `DndObserver`.

> [!WARNING]
> You **MUST** memoize the settings object (e.g. with `useMemo`) to prevent unnecessary re-evaluations and performance issues.

#### collisionDetector

```ts
type collisionDetector = (observer: DndObserver<T>) => CollisionDetector<T>;
```

A factory function that receives the `DndObserver` instance and returns a [`CollisionDetector`](/collision-detector). By default, if `undefined`, a default `CollisionDetector` will be created.

> [!IMPORTANT]  
> Make sure to memoize the collision detector factory function as the `DndObserver` will be recreated whenever this setting changes.

See the [CollisionDetector](/collision-detector) docs for subclassing examples.

- Optional.
- Default is `undefined`.

#### onStart

```ts
type onStart = DndObserverEventCallbacks<T>['start'];
```

A callback function that is called when a draggable starts being dragged.

- Optional.
- Default is `undefined`.

#### onMove

```ts
type onMove = DndObserverEventCallbacks<T>['move'];
```

A callback function that is called when a draggable is moved.

- Optional.
- Default is `undefined`.

#### onEnter

```ts
type onEnter = DndObserverEventCallbacks<T>['enter'];
```

A callback function that is called when a draggable enters a droppable.

- Optional.
- Default is `undefined`.

#### onLeave

```ts
type onLeave = DndObserverEventCallbacks<T>['leave'];
```

A callback function that is called when a draggable leaves a droppable.

- Optional.
- Default is `undefined`.

#### onCollide

```ts
type onCollide = DndObserverEventCallbacks<T>['collide'];
```

A callback function that is called when a draggable collides with a droppable.

- Optional.
- Default is `undefined`.

#### onEnd

```ts
type onEnd = DndObserverEventCallbacks<T>['end'];
```

A callback function that is called when a draggable stops being dragged.

- Optional.
- Default is `undefined`.

#### onAddDraggables

```ts
type onAddDraggables = DndObserverEventCallbacks<T>['addDraggables'];
```

A callback function that is called when a draggable is added to the observer.

- Optional.
- Default is `undefined`.

#### onRemoveDraggables

```ts
type onRemoveDraggables = DndObserverEventCallbacks<T>['removeDraggables'];
```

A callback function that is called when a draggable is removed from the observer.

- Optional.
- Default is `undefined`.

#### onAddDroppables

```ts
type onAddDroppables = DndObserverEventCallbacks<T>['addDroppables'];
```

A callback function that is called when a droppable is added to the observer.

- Optional.
- Default is `undefined`.

#### onRemoveDroppables

```ts
type onRemoveDroppables = DndObserverEventCallbacks<T>['removeDroppables'];
```

A callback function that is called when a droppable is removed from the observer.

- Optional.
- Default is `undefined`.

#### onDestroy

```ts
type onDestroy = () => void;
```

Called once without arguments when the observer is destroyed, including when the component unmounts.

- Optional.
- Default is `undefined`.

## Return Value

```ts
type returnValue = DndObserver<T> | null;
```

Returns the [`DndObserver`](/dnd-observer) instance or `null` if not yet initialized.

## Types

### UseDndObserverSettings

```ts
// Import
import type { UseDndObserverSettings } from 'dragdoll-react';

// Interface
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
