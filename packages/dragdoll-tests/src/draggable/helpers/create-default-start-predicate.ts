import { Draggable } from 'dragdoll/draggable';
import { createDefaultStartPredicate } from 'dragdoll/draggable/helpers/create-default-start-predicate';
import { PointerSensor } from 'dragdoll/sensors/pointer';
import { createFakeTouchEvent } from '../../utils/create-fake-touch-event.js';
import { createTestElement } from '../../utils/create-test-element.js';
import { getUserSelect } from '../../utils/default-page-styles.js';
import { defaultSetup } from '../../utils/default-setup.js';
import { expectWithContext } from '../../utils/expect-with-context.js';
import { FakeTouch, FakeTouchEvent } from '../../utils/fake-touch.js';
import { wait } from '../../utils/wait.js';
import { waitNextFrame } from '../../utils/wait-next-frame.js';

const POINTER_ID = 9999;

// Minimal draggable stub for the unit-level classification tests. They exercise
// the predicate's decision logic in isolation, so they opt out of the text
// selection lock (which mutates document styles); a dedicated test below covers
// that behavior with it enabled.
const stubDraggable = { settings: { preventTextSelection: false } } as any;

// Builds a minimal PointerSensor start/move event for unit-testing the
// predicate's classification logic in isolation (no DOM event plumbing).
function makeEvent(overrides: Record<string, unknown> = {}) {
  return {
    type: 'start',
    x: 0,
    y: 0,
    startX: 0,
    startY: 0,
    deltaX: 0,
    deltaY: 0,
    pointerId: POINTER_ID,
    pointerType: 'mouse',
    target: null,
    srcEvent: { type: 'pointerdown', button: 0, timeStamp: 0 },
    ...overrides,
  } as any;
}

// Touch setup mirroring the integration style: a high touchStartDelay keeps the
// internal long-press timer from firing synchronously during the test.
function setupTouch(el: Element) {
  const sensor = new PointerSensor(el, { sourceEvents: 'touch' });
  const draggable = new Draggable<PointerSensor>([sensor], {
    elements: () => [el as HTMLElement],
    startPredicate: createDefaultStartPredicate<PointerSensor>({ touchStartDelay: 10000 }),
  });

  el.dispatchEvent(
    createFakeTouchEvent('touchstart', {
      clientX: 5,
      clientY: 5,
      target: el,
      identifier: POINTER_ID,
      bubbles: true,
      cancelable: true,
    }),
  );

  return {
    draggable,
    sensor,
    cleanup: () => {
      el.dispatchEvent(
        createFakeTouchEvent('touchend', {
          clientX: 5,
          clientY: 5,
          target: el,
          identifier: POINTER_ID,
          bubbles: true,
          cancelable: true,
        }),
      );
      draggable.destroy();
      sensor.destroy();
    },
  };
}

