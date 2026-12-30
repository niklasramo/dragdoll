import type { DndObserver } from 'dragdoll/dnd-observer';
import type { DragContainer, DraggableOptions } from 'dragdoll/draggable';
import { Draggable } from 'dragdoll/draggable';
import type { Sensor } from 'dragdoll/sensors';
import type { Accessor } from 'solid-js';
import {
  batch,
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  onMount,
  untrack,
} from 'solid-js';
import { isServer } from 'solid-js/web';
import { areConfigsEqual } from '../utils/are-configs-equal.js';
import { createDragPreviewProxies } from '../utils/create-drag-preview-proxies.js';
import { dragPreviewStore } from '../utils/drag-preview-store.js';
import type { MaybeAccessor } from '../utils/maybe-accessor.js';
import { resolveMaybeAccessor, resolveMaybeAccessorArray } from '../utils/maybe-accessor.js';
import { useDndObserverContext } from './use-dnd-observer-context.js';

export interface UseDraggableSettings<S extends Sensor = Sensor>
  // Omit container to prevent accidental framework unmount errors
  // when using dragPreview.
  extends Omit<Partial<DraggableOptions<S>>, 'container'> {
  dndObserver?: DndObserver<any> | null;
  // If true, generates a proxy element that receives all drag
  // movements. Your original element stays in place. Use
  // `<DragPreview>` to render visuals into the proxy.
  dragPreview?: boolean;
  // The container element to reparent drag preview proxy elements
  // into during drag. Defaults to the source document's body.
  // Useful for Shadow DOM or scoped z-index contexts. Only used
  // when `dragPreview` is true.
  dragPreviewContainer?: DragContainer | (() => DragContainer);
  // If set to a positive number, enables exit animation for drag
  // previews. On drag end the proxy stays alive in an "exiting"
  // state. The `DragPreview` render props receive `exiting: true`
  // and a `done()` callback. Call `done()` when your animation
  // finishes to remove the proxy. If `done()` is not called
  // within this many milliseconds the proxy is removed
  // automatically as a safety fallback. Only used when
  // `dragPreview` is true.
  dragPreviewExitTimeout?: number;
}

// Pull the underlying sensor type out of one entry in the sensors
// array. Strips `Accessor<>` and `| null`, falling back to `never`
// for plain `null` literals or `() => null` accessors.
type SensorOf<E> = E extends Accessor<infer V> ? Exclude<V, null> : never;

// Derive the effective sensor type from the full sensors array. With
// mixed inputs (e.g. `[pointerAccessor, keyboardAccessor]`) it widens
// to a union of the concrete sensor classes. Empty / all-`null`
// arrays fall back to the default `Sensor`.
type SensorsOf<E extends readonly unknown[]> =
  Extract<SensorOf<E[number]>, Sensor> extends infer R
    ? [R] extends [never]
      ? Sensor
      : R extends Sensor
        ? R
        : Sensor
    : Sensor;

// `S` is derived from `E` (the sensors array) via `SensorsOf<E>`.
// Splitting inference into two generics — first capture the sensors
// tuple as `E`, then compute `S` — sidesteps TS's reluctance to
// widen across multiple `Accessor<...>` candidates in a single
// inference position. Callers get a draggable typed against the
// actual sensors they passed without an explicit `<S>` annotation,
// for both single and mixed sensor arrays.
export function useDraggable<
  E extends readonly (Accessor<Sensor | null> | null)[],
  S extends Sensor = SensorsOf<E>,
