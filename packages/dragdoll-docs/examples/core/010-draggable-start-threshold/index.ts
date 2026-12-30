import { Draggable, PointerSensor } from 'dragdoll';

let zIndex = 0;

const element = document.querySelector('.draggable') as HTMLElement;
const pointerSensor = new PointerSensor(element);

// No startPredicate or positionModifiers needed — the library defaults handle a
// draggable link out of the box:
// - Mouse/pen: a small movement threshold lets a plain click navigate the link,
//   while moving past it starts a drag.
// - Touch: a long-press starts the drag; below that, native scrolling works.
// - preventClickOnEnd (on by default) blocks the click after a real drag.
// - startOffsetModifier (a default position modifier) keeps the element glued to
//   the pointer once the drag commits past the threshold.
// To customize the timings, pass `createDefaultStartPredicate({ ... })`.
new Draggable([pointerSensor], {
  elements: () => [element],
  onStart: () => {
    element.classList.add('dragging');
    element.style.zIndex = `${++zIndex}`;
  },
  onEnd: () => {
    element.classList.remove('dragging');
  },
});
