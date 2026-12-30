import { createDefaultStartPredicate, Draggable, PointerSensor } from 'dragdoll';

const element = document.querySelector('.draggable') as HTMLElement;
const pointerSensor = new PointerSensor(element);

new Draggable<PointerSensor>([pointerSensor], {
  elements: () => [element],
  // Customize the touch long-press delay (the default is 250ms). Start-offset
  // compensation is on by default, so no position modifier is needed here.
  startPredicate: createDefaultStartPredicate({ touchStartDelay: 1000 }),
  onStart: () => {
    element.classList.add('dragging');
  },
  onEnd: () => {
    element.classList.remove('dragging');
  },
});
