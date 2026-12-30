import { Draggable } from 'dragdoll/draggable';
import { KeyboardSensor } from 'dragdoll/sensors/keyboard';
import { PointerSensor } from 'dragdoll/sensors/pointer';
import { createFakeDrag } from '../utils/create-fake-drag.js';
import { createTestElement } from '../utils/create-test-element.js';
import { defaultSetup } from '../utils/default-setup.js';
import { expectWithContext } from '../utils/expect-with-context.js';
import { focusElement } from '../utils/focus-element.js';
import { roundNumber } from '../utils/round-number.js';
import { waitNextFrame } from '../utils/wait-next-frame.js';

export default () => {
  describe('misc', () => {
    defaultSetup();

    it('should drag an element using the provided sensors', async () => {
      const el = createTestElement();
      const pointerSensor = new PointerSensor(el, { sourceEvents: 'mouse' });
      const keyboardSensor = new KeyboardSensor(el, { moveDistance: 1 });
      const draggable = new Draggable([pointerSensor, keyboardSensor], { elements: () => [el] });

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
      expectWithContext(rect.x, 'rect.x after keyboard move').toBeCloseTo(1, 3);
      expectWithContext(rect.y, 'rect.y after keyboard move').toBeCloseTo(0, 3);

      // Stop dragging the element with keyboard.
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));

      // Make sure the drag has stopped.
      expectWithContext(draggable.drag, 'drag null after keyboard end').toBe(null);

      // Fake drag the element with mouse.
      await createFakeDrag(
        [
          { x: 1, y: 1 }, // mouse down
          { x: 2, y: 2 }, // mouse move
          { x: 3, y: 3 }, // mouse move
          { x: 3, y: 3 }, // mouse up
        ],
        {
          eventType: 'mouse',
          stepDuration: 50,
        },
      );

      await waitNextFrame();

      // Make sure the drag has stopped.
      expectWithContext(draggable.drag, 'drag null after mouse end').toBe(null);

      // Make sure the element has moved correctly.
      rect = el.getBoundingClientRect();
      expectWithContext(rect.x, 'rect.x after mouse drag').toBeCloseTo(3, 3);
      expectWithContext(rect.y, 'rect.y after mouse drag').toBeCloseTo(2, 3);

      // Reset stuff.
      draggable.destroy();
      pointerSensor.destroy();
      keyboardSensor.destroy();
      el.remove();
    });

    it('should work with transformed elements', async () => {
      const el = createTestElement({
        transform: 'scale(1.2) translate(-5px, -6px) rotate(33deg) skew(30deg, -40deg)',
        transformOrigin: '21px 22px',
      });
      const container1 = createTestElement({
        transform: 'scale(0.9) translate(3px, 4px) rotate(-10deg) skew(5deg, 10deg)',
        transformOrigin: '5px 10px',
      });
      const container2 = createTestElement({
        transform: 'scale(0.8) translate(4px, 5px) rotate(-20deg) skew(10deg, 15deg)',
        transformOrigin: '10px 15px',
      });
      const container3 = createTestElement({
        transform: 'scale(0.7) translate(5px, 6px) rotate(-30deg) skew(15deg, 20deg)',
        transformOrigin: '15px 20px',
      });
      const keyboardSensor = new KeyboardSensor(el, { moveDistance: 1 });
      const draggable = new Draggable([keyboardSensor], { elements: () => [el] });

      // Add the element to a container.
      container1.appendChild(container2);
      container2.appendChild(container3);
      container3.appendChild(el);

      const startRect = el.getBoundingClientRect();

      // Drag element 1px right and down.
      focusElement(el);
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));

      await waitNextFrame();

      // Make sure the element has moved 1px, approximately.
      const endRect = el.getBoundingClientRect();
      expectWithContext(
        {
          x: roundNumber(endRect.x - startRect.x, 3),
          y: roundNumber(endRect.y - startRect.y, 3),
        },
        'transformed element movement',
      ).toStrictEqual({ x: 1, y: 1 });

      // Reset stuff.
      draggable.destroy();
      keyboardSensor.destroy();
      el.remove();
      container1.remove();
      container2.remove();
      container3.remove();
    });

    it('should work with individual transforms (translate, rotate, scale)', async () => {
      const el = createTestElement({
        translate: '100px 20%',
        scale: '1.2',
        rotate: '45deg',
        transform: 'scale(1.2) translate(-5px, -6px) rotate(33deg) skew(30deg, -40deg)',
        transformOrigin: '21px 22px',
      });
      const container1 = createTestElement({
        translate: '10% -45px',
        scale: '0.5',
        rotate: '-25deg',
        transform: 'scale(0.9) translate(3px, 4px) rotate(-10deg) skew(5deg, 10deg)',
        transformOrigin: '5px 10px',
      });
      const container2 = createTestElement({
        translate: '5% 10%',
        scale: '1.6',
        rotate: '189deg',
        transform: 'scale(0.8) translate(4px, 5px) rotate(-20deg) skew(10deg, 15deg)',
        transformOrigin: '10px 15px',
      });
      const container3 = createTestElement({
        translate: '-20px -30px',
        scale: '0.4',
        rotate: '10deg',
        transform: 'scale(0.7) translate(5px, 6px) rotate(-30deg) skew(15deg, 20deg)',
        transformOrigin: '15px 20px',
      });
      const keyboardSensor = new KeyboardSensor(el, { moveDistance: 1 });
      const draggable = new Draggable([keyboardSensor], { elements: () => [el] });

      // Add the element to a container.
      container1.appendChild(container2);
      container2.appendChild(container3);
      container3.appendChild(el);

      const startRect = el.getBoundingClientRect();

      // Drag element 1px right and down.
      focusElement(el);
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));

      await waitNextFrame();

      // Make sure the element has moved 1px, approximately.
      const endRect = el.getBoundingClientRect();
      expectWithContext(
        {
          x: roundNumber(endRect.x - startRect.x, 3),
          y: roundNumber(endRect.y - startRect.y, 3),
        },
        'individual transforms movement',
      ).toStrictEqual({ x: 1, y: 1 });

      // Reset stuff.
      draggable.destroy();
      keyboardSensor.destroy();
      el.remove();
      container1.remove();
      container2.remove();
      container3.remove();
    });
  });
};
