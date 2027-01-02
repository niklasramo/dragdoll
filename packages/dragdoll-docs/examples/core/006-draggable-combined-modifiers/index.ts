import {
  createContainmentModifier,
  Draggable,
  KeyboardSensor,
  PointerSensor,
  startOffsetModifier,
} from 'dragdoll';

const GRID = 40;

const element = document.querySelector('.draggable') as HTMLElement;
const pointerSensor = new PointerSensor(element);

const keyboardSensor = new KeyboardSensor(element, { moveDistance: { x: GRID, y: GRID } });

new Draggable([pointerSensor, keyboardSensor], {
  elements: () => [element],
  positionModifiers: [
    startOffsetModifier,
    createContainmentModifier(
      () => ({
        x: 0,
        y: 0,
        width: window.innerWidth,
        height: window.innerHeight,
      }),
      { snapX: GRID, snapY: GRID },
    ),
  ],
  onStart: () => {
    element.classList.add('dragging');
  },
  onEnd: () => {
    element.classList.remove('dragging');
  },
});
