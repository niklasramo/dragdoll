import type { AnyDraggable } from 'dragdoll/draggable';
import type { Accessor } from 'solid-js';
import { createRenderEffect, createSignal, onCleanup } from 'solid-js';
import { type DragPreviewState, dragPreviewStore } from '../utils/drag-preview-store.js';
import type { MaybeAccessor } from '../utils/maybe-accessor.js';
import { resolveMaybeAccessor } from '../utils/maybe-accessor.js';

export type { DragPreviewState } from '../utils/drag-preview-store.js';

export function useDragPreview(
  draggableInput: MaybeAccessor<AnyDraggable | null>,
): Accessor<DragPreviewState | null> {
  const [preview, setPreview] = createSignal<DragPreviewState | null>(null);

  createRenderEffect(() => {
    const draggable = resolveMaybeAccessor(draggableInput);
    const update = () => setPreview(dragPreviewStore.getSnapshot(draggable));
    update();
    onCleanup(dragPreviewStore.subscribe(draggable, update));
  });

  return preview;
}
