import type { Sensor, SensorEvents } from '../../sensors/sensor.js';
import type { DraggableModifier } from '../draggable.js';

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

// Typed against the base `Sensor` (it only reads optional `startX`/`startY`), so
// it satisfies `DraggableModifier<S>` for any sensor and can be used as a default
// position modifier or composed cast-free. The optional fields are read
// defensively since the base sensor event/drag types don't declare them.
export const startOffsetModifier: DraggableModifier<Sensor> = (change, { phase, drag }) => {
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
