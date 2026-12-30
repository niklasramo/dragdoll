import { Draggable, getLocalOffset, KeyboardMotionSensor, PointerSensor } from 'dragdoll';

const cards = Array.from(document.querySelectorAll<HTMLElement>('.card.draggable'));
const sensors = cards.flatMap((card) => [new PointerSensor(card), new KeyboardMotionSensor(card)]);

// The whole group moves as one, whichever card starts the drag.
new Draggable(sensors, {
  elements: () => {
    const clones = cards.map((card) => {
      const clone = card.cloneNode(true) as HTMLElement;
      clone.inert = true;
      clone.classList.add('dragging');
      Object.assign(clone.style, {
        position: 'absolute',
        left: '0',
        top: '0',
        margin: '0',
        pointerEvents: 'none',
        contain: 'layout',
      });
      card.parentElement!.appendChild(clone);
      return clone;
    });

    // Align each preview under its own transformed parent before reparenting.
    const offsets = clones.map((clone, i) => {
      const { x, y } = cards[i].getBoundingClientRect();
      return getLocalOffset(clone, x, y);
    });
    clones.forEach((clone, i) => {
      clone.style.left = `${offsets[i].x}px`;
      clone.style.top = `${offsets[i].y}px`;
    });
    return clones;
  },
  container: () => document.body,
  onStart: () => {
    for (const card of cards) card.classList.add('dragging');
  },
  onEnd: ({ items }) => {
    // Convert each preview's final position to its card's local coordinates.
    // Finish measuring the whole group before moving any cards.
    const translations = items.map(({ clientRect }, i) => {
      const card = cards[i];
      const offset = getLocalOffset(card, clientRect.x, clientRect.y);
      const [x, y] = card.style.translate.split(' ').map(parseFloat);
      return `${(x || 0) + offset.x}px ${(y || 0) + offset.y}px`;
    });

    cards.forEach((card, i) => {
      card.style.translate = translations[i];
      card.classList.remove('dragging');
      items[i].element.remove();
    });
  },
});
