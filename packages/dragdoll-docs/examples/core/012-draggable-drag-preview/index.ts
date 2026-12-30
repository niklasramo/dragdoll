import {
  autoScrollPlugin,
  Draggable,
  getLocalOffset,
  KeyboardMotionSensor,
  PointerSensor,
} from 'dragdoll';

const scrollContainer = document.querySelector('.transform-inner') as HTMLElement;
const cards = document.querySelectorAll<HTMLElement>('.card.draggable');
let zIndex = 0;

cards.forEach((card) => {
  const pointerSensor = new PointerSensor(card);
  const keyboardSensor = new KeyboardMotionSensor(card);
  new Draggable([pointerSensor, keyboardSensor], {
    elements: () => {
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

      // Compute the offset between the original element and the drag preview.
      const cardRect = card.getBoundingClientRect();
      const cloneOffset = getLocalOffset(clone, cardRect.x, cardRect.y);

      // Position the clone at the computed offset.
      clone.style.left = `${cloneOffset.x}px`;
      clone.style.top = `${cloneOffset.y}px`;

      return [clone];
    },
    container: () => document.body,
    onStart: () => {
      card.classList.add('dragging');
    },
    onEnd: (drag) => {
      const dragItem = drag.items[0];

      // Align the original element to the final viewport position of the drag
      // preview.
      const offset = getLocalOffset(card, dragItem.clientRect.x, dragItem.clientRect.y);
      const parts = (getComputedStyle(card).translate || '').split(' ');
      const x = (parseFloat(parts[0]) || 0) + offset.x;
      const y = (parseFloat(parts[1]) || 0) + offset.y;
      card.style.translate = `${x}px ${y}px`;
      card.style.zIndex = String(++zIndex);

      // Remove the drag preview clone.
      dragItem.element.remove();

      // Remove the dragging class.
      card.classList.remove('dragging');
    },
  }).use(
    autoScrollPlugin({
      targets: () => [
        {
          element: scrollContainer,
          axis: 'y',
          padding: { top: Infinity, bottom: Infinity },
        },
      ],
    }),
  );
});
