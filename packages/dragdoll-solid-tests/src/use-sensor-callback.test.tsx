import { PointerSensor } from 'dragdoll/sensors/pointer';
import {
  useKeyboardMotionSensor,
  useKeyboardSensor,
  usePointerSensor,
  useSensorCallback,
} from 'dragdoll-solid';
import { type Accessor, createRoot, createSignal } from 'solid-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestElement } from './utils/create-test-element.js';
import { flush } from './utils/flush.js';

function emitSensorEvent(sensor: PointerSensor, type: string, data?: Record<string, unknown>) {
  (sensor as any)._emitter.emit(type, { type, x: 0, y: 0, ...data });
}

describe('useSensorCallback', () => {
  let testEl: HTMLElement;

  beforeEach(() => {
    testEl = createTestElement();
  });

  afterEach(() => {
    testEl.remove();
  });

  it('should attach and call event listener', async () => {
    let dispose!: () => void;
    let sensor!: Accessor<PointerSensor | null>;
    const onStart = vi.fn();

    createRoot((d) => {
      dispose = d;
      const [s] = usePointerSensor(undefined, testEl);
      sensor = s;
      useSensorCallback(s, 'start', onStart);
    });

    await flush();
    expect(onStart).not.toHaveBeenCalled();
    emitSensorEvent(sensor()!, 'start');
    expect(onStart).toHaveBeenCalledTimes(1);
    dispose();
  });

  it('uses the latest callback from an accessor and stops listening on disposal', () => {
    const sensor = new PointerSensor(testEl);
    const onStart = vi.fn();
    const [enabled, setEnabled] = createSignal(false);
    const dispose = createRoot((dispose) => {
      useSensorCallback(sensor, 'start', () => (enabled() ? onStart : undefined));
      return dispose;
    });
    try {
      emitSensorEvent(sensor, 'start');
      expect(onStart).not.toHaveBeenCalled();
      setEnabled(true);
      emitSensorEvent(sensor, 'start');
      expect(onStart).toHaveBeenCalledWith({ type: 'start', x: 0, y: 0 });
      dispose();
      emitSensorEvent(sensor, 'start');
      expect(onStart).toHaveBeenCalledTimes(1);
    } finally {
      sensor.destroy();
    }
  });

  it.each(['ref', 'explicit'])(
    'observes sensor destruction in the same owner with %s binding',
    (mode) => {
      const pointerDestroyed = vi.fn();
      const keyboardDestroyed = vi.fn();
      const motionDestroyed = vi.fn();
      const dispose = createRoot((dispose) => {
        const element = mode === 'explicit' ? testEl : undefined;
        const [pointer, setPointer] = usePointerSensor(undefined, element);
        const [keyboard, setKeyboard] = useKeyboardSensor(undefined, element);
        const [motion, setMotion] = useKeyboardMotionSensor(undefined, element);
        if (mode === 'ref') {
          setPointer(testEl);
          setKeyboard(testEl);
          setMotion(testEl);
        }
        useSensorCallback(pointer, 'destroy', pointerDestroyed);
        useSensorCallback(keyboard, 'destroy', keyboardDestroyed);
        useSensorCallback(motion, 'destroy', motionDestroyed);
        return dispose;
      });
      dispose();
      expect(pointerDestroyed).toHaveBeenCalledTimes(1);
      expect(keyboardDestroyed).toHaveBeenCalledTimes(1);
      expect(motionDestroyed).toHaveBeenCalledTimes(1);
    },
  );

  it('should handle null sensor gracefully', () => {
    createRoot((dispose) => {
      const onStart = vi.fn();
      expect(() => {
        useSensorCallback(null, 'start', onStart);
      }).not.toThrow();
      dispose();
    });
  });

  it('should not subscribe when callback is undefined', async () => {
    let dispose!: () => void;
    let sensor!: Accessor<PointerSensor | null>;

    createRoot((d) => {
      dispose = d;
      const [s] = usePointerSensor(undefined, testEl);
      sensor = s;
      useSensorCallback(s, 'start', undefined);
    });

    await flush();
    // Should not throw when emitting.
    expect(() => emitSensorEvent(sensor()!, 'start')).not.toThrow();
    dispose();
  });

  it('should not call callback when sensor is null', () => {
    createRoot((dispose) => {
      const onStart = vi.fn();
      useSensorCallback(() => null, 'start', onStart);

      expect(onStart).not.toHaveBeenCalled();
      dispose();
    });
  });
});
