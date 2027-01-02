import { Draggable, PointerSensor } from 'dragdoll';

const element = document.querySelector('.draggable') as HTMLElement;
const pointerSensor = new PointerSensor(element);

// The default threshold keeps a click on the link separate from a drag.
new Draggable([pointerSensor], {
  elements: () => [element],
  onStart: () => {
    element.classList.add('dragging');
  },
  onEnd: () => {
    element.classList.remove('dragging');
  },
});
