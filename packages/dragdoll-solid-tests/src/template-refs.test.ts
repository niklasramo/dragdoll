import {
  useDroppable,
  useKeyboardMotionSensor,
  useKeyboardSensor,
  usePointerSensor,
} from 'dragdoll-solid';
import { createRoot } from 'solid-js';
import { expect, it } from 'vitest';

it('binds refs after Solid inserts template clones into the page', () => {
  const template = document.createElement('template');
  template.innerHTML = '<button>Move</button>';
  const node = template.content.firstElementChild!.cloneNode(true) as HTMLButtonElement;
  let dispose!: () => void;
  try {
    const { pointer, keyboard, motion, drop } = createRoot((cleanup) => {
      dispose = cleanup;
      const [pointer, setPointer] = usePointerSensor({ sourceEvents: 'pointer' });
      const [keyboard, setKeyboard] = useKeyboardSensor();
      const [motion, setMotion] = useKeyboardMotionSensor();
      const [drop, setDrop] = useDroppable();
      setPointer(node);
      setKeyboard(node);
      setMotion(node);
      setDrop(node);
      document.body.append(node);
      return { pointer, keyboard, motion, drop };
    });

    expect(drop()!.getClientRect().width).toBeGreaterThan(0);
    node.focus();
    node.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(keyboard()!.drag).not.toBeNull();
    expect(motion()!.drag).not.toBeNull();
    node.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'mouse', bubbles: true }));
    expect(pointer()!.drag).not.toBeNull();
  } finally {
    dispose();
    node.remove();
  }
});

it.each(['cleared', 'never inserted'])('ignores a template ref that was %s', (mode) => {
  const template = document.createElement('template');
  template.innerHTML = '<button>Move</button>';
  const { sensor, dispose } = createRoot((dispose) => {
    const [sensor, setRef] = usePointerSensor();
    setRef(template.content.firstElementChild);
    if (mode === 'cleared') setRef(null);
    return { sensor, dispose };
  });
  expect(sensor()).toBeNull();
  dispose();
});
