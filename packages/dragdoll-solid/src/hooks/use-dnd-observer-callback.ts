import type { DndObserver, DndObserverEventCallbacks } from 'dragdoll/dnd-observer';
import type { CollisionData } from 'dragdoll/dnd-observer/collision-detector';
import { createEventSubscription } from '../utils/create-event-subscription.js';
import type { MaybeAccessor } from '../utils/maybe-accessor.js';
import { resolveMaybeAccessor } from '../utils/maybe-accessor.js';
import { useDndObserverContext } from './use-dnd-observer-context.js';

export function useDndObserverCallback<
  T extends CollisionData = CollisionData,
  K extends keyof DndObserverEventCallbacks<T> = keyof DndObserverEventCallbacks<T>,
>(
  eventType: K,
  callback: MaybeAccessor<DndObserverEventCallbacks<T>[K] | undefined>,
  dndObserver?: MaybeAccessor<DndObserver<T> | null>,
) {
  const observerFromContext = useDndObserverContext<T>();
  createEventSubscription(callback, (listener) => {
    const observer =
      dndObserver === undefined ? observerFromContext() : resolveMaybeAccessor(dndObserver);
    if (!observer) return;
    const id = observer.on(eventType, listener);
    return () => observer.off(eventType, id);
  });
}
