import { Draggable, KeyboardMotionSensor, PointerSensor } from 'dragdoll';

const cards = Array.from(document.querySelectorAll<HTMLElement>('.card.draggable'));
const sensors = cards.flatMap((card) => [new PointerSensor(card), new KeyboardMotionSensor(card)]);

// The whole group moves as one, whichever card starts the drag.
new Draggable(sensors, {
  elements: () => cards,
  onStart: () => {
    for (const card of cards) card.classList.add('dragging');
  },
  onEnd: () => {
    for (const card of cards) card.classList.remove('dragging');
  },
});
