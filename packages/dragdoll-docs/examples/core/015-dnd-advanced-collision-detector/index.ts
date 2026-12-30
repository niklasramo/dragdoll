import {
  AdvancedCollisionData,
  AdvancedCollisionDetector,
  AnyDraggable,
  autoScrollPlugin,
  createDefaultStartPredicate,
  DndObserver,
  DndObserverEventType,
  Draggable,
  Droppable,
  KeyboardMotionSensor,
  PointerSensor,
} from 'dragdoll';

// Shared, stateless default start predicate. Composing it (instead of starting
// immediately) gives touch devices the long-press behavior, which keeps native
// scrolling (the lists scroll!) working and stops the browser from cancelling
// the drag when it would otherwise claim the gesture as a scroll.
const defaultPredicate = createDefaultStartPredicate<PointerSensor | KeyboardMotionSensor>();

// Keep track of the best match droppable.
const bestMatchMap: Map<AnyDraggable, Droppable> = new Map();
const originalElementMap: Map<string, HTMLElement> = new Map();

const dragContainer = document.getElementById('drag-container') as HTMLElement;
const ANIMATION_EPSILON = 0.5;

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
  clone.setAttribute('aria-hidden', 'true');
  clone.setAttribute('data-id', draggableId);
  clone.tabIndex = -1;
  dragContainer.appendChild(clone);
  return clone;
}

function cleanupDrag(
  previewElement: HTMLElement | null,
  originalElement: HTMLElement | null,
  bestMatch: Droppable | null,
  draggable: AnyDraggable,
) {
  previewElement?.remove();
  originalElement?.classList.remove('dragging', 'hidden');
  bestMatch?.element?.removeAttribute('data-draggable-over');
  bestMatchMap.delete(draggable);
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
  const borderLeft = parseFloat(style.borderLeftWidth || '0') || 0;
  const borderTop = parseFloat(style.borderTopWidth || '0') || 0;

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
      // Move a fixed-position clone, not the focused original element.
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

  const originalElement = originalElementMap.get(draggableId) || null;

  // Find out the original container and the target container based on the best
  // match droppable.
  const bestMatch = bestMatchMap.get(draggable);
  const originalContainer = originalElement?.parentElement as HTMLElement | null;
  const targetContainer =
    !canceled && bestMatch ? (bestMatch.element as HTMLElement) : originalContainer;

  if (!originalElement || !originalContainer || !targetContainer) {
    cleanupDrag(previewElement, originalElement, bestMatch || null, draggable);
    return;
  }

  const baseLeft = parseFloat(previewElement.style.left || '0');
  const baseTop = parseFloat(previewElement.style.top || '0');
  const targetPos = getTargetPosition(targetContainer);
  const currentPos = previewElement.getBoundingClientRect();
  const deltaX = targetPos.left - currentPos.left;
  const deltaY = targetPos.top - currentPos.top;

  // If draggable moved into a different container, commit the original hidden
  // element to the new slot.
  if (originalContainer !== targetContainer) {
    targetContainer.appendChild(originalElement);

    // Move the data-draggable-contained attribute to the target container.
    originalContainer.removeAttribute('data-draggable-contained');
    targetContainer.setAttribute('data-draggable-contained', draggableId);
  }

  // Skip animation if the element is already at its target position.
  if (Math.abs(deltaX) < ANIMATION_EPSILON && Math.abs(deltaY) < ANIMATION_EPSILON) {
    cleanupDrag(previewElement, originalElement, bestMatch || null, draggable);
    return;
  }

  const finalTranslateX = targetPos.left - baseLeft;
  const finalTranslateY = targetPos.top - baseTop;

  previewElement.classList.add('animating');
  previewElement.clientHeight;
  previewElement.style.transform = `translate(${finalTranslateX}px, ${finalTranslateY}px)`;

  const onTransitionEnd = (e: TransitionEvent) => {
    if (e.target === previewElement && e.propertyName === 'transform') {
      cleanupDrag(previewElement, originalElement, bestMatch || null, draggable);
      document.body.removeEventListener('transitionend', onTransitionEnd);
    }
  };
  document.body.addEventListener('transitionend', onTransitionEnd);
});
