import { getLocalOffset, getWorldTransformMatrix } from 'dragdoll';
import { DndObserver } from 'dragdoll/dnd-observer';
import { Draggable } from 'dragdoll/draggable';
import { Droppable } from 'dragdoll/droppable';
import { KeyboardSensor } from 'dragdoll/sensors/keyboard';
import { KeyboardMotionSensor } from 'dragdoll/sensors/keyboard-motion';
import { PointerSensor } from 'dragdoll/sensors/pointer';
import { vi } from 'vitest';
import { getDistance } from '../../dragdoll/src/utils/get-distance.js';
import { getOffsetContainer } from '../../dragdoll/src/utils/get-offset-container.js';
import { defaultSetup } from './utils/default-setup.js';
import { expectWithContext } from './utils/expect-with-context.js';
import { waitNextFrame } from './utils/wait-next-frame.js';

function keydown(key: string) {
  document.dispatchEvent(new KeyboardEvent('keydown', { key }));
}

function createRoot(mode: ShadowRootMode) {
  const host = document.createElement('div');
  document.body.append(host);
  return { host, root: host.attachShadow({ mode }) };
}

function styleDraggable(element: HTMLElement) {
  element.tabIndex = 0;
  Object.assign(element.style, {
    position: 'absolute',
    left: '10px',
    top: '10px',
    width: '40px',
    height: '40px',
  });
}

