import { DndObserver } from 'dragdoll/dnd-observer';
import { Draggable } from 'dragdoll/draggable';
import type { PointerSensor } from 'dragdoll/sensors/pointer';
import { useDraggable, usePointerSensor } from 'dragdoll-solid';
import { type Accessor, createRoot, createSignal } from 'solid-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDragPreviewProxies } from '../../dragdoll-solid/src/utils/create-drag-preview-proxies.js';
import { createTestElement } from './utils/create-test-element.js';
import { flush } from './utils/flush.js';

describe('useDraggable', () => {
  let testEl: HTMLElement;

  beforeEach(() => {
    testEl = createTestElement();
  });

  afterEach(() => {
    testEl.remove();
  });

  describe('lifecycle', () => {
    it('refreshes observer targets when settings are initially undefined', () => {
      const observer = new DndObserver();
      const [enabled, setEnabled] = createSignal(false);
      const { getDrag, dispose } = createRoot((dispose) => {
        const [sensor] = usePointerSensor(undefined, testEl);
        const getDrag = useDraggable([sensor], () =>
          enabled() ? { dndObserver: observer, dndGroups: new Set(['cards']) } : undefined,
        );
        return { getDrag, dispose };
      });
      const clear = vi.spyOn(observer, 'clearTargets');
      const detect = vi.spyOn(observer, 'detectCollisions');
      setEnabled(true);
      expect(clear).toHaveBeenCalledWith(getDrag());
      expect(detect).toHaveBeenCalledWith(getDrag());
      dispose();
      observer.destroy();
    });

    it('tracks settings and id when a sensor attaches after mount', () => {
      const [id, setId] = createSignal('before');
      const [capture, setCapture] = createSignal(false);
      const { getDrag, setRef, dispose } = createRoot((dispose) => {
        const [sensor, setRef] = usePointerSensor();
        const getDrag = useDraggable([sensor], () => ({ id: id(), capturePointer: capture() }));
        return { getDrag, setRef, dispose };
      });
      setRef(testEl);
      const instance = getDrag()!;
      setCapture(true);
      expect(getDrag()).toBe(instance);
      expect(instance.settings.capturePointer).toBe(true);
      setId('after');
      expect(getDrag()!.id).toBe('after');
      expect(instance.isDestroyed).toBe(true);
      dispose();
    });

    it('should return null accessor when no sensors are provided', () => {
      createRoot((dispose) => {
        const draggable = useDraggable([]);
        expect(draggable()).toBe(null);
        dispose();
      });
    });

    it('should create draggable when sensor with element is provided', async () => {
      let dispose!: () => void;
      let sensor!: Accessor<import('dragdoll/sensors/pointer').PointerSensor | null>;
      let draggable!: Accessor<Draggable<PointerSensor> | null>;

      createRoot((d) => {
        dispose = d;
        const [s] = usePointerSensor(undefined, testEl);
        sensor = s;
        draggable = useDraggable([sensor], {
          elements: () => [testEl],
        });
      });

      await flush();
      await flush();
      expect(draggable()).toBeInstanceOf(Draggable);
      dispose();
    });

    it('should destroy draggable on dispose', async () => {
      let dispose!: () => void;
      let sensor!: Accessor<import('dragdoll/sensors/pointer').PointerSensor | null>;
      let draggable!: Accessor<Draggable<PointerSensor> | null>;

      createRoot((d) => {
        dispose = d;
        const [s] = usePointerSensor(undefined, testEl);
        sensor = s;
        draggable = useDraggable([sensor], {
          elements: () => [testEl],
        });
      });

      await flush();
      await flush();
      const draggableInstance = draggable();
      expect(draggableInstance).toBeInstanceOf(Draggable);
      dispose();
      expect(draggableInstance!.isDestroyed).toBe(true);
    });

    it('should handle null sensors gracefully', () => {
      createRoot((dispose) => {
        const draggable = useDraggable([null]);
        expect(draggable()).toBe(null);
        dispose();
      });
    });

    it('should auto-generate an id when not provided', async () => {
      let dispose!: () => void;
      let sensor!: Accessor<import('dragdoll/sensors/pointer').PointerSensor | null>;
      let draggable!: Accessor<Draggable<PointerSensor> | null>;

      createRoot((d) => {
        dispose = d;
        const [s] = usePointerSensor(undefined, testEl);
        sensor = s;
        draggable = useDraggable([sensor], {
          elements: () => [testEl],
        });
      });

      await flush();
      await flush();
      expect(typeof draggable()!.id).toBe('symbol');
      dispose();
    });

    it('should use the provided id', async () => {
      let dispose!: () => void;
      let sensor!: Accessor<import('dragdoll/sensors/pointer').PointerSensor | null>;
      let draggable!: Accessor<Draggable<PointerSensor> | null>;

      createRoot((d) => {
        dispose = d;
        const [s] = usePointerSensor(undefined, testEl);
        sensor = s;
        draggable = useDraggable([sensor], {
          id: 'test-id',
          elements: () => [testEl],
        });
      });

      await flush();
      await flush();
      expect(draggable()!.id).toBe('test-id');
      dispose();
    });
  });

  describe('sensors', () => {
    it('should set sensors on the Draggable', async () => {
      let dispose!: () => void;
      let sensor!: Accessor<import('dragdoll/sensors/pointer').PointerSensor | null>;
      let draggable!: Accessor<Draggable<PointerSensor> | null>;

      createRoot((d) => {
        dispose = d;
        const [s] = usePointerSensor(undefined, testEl);
        sensor = s;
        draggable = useDraggable([sensor], {
          elements: () => [testEl],
        });
      });

      await flush();
      await flush();
      expect(draggable()!.sensors).toContain(sensor());
      dispose();
    });

    it('should filter out null sensors', async () => {
      let dispose!: () => void;
      let sensor!: Accessor<import('dragdoll/sensors/pointer').PointerSensor | null>;
      let draggable!: Accessor<Draggable<PointerSensor> | null>;

      createRoot((d) => {
        dispose = d;
        const [s] = usePointerSensor(undefined, testEl);
        sensor = s;
        draggable = useDraggable([() => null, sensor, () => null], {
          elements: () => [testEl],
        });
      });

      await flush();
      await flush();
      expect(draggable()!.sensors).toHaveLength(1);
      expect(draggable()!.sensors[0]).toBe(sensor());
      dispose();
    });
  });

  describe('DndObserver integration', () => {
    it('should add draggable to explicit dndObserver', async () => {
      const observer = new DndObserver();
      let dispose!: () => void;
      let sensor!: Accessor<import('dragdoll/sensors/pointer').PointerSensor | null>;
      let draggable!: Accessor<Draggable<PointerSensor> | null>;

      createRoot((d) => {
        dispose = d;
        const [s] = usePointerSensor(undefined, testEl);
        sensor = s;
        draggable = useDraggable([sensor], {
          dndObserver: observer,
          elements: () => [testEl],
        });
      });

      await flush();
      await flush();
      expect(observer.draggables.has(draggable()!.id)).toBe(true);
      dispose();
      observer.destroy();
    });

    it('should remove draggable from observer on dispose', async () => {
      const observer = new DndObserver();
      let dispose!: () => void;
      let sensor!: Accessor<import('dragdoll/sensors/pointer').PointerSensor | null>;
      let draggable!: Accessor<Draggable<PointerSensor> | null>;

      createRoot((d) => {
        dispose = d;
        const [s] = usePointerSensor(undefined, testEl);
        sensor = s;
        draggable = useDraggable([sensor], {
          dndObserver: observer,
          elements: () => [testEl],
        });
      });

      await flush();
      await flush();
      const draggableId = draggable()!.id;
      expect(observer.draggables.has(draggableId)).toBe(true);
      dispose();
      expect(observer.draggables.has(draggableId)).toBe(false);
      observer.destroy();
    });
  });

  describe('destruction safety', () => {
    it('should handle double destroy safely', async () => {
      let dispose!: () => void;
      let sensor!: Accessor<import('dragdoll/sensors/pointer').PointerSensor | null>;
      let draggable!: Accessor<Draggable<PointerSensor> | null>;

      createRoot((d) => {
        dispose = d;
        const [s] = usePointerSensor(undefined, testEl);
        sensor = s;
        draggable = useDraggable([sensor], {
          elements: () => [testEl],
        });
      });

      await flush();
      await flush();

      const instance = draggable()!;
      instance.destroy();
      expect(instance.isDestroyed).toBe(true);

      expect(() => dispose()).not.toThrow();
    });
  });

  describe('drag preview', () => {
    it('can retry after a preview container is connected', async () => {
      const target = document.createElement('div');
      const options = {
        elements: () => [testEl],
        dragPreview: true,
        dragPreviewContainer: target,
        sensorProcessingMode: 'immediate' as const,
      };
      const { getSensor, getDrag, dispose } = createRoot((dispose) => {
        const [sensor] = usePointerSensor(undefined, testEl);
        const getDrag = useDraggable([sensor], options);
        return { getSensor: sensor, getDrag, dispose };
      });
      const sensor = getSensor()!;
      const draggable = getDrag()!;
      const press = () => sensor['_onStart'](new PointerEvent('pointerdown', { pointerId: 31 }));
      expect(press).toThrow('Drag preview container is not connected.');
      expect(draggable.drag).toBeNull();
      sensor.cancel();

      document.body.append(target);
      target.style.display = 'none';
      expect(press).toThrow('Drag offset container could not be resolved.');
      expect(draggable.drag).toBeNull();
      expect(document.querySelector('[data-drag-preview-proxy]')).toBeNull();
      sensor.cancel();
      target.style.display = 'block';
      press();
      const proxy = target.querySelector('[data-drag-preview-proxy]');
      expect(proxy).not.toBeNull();
      expect(testEl.parentNode).toBe(document.body);
      sensor.cancel();
      await flush();
      expect(proxy?.isConnected).toBe(false);
      dispose();
      target.remove();
    });

    it('should reject a cross-document target before inserting a proxy', () => {
      const iframe = document.createElement('iframe');
      document.body.append(iframe);

      expect(() => createDragPreviewProxies([testEl], iframe.contentDocument!.body)).toThrow(
        'Drag preview container must belong to the source element owner document.',
      );
      expect(testEl.parentElement!.querySelector('[data-drag-preview-proxy]')).toBe(null);

      iframe.remove();
    });

    it('should accept dragPreview setting without error', async () => {
      let dispose!: () => void;
      let sensor!: Accessor<import('dragdoll/sensors/pointer').PointerSensor | null>;
      let draggable!: Accessor<Draggable<PointerSensor> | null>;

      createRoot((d) => {
        dispose = d;
        const [s] = usePointerSensor(undefined, testEl);
        sensor = s;
        draggable = useDraggable([sensor], {
          elements: () => [testEl],
          dragPreview: true,
        });
      });

      await flush();
      await flush();
      expect(draggable()).toBeInstanceOf(Draggable);
      dispose();
    });

    it.each([true, false])(
      'keeps the source in place when preview starts at %s and settings change',
      async (initialPreview) => {
        const sourceHost = document.createElement('div');
        const targetHost = document.createElement('div');
        document.body.append(sourceHost, targetHost);
        const sourceRoot = sourceHost.attachShadow({ mode: 'closed' });
        const targetRoot = targetHost.attachShadow({ mode: 'closed' });
        sourceRoot.append(testEl);
        const [options, setOptions] = createSignal({
          dragPreview: initialPreview,
          capturePointer: true,
        });

        let dispose!: () => void;
        createRoot((d) => {
          dispose = d;
          const [sensor] = usePointerSensor(undefined, testEl);
          useDraggable([sensor], () => ({
            elements: () => [testEl],
            ...options(),
            dragPreviewContainer: targetRoot,
          }));
        });
        await flush();
        setOptions({ dragPreview: true, capturePointer: false });
        await flush();

        const pointerId = 502;
        testEl.dispatchEvent(
          new PointerEvent('pointerdown', {
            bubbles: true,
            clientX: 10,
            clientY: 10,
            isPrimary: true,
            pointerId,
            pointerType: 'mouse',
          }),
        );
        testEl.dispatchEvent(
          new PointerEvent('pointermove', {
            bubbles: true,
            clientX: 20,
            clientY: 20,
            isPrimary: true,
            pointerId,
            pointerType: 'mouse',
          }),
        );
        await new Promise((resolve) => requestAnimationFrame(resolve));

        const proxy = targetRoot.querySelector<HTMLElement>('[data-drag-preview-proxy]');
        expect(proxy?.parentNode).toBe(targetRoot);
        expect(testEl.parentNode).toBe(sourceRoot);

        window.dispatchEvent(
          new PointerEvent('pointerup', {
            bubbles: true,
            clientX: 20,
            clientY: 20,
            isPrimary: true,
            pointerId,
            pointerType: 'mouse',
          }),
        );
        await new Promise((resolve) => setTimeout(resolve, 0));
        expect(proxy?.isConnected).toBe(false);
        dispose();
        sourceHost.remove();
        targetHost.remove();
      },
    );
  });
});
