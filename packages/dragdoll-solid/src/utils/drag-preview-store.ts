import type { AnyDraggable } from 'dragdoll/draggable';

type SourceElements = readonly (HTMLElement | SVGSVGElement)[];

export interface DragPreviewState {
  draggable: AnyDraggable;
  sources: SourceElements;
  proxies: readonly HTMLElement[];
  exiting: boolean;
  done: () => void;
}

const NOOP = () => {};
const entries = new WeakMap<AnyDraggable, DragPreviewState>();
const listeners = new WeakMap<AnyDraggable, Set<() => void>>();

function notify(draggable: AnyDraggable) {
  listeners.get(draggable)?.forEach((listener) => listener());
}

export const dragPreviewStore = {
  add(draggable: AnyDraggable, sources: SourceElements, proxies: readonly HTMLElement[]) {
    // Finish any previous exit before its timeout can remove the new entry.
    entries.get(draggable)?.done();
    entries.set(draggable, { draggable, sources, proxies, exiting: false, done: NOOP });
    notify(draggable);
  },
  startExiting(draggable: AnyDraggable, done: () => void) {
    const entry = entries.get(draggable);
    if (!entry) return;
    entries.set(draggable, { ...entry, exiting: true, done });
    notify(draggable);
  },
  remove(draggable: AnyDraggable) {
    if (entries.delete(draggable)) notify(draggable);
  },
  subscribe(draggable: AnyDraggable | null, listener: () => void) {
    if (!draggable) return NOOP;
    let group = listeners.get(draggable);
    if (!group) {
      group = new Set();
      listeners.set(draggable, group);
    }
    group.add(listener);
    return () => {
      group.delete(listener);
      if (!group.size) listeners.delete(draggable);
    };
  },
  getSnapshot(draggable: AnyDraggable | null) {
    return draggable ? (entries.get(draggable) ?? null) : null;
  },
};
