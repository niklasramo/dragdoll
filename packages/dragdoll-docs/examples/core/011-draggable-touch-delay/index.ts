import {
  createDefaultStartPredicate,
  Draggable,
  KeyboardMotionSensor,
  PointerSensor,
} from 'dragdoll';

const element = document.querySelector('.draggable') as HTMLElement;
const pointerSensor = new PointerSensor(element);

const keyboardSensor = new KeyboardMotionSensor(element);

new Draggable([pointerSensor, keyboardSensor], {
  elements: () => [element],
  // Require a one-second hold on touchscreens.
  startPredicate: createDefaultStartPredicate({ touchStartDelay: 1000 }),
  onStart: () => {
    element.classList.add('dragging');
  },
  onEnd: () => {
    element.classList.remove('dragging');
  },
});
