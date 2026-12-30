import { KeyboardMotionSensor, KeyboardSensor, PointerSensor } from 'dragdoll';
import { useKeyboardMotionSensor, useKeyboardSensor, usePointerSensor } from 'dragdoll-react';
import { expect, it, vi } from 'vitest';
import { renderHook } from 'vitest-browser-react';
import { createTestElement } from './utils/create-test-element.js';

it('skips constructor and callback-only updates and restores omitted sensor options', async () => {
  const element = createTestElement();
  const pointer = vi.spyOn(PointerSensor.prototype, 'updateSettings');
  const keyboard = vi.spyOn(KeyboardSensor.prototype, 'updateSettings');
  const motion = vi.spyOn(KeyboardMotionSensor.prototype, 'updateSettings');
  try {
    const { rerender, unmount } = await renderHook(
      ({ custom }) => {
        const onStart = () => {};
        usePointerSensor({ onStart, cancelOnEscape: custom ? false : undefined }, element);
        useKeyboardSensor({ onStart, moveDistance: custom ? 12 : undefined }, element);
        useKeyboardMotionSensor({ onStart, ...(custom && { startKeys: ['x'] }) }, element);
      },
      { initialProps: { custom: true } },
    );
    await rerender({ custom: true });
    for (const spy of [pointer, keyboard, motion]) expect(spy).not.toHaveBeenCalled();

    await rerender({ custom: false });
    expect(pointer).toHaveBeenCalledExactlyOnceWith({ cancelOnEscape: true });
    expect(keyboard).toHaveBeenCalledExactlyOnceWith({ moveDistance: 25 });
    expect(motion).toHaveBeenCalledExactlyOnceWith({ startKeys: [' ', 'Enter'] });
    await unmount();
  } finally {
    pointer.mockRestore();
    keyboard.mockRestore();
    motion.mockRestore();
    element.remove();
  }
});
