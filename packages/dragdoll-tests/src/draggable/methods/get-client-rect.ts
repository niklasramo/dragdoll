import { Draggable } from 'dragdoll/draggable';
import { KeyboardSensor } from 'dragdoll/sensors/keyboard';
import { createTestElement } from '../../utils/create-test-element.js';
import { defaultSetup } from '../../utils/default-setup.js';
import { expectWithContext } from '../../utils/expect-with-context.js';
import { endDrag, startDrag } from '../../utils/keyboard-helpers.js';

export default () => {
  describe('getClientRect', () => {
    defaultSetup();

    it('should return null during a drag with no items', async () => {
      const element = createTestElement();
      const sensor = new KeyboardSensor(element);
      const draggable = new Draggable([sensor], { elements: () => null });

      await startDrag(element);

      expectWithContext(draggable.drag?.items.length, 'drag item count').toBe(0);
      expectWithContext(draggable.getClientRect(), 'client rect').toBe(null);

      await endDrag();
      draggable.destroy();
      sensor.destroy();
      element.remove();
    });
  });
};
