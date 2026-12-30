import {
  createDefaultStartPredicate,
  Draggable,
  KeyboardMotionSensor,
  PointerSensor,
} from 'dragdoll';

// Shared, stateless default start predicate. Composing it (instead of starting
// immediately) gives touch devices the long-press behavior, which keeps native
// scrolling working and stops the browser from cancelling the drag when it would
// otherwise claim the gesture as a scroll.
const defaultPredicate = createDefaultStartPredicate<PointerSensor | KeyboardMotionSensor>();

const draggableElements = [...document.querySelectorAll('.draggable')] as HTMLElement[];

draggableElements.forEach((element) => {
  const otherElements = draggableElements.filter((el) => el !== element);
  const pointerSensor = new PointerSensor(element);
  const keyboardSensor = new KeyboardMotionSensor(element);
  new Draggable([pointerSensor, keyboardSensor], {
    elements: () => {
      return [element, ...otherElements];
    },
    // Don't re-start while already dragging; otherwise defer to the default.
    startPredicate: (data) =>
      element.classList.contains('dragging') ? false : defaultPredicate(data),
    onStart: (drag) => {
      drag.items.forEach((item) => {
        item.element.classList.add('dragging');
      });
    },
    onEnd: (drag) => {
      drag.items.forEach((item) => {
        item.element.classList.remove('dragging');
      });
    },
  });
});
