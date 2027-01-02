import type { AnyDraggable, DraggableDragItem } from 'dragdoll/draggable';
import type { JSX } from 'solid-js';
import { createEffect, createMemo, on, onCleanup, untrack } from 'solid-js';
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

  // Keep static children mounted when only the exit state changes.
  const elements = createMemo(() => result()?.proxies);
  createEffect(
    on(elements, (proxies) => {
      if (!proxies) return;
      for (let index = 0; index < proxies.length; index++) {
        const children = props.children;
        // Solid control flow such as <Show> returns a zero-argument accessor.
        if (typeof children !== 'function' || children.length === 0) {
          insert(proxies[index], children as JSX.Element);
          continue;
        }
        insert(proxies[index], () => {
          const state = result();
          if (!state) return;
          const { draggable, sources, exiting, done } = state;
          // Only preview changes should rerun the render function.
          return untrack(() =>
            children({
              draggable,
              item: exiting ? null : (draggable.drag?.items[index] ?? null),
              index,
              sourceElement: sources[index],
              exiting,
              done,
            }),
          );
        });
      }
      onCleanup(() => {
        for (const proxy of proxies) proxy.replaceChildren();
      });
    }),
  );

  return undefined;
}