>(
  sensors: E,
  settings?: MaybeAccessor<UseDraggableSettings<S> | undefined>,
): Accessor<Draggable<S> | null> {
  if (isServer) return () => null;

  const getResolvedSensors = createMemo(() => {
    return (
      Array.isArray(sensors)
        ? resolveMaybeAccessorArray(sensors)
        : (resolveMaybeAccessor(sensors) ?? [])
    ).filter((sensor): sensor is S => Boolean(sensor)) as readonly S[];
  });

  const getSettings = createMemo(() => resolveMaybeAccessor(settings));
  const getId = createMemo(() => getSettings()?.id);
  const getDndObserver = createMemo(() => getSettings()?.dndObserver);
  const getDraggableOptions = createMemo(() => {
    const current = getSettings();
    if (!current) return undefined;
    const {
      dndObserver: _ignoredObserver,
      id: _ignoredId,
      elements: _ignoredElements,
      dragPreviewContainer: _ignoredContainer,
      dragPreviewExitTimeout: _ignoredExitTimeout,
      ...rest
    } = current;
    return rest as Partial<DraggableOptions<S>> & { dragPreview?: boolean };
  });

  const getDndObserverFromContext = useDndObserverContext<any>();
  const getEffectiveDndObserver = createMemo(() => {
    const settingsDndObserver = getDndObserver();
    return settingsDndObserver === undefined ? getDndObserverFromContext() : settingsDndObserver;
  });

  const [getDraggable, setDraggable] = createSignal<Draggable<S> | null>(null);

  // Refs (plain variables, not signals) for imperative tracking.
  let draggableRef: Draggable<S> | null = null;
  let appliedIdRef = getId();
  let appliedSettingsRef = getDraggableOptions();
  let appliedDndObserverRef = getEffectiveDndObserver();

  let resolvedDragPreviewContainer: DragContainer | null = null;

  const destroyDraggable = () => {
    if (!draggableRef) return;
    draggableRef.destroy();
    draggableRef = null;
    appliedSettingsRef = undefined;
    setDraggable(null);
  };

  const createDraggableInstance = () => {
    batch(() => {
      destroyDraggable();
      const resolvedSensors = untrack(getResolvedSensors);
      if (!resolvedSensors.length) return;
      const options = untrack(getDraggableOptions);
      const id = untrack(getId);
      const isDragPreview = options?.dragPreview;

      const instance = new Draggable<S>(resolvedSensors, {
        id,
        ...options,
        // Override elements dynamically for drag preview support.
        elements(data) {
          const currentSettings = untrack(getSettings);
          const sources = currentSettings?.elements?.(data) ?? null;

          if (!currentSettings?.dragPreview || !sources || sources.length === 0) {
            return sources;
          }

          const opt = currentSettings.dragPreviewContainer;
          const previewContainer =
            (typeof opt === 'function' ? opt() : opt) || sources[0].ownerDocument.body;

          // Create proxy elements for drag preview.
          const proxies = createDragPreviewProxies(sources, previewContainer);
          resolvedDragPreviewContainer = previewContainer;
          const onDragEnd = () => {
            if (resolvedDragPreviewContainer === previewContainer) {
              resolvedDragPreviewContainer = null;
            }
            const exitTimeout = untrack(getSettings)?.dragPreviewExitTimeout || 0;

            if (exitTimeout > 0) {
              for (const el of proxies) el.dataset.exiting = 'true';

              let cleaned = false;
              const cleanup = () => {
                if (cleaned) return;
                cleaned = true;
                clearTimeout(fallbackTimer);
                dragPreviewStore.remove(data.draggable);
                setTimeout(() => {
                  for (const el of proxies) el.remove();
                }, 0);
              };
              const fallbackTimer = setTimeout(cleanup, exitTimeout);
              dragPreviewStore.startExiting(data.draggable, cleanup);
            } else {
              dragPreviewStore.remove(data.draggable);
              setTimeout(() => {
                for (const el of proxies) el.remove();
              }, 0);
            }

            data.draggable.off('end', listenerId);
            data.draggable.off('destroy', listenerId);
          };
          const listenerId = Symbol();
          data.drag['_onStartResolved'] = (started) => {
            if (!started) {
              resolvedDragPreviewContainer = null;
              for (const proxy of proxies) proxy.remove();
              return;
            }
            data.draggable.on('end', onDragEnd, listenerId);
            data.draggable.on('destroy', onDragEnd, listenerId);
            dragPreviewStore.add(data.draggable, sources, proxies);
          };

          return proxies;
        },
        container: isDragPreview ? () => resolvedDragPreviewContainer : null,
      });

      // Add to dnd observer.
      const dndObserver = untrack(getEffectiveDndObserver);
      dndObserver?.addDraggables([instance]);

      // Update refs and state.
      draggableRef = instance;
      appliedIdRef = id;
      appliedSettingsRef = options;
      appliedDndObserverRef = dndObserver;
      setDraggable(instance);
    });
  };

  // Handle sensors change. When the draggable already exists we
  // assign directly to `draggable.sensors` instead of destroying
  // and recreating the instance. The core's setter diffs the
  // arrays and only (un)binds the sensors that actually changed,
  // which preserves any in-progress drag state.
  createEffect(() => {
    const resolvedSensors = getResolvedSensors();

    if (!resolvedSensors.length) {
      destroyDraggable();
      return;
    }

    const draggable = draggableRef;
    if (!draggable) {
      createDraggableInstance();
      return;
    }

    if (draggable.sensors !== resolvedSensors) {
      draggable.sensors = resolvedSensors;
    }
  });

  // Handle id change.
  createEffect(() => {
    const id = getId();
    if (!draggableRef || appliedIdRef === id) return;
    createDraggableInstance();
  });

  // Handle dndObserver change.
  createEffect(() => {
    const currentObserver = getEffectiveDndObserver();
    if (appliedDndObserverRef === currentObserver) return;
    const current = draggableRef;
    if (current) {
      appliedDndObserverRef?.removeDraggables([current]);
      currentObserver?.addDraggables([current]);
    }
    appliedDndObserverRef = currentObserver;
  });

  // Handle settings change.
  createEffect(() => {
    const nextSettings = getDraggableOptions();
    const current = draggableRef;
    if (!current || areConfigsEqual(appliedSettingsRef, nextSettings)) return;

    // Keep the proxy wrapper. It already reads the latest elements callback.
    current.updateSettings({
      ...current['_parseSettings'](nextSettings),
      elements: current.settings.elements,
      container: nextSettings?.dragPreview ? () => resolvedDragPreviewContainer : null,
    });

    const groupsChanged = nextSettings?.dndGroups !== appliedSettingsRef?.dndGroups;
    if (groupsChanged) appliedDndObserverRef?.clearTargets(current);
    if (
      groupsChanged ||
      nextSettings?.computeClientRect !== appliedSettingsRef?.computeClientRect
    ) {
      appliedDndObserverRef?.detectCollisions(current);
    }

    appliedSettingsRef = nextSettings;
  });

  // Destroy before the owning component releases its event subscriptions.
  onMount(() => onCleanup(destroyDraggable));

  return getDraggable;
}
