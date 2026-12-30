import {
  type AnyDraggable,
  DndObserver,
  DndObserverEventType,
  Draggable,
  Droppable,
  KeyboardMotionSensor,
  PointerSensor,
} from 'dragdoll';

let zIndex = 0;

// Initialize dnd observer and get elements
const dndObserver = new DndObserver();
const draggableElements = document.querySelectorAll<HTMLElement>('.draggable');
const droppableElements = document.querySelectorAll<HTMLElement>('.droppable');

// Create droppables
droppableElements.forEach((element) => {
  const droppable = new Droppable(element);
  droppable.data.over = new Set<AnyDraggable>();
  droppable.data.dropped = new Set<AnyDraggable>();
  dndObserver.addDroppables([droppable]);
});

// Create draggables
draggableElements.forEach((element) => {
  const draggable = new Draggable([new PointerSensor(element), new KeyboardMotionSensor(element)], {
    elements: () => [element],
    // Each card has its own sensor and can move independently of the others.
    startPredicate: () => true,
    onStart: () => {
      element.classList.add('dragging');
      element.style.zIndex = `${++zIndex}`;
    },
    onEnd: () => {
      element.classList.remove('dragging');
    },
  });
  dndObserver.addDraggables([draggable]);
});

// One card can highlight only its closest zone. Several cards can share a zone.
const highlighted = new WeakMap<AnyDraggable, Droppable>();

function highlight(card: AnyDraggable, zone?: Droppable, state: 'over' | 'dropped' = 'over') {
  const previous = highlighted.get(card);
  if (previous === zone && state === 'over') return;

  if (previous) {
    for (const name of ['over', 'dropped']) {
      const cards = previous.data[name];
      if (cards.delete(card) && cards.size === 0) {
        previous.element?.classList.remove(`draggable-${name}`);
      }
    }
    highlighted.delete(card);
  }
  if (zone) {
    highlighted.set(card, zone);
    zone.data[state].add(card);
    zone.element?.classList.add(`draggable-${state}`);
  }
}

dndObserver.on(DndObserverEventType.Start, ({ draggable }) => highlight(draggable));

dndObserver.on(DndObserverEventType.Collide, ({ draggable, contacts }) => {
  highlight(draggable, contacts.values().next().value);
});

dndObserver.on(DndObserverEventType.End, ({ draggable, contacts, canceled }) => {
  highlight(draggable, canceled ? undefined : contacts.values().next().value, 'dropped');
});
