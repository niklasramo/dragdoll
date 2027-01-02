import { PointerSensor } from 'dragdoll/sensors/pointer';
import { createTestElement } from '../../utils/create-test-element.js';
import { defaultSetup } from '../../utils/default-setup.js';

export default () => {
  describe('preventClickOnEnd', () => {
    defaultSetup();

    it('should remove the click blocker from the original element on destroy', () => {
      const element = createTestElement();
      const nextElement = createTestElement();
      const removeEventListener = vi.spyOn(element, 'removeEventListener');
      const sensor = new PointerSensor(element, { sourceEvents: 'mouse' });

      sensor.preventClickOnEnd();
      sensor.updateElement(nextElement);
      sensor.destroy();

      expect(removeEventListener).toHaveBeenCalledWith('click', expect.any(Function), true);

      element.remove();
      nextElement.remove();
    });

    it('should remove the click blocker from the original element on a new start', () => {
      const element = createTestElement();
      const nextElement = createTestElement();
      const removeEventListener = vi.spyOn(element, 'removeEventListener');
      const sensor = new PointerSensor(element, { sourceEvents: 'mouse' });

      sensor.preventClickOnEnd();
      sensor.updateElement(nextElement);
      nextElement.dispatchEvent(new MouseEvent('mousedown'));

      expect(removeEventListener).toHaveBeenCalledWith('click', expect.any(Function), true);

      sensor.destroy();
      element.remove();
      nextElement.remove();
    });
  });
};
