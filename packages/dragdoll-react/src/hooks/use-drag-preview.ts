import type { AnyDraggable } from 'dragdoll/draggable';
import { useCallback, useSyncExternalStore } from 'react';
import { type DragPreviewState, dragPreviewStore } from '../utils/drag-preview-store.js';

export type { DragPreviewState } from '../utils/drag-preview-store.js';

export function useDragPreview(draggable: AnyDraggable | null): DragPreviewState | null {
  const subscribe = useCallback(
    (listener: () => void) => dragPreviewStore.subscribe(draggable, listener),
    [draggable],
  );
  const getSnapshot = () => dragPreviewStore.getSnapshot(draggable);
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