export default () => {
  describe('Shadow DOM', () => {
    defaultSetup();

    it.each(['open', 'closed'] as const)(
      'should drag and restore a direct %s-root child with the keyboard',
      async (mode) => {
        const { host, root } = createRoot(mode);
        const element = document.createElement('div');
        styleDraggable(element);
        root.append(element);

        const sensor = new KeyboardSensor(element, { moveDistance: 5 });
        const draggable = new Draggable([sensor], { elements: () => [element] });
        const startRect = element.getBoundingClientRect();

        element.focus({ preventScroll: true });
        keydown('Enter');
        await waitNextFrame();

        expectWithContext(draggable.drag?.items[0].elementContainer, 'literal source root').toBe(
          root,
        );
        expectWithContext(draggable.drag?.items[0].dragContainer, 'literal drag root').toBe(root);
        expectWithContext(element.parentNode, 'element remains in root').toBe(root);
        expectWithContext(getComputedStyle(element).userSelect, 'root selection lock enabled').toBe(
          'none',
        );

        keydown('ArrowRight');
        await waitNextFrame();
        expectWithContext(element.getBoundingClientRect().x, 'element moved right').toBe(
          startRect.x + 5,
        );

        keydown('Enter');
        expectWithContext(draggable.drag, 'drag ended').toBe(null);
        expectWithContext(element.parentNode, 'element restored to root').toBe(root);
        expectWithContext(
          getComputedStyle(element).userSelect,
          'root selection lock released',
        ).not.toBe('none');

        draggable.destroy();
        sensor.destroy();
        host.remove();
      },
    );

    it('should include exposed slot, wrapper, and host transforms while dragging', async () => {
      const { host, root } = createRoot('open');
      host.style.transform = 'scale(2)';
      host.style.transformOrigin = '0 0';

      const wrapper = document.createElement('div');
      wrapper.style.transform = 'scale(2)';
      wrapper.style.transformOrigin = '0 0';
      const slot = document.createElement('slot');
      slot.name = 'content';
      wrapper.append(slot);
      root.append(wrapper);

      const element = document.createElement('div');
      styleDraggable(element);
      element.slot = 'content';
      host.append(element);

      const matrix = getWorldTransformMatrix(element);
      expectWithContext(Math.abs(matrix.a - 4) < 0.00001, 'slot chain x scale').toBe(true);
      expectWithContext(Math.abs(matrix.d - 4) < 0.00001, 'slot chain y scale').toBe(true);

      const rect = element.getBoundingClientRect();
      const offset = getLocalOffset(element, rect.x + 100, rect.y + 100);
      expectWithContext(Math.abs(offset.x - 25) < 0.00001, 'slot chain local x').toBe(true);
      expectWithContext(Math.abs(offset.y - 25) < 0.00001, 'slot chain local y').toBe(true);

      const sensor = new KeyboardSensor(element, { moveDistance: 5 });
      const draggable = new Draggable([sensor], { elements: () => [element] });
      element.focus({ preventScroll: true });
      keydown('Enter');
      await waitNextFrame();
      keydown('ArrowRight');
      await waitNextFrame();
      expectWithContext(
        element.getBoundingClientRect().x,
        'slotted element viewport movement',
      ).toBe(rect.x + 5);
      keydown('Enter');

      draggable.destroy();
      sensor.destroy();

      host.remove();
    });

    it('should drag through nested closed roots with the keyboard motion sensor', async () => {
      const outer = createRoot('closed');
      outer.host.style.transform = 'scale(1.25)';
      outer.host.style.transformOrigin = '0 0';
      const innerHost = document.createElement('div');
      outer.root.append(innerHost);
      const innerRoot = innerHost.attachShadow({ mode: 'closed' });
      const element = document.createElement('div');
      styleDraggable(element);
      innerRoot.append(element);

      const sensor = new KeyboardMotionSensor(element, { computeSpeed: () => 100 });
      const draggable = new Draggable([sensor], { elements: () => [element] });
      const startRect = element.getBoundingClientRect();

      element.focus({ preventScroll: true });
      keydown('Enter');
      await waitNextFrame();
      keydown('ArrowRight');
      await waitNextFrame();
      await waitNextFrame();
      document.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowRight' }));

      expectWithContext(
        element.getBoundingClientRect().x > startRect.x,
        'motion sensor movement',
      ).toBe(true);
      keydown('Enter');
      expectWithContext(element.parentNode, 'nested literal root restored').toBe(innerRoot);

      draggable.destroy();
      sensor.destroy();
      outer.host.remove();
    });

    it.each(['mouse', 'pen'] as const)(
      'should drag a direct closed-root child with a %s pointer',
      async (pointerType) => {
        const { host, root } = createRoot('closed');
        const element = document.createElement('div');
        styleDraggable(element);
        root.append(element);
        const sensor = new PointerSensor(element);
        const draggable = new Draggable([sensor], { elements: () => [element] });
        const pointerId = pointerType === 'mouse' ? 45 : 46;
        const startRect = element.getBoundingClientRect();

        element.dispatchEvent(
          new PointerEvent('pointerdown', {
            bubbles: true,
            composed: true,
            clientX: startRect.x,
            clientY: startRect.y,
            isPrimary: true,
            pointerId,
            pointerType,
          }),
        );
        await waitNextFrame();
        window.dispatchEvent(
          new PointerEvent('pointermove', {
            bubbles: true,
            clientX: startRect.x + 10,
            clientY: startRect.y,
            isPrimary: true,
            pointerId,
            pointerType,
          }),
        );
        await waitNextFrame();

        expectWithContext(element.getBoundingClientRect().x, `${pointerType} movement`).toBe(
          startRect.x + 10,
        );
        window.dispatchEvent(
          new PointerEvent('pointerup', {
            bubbles: true,
            clientX: startRect.x + 10,
            clientY: startRect.y,
            isPrimary: true,
            pointerId,
            pointerType,
          }),
        );

        draggable.destroy();
        sensor.destroy();
        host.remove();
      },
    );

    it('should lock and release a direct closed root during a pending touch gesture', () => {
      const { host, root } = createRoot('closed');
      const element = document.createElement('div');
      styleDraggable(element);
      root.append(element);
      const sensor = new PointerSensor(element);
      const draggable = new Draggable([sensor], { elements: () => [element] });
      const pointerId = 47;

      element.dispatchEvent(
        new PointerEvent('pointerdown', {
          bubbles: true,
          composed: true,
          isPrimary: true,
          pointerId,
          pointerType: 'touch',
        }),
      );
      expectWithContext(getComputedStyle(element).userSelect, 'pending touch root lock').toBe(
        'none',
      );

      window.dispatchEvent(
        new PointerEvent('pointercancel', {
          bubbles: true,
          isPrimary: true,
          pointerId,
          pointerType: 'touch',
        }),
      );
      expectWithContext(getComputedStyle(element).userSelect, 'canceled touch root lock').not.toBe(
        'none',
      );

      draggable.destroy();
      sensor.destroy();
      host.remove();
    });

    it('should keep an exposed open-root control native when the sensor is on its host', () => {
      const { host, root } = createRoot('open');
      styleDraggable(host);
      const button = document.createElement('button');
      button.textContent = 'Native action';
      root.append(button);

      const sensor = new PointerSensor(host);
      const draggable = new Draggable([sensor], { elements: () => [host] });
      const pointerId = 44;
      button.dispatchEvent(
        new PointerEvent('pointerdown', {
          bubbles: true,
          composed: true,
          isPrimary: true,
          pointerId,
        }),
      );

      expectWithContext(draggable.drag, 'button press does not start drag').toBe(null);

      window.dispatchEvent(
        new PointerEvent('pointerup', {
          bubbles: true,
          composed: true,
          isPrimary: true,
          pointerId,
        }),
      );
      draggable.destroy();
      sensor.destroy();
      host.remove();
    });

    it('should expose the host-only closed-root control classification gap safely', () => {
      const { host, root } = createRoot('closed');
      styleDraggable(host);
      const button = document.createElement('button');
      button.textContent = 'Hidden native action';
      root.append(button);

      const sensor = new PointerSensor(host);
      const draggable = new Draggable([sensor], { elements: () => [host] });
      const pointerId = 48;
      button.dispatchEvent(
        new PointerEvent('pointerdown', {
          bubbles: true,
          composed: true,
          isPrimary: true,
          pointerId,
          pointerType: 'mouse',
        }),
      );

      expectWithContext(draggable.drag, 'closed internal target is retargeted to host').not.toBe(
        null,
      );
      window.dispatchEvent(
        new PointerEvent('pointerup', {
          bubbles: true,
          isPrimary: true,
          pointerId,
          pointerType: 'mouse',
        }),
      );

      draggable.destroy();
      sensor.destroy();
      host.remove();
    });

    it.each(['end', 'cancel', 'destroy'] as const)(
      'should restore exact item order from a retained ShadowRoot on %s',
      async (finish) => {
        const source = document.createElement('div');
        const before = document.createElement('span');
        const first = document.createElement('div');
        const middle = document.createTextNode('middle');
        const second = document.createElement('div');
        const third = document.createElement('div');
        const after = document.createElement('span');
        styleDraggable(first);
        styleDraggable(second);
        styleDraggable(third);
        source.append(before, first, middle, second, third, after);
        document.body.append(source);

        const { host, root } = createRoot('closed');
        const sensor = new KeyboardSensor(first);
        const draggable = new Draggable([sensor], {
          container: root,
          elements: () => [second, first, third],
        });

        first.focus({ preventScroll: true });
        keydown('Enter');
        await waitNextFrame();

        expectWithContext(first.parentNode, 'first moved into retained root').toBe(root);
        expectWithContext(second.parentNode, 'second moved into retained root').toBe(root);
        expectWithContext(root.activeElement, 'focus restored in retained root').toBe(first);

        if (finish === 'destroy') draggable.destroy();
        else keydown(finish === 'cancel' ? 'Escape' : 'Enter');
        expectWithContext(Array.from(source.childNodes), 'exact source child order').toStrictEqual([
          before,
          first,
          middle,
          second,
          third,
          after,
        ]);
        expectWithContext(document.activeElement, 'focus restored in source document').toBe(first);

        if (finish !== 'destroy') draggable.destroy();
        sensor.destroy();
        source.remove();
        host.remove();
      },
    );

    it('should realign a direct-root item after shadow-internal scrolling', async () => {
      const { host, root } = createRoot('closed');
      const scroller = document.createElement('div');
      Object.assign(scroller.style, {
        position: 'relative',
        overflow: 'auto',
        width: '100px',
        height: '100px',
      });
      const content = document.createElement('div');
      Object.assign(content.style, { position: 'relative', width: '200px', height: '300px' });
      const element = document.createElement('div');
      styleDraggable(element);
      content.append(element);
      scroller.append(content);
      root.append(scroller);

      const sensor = new KeyboardSensor(element);
      const draggable = new Draggable([sensor], { elements: () => [element] });
      element.focus({ preventScroll: true });
      keydown('Enter');
      await waitNextFrame();
      const startRect = element.getBoundingClientRect();

      scroller.scrollTop = 50;
      scroller.dispatchEvent(new Event('scroll'));
      await waitNextFrame();
      await waitNextFrame();

      expectWithContext(
        element.getBoundingClientRect().y,
        'item remains aligned after scroll',
      ).toBe(startRect.y);

      keydown('Enter');
      draggable.destroy();
      sensor.destroy();
      host.remove();
    });

    it('should refresh a root-internal droppable after scrolling', async () => {
      const draggableElement = document.createElement('div');
      styleDraggable(draggableElement);
      document.body.append(draggableElement);

      const { host, root } = createRoot('closed');
      const scroller = document.createElement('div');
      Object.assign(scroller.style, { overflow: 'auto', width: '100px', height: '100px' });
      const content = document.createElement('div');
      Object.assign(content.style, { position: 'relative', width: '100px', height: '300px' });
      const target = document.createElement('div');
      Object.assign(target.style, {
        position: 'absolute',
        top: '100px',
        width: '50px',
        height: '50px',
      });
      content.append(target);
      scroller.append(content);
      root.append(scroller);

      const sensor = new KeyboardSensor(draggableElement);
      const draggable = new Draggable([sensor], { elements: () => [draggableElement] });
      const droppable = new Droppable(target);
      const observer = new DndObserver();
      observer.addDraggables([draggable]);
      observer.addDroppables([droppable]);

      draggableElement.focus({ preventScroll: true });
      keydown('Enter');
      await waitNextFrame();

      scroller.scrollTop = 40;
      scroller.dispatchEvent(new Event('scroll'));
      await waitNextFrame();
      await waitNextFrame();

      expectWithContext(droppable.getClientRect().y, 'cached droppable y after root scroll').toBe(
        target.getBoundingClientRect().y,
      );

      keydown('Enter');
      observer.destroy();
      droppable.destroy();
      draggable.destroy();
      sensor.destroy();
      draggableElement.remove();
      host.remove();
    });

    it('should calculate rectangle distance without temporary adapters', () => {
      expectWithContext(
        getDistance({ x: 0, y: 0, width: 10, height: 10 }, { x: 5, y: 5, width: 10, height: 10 }),
        'intersection',
      ).toBe(null);
      expectWithContext(
        getDistance({ x: 0, y: 0, width: 10, height: 10 }, { x: 10, y: 10, width: 2, height: 2 }),
        'corner touch',
      ).toBe(0);
      expectWithContext(
        getDistance({ x: -10, y: 0, width: 5, height: 5 }, { x: 5, y: 0, width: 5, height: 5 }),
        'axis gap',
      ).toBe(10);
      expectWithContext(
        getDistance({ x: 0, y: 0, width: 0, height: 0 }, { x: 3, y: 4, width: 0, height: 0 }),
        'zero-sized diagonal',
      ).toBe(5);
    });

    it.each(['absolute', 'fixed'] as const)(
      'matches the rendered offset of %s children of filtered ancestors',
      (position) => {
        const container = document.createElement('div');
        const item = document.createElement('div');
        item.style.cssText = `position:${position};left:0;top:0;width:10px;height:10px`;
        container.append(item);
        document.body.append(container);
        for (const style of [
          'filter:blur(0px)',
          'backdrop-filter:blur(0px)',
          'will-change:filter',
          'will-change:backdrop-filter',
        ]) {
          container.style.cssText = 'margin-left:81px;' + style;
          const x = item.getBoundingClientRect().x;
          expectWithContext(x, style).toBe(container.getBoundingClientRect().x);
          expectWithContext(getOffsetContainer(item), style).toBe(container);
        }
        container.remove();
      },
    );

    it('ignores a missing backdrop filter property on a static ancestor', () => {
      const container = document.createElement('div');
      const element = document.createElement('div');
      element.style.position = 'absolute';
      container.append(element);
      document.body.append(container);
      const readStyle = window.getComputedStyle.bind(window);
      const style = new Proxy(readStyle(container), {
        get: (target, key) =>
          key === 'backdropFilter' ? undefined : Reflect.get(target, key, target),
      });
      const spy = vi
        .spyOn(window, 'getComputedStyle')
        .mockImplementation((node) => (node === container ? style : readStyle(node)));
      try {
        expectWithContext(getOffsetContainer(element), 'unsupported backdrop filter').toBe(
          document,
        );
      } finally {
        spy.mockRestore();
        container.remove();
      }
    });

    it('should resolve only the containing-block cases Dragdoll consumes', () => {
      const container = document.createElement('div');
      const element = document.createElement('div');
      element.style.position = 'absolute';
      container.append(element);
      document.body.append(container);

      element.style.position = 'static';
      expectWithContext(getOffsetContainer(element), 'static target').toBe(null);
      element.style.position = 'relative';
      expectWithContext(getOffsetContainer(element), 'relative target').toBe(element);
      element.style.position = 'absolute';
      expectWithContext(getOffsetContainer(element), 'absolute viewport fallback').toBe(document);

      container.style.position = 'relative';
      expectWithContext(getOffsetContainer(element), 'positioned absolute container').toBe(
        container,
      );
      container.style.display = 'contents';
      expectWithContext(getOffsetContainer(element), 'positioned wrapper without a box').toBe(
        document,
      );
      container.style.display = 'block';
      container.style.position = 'static';

      container.style.translate = '0px';
      expectWithContext(getOffsetContainer(element), 'identity individual transform').toBe(
        container,
      );

      container.style.translate = 'none';
      container.style.contentVisibility = 'hidden';
      expectWithContext(getOffsetContainer(element), 'hidden content visibility').toBe(container);

      container.style.contentVisibility = 'auto';
      expectWithContext(getOffsetContainer(element), 'auto content visibility').toBe(container);

      container.style.contentVisibility = 'visible';
      container.style.perspective = '500px';
      expectWithContext(getOffsetContainer(element), 'perspective container').toBe(container);

      container.style.perspective = 'none';
      container.style.contain = 'layout';
      expectWithContext(getOffsetContainer(element), 'contain layout container').toBe(container);

      container.style.contain = 'none';
      container.style.willChange = 'transformer';
      expectWithContext(getOffsetContainer(element), 'will-change substring ignored').toBe(
        document,
      );

      container.style.willChange = 'opacity, transform';
      expectWithContext(getOffsetContainer(element), 'whole will-change token').toBe(container);

      container.style.willChange = 'auto';
      container.style.display = 'none';
      expectWithContext(getOffsetContainer(element), 'hidden ancestor').toBe(null);
      expectWithContext(
        getOffsetContainer(element, { skipDisplayNone: true }),
        'skipped hidden ancestor',
      ).toBe(document);

      container.style.display = 'block';
      element.style.position = 'fixed';
      expectWithContext(getOffsetContainer(element), 'fixed viewport fallback').toBe(window);
      container.style.transform = 'translate(0px)';
      expectWithContext(getOffsetContainer(element), 'fixed transformed container').toBe(container);

      container.style.transform = 'none';
      const future = createRoot('closed');
      future.host.style.position = 'relative';
      element.style.position = 'absolute';
      expectWithContext(
        getOffsetContainer(element, { container: future.root }),
        'future retained root coordinate host',
      ).toBe(future.host);
      expectWithContext(element.parentNode, 'future lookup does not reparent').toBe(container);
      future.host.remove();

      element.style.display = 'contents';
      expectWithContext(getOffsetContainer(element), 'display contents target').toBe(null);

      container.remove();
    });
  });
};
