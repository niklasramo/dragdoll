import type { DndObserverEventCallbacks, DndObserverOptions } from 'dragdoll/dnd-observer';
import { DndObserver, DndObserverEventType } from 'dragdoll/dnd-observer';
import type { CollisionData } from 'dragdoll/dnd-observer/collision-detector';
import { createMemo, createRenderEffect, onCleanup } from 'solid-js';
import { isServer } from 'solid-js/web';
import type { MaybeAccessor } from '../utils/maybe-accessor.js';
import { resolveMaybeAccessor } from '../utils/maybe-accessor.js';

export interface UseDndObserverSettings<T extends CollisionData = CollisionData> {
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

export function useDndObserver<T extends CollisionData = CollisionData>(
  settingsInput: MaybeAccessor<UseDndObserverSettings<T> | undefined> = undefined,
) {
  if (isServer) return () => null;

  const settings = createMemo(() => resolveMaybeAccessor(settingsInput));
  const collisionDetector = createMemo(() => settings()?.collisionDetector);

  // The observer must exist synchronously when children register.
  const dndObserver = createMemo(() => {
    const observer = new DndObserver<T>({ collisionDetector: collisionDetector() });
    onCleanup(() => observer.destroy());
    return observer;
  });

  // The observer owns these listeners and removes them after emitting destroy.
  // Effect cleanup would detach them before the owner disposes the observer.
  const listenerId = Symbol();
  function bind<K extends keyof DndObserverEventCallbacks<T>>(
    type: K,
    getCallback: () => DndObserverEventCallbacks<T>[K] | undefined,
  ) {
    const callback = createMemo(getCallback);
    createRenderEffect(() => {
      const observer = dndObserver();
      const listener = callback();
      if (observer.isDestroyed) return;
      if (listener) observer.on(type, listener, listenerId);
      else observer.off(type, listenerId);
    });
  }

  bind(DndObserverEventType.Start, () => settings()?.onStart);
  bind(DndObserverEventType.Move, () => settings()?.onMove);
  bind(DndObserverEventType.Enter, () => settings()?.onEnter);
  bind(DndObserverEventType.Leave, () => settings()?.onLeave);
  bind(DndObserverEventType.Collide, () => settings()?.onCollide);
  bind(DndObserverEventType.End, () => settings()?.onEnd);
  bind(DndObserverEventType.AddDraggables, () => settings()?.onAddDraggables);
  bind(DndObserverEventType.RemoveDraggables, () => settings()?.onRemoveDraggables);
  bind(DndObserverEventType.AddDroppables, () => settings()?.onAddDroppables);
  bind(DndObserverEventType.RemoveDroppables, () => settings()?.onRemoveDroppables);
  bind(DndObserverEventType.Destroy, () => settings()?.onDestroy);

  return dndObserver;
}
