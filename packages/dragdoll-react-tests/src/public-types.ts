import { type PointerSensor, startOffsetModifier } from 'dragdoll';
import { useDraggable, usePointerSensor } from 'dragdoll-react';

const [pointer] = usePointerSensor();
const sensors = [pointer] as const;
const draggable = useDraggable(sensors, { positionModifiers: [startOffsetModifier] });
draggable?.sensors[0].drag?.pointerId;
useDraggable<PointerSensor>(sensors, { positionModifiers: [startOffsetModifier] });
