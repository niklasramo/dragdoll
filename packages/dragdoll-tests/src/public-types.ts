import {
  createDefaultStartPredicate,
  defaultStartPredicate,
  Draggable,
  type DraggableModifier,
  type KeyboardSensor,
  type PointerSensor,
  startOffsetModifier,
} from 'dragdoll';

declare const pointer: PointerSensor;
declare const keyboard: KeyboardSensor;
declare const custom: DraggableModifier<PointerSensor>;

const predicate = createDefaultStartPredicate();
const drag = new Draggable([pointer], {
  positionModifiers: [startOffsetModifier, custom],
  startPredicate: (data) => predicate(data),
});
drag.sensors[0].drag?.pointerId;
drag.updateSettings({ startPredicate: defaultStartPredicate });

new Draggable<PointerSensor | KeyboardSensor>([pointer, keyboard], {
  positionModifiers: [startOffsetModifier],
  onStart({ startEvent }) {
    // @ts-expect-error Keyboard events have no pointer ID.
    startEvent.pointerId;
  },
});
