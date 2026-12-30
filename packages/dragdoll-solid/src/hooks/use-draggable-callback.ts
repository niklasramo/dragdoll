import type {
  Draggable,
  DraggableEventCallback,
  DraggableEventCallbacks,
} from 'dragdoll/draggable';
import type { Sensor } from 'dragdoll/sensors';
import { createEventSubscription } from '../utils/create-event-subscription.js';
import type { MaybeAccessor } from '../utils/maybe-accessor.js';
import { resolveMaybeAccessor } from '../utils/maybe-accessor.js';

export function useDraggableCallback<
  S extends Sensor = Sensor,
  K extends keyof DraggableEventCallbacks<S> = keyof DraggableEventCallbacks<S>,
>(
  draggableInput: MaybeAccessor<Draggable<S> | null>,
  eventType: K,
  callback: MaybeAccessor<DraggableEventCallback<S, K> | undefined>,
) {
  createEventSubscription(callback, (listener) => {
    const draggable = resolveMaybeAccessor(draggableInput);
    if (!draggable) return;
    const id = draggable.on(eventType, listener);
    return () => draggable.off(eventType, id);
  });
}
