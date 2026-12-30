import { DragPreview, useDraggable, useDragPreview, usePointerSensor } from 'dragdoll-solid';
import { createContext, createRoot, createSignal, useContext } from 'solid-js';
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
  let renders = 0;
  function Child() {
    renders++;
    return <span>{useContext(Context)}</span>;
  }
  const dispose = render(() => {
    const [sensor] = usePointerSensor(undefined, item);
    const draggable = useDraggable([sensor], {
      elements: () => [item],
      dragPreview: true,
      dragPreviewContainer: target,
      sensorProcessingMode: 'immediate',
    });
    return (
      <Context.Provider value="ready">
        <DragPreview draggable={enabled() ? draggable() : null}>
          <Child />
        </DragPreview>
      </Context.Provider>
    );
  }, item);
  try {
    item.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 12 }));
    expect(target.textContent).toBe('');
    setEnabled(true);
    expect(target.textContent).toBe('ready');
    expect(renders).toBe(1);
    setEnabled(false);
    expect(target.textContent).toBe('');
  } finally {
    dispose();
    await flush();
    item.remove();
    target.remove();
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

it('provides the active preview item and clears it during exit', async () => {
  const item = createTestElement();
  const phases: string[] = [];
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
          phases.push(props.exiting ? 'exit' : 'active');
          if (props.exiting) expect(props.item).toBeNull();
          else expect(props.item).toBe(draggable()!.drag!.items[0]);
          finish = props.done;
          return <span>preview</span>;
        }}
      </DragPreview>
    );
  }, item);
  try {
    item.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 21 }));
    stop();
    expect(phases).toEqual(['active', 'exit']);
  } finally {
    finish?.();
    dispose();
    await flush();
    item.remove();
  }
});