export default () => {
  describe('createDefaultStartPredicate', () => {
    defaultSetup();

    describe('target classification (mouse/pen)', () => {
      it('should never start a drag from a pointerdown-activated element', () => {
        const el = createTestElement();
        const sensor = new PointerSensor(el, { sourceEvents: 'pointer' });
        const predicate = createDefaultStartPredicate<PointerSensor>();

        const input = document.createElement('input');
        document.body.appendChild(input);

        try {
          const predicateData = {};
          const result = predicate({
            draggable: stubDraggable,
            sensor,
            event: makeEvent({ target: input }),
            predicateData,
          });
          expectWithContext(result, 'drag denied on input target').toBe(false);
        } finally {
          sensor.destroy();
          input.remove();
          el.remove();
        }
      });

      it('should require a distance threshold for click-activated elements', () => {
        const el = createTestElement();
        const sensor = new PointerSensor(el, { sourceEvents: 'pointer' });
        const predicate = createDefaultStartPredicate<PointerSensor>({ distanceThreshold: 5 });

        const button = document.createElement('button');
        document.body.appendChild(button);

        const predicateData: { onReset?: () => void } = {};
        try {
          // Press: pending (no movement yet).
          expectWithContext(
            predicate({
              draggable: stubDraggable,
              sensor,
              event: makeEvent({ type: 'start', target: button, x: 0, startX: 0 }),
              predicateData,
            }),
            'pending on press',
          ).toBe(undefined);

          // Move 3px (below threshold): still pending.
          expectWithContext(
            predicate({
              draggable: stubDraggable,
              sensor,
              event: makeEvent({ type: 'move', target: button, x: 3, startX: 0 }),
              predicateData,
            }),
            'pending below threshold',
          ).toBe(undefined);

          // Move 5px (at threshold): start.
          expectWithContext(
            predicate({
              draggable: stubDraggable,
              sensor,
              event: makeEvent({ type: 'move', target: button, x: 5, startX: 0 }),
              predicateData,
            }),
            'start at threshold',
          ).toBe(true);
        } finally {
          predicateData.onReset?.();
          sensor.destroy();
          button.remove();
          el.remove();
        }
      });

      it('should classify same-origin iframe targets across realms', () => {
        const el = createTestElement();
        const sensor = new PointerSensor(el, { sourceEvents: 'pointer' });
        const predicate = createDefaultStartPredicate<PointerSensor>({ distanceThreshold: 5 });
        const iframe = document.createElement('iframe');
        document.body.appendChild(iframe);

        const iframeDocument = iframe.contentDocument!;
        const input = iframeDocument.createElement('input');
        const button = iframeDocument.createElement('button');
        iframeDocument.body.append(input, button);

        const inputData: { onReset?: () => void } = {};
        const buttonData: { onReset?: () => void } = {};
        try {
          expectWithContext(
            predicate({
              draggable: stubDraggable,
              sensor,
              event: makeEvent({ type: 'start', target: input, x: 0, startX: 0 }),
              predicateData: inputData,
            }),
            'iframe input rejected',
          ).toBe(false);

          expectWithContext(
            predicate({
              draggable: stubDraggable,
              sensor,
              event: makeEvent({ type: 'start', target: button, x: 0, startX: 0 }),
              predicateData: buttonData,
            }),
            'iframe button pending on press',
          ).toBe(undefined);

          expectWithContext(
            predicate({
              draggable: stubDraggable,
              sensor,
              event: makeEvent({ type: 'move', target: button, x: 5, startX: 0 }),
              predicateData: buttonData,
            }),
            'iframe button starts at threshold',
          ).toBe(true);
        } finally {
          inputData.onReset?.();
          buttonData.onReset?.();
          sensor.destroy();
          iframe.remove();
          el.remove();
        }
      });

      it('should use the cached press-target threshold even when the move target drifts', () => {
        const el = createTestElement();
        const sensor = new PointerSensor(el, { sourceEvents: 'pointer' });
        const predicate = createDefaultStartPredicate<PointerSensor>({ distanceThreshold: 5 });

        const button = document.createElement('button');
        document.body.appendChild(button);
        const plain = createTestElement({ left: '500px', top: '500px' });

        const predicateData: { onReset?: () => void } = {};
        try {
          // Press on the button → 5px threshold cached.
          predicate({
            draggable: stubDraggable,
            sensor,
            event: makeEvent({ type: 'start', target: button, x: 0, startX: 0 }),
            predicateData,
          });
          // Move 3px but with the target now drifted onto a plain element.
          // The cached (button) threshold must still apply → still pending.
          expectWithContext(
            predicate({
              draggable: stubDraggable,
              sensor,
              event: makeEvent({ type: 'move', target: plain, x: 3, startX: 0 }),
              predicateData,
            }),
            'threshold from press target, not drifted move target',
          ).toBe(undefined);
        } finally {
          predicateData.onReset?.();
          sensor.destroy();
          button.remove();
          plain.remove();
          el.remove();
        }
      });

      it('should start immediately on a plain element', () => {
        const el = createTestElement();
        const sensor = new PointerSensor(el, { sourceEvents: 'pointer' });
        const predicate = createDefaultStartPredicate<PointerSensor>();

        const predicateData: { onReset?: () => void } = {};
        try {
          expectWithContext(
            predicate({
              draggable: stubDraggable,
              sensor,
              event: makeEvent({ type: 'start', target: el, x: 0, startX: 0 }),
              predicateData,
            }),
            'immediate start on plain element',
          ).toBe(true);
        } finally {
          predicateData.onReset?.();
          sensor.destroy();
          el.remove();
        }
      });

      it('should reject non-primary mouse buttons', () => {
        const el = createTestElement();
        const sensor = new PointerSensor(el, { sourceEvents: 'pointer' });
        const predicate = createDefaultStartPredicate<PointerSensor>();

        try {
          expectWithContext(
            predicate({
              draggable: stubDraggable,
              sensor,
              event: makeEvent({
                type: 'start',
                target: el,
                srcEvent: { type: 'pointerdown', button: 2, timeStamp: 0 },
              }),
              predicateData: {},
            }),
            'right-click rejected',
          ).toBe(false);
        } finally {
          sensor.destroy();
          el.remove();
        }
      });

      it('should suppress text selection for the gesture on mouse/pen and restore it on reset', () => {
        const el = createTestElement();
        const sensor = new PointerSensor(el, { sourceEvents: 'pointer' });
        const predicate = createDefaultStartPredicate<PointerSensor>();
        const draggable = { settings: { preventTextSelection: true } } as any;

        const predicateData: { onReset?: () => void } = {};
        try {
          predicate({
            draggable,
            sensor,
            event: makeEvent({ type: 'start', target: el, x: 0, startX: 0 }),
            predicateData,
          });

          expectWithContext(
            document.documentElement.classList.contains('dragdoll-no-select'),
            'text selection disabled on mouse drag start',
          ).toBe(true);

          // Simulate the Draggable resetting the predicate data at gesture end.
          predicateData.onReset?.();

          expectWithContext(
            document.documentElement.classList.contains('dragdoll-no-select'),
            'text selection restored after reset',
          ).toBe(false);
        } finally {
          predicateData.onReset?.();
          sensor.destroy();
          el.remove();
        }
      });

      it('should suppress the contextmenu during a mouse/pen drag and restore it on reset', () => {
        const el = createTestElement();
        const sensor = new PointerSensor(el, { sourceEvents: 'pointer' });
        const predicate = createDefaultStartPredicate<PointerSensor>();

        const predicateData: { onReset?: () => void } = {};
        try {
          predicate({
            draggable: stubDraggable,
            sensor,
            event: makeEvent({ type: 'start', target: el, x: 0, startX: 0 }),
            predicateData,
          });

          const cm = new MouseEvent('contextmenu', { cancelable: true, bubbles: true });
          el.dispatchEvent(cm);
          expectWithContext(cm.defaultPrevented, 'contextmenu suppressed during mouse drag').toBe(
            true,
          );

          predicateData.onReset?.();

          const cm2 = new MouseEvent('contextmenu', { cancelable: true, bubbles: true });
          el.dispatchEvent(cm2);
          expectWithContext(cm2.defaultPrevented, 'contextmenu restored after reset').toBe(false);
        } finally {
          predicateData.onReset?.();
          sensor.destroy();
          el.remove();
        }
      });
    });

    describe('touch long-press', () => {
      it('keeps two drags independent when the first finger lifts', async () => {
        const cards = [0, 120].map((left, index) => {
          const element = createTestElement({ left: `${left}px` });
          const sensor = new PointerSensor(element);
          const draggable = new Draggable([sensor], { elements: () => [element] });
          const send = (type: string, dx: number) =>
            element.dispatchEvent(
              new PointerEvent(type, {
                bubbles: true,
                pointerType: 'touch',
                pointerId: index + 1,
                isPrimary: index === 0,
                clientX: left + 10 + dx,
                clientY: 10,
              }),
            );
          return { element, sensor, draggable, send };
        });
        const [first, second] = cards;
        try {
          first.send('pointerdown', 0);
          second.send('pointerdown', 0);
          await wait(300);
          await waitNextFrame();
          first.send('pointermove', 20);
          second.send('pointermove', -10);
          await waitNextFrame();
          expect(first.element.getBoundingClientRect().x).toBeCloseTo(20);
          expect(second.element.getBoundingClientRect().x).toBeCloseTo(110);

          first.send('pointerup', 20);
          expect(first.draggable.drag).toBeNull();
          expect(getUserSelect(second.element)).toBe('none');
          second.send('pointermove', 30);
          await waitNextFrame();
          expect(first.element.getBoundingClientRect().x).toBeCloseTo(20);
          expect(second.element.getBoundingClientRect().x).toBeCloseTo(150);

          second.send('pointercancel', 30);
          expect(second.draggable.drag).toBeNull();
          expect(getUserSelect(second.element)).not.toBe('none');
        } finally {
          for (const { element, sensor, draggable } of cards) {
            draggable.destroy();
            sensor.destroy();
            element.remove();
          }
        }
      });

      it.each(['touch', 'pointer'] as const)(
        'isolates pending and active holds from other contacts in %s mode',
        async (sourceEvents) => {
          const el = createTestElement();
          const sibling = createTestElement();
          const sensor = new PointerSensor(el, { sourceEvents });
          const draggable = new Draggable([sensor], {
            elements: () => [el],
            capturePointer: false,
            startPredicate: createDefaultStartPredicate({ touchStartDelay: 40 }),
          });
          const touch = (
            target: HTMLElement,
            identifier: number,
            type: 'touchstart' | 'touchmove',
          ) =>
            target.dispatchEvent(
              createFakeTouchEvent(type, { target, identifier, bubbles: true, cancelable: true }),
            );
          try {
            if (sourceEvents === 'pointer') {
              el.dispatchEvent(
                new PointerEvent('pointerdown', {
                  pointerId: 7,
                  pointerType: 'touch',
                  bubbles: true,
                }),
              );
            }
            touch(el, 0, 'touchstart');
            touch(sibling, 7, 'touchstart');
            expect(touch(sibling, 7, 'touchmove')).toBe(true);
            touch(el, 2, 'touchstart');
            expect(touch(el, 2, 'touchmove')).toBe(true);
            await wait(85);
            expect(draggable.drag).not.toBeNull();
            expect(touch(sibling, 7, 'touchmove')).toBe(true);
            expect(touch(el, 2, 'touchmove')).toBe(true);
            expect(touch(el, 0, 'touchmove')).toBe(false);
            sensor.cancel();
            expect(touch(el, 0, 'touchmove')).toBe(true);
          } finally {
            draggable.destroy();
            sensor.destroy();
            el.remove();
            sibling.remove();
          }
        },
      );

      it.each(['batched', 'text node', 'late'])(
        'matches pointerdown to its own touch in a %s touchstart',
        async (mode) => {
          const el = createTestElement();
          const sensor = new PointerSensor(el, { sourceEvents: 'pointer' });
          const draggable = new Draggable([sensor], {
            elements: () => [el],
            capturePointer: false,
            startPredicate: createDefaultStartPredicate({ touchStartDelay: 30 }),
          });
          const move = (identifier: number) =>
            el.dispatchEvent(
              createFakeTouchEvent('touchmove', {
                target: el,
                identifier,
                bubbles: true,
                cancelable: true,
              }),
            );
          try {
            const down = new PointerEvent('pointerdown', {
              pointerId: 7,
              pointerType: 'touch',
              clientX: 5,
              bubbles: true,
            });
            el.dispatchEvent(down);
            const target =
              mode === 'text node' ? el.appendChild(document.createTextNode('Move')) : el;
            const start = new FakeTouchEvent('touchstart', {
              bubbles: true,
              changedTouches: [
                new FakeTouch({ target: el, identifier: 7, clientX: 90 }),
                new FakeTouch({ target, identifier: 0, clientX: 5 }),
              ],
            });
            Object.defineProperty(start, 'timeStamp', {
              value: down.timeStamp + (mode === 'late' ? 200 : 0),
            });
            el.dispatchEvent(start);
            expect(move(7)).toBe(true);
            await wait(70);
            expect(draggable.drag).not.toBeNull();
            expect(move(7)).toBe(true);
            expect(move(0)).toBe(mode === 'late');
          } finally {
            draggable.destroy();
            sensor.destroy();
            el.remove();
          }
        },
      );

      it('should start a drag after the touch delay elapses', async () => {
        const el = createTestElement();
        const TOUCH_DELAY = 30;
        const sensor = new PointerSensor(el, { sourceEvents: 'touch' });
        const draggable = new Draggable<PointerSensor>([sensor], {
          elements: () => [el],
          startPredicate: createDefaultStartPredicate<PointerSensor>({
            touchStartDelay: TOUCH_DELAY,
          }),
        });

        try {
          el.dispatchEvent(
            createFakeTouchEvent('touchstart', {
              clientX: 5,
              clientY: 5,
              target: el,
              identifier: POINTER_ID,
              bubbles: true,
              cancelable: true,
            }),
          );

          await wait(TOUCH_DELAY + 50);

          expectWithContext(draggable.drag, 'drag committed after touch delay').not.toBe(null);
        } finally {
          el.dispatchEvent(
            createFakeTouchEvent('touchend', {
              clientX: 5,
              clientY: 5,
              target: el,
              identifier: POINTER_ID,
              bubbles: true,
              cancelable: true,
            }),
          );
          draggable.destroy();
          sensor.destroy();
          el.remove();
        }
      });

      it('should respect a wrapper that keeps touch long-press pending', async () => {
        const el = createTestElement();
        const TOUCH_DELAY = 30;
        const sensor = new PointerSensor(el, { sourceEvents: 'touch' });
        const defaultPredicate = createDefaultStartPredicate<PointerSensor>({
          touchStartDelay: TOUCH_DELAY,
        });
        let isReady = false;
        let callCount = 0;
        let defaultAllowedCount = 0;
        const draggable = new Draggable<PointerSensor>([sensor], {
          elements: () => [el],
          startPredicate: (data) => {
            ++callCount;
            const result = defaultPredicate(data);
            if (result === true) ++defaultAllowedCount;
            return result === true && isReady ? true : result === false ? false : undefined;
          },
        });

        try {
          el.dispatchEvent(
            createFakeTouchEvent('touchstart', {
              clientX: 5,
              clientY: 5,
              target: el,
              identifier: POINTER_ID,
              bubbles: true,
              cancelable: true,
            }),
          );

          await wait(TOUCH_DELAY + 50);

          expectWithContext(callCount, 'wrapper re-entered after touch delay').toBe(2);
          expectWithContext(defaultAllowedCount, 'default proposed touch start').toBe(1);
          expectWithContext(draggable.drag, 'wrapper kept touch drag pending').toBe(null);

          isReady = true;
          const result = draggable.evaluateStartPredicate(sensor);

          expectWithContext(result, 'wrapper allowed delayed touch start').toBe(true);
          expectWithContext(draggable.drag, 'drag committed after wrapper gate opened').not.toBe(
            null,
          );
        } finally {
          el.dispatchEvent(
            createFakeTouchEvent('touchend', {
              clientX: 5,
              clientY: 5,
              target: el,
              identifier: POINTER_ID,
              bubbles: true,
              cancelable: true,
            }),
          );
          draggable.destroy();
          sensor.destroy();
          el.remove();
        }
      });

      it('should prevent contextmenu retargeted to a different element after the touch starts', () => {
        const el = createTestElement();
        const offTargetEl = createTestElement({ left: '500px', top: '500px' });
        const { cleanup } = setupTouch(el);

        try {
          const contextmenu = new MouseEvent('contextmenu', { cancelable: true, bubbles: true });
          offTargetEl.dispatchEvent(contextmenu);
          expectWithContext(
            contextmenu.defaultPrevented,
            'contextmenu prevented when dispatched off-target',
          ).toBe(true);
        } finally {
          cleanup();
          el.remove();
          offTargetEl.remove();
        }
      });

      it('should prevent contextmenu dispatched on the original touch target', () => {
        const el = createTestElement();
        const { cleanup } = setupTouch(el);

        try {
          const contextmenu = new MouseEvent('contextmenu', { cancelable: true, bubbles: true });
          el.dispatchEvent(contextmenu);
          expectWithContext(
            contextmenu.defaultPrevented,
            'contextmenu prevented on original target',
          ).toBe(true);
        } finally {
          cleanup();
          el.remove();
        }
      });

      it('should not start a loose drag when the user moves before the touch delay elapses', async () => {
        const el = createTestElement();
        const TOUCH_DELAY = 50;
        const sensor = new PointerSensor(el, { sourceEvents: 'touch' });
        const draggable = new Draggable<PointerSensor>([sensor], {
          elements: () => [el],
          startPredicate: createDefaultStartPredicate<PointerSensor>({
            touchStartDelay: TOUCH_DELAY,
          }),
        });

        try {
          el.dispatchEvent(
            createFakeTouchEvent('touchstart', {
              clientX: 5,
              clientY: 5,
              target: el,
              identifier: POINTER_ID,
              bubbles: true,
              cancelable: true,
            }),
          );
          el.dispatchEvent(
            createFakeTouchEvent('touchmove', {
              clientX: 50,
              clientY: 50,
              target: el,
              identifier: POINTER_ID,
              bubbles: true,
              cancelable: true,
            }),
          );

          await new Promise((resolve) => setTimeout(resolve, TOUCH_DELAY + 50));

          expectWithContext(draggable.drag, 'no drag committed after early scroll intent').toBe(
            null,
          );
        } finally {
          el.dispatchEvent(
            createFakeTouchEvent('touchend', {
              clientX: 50,
              clientY: 50,
              target: el,
              identifier: POINTER_ID,
              bubbles: true,
              cancelable: true,
            }),
          );
          draggable.destroy();
          sensor.destroy();
          el.remove();
        }
      });

      it('should stop preventing contextmenu after the touch ends', () => {
        const el = createTestElement();
        const { cleanup } = setupTouch(el);
        cleanup();

        try {
          const late = new MouseEvent('contextmenu', { cancelable: true, bubbles: true });
          el.dispatchEvent(late);
          expectWithContext(
            late.defaultPrevented,
            'contextmenu not prevented after touch ends',
          ).toBe(false);
        } finally {
          el.remove();
        }
      });

      it('should suppress native text selection during the long-press and restore it afterwards', () => {
        const el = createTestElement();
        const { cleanup } = setupTouch(el);

        let during: boolean;
        try {
          // While the long-press is pending text selection must be disabled
          // document-wide so the browser's long-press selection gesture can't
          // take over the pointer and cancel the drag.
          during = document.documentElement.classList.contains('dragdoll-no-select');
        } finally {
          cleanup();
        }

        expectWithContext(during, 'text selection disabled during long-press').toBe(true);
        expectWithContext(
          document.documentElement.classList.contains('dragdoll-no-select'),
          'text selection restored after touch ends',
        ).toBe(false);

        el.remove();
      });
    });
  });
};
