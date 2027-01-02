import { DndObserver } from 'dragdoll/dnd-observer';
import { Draggable } from 'dragdoll/draggable';
import { Droppable } from 'dragdoll/droppable';
import { KeyboardSensor } from 'dragdoll/sensors/keyboard';
import { createTestElement } from '../utils/create-test-element.js';
import { defaultSetup } from '../utils/default-setup.js';
import { expectWithContext } from '../utils/expect-with-context.js';
import { endDrag, startDrag } from '../utils/keyboard-helpers.js';
import { waitNextFrame } from '../utils/wait-next-frame.js';

export default () => {
  describe('no-item draggable', () => {
    defaultSetup();

    it('should produce no collisions with the default client rect', async () => {
      const dragElement = createTestElement();
      const dropElement = createTestElement({ width: '50px', height: '50px' });
      const sensor = new KeyboardSensor(dragElement);
      const draggable = new Draggable([sensor], {
        elements: () => null,
        dndGroups: new Set(['test']),
      });
      const droppable = new Droppable(dropElement, { accept: new Set(['test']) });
      const dndObserver = new DndObserver();
      const onEnter = vi.fn();

      dndObserver.on('enter', onEnter);
      dndObserver.addDraggables([draggable]);
      dndObserver.addDroppables([droppable]);

      await startDrag(dragElement);
      dndObserver.detectCollisions(draggable);
      await waitNextFrame();

      expectWithContext(draggable.getClientRect(), 'client rect').toBe(null);
      expectWithContext(onEnter.mock.calls.length, 'enter event count').toBe(0);

      await endDrag();
      dndObserver.destroy();
      draggable.destroy();
      droppable.destroy();
      sensor.destroy();
      dragElement.remove();
      dropElement.remove();
    });

    it('should detect collisions using a custom virtual client rect', async () => {
      const dragElement = createTestElement({ left: '100px', top: '100px' });
      const dropElement = createTestElement({ width: '50px', height: '50px' });
      const virtualRect = { x: 0, y: 0, width: 25, height: 25 };
      const sensor = new KeyboardSensor(dragElement);
      const draggable = new Draggable([sensor], {
        elements: () => null,
        computeClientRect: () => virtualRect,
        dndGroups: new Set(['test']),
      });
      const droppable = new Droppable(dropElement, { accept: new Set(['test']) });
      const dndObserver = new DndObserver();
      const collisions: number[] = [];

      dndObserver.on('enter', (event) => collisions.push(event.collisions.length));
      dndObserver.addDraggables([draggable]);
      dndObserver.addDroppables([droppable]);

      await startDrag(dragElement);

      expectWithContext(draggable.drag?.items.length, 'drag item count').toBe(0);
      expectWithContext(draggable.getClientRect(), 'client rect').toBe(virtualRect);
      expectWithContext(collisions, 'collision counts').toStrictEqual([1]);

      await endDrag();
      dndObserver.destroy();
      draggable.destroy();
      droppable.destroy();
      sensor.destroy();
      dragElement.remove();
      dropElement.remove();
    });
  });
};
