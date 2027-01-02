import { Draggable } from 'dragdoll/draggable';
import { KeyboardSensor } from 'dragdoll/sensors/keyboard';
import { createTestElement } from '../../utils/create-test-element.js';
import { defaultSetup } from '../../utils/default-setup.js';
import { expectWithContext } from '../../utils/expect-with-context.js';
import { focusElement } from '../../utils/focus-element.js';
import { waitNextFrame } from '../../utils/wait-next-frame.js';

export default () => {
  describe('drag.data', () => {
    defaultSetup();

    it('should be a fresh empty object at the start of each drag', async () => {
      const el = createTestElement();
      const keyboardSensor = new KeyboardSensor(el, { moveDistance: 1 });

      const seenDataSnapshots: object[] = [];

      const draggable = new Draggable([keyboardSensor], {
        elements: ({ drag }) => {
          seenDataSnapshots.push(drag.data);
          return [el];
        },
      });

      // First drag.
      focusElement(el);
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
      await waitNextFrame();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));

      // Second drag.
      focusElement(el);
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
      await waitNextFrame();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));

      expectWithContext(seenDataSnapshots.length, 'elements called twice').toBe(2);
      expectWithContext(Object.keys(seenDataSnapshots[0]).length, 'first drag.data empty').toBe(0);
      expectWithContext(Object.keys(seenDataSnapshots[1]).length, 'second drag.data empty').toBe(0);
      expectWithContext(
        seenDataSnapshots[0] === seenDataSnapshots[1],
        'each drag gets a fresh data object',
      ).toBe(false);

      draggable.destroy();
      keyboardSensor.destroy();
      el.remove();
    });

    it('should be mutable from elements() and observable from later callbacks', async () => {
      const el = createTestElement();
      const keyboardSensor = new KeyboardSensor(el, { moveDistance: 1 });

      let onStartSawKey: unknown = null;
      let onMoveSawKey: unknown = null;
      let onEndSawKey: unknown = null;

      const draggable = new Draggable([keyboardSensor], {
        elements: ({ drag }) => {
          drag.data.itemKey = 'alpha';
          return [el];
        },
        onStart: (drag) => {
          onStartSawKey = drag.data.itemKey;
        },
        onMove: (drag) => {
          onMoveSawKey = drag.data.itemKey;
        },
        onEnd: (drag) => {
          onEndSawKey = drag.data.itemKey;
        },
      });

      focusElement(el);
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
      await waitNextFrame();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      await waitNextFrame();

      expectWithContext(onStartSawKey, 'onStart saw key').toBe('alpha');
      expectWithContext(onMoveSawKey, 'onMove saw key').toBe('alpha');
      expectWithContext(onEndSawKey, 'onEnd saw key').toBe('alpha');

      draggable.destroy();
      keyboardSensor.destroy();
      el.remove();
    });

    it('should not leak data between drags', async () => {
      const el = createTestElement();
      const keyboardSensor = new KeyboardSensor(el, { moveDistance: 1 });

      const observedKeys: unknown[] = [];

      const draggable = new Draggable([keyboardSensor], {
        elements: ({ drag }) => {
          observedKeys.push(drag.data.itemKey);
          drag.data.itemKey = `key-${observedKeys.length}`;
          return [el];
        },
      });

      // First drag.
      focusElement(el);
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
      await waitNextFrame();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));

      // Second drag.
      focusElement(el);
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
      await waitNextFrame();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));

      expectWithContext(observedKeys[0], 'first drag started undefined').toBe(undefined);
      expectWithContext(observedKeys[1], 'second drag started undefined').toBe(undefined);

      draggable.destroy();
      keyboardSensor.destroy();
      el.remove();
    });
  });
};
