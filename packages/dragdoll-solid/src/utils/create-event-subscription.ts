import { createEffect, onCleanup } from 'solid-js';
import type { MaybeAccessor } from './maybe-accessor.js';

// A zero-argument listener and an accessor have the same signature. Call
// them only on the event, and forward the event if an accessor returned a
// listener. Ordinary callbacks with arguments can be registered directly.
function createEventCallback<T extends (...args: any[]) => void>(
  callback: MaybeAccessor<T | undefined>,
): T | undefined {
  if (!callback || callback.length) return callback as T | undefined;
  return ((...args: Parameters<T>) => {
    const listener = callback(...args);
    if (typeof listener === 'function') listener(...args);
  }) as T;
}

// Instances are destroyed by their owning computations. Keep listeners
// through that phase, then detach from any surviving external instance.
export function createEventSubscription<T extends (...args: any[]) => void>(
  callback: MaybeAccessor<T | undefined>,
  subscribe: (listener: T) => (() => void) | undefined,
) {
  const listener = createEventCallback(callback);
  if (!listener) return;

  let unsubscribe: (() => void) | undefined;
  createEffect(() => {
    unsubscribe?.();
    unsubscribe = subscribe(listener);
  });
  onCleanup(() => unsubscribe?.());
}
