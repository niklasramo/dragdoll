import { Draggable, KeyboardMotionSensor, PointerSensor } from 'dragdoll';

const element = document.querySelector('.draggable') as HTMLElement;
const handle = element.querySelector('.handle') as HTMLElement;
const pointerSensor = new PointerSensor(handle);
const keyboardSensor = new KeyboardMotionSensor(element);
new Draggable([pointerSensor, keyboardSensor], {
  elements: () => [element],
  // The handle has touch-action: none, so dragging can start immediately.
  startPredicate: () => true,
  onStart: ({ sensor }) => {
    const input = sensor instanceof PointerSensor ? 'pointer' : 'keyboard';
    element.classList.add('dragging', `${input}-dragging`);
  },
  onEnd: () => {
    element.classList.remove('dragging', 'pointer-dragging', 'keyboard-dragging');
  },
});
