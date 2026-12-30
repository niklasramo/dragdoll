import { Draggable } from 'dragdoll/draggable';
import { PointerSensor } from 'dragdoll/sensors/pointer';
import { vi } from 'vitest';
import { createFakeDrag } from '../../utils/create-fake-drag.js';
import { createTestElement } from '../../utils/create-test-element.js';
import { defaultSetup } from '../../utils/default-setup.js';
import { expectWithContext } from '../../utils/expect-with-context.js';
import { waitNextFrame } from '../../utils/wait-next-frame.js';

const POINTER_ID = 9999;

export default () => {
  describe('capturePointer', () => {
    defaultSetup();

    it('should call setPointerCapture on document.body by default', async () => {
      const el = createTestElement();
      const pointerSensor = new PointerSensor(el, { sourceEvents: 'pointer' });
      const draggable = new Draggable([pointerSensor], {
        elements: () => [el],
        // Pin immediate start so this capture test is independent of the
        // default predicate's touch long-press.
        startPredicate: () => true,
      });

      const captureSpy = vi.spyOn(document.body, 'setPointerCapture');

      await createFakeDrag(
        [
          { x: 1, y: 1 },
          { x: 5, y: 5 },
          { x: 10, y: 10 },
        ],
        { eventType: 'pointer', pointerId: POINTER_ID, stepDuration: 16 },
      );
      await waitNextFrame();

      expectWithContext(captureSpy.mock.calls.length > 0, 'body.setPointerCapture called').toBe(
        true,
      );
      expectWithContext(captureSpy.mock.calls[0][0], 'pointer id matches').toBe(POINTER_ID);

      captureSpy.mockRestore();
      draggable.destroy();
      pointerSensor.destroy();
      el.remove();
    });

    it('should skip pointer capture when capturePointer is false', async () => {
      const el = createTestElement();
      const pointerSensor = new PointerSensor(el, { sourceEvents: 'pointer' });
      const draggable = new Draggable([pointerSensor], {
        elements: () => [el],
        startPredicate: () => true,
        capturePointer: false,
      });

      const captureSpy = vi.spyOn(document.body, 'setPointerCapture');

      await createFakeDrag(
        [
          { x: 1, y: 1 },
          { x: 5, y: 5 },
          { x: 10, y: 10 },
        ],
        { eventType: 'pointer', pointerId: POINTER_ID, stepDuration: 16 },
      );
      await waitNextFrame();

      expectWithContext(captureSpy.mock.calls.length, 'no capture when false').toBe(0);

      captureSpy.mockRestore();
      draggable.destroy();
      pointerSensor.destroy();
      el.remove();
    });

    it('should call setPointerCapture on the element returned by the callback', async () => {
      const el = createTestElement();
      const customCaptureEl = createTestElement({ left: '500px', top: '500px' });
      const pointerSensor = new PointerSensor(el, { sourceEvents: 'pointer' });

      let callbackInvoked = false;
      let drawableReceivedMatches = false;
      let dragReceivedNonNull = false;

      const draggable: Draggable<PointerSensor> = new Draggable([pointerSensor], {
        elements: () => [el],
        startPredicate: () => true,
        capturePointer: ({ draggable: d, drag }) => {
          callbackInvoked = true;
          drawableReceivedMatches = d === draggable;
          dragReceivedNonNull = drag !== null && drag !== undefined;
          return customCaptureEl;
        },
      });

      const customSpy = vi.spyOn(customCaptureEl, 'setPointerCapture');
      const bodySpy = vi.spyOn(document.body, 'setPointerCapture');

      await createFakeDrag(
        [
          { x: 1, y: 1 },
          { x: 5, y: 5 },
          { x: 10, y: 10 },
        ],
        { eventType: 'pointer', pointerId: POINTER_ID, stepDuration: 16 },
      );
      await waitNextFrame();

      expectWithContext(callbackInvoked, 'callback invoked').toBe(true);
      expectWithContext(drawableReceivedMatches, 'callback received draggable').toBe(true);
      expectWithContext(dragReceivedNonNull, 'callback received drag').toBe(true);
      expectWithContext(
        customSpy.mock.calls.length > 0,
        'custom element.setPointerCapture called',
      ).toBe(true);
      expectWithContext(customSpy.mock.calls[0][0], 'pointer id matches').toBe(POINTER_ID);
      expectWithContext(bodySpy.mock.calls.length, 'body.setPointerCapture not called').toBe(0);

      customSpy.mockRestore();
      bodySpy.mockRestore();
      draggable.destroy();
      pointerSensor.destroy();
      el.remove();
      customCaptureEl.remove();
    });

    it('should skip capture when the callback returns null', async () => {
      const el = createTestElement();
      const pointerSensor = new PointerSensor(el, { sourceEvents: 'pointer' });
      const draggable = new Draggable([pointerSensor], {
        elements: () => [el],
        startPredicate: () => true,
        capturePointer: () => null,
      });

      const bodySpy = vi.spyOn(document.body, 'setPointerCapture');

      await createFakeDrag(
        [
          { x: 1, y: 1 },
          { x: 5, y: 5 },
          { x: 10, y: 10 },
        ],
        { eventType: 'pointer', pointerId: POINTER_ID, stepDuration: 16 },
      );
      await waitNextFrame();

      expectWithContext(bodySpy.mock.calls.length, 'no capture when callback returns null').toBe(0);

      bodySpy.mockRestore();
      draggable.destroy();
      pointerSensor.destroy();
      el.remove();
    });

    it('should release capture from the callback-returned element when drag ends', async () => {
      const el = createTestElement();
      const customCaptureEl = createTestElement({ left: '500px', top: '500px' });
      const pointerSensor = new PointerSensor(el, { sourceEvents: 'pointer' });
      const draggable = new Draggable([pointerSensor], {
        elements: () => [el],
        startPredicate: () => true,
        capturePointer: () => customCaptureEl,
      });

      // Mock setPointerCapture as a successful no-op so the lib's
      // internal capture-target tracking sets _pointerCaptureTarget.
      // Synthesized PointerEvents aren't trusted, so the real
      // setPointerCapture would throw and be silently caught,
      // leaving _pointerCaptureTarget null and skipping the release.
      const captureMock = vi.spyOn(customCaptureEl, 'setPointerCapture').mockImplementation(() => {
        /* noop */
      });
      const releaseSpy = vi
        .spyOn(customCaptureEl, 'releasePointerCapture')
        .mockImplementation(() => {
          /* noop */
        });

      await createFakeDrag(
        [
          { x: 1, y: 1 },
          { x: 5, y: 5 },
          { x: 10, y: 10 },
        ],
        { eventType: 'pointer', pointerId: POINTER_ID, stepDuration: 16 },
      );
      await waitNextFrame();

      expectWithContext(
        releaseSpy.mock.calls.length > 0,
        'custom element.releasePointerCapture called on drag end',
      ).toBe(true);
      expectWithContext(releaseSpy.mock.calls[0][0], 'released pointer id matches').toBe(
        POINTER_ID,
      );

      captureMock.mockRestore();
      releaseSpy.mockRestore();
      draggable.destroy();
      pointerSensor.destroy();
      el.remove();
      customCaptureEl.remove();
    });
  });
};
