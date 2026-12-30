import { PointerSensor } from 'dragdoll/sensors/pointer';
import { createTestElement } from '../../utils/create-test-element.js';
import { defaultSetup } from '../../utils/default-setup.js';
import { expectWithContext } from '../../utils/expect-with-context.js';

export default () => {
  describe('cancelOnResize', () => {
    defaultSetup();

    it('should cancel drag on window resize when true', () => {
      const el = createTestElement();
      const s = new PointerSensor(el, { sourceEvents: 'mouse', cancelOnResize: true });

      let cancelEvents = 0;
      s.on('cancel', () => ++cancelEvents);

      el.dispatchEvent(new MouseEvent('mousedown', { clientX: 1, clientY: 1, bubbles: true }));
      expectWithContext(s.drag, 'drag started').not.toBe(null);

      window.dispatchEvent(new Event('resize'));

      expectWithContext(s.drag, 'drag cancelled').toBe(null);
      expectWithContext(cancelEvents, 'cancel event').toBe(1);

      s.destroy();
      el.remove();
    });

    it('should not cancel drag on window resize when false', () => {
      const el = createTestElement();
      const s = new PointerSensor(el, { sourceEvents: 'mouse', cancelOnResize: false });

      el.dispatchEvent(new MouseEvent('mousedown', { clientX: 1, clientY: 1, bubbles: true }));
      expectWithContext(s.drag, 'drag started').not.toBe(null);

      window.dispatchEvent(new Event('resize'));

      expectWithContext(s.drag, 'drag not cancelled').not.toBe(null);

      s.destroy();
      el.remove();
    });

    it('should not leave a resize listener bound after the drag ends', () => {
      const el = createTestElement();
      const s = new PointerSensor(el, { sourceEvents: 'mouse', cancelOnResize: true });

      // Start then end a drag so the resize listener is bound and then unbound.
      el.dispatchEvent(new MouseEvent('mousedown', { clientX: 1, clientY: 1, bubbles: true }));
      el.dispatchEvent(new MouseEvent('mouseup', { clientX: 1, clientY: 1, bubbles: true }));
      expectWithContext(s.drag, 'drag ended').toBe(null);

      // A resize with no active drag must be a no-op (and must not throw).
      let cancelEvents = 0;
      s.on('cancel', () => ++cancelEvents);
      window.dispatchEvent(new Event('resize'));
      expectWithContext(cancelEvents, 'no cancel when idle').toBe(0);

      s.destroy();
      el.remove();
    });
  });
};
