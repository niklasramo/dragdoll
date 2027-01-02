import {
  type AdvancedCollisionData,
  AdvancedCollisionDetector,
  type AnyDraggable,
  autoScrollPlugin,
  createDefaultStartPredicate,
  DndObserver,
  DndObserverEventType,
  Draggable,
  Droppable,
  KeyboardMotionSensor,
  PointerSensor,
} from 'dragdoll';

// Preserve the default touch delay so the lists still scroll.
const defaultPredicate = createDefaultStartPredicate<PointerSensor | KeyboardMotionSensor>();

// Keep track of the best match droppable.
const bestMatchMap: Map<AnyDraggable, Droppable> = new Map();
const originalElementMap: Map<string, HTMLElement> = new Map();

const dragContainer = document.getElementById('drag-container') as HTMLElement;

// Get elements.
const scrollContainers = [...document.querySelectorAll('.scroll-list')] as HTMLElement[];
const draggableElements = [...document.querySelectorAll('.draggable')] as HTMLElement[];
const droppableElements = [...document.querySelectorAll('.droppable')] as HTMLElement[];

function createDragPreviewElement(element: HTMLElement, draggableId: string): HTMLElement {
  const rect = element.getBoundingClientRect();
  const clone = element.cloneNode(true) as HTMLElement;
  clone.style.position = 'fixed';
  clone.style.width = `${rect.width}px`;
  clone.style.height = `${rect.height}px`;
  clone.style.left = `${rect.left}px`;
  clone.style.top = `${rect.top}px`;
  clone.style.transform = '';
  clone.classList.add('drag-preview', 'dragging');
  clone.inert = true;
  clone.setAttribute('data-id', draggableId);
  dragContainer.appendChild(clone);
  return clone;
}

function findBestMatch(contacts: ReadonlySet<Droppable>, draggableId: string): Droppable | null {
  for (const droppable of contacts) {
    // Skip if the droppable contains a different draggable.
    const containedDraggableId = droppable.element?.getAttribute('data-draggable-contained') || '';
    if (containedDraggableId && containedDraggableId !== draggableId) {
      continue;
    }

    // Skip if a different draggable is over the droppable.
    const overDraggableId = droppable.element?.getAttribute('data-draggable-over') || '';
    if (overDraggableId && overDraggableId !== draggableId) {
      continue;
    }

    return droppable;
  }

  return null;
}

function getTargetPosition(container: HTMLElement) {
  const rect = container.getBoundingClientRect();
  const style = getComputedStyle(container);
  const borderLeft = parseFloat(style.borderLeftWidth);
  const borderTop = parseFloat(style.borderTopWidth);

  return {
    left: rect.left + borderLeft + 10,
    top: rect.top + borderTop + 10,
  };
}

// Initialize DndObserver.
const dndObserver = new DndObserver<AdvancedCollisionData>({
  collisionDetector: (ctx) => new AdvancedCollisionDetector(ctx),
});

// Create droppables.
const droppables: Droppable[] = [];
for (const droppableElement of droppableElements) {
  const droppable = new Droppable(droppableElement);
  droppables.push(droppable);
}

// Create draggables.
const draggables: AnyDraggable[] = [];
for (const draggableElement of draggableElements) {
  const draggableId = draggableElement.getAttribute('data-id') || '';
  if (draggableId === '') continue;

  originalElementMap.set(draggableId, draggableElement);

  const draggable = new Draggable(
    [new PointerSensor(draggableElement), new KeyboardMotionSensor(draggableElement)],
    {
      // Move a clone so the original can keep keyboard focus.
      elements: () => [createDragPreviewElement(draggableElement, draggableId)],
      frozenStyles: () => ['width', 'height'],
      // Allow the drag to start only if the element is not hidden; otherwise
      // defer to the default predicate (touch long-press, mouse threshold).
      startPredicate: (data) =>
        draggableElement.classList.contains('hidden') ? false : defaultPredicate(data),
      onStart: () => {
        draggableElement.classList.add('dragging', 'hidden');
      },
    },
  ).use(
    // Allow the draggable to scroll the scroll containers when the dragged
    // element is close to its edges.
    autoScrollPlugin({
      targets: scrollContainers.map((scrollContainer) => ({
        element: scrollContainer,
        axis: 'y',
        padding: { top: 0, bottom: 0 },
      })),
    }),
  );
  draggables.push(draggable);
}

// Add droppables and draggables to the dnd observer.
dndObserver.addDroppables(droppables);
dndObserver.addDraggables(draggables);

// On draggable collision with droppables.
dndObserver.on(DndObserverEventType.Collide, ({ draggable, contacts }) => {
  // Get the drag preview element.
  const previewElement = draggable.drag?.items[0].element as HTMLElement | null;
  if (!previewElement) return;

  // Get the draggable id.
  const draggableId = previewElement.getAttribute('data-id') || '';
  if (draggableId === '') return;

  // Get the next best match droppable.
  const nextBestMatch = findBestMatch(contacts, draggableId);

  // Update the best match droppable if it's changed.
  const bestMatch = bestMatchMap.get(draggable);
  if (nextBestMatch !== null && nextBestMatch !== bestMatch) {
    bestMatch?.element?.removeAttribute('data-draggable-over');
    nextBestMatch?.element?.setAttribute('data-draggable-over', draggableId);
    bestMatchMap.set(draggable, nextBestMatch);
  }
});

// On drag end.
dndObserver.on(DndObserverEventType.End, ({ draggable, canceled }) => {
  const previewElement = draggable.drag?.items[0].element as HTMLElement | null;
  if (!previewElement) return;

  const draggableId = previewElement.getAttribute('data-id') || '';
  if (draggableId === '') return;

  const original = originalElementMap.get(draggableId);
  const from = original?.parentElement;
  const match = bestMatchMap.get(draggable);
  const to = canceled ? from : (match?.element ?? from);

  function finish() {
    previewElement?.remove();
    match?.element?.removeAttribute('data-draggable-over');
    bestMatchMap.delete(draggable);
    original?.classList.remove('dragging', 'hidden');
  }

  if (!original || !from || !to) return finish();

  // Measure before moving the original. The preview stays in the overlay.
  const target = getTargetPosition(to as HTMLElement);
  const current = previewElement.getBoundingClientRect();
  const dx = target.left - current.left;
  const dy = target.top - current.top;

  if (from !== to) {
    const focused = document.activeElement === original;
    to.appendChild(original);
    from.removeAttribute('data-draggable-contained');
    to.setAttribute('data-draggable-contained', draggableId);
    if (focused) original.focus({ preventScroll: true });
  }

  if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return finish();
  const animation = previewElement.animate(
    [{ translate: '0px 0px' }, { translate: `${dx}px ${dy}px` }],
    { duration: 300, easing: 'cubic-bezier(0.33, 0.975, 0, 1.65)' },
  );
  animation.onfinish = animation.oncancel = finish;
});
