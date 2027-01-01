import type { Sensor, SensorEvents } from '../../sensors/sensor.js';
import type { Point } from '../../types.js';
import type { DraggableModifierData } from '../draggable.js';

export interface StartOffsetSensorEvents extends SensorEvents {
  start: SensorEvents['start'] & { startX?: number; startY?: number };
  move: SensorEvents['move'] & { startX?: number; startY?: number };
}

export interface StartOffsetSensor extends Sensor<StartOffsetSensorEvents> {
  drag?: {
    startX?: number;
    startY?: number;
  } | null;
}

// Keep the concrete sensor type when composing modifiers.
export const startOffsetModifier = <S extends Sensor>(
  change: Point,
  { phase, drag }: DraggableModifierData<S>,
): Point => {
  if (phase === 'start') {
    const sensorDrag = (drag.sensor as StartOffsetSensor).drag;
    const startEvent = drag.startEvent as StartOffsetSensorEvents['start'];
    const startX = sensorDrag?.startX ?? startEvent.startX;
    const startY = sensorDrag?.startY ?? startEvent.startY;

    if (startX !== undefined && startY !== undefined) {
      change.x += startEvent.x - startX;
      change.y += startEvent.y - startY;
    }
  }
  return change;
};
