import type { Sensor, SensorEvents } from 'dragdoll/sensors';
import { createEventSubscription } from '../utils/create-event-subscription.js';
import type { MaybeAccessor } from '../utils/maybe-accessor.js';
import { resolveMaybeAccessor } from '../utils/maybe-accessor.js';

export function useSensorCallback<
  E extends SensorEvents = SensorEvents,
  K extends keyof E = keyof E,
>(
  sensorInput: MaybeAccessor<Sensor<E> | null>,
  eventType: K,
  callback?: MaybeAccessor<((eventData: E[K]) => void) | undefined>,
) {
  createEventSubscription(callback, (listener) => {
    const sensor = resolveMaybeAccessor(sensorInput);
    if (!sensor) return;
    const id = sensor.on(eventType, listener);
    return () => sensor.off(eventType, id);
  });
}
