import { Draggable, DraggableDrag } from 'dragdoll/draggable';
import { SensorEventType } from 'dragdoll/sensors';
import { PointerSensor } from 'dragdoll/sensors/pointer';
import { vi } from 'vitest';
import { createFakeDrag } from '../../utils/create-fake-drag.js';
import { createTestElement } from '../../utils/create-test-element.js';
import { defaultSetup } from '../../utils/default-setup.js';
import { expectWithContext } from '../../utils/expect-with-context.js';
import { waitNextFrame } from '../../utils/wait-next-frame.js';

const POINTER_ID = 9988;

// A drag that moves the pointer (real pointermove events fire).
async function movedDrag() {
  await createFakeDrag(
    [
      { x: 5, y: 5 },
      { x: 50, y: 50 },
    ],
    {
      eventType: 'pointer',
      pointerId: POINTER_ID,
      stepDuration: 16,
      extraSteps: 3,
      pointerType: 'mouse',
    },
  );
  await waitNextFrame();
}

// A press that commits a drag but never moves (pointerdown + pointerup at the
// same spot, no pointermove).
async function zeroMovementPress() {
  await createFakeDrag(
    [
      { x: 5, y: 5 },
      { x: 5, y: 5 },
    ],
    { eventType: 'pointer', pointerId: POINTER_ID, stepDuration: 16, pointerType: 'mouse' },
  );
  await waitNextFrame();
}

async function sameTickZeroMovementPress() {
  await createFakeDrag(
    [
      { x: 5, y: 5 },
      { x: 5, y: 5 },
    ],
    { eventType: 'pointer', pointerId: POINTER_ID, stepDuration: 0, pointerType: 'mouse' },
  );
}

export default () => {
  describe('preventClickOnEnd', () => {
    defaultSetup();

    function setup(
      mode?:
        | boolean
        | ((data: {
            draggable: Draggable<PointerSensor>;
            drag: DraggableDrag<PointerSensor>;
          }) => boolean),
    ) {
      const el = createTestElement();
      const sensor = new PointerSensor(el, { sourceEvents: 'pointer' });
      const draggable = new Draggable([sensor], {
        elements: () => [el],
        // Immediate start (threshold 0), independent of the default predicate, so
        // a zero-movement press still commits a drag.
        startPredicate: () => true,
        ...(mode === undefined ? {} : { preventClickOnEnd: mode }),
      });
      const spy = vi.spyOn(sensor, 'preventClickOnEnd');
      const cleanup = () => {
        spy.mockRestore();
        draggable.destroy();
        sensor.destroy();
        el.remove();
      };
      return { el, sensor, draggable, spy, cleanup };
    }

    it('defaults to true: suppresses the click after a moved drag', async () => {
      const { spy, cleanup } = setup();
      await movedDrag();
      expectWithContext(spy.mock.calls.length > 0, 'click suppressed after moved drag').toBe(true);
      cleanup();
    });

    it('defaults to true: suppresses the click even on a zero-movement press (drag committed)', async () => {
      const { spy, cleanup } = setup();
      await zeroMovementPress();
      expectWithContext(
        spy.mock.calls.length > 0,
        'click suppressed on zero-movement committed drag',
      ).toBe(true);
      cleanup();
    });

    it('false never suppresses the click, even after a moved drag', async () => {
      const { spy, cleanup } = setup(false);
      await movedDrag();
      expectWithContext(spy.mock.calls.length, 'false leaves the click intact').toBe(0);
      cleanup();
    });

    it('a custom function decides, receiving the draggable and drag data', async () => {
      let receivedDrag: unknown = null;
      const deny = setup((data) => {
        receivedDrag = data.drag;
        return false;
      });
      await movedDrag();
      expectWithContext(
        deny.spy.mock.calls.length,
        'function returning false preserves click',
      ).toBe(0);
      expectWithContext(
        receivedDrag instanceof DraggableDrag,
        'function received the drag data',
      ).toBe(true);
      deny.cleanup();

      const allow = setup(() => true);
      await zeroMovementPress();
      expectWithContext(
        allow.spy.mock.calls.length > 0,
        'function returning true suppresses even a zero-movement press',
      ).toBe(true);
      allow.cleanup();
    });

    it('a custom function sees initialized drag data for same-tick sampled drags', async () => {
      const el = createTestElement();
      const sensor = new PointerSensor(el, { sourceEvents: 'pointer' });
      const startItemsLengths: number[] = [];
      const preventClickOnEnd = vi.fn(({ drag }: { drag: DraggableDrag<PointerSensor> }) => {
        return drag.items.length === 1 && startItemsLengths.length === 1;
      });
      const draggable = new Draggable([sensor], {
        elements: () => [el],
        startPredicate: () => true,
        sensorProcessingMode: 'sampled',
        preventClickOnEnd,
        onStart: (drag) => {
          startItemsLengths.push(drag.items.length);
        },
      });
      const spy = vi.spyOn(sensor, 'preventClickOnEnd');

      await sameTickZeroMovementPress();

      expectWithContext(startItemsLengths, 'onStart saw initialized drag items').toStrictEqual([1]);
      expectWithContext(
        preventClickOnEnd.mock.calls.length,
        'custom function was called once',
      ).toBe(1);
      expectWithContext(
        preventClickOnEnd.mock.results[0]?.value,
        'custom function saw initialized drag data',
      ).toBe(true);
      expectWithContext(
        spy.mock.calls.length > 0,
        'initialized-data predicate suppressed the click',
      ).toBe(true);

      spy.mockRestore();
      draggable.destroy();
      sensor.destroy();
      el.remove();
    });

    it('a custom function can implement move-gating (the documented recipe)', async () => {
      // Suppress only if at least one move event occurred during the drag:
      // `moveEvent` starts as the gesture's start event and is overwritten by
      // each move event.
      const moveGate = ({ drag }: { drag: DraggableDrag<PointerSensor> }) =>
        drag.moveEvent.type === SensorEventType.Move;

      const still = setup(moveGate);
      await zeroMovementPress();
      expectWithContext(
        still.spy.mock.calls.length,
        'move-gated: zero-movement press preserves the click',
      ).toBe(0);
      still.cleanup();

      const moved = setup(moveGate);
      await movedDrag();
      expectWithContext(
        moved.spy.mock.calls.length > 0,
        'move-gated: moved drag suppresses the click',
      ).toBe(true);
      moved.cleanup();
    });
  });
};
