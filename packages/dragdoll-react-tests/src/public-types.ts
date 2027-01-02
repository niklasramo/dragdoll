import { type PointerSensor, type PointerSensorEvents, startOffsetModifier } from 'dragdoll';
import { useDraggable, usePointerSensor } from 'dragdoll-react';

const [pointer] = usePointerSensor();
const sensors = [pointer] as const;
const draggable = useDraggable(sensors, { positionModifiers: [startOffsetModifier] });
draggable?.sensors[0].drag?.pointerId;
useDraggable<PointerSensor>(sensors, { positionModifiers: [startOffsetModifier] });

interface CustomEvents extends PointerSensorEvents {
  start: PointerSensorEvents['start'] & { detail?: number };
}

usePointerSensor<CustomEvents>({
  onStart: (event) => event.detail?.toFixed(),
});
