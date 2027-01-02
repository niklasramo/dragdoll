import { Draggable } from 'dragdoll/draggable';
import { KeyboardSensor } from 'dragdoll/sensors/keyboard';
import { createTestElement } from '../../utils/create-test-element.js';
import { defaultSetup } from '../../utils/default-setup.js';
import { expectWithContext } from '../../utils/expect-with-context.js';
import { focusElement } from '../../utils/focus-element.js';
import { waitNextFrame } from '../../utils/wait-next-frame.js';

export default () => {
  describe('align', () => {
    defaultSetup();

    it('should align the element visually', async () => {
      const el = createTestElement();
      const keyboardSensor = new KeyboardSensor(el, { moveDistance: 1 });
      const draggable = new Draggable([keyboardSensor], { elements: () => [el] });

      // Make sure the element is at the top left corner.
      let rect = el.getBoundingClientRect();
      expectWithContext(rect.x, 'initial rect.x').toBeCloseTo(0, 3);
      expectWithContext(rect.y, 'initial rect.y').toBeCloseTo(0, 3);

      // Start dragging the element with keyboard.
      focusElement(el);
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));

      await waitNextFrame();

      // Make sure the element has moved.
      rect = el.getBoundingClientRect();
      expectWithContext(rect.x, 'rect.x after move').toBeCloseTo(1, 3);
      expectWithContext(rect.y, 'rect.y after move').toBeCloseTo(0, 3);

      // Shift element manually out of alignment.
      el.style.left = parseFloat(el.style.left) + 10 + 'px';
      el.style.top = parseFloat(el.style.top) + 10 + 'px';

      // Make sure the element has moved.
      rect = el.getBoundingClientRect();
      expectWithContext(rect.x, 'rect.x after manual shift').toBeCloseTo(11, 3);
      expectWithContext(rect.y, 'rect.y after manual shift').toBeCloseTo(10, 3);

      // Align the element asynchronously.
      draggable.align();

      // Make sure the element has not been aligned yet.
      rect = el.getBoundingClientRect();
      expectWithContext(rect.x, 'rect.x before async align').toBeCloseTo(11, 3);
      expectWithContext(rect.y, 'rect.y before async align').toBeCloseTo(10, 3);

      await waitNextFrame();

      // Make sure the element has been aligned after the next frame.
      rect = el.getBoundingClientRect();
      expectWithContext(rect.x, 'rect.x after async align').toBeCloseTo(1, 3);
      expectWithContext(rect.y, 'rect.y after async align').toBeCloseTo(0, 3);

      // Shift element manually out of alignment, again.
      el.style.left = parseFloat(el.style.left) + 10 + 'px';
      el.style.top = parseFloat(el.style.top) + 10 + 'px';

      // Make sure the element has moved.
      rect = el.getBoundingClientRect();
      expectWithContext(rect.x, 'rect.x after second shift').toBeCloseTo(11, 3);
      expectWithContext(rect.y, 'rect.y after second shift').toBeCloseTo(10, 3);

      // Align the element synchronously.
      draggable.align(true);

      // Make sure the element has been aligned synchronously.
      rect = el.getBoundingClientRect();
      expectWithContext(rect.x, 'rect.x after sync align').toBeCloseTo(1, 3);
      expectWithContext(rect.y, 'rect.y after sync align').toBeCloseTo(0, 3);

      // Reset stuff.
      draggable.destroy();
      keyboardSensor.destroy();
      el.remove();
    });
  });
};
