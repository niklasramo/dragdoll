import type { AnyDraggable, DraggableDragItem } from 'dragdoll/draggable';
import type { JSX } from 'solid-js';
import { createEffect, on, onCleanup } from 'solid-js';
import { insert } from 'solid-js/web';
import { useDragPreview } from '../hooks/use-drag-preview.js';
import { type MaybeAccessor, resolveMaybeAccessor } from '../utils/maybe-accessor.js';

export interface DragPreviewRenderProps {
  draggable: AnyDraggable;
  item: DraggableDragItem | null;
  index: number;
  sourceElement: HTMLElement | SVGSVGElement;
  exiting: boolean;
  done: () => void;
}

export interface DragPreviewProps {
  draggable: MaybeAccessor<AnyDraggable | null>;
  children?: ((props: DragPreviewRenderProps) => JSX.Element) | JSX.Element;
}

// Renders content directly into drag preview proxy elements.
// Unlike Solid's Portal (which adds a wrapper div), this component
// uses low-level insert() to render directly into each proxy
// element, matching React's createPortal behavior and preserving
// proxy sizing set by createDragPreviewProxies.
export function DragPreview(props: DragPreviewProps) {
  const result = useDragPreview(() => resolveMaybeAccessor(props.draggable));

  // Let the effect own the rendered children and their cleanup. Only a
  // preview change should recreate them.
  createEffect(
    on(result, (state) => {
      if (!state) return;
      const { draggable, sources, proxies, exiting, done } = state;
      for (let index = 0; index < proxies.length; index++) {
        const children = props.children;
        const content =
          typeof children === 'function'
            ? children({
                draggable,
                item: exiting ? null : (draggable.drag?.items[index] ?? null),
                index,
                sourceElement: sources[index],
                exiting,
                done,
              })
            : children;
        insert(proxies[index], content);
      }
      onCleanup(() => {
        for (const proxy of proxies) proxy.replaceChildren();
      });
    }),
  );

  return undefined;
}
