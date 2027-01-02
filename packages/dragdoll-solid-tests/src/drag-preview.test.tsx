import { type AnyDraggable, Draggable } from 'dragdoll/draggable';
import type { PointerSensor } from 'dragdoll/sensors/pointer';
import { DragPreview, useDraggable, useDragPreview, usePointerSensor } from 'dragdoll-solid';
import { createContext, createRoot, createSignal, Show, useContext } from 'solid-js';
import { render } from 'solid-js/web';
import { expect, it } from 'vitest';
import { createTestElement } from './utils/create-test-element.js';
import { flush } from './utils/flush.js';

it('renders each preview child once in context and tracks changes to the draggable prop', async () => {
  const item = createTestElement();
  const target = document.createElement('div');
  document.body.append(target);
  const Context = createContext('missing');
  const [enabled, setEnabled] = createSignal(false);
  const [visible, setVisible] = createSignal(false);
  let stop!: () => void;
  let renders = 0;
  function Child() {
    renders++;
    return <button>{useContext(Context)}</button>;
  }
  const dispose = render(() => {
    const [sensor] = usePointerSensor(undefined, item);
    const draggable = useDraggable([sensor], {
      elements: () => [item],
      dragPreview: true,
      dragPreviewContainer: target,
      dragPreviewExitTimeout: 5000,
      sensorProcessingMode: 'immediate',
    });
    stop = () => sensor()!.cancel();
    return (
      <Context.Provider value="ready">
        <DragPreview draggable={enabled() ? draggable() : null}>
          <Show when={visible()}>
            <Child />
          </Show>
        </DragPreview>
      </Context.Provider>
    );
  }, item);
  try {
    item.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 12 }));
    expect(target.textContent).toBe('');
    setEnabled(true);
    expect(target.textContent).toBe('');
    setVisible(true);
    expect(target.textContent).toBe('ready');
    const preview = target.querySelector('button')!;
    preview.focus();
    expect(document.activeElement).not.toBe(preview);
    const proxy = target.querySelector<HTMLElement>('[data-drag-preview-proxy]')!;
    expect(proxy.inert).toBe(true);
    stop();
    expect(proxy.dataset.exiting).toBe('true');
    expect(proxy.querySelector('button')).toBe(preview);
    expect(renders).toBe(1);
    setEnabled(false);
    expect(proxy.textContent).toBe('');
  } finally {
    dispose();
    await flush();
    item.remove();
    target.remove();
  }
});

it('skips unrelated preview updates and switches subscriptions immediately', async () => {
  const item = createTestElement();
  const other = new Draggable<PointerSensor>([]);
  const [selected, select] = createSignal<AnyDraggable | null>(other);
  let reads = 0;
  const { preview, draggable, sensor, dispose } = createRoot((dispose) => {
    const [sensor] = usePointerSensor(undefined, item);
    const draggable = useDraggable([sensor], {
      elements: () => [item],
      dragPreview: true,
      sensorProcessingMode: 'immediate',
    });
    const preview = useDragPreview(() => {
      reads++;
      return selected();
    });
    return { preview, draggable, sensor, dispose };
  });
  try {
    const initial = reads;
    item.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 12 }));
    expect(reads).toBe(initial);
    select(draggable());
    expect(preview()?.draggable).toBe(draggable());
    select(null);
    expect(preview()).toBeNull();
    sensor()!.cancel();
    expect(preview()).toBeNull();
  } finally {
    dispose();
    other.destroy();
    await flush();
    item.remove();
  }
});

it.each(['active', 'exiting'])('removes an %s preview on destroy', async (phase) => {
  const item = createTestElement();
  const { preview, sensor, dispose } = createRoot((dispose) => {
    const [sensor] = usePointerSensor(undefined, item);
    const draggable = useDraggable([sensor], {
      elements: () => [item],
      dragPreview: true,
      dragPreviewExitTimeout: 5000,
      sensorProcessingMode: 'immediate',
    });
    return { preview: useDragPreview(draggable), sensor, dispose };
  });
  try {
    item.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 12 }));
    if (phase === 'exiting') sensor()!.cancel();
    const { draggable, proxies } = preview()!;
    expect(proxies[0].isConnected).toBe(true);
    draggable.destroy();
    expect(preview()).toBeNull();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(proxies[0].isConnected).toBe(false);
  } finally {
    preview()?.done();
    dispose();
    item.remove();
  }
});

it('keeps the active preview when a previous exit completes', async () => {
  const item = createTestElement();
  const { preview, sensor, dispose } = createRoot((dispose) => {
    const [sensor] = usePointerSensor(undefined, item);
    const draggable = useDraggable([sensor], {
      elements: () => [item],
      dragPreview: true,
      dragPreviewExitTimeout: 500,
      sensorProcessingMode: 'immediate',
    });
    return { preview: useDragPreview(draggable), sensor, dispose };
  });
  const press = () => item.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 12 }));
  try {
    press();
    sensor()!.cancel();
    const previous = preview()!;
    expect(previous.exiting).toBe(true);
    press();
    const next = preview()!;
    expect(next.exiting).toBe(false);
    previous.done();
    expect(preview()).toBe(next);
  } finally {
    sensor()!.cancel();
    preview()?.done();
    dispose();
    await flush();
    item.remove();
  }
});

it('runs the render function only on start and exit while keeping JSX reactive', async () => {
  const item = createTestElement();
  const phases: string[] = [];
  const [label, setLabel] = createSignal('before');
  let content!: HTMLSpanElement;
  let stop!: () => void;
  let finish!: () => void;
  const dispose = render(() => {
    const [sensor] = usePointerSensor(undefined, item);
    const draggable = useDraggable([sensor], {
      elements: () => [item],
      dragPreview: true,
      dragPreviewExitTimeout: 500,
      sensorProcessingMode: 'immediate',
    });
    stop = () => sensor()!.cancel();
    return (
      <DragPreview draggable={draggable}>
        {(props) => {
          phases.push((props.exiting ? 'exit ' : 'active ') + label());
          if (props.exiting) expect(props.item).toBeNull();
          else expect(props.item).toBe(draggable()!.drag!.items[0]);
          finish = props.done;
          return <span ref={(el) => (content = el)}>{label()}</span>;
        }}
      </DragPreview>
    );
  }, item);
  try {
    item.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 21 }));
    const initial = content;
    setLabel('after');
    expect(content).toBe(initial);
    expect(content.textContent).toBe('after');
    stop();
    expect(phases).toEqual(['active before', 'exit after']);
  } finally {
    finish?.();
    dispose();
    await flush();
    item.remove();
  }
});
