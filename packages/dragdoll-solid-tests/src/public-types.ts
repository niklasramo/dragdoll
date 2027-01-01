import { createSnapModifier, type KeyboardSensor, startOffsetModifier } from 'dragdoll';
import { useDraggable, type UseDraggableSettings, usePointerSensor } from 'dragdoll-solid';

const [pointer] = usePointerSensor();
const draggable = useDraggable([pointer], {
  positionModifiers: [startOffsetModifier, createSnapModifier(10, 10)],
  onStart: (drag) => drag.startEvent.pointerId,
});
draggable()?.sensors[0].drag?.pointerId;
declare const keyboardSettings: UseDraggableSettings<KeyboardSensor>;
// @ts-expect-error Settings cannot replace the sensor type passed to the hook.
useDraggable([pointer], keyboardSettings);
