import {
  type AdvancedCollisionData,
  AdvancedCollisionDetector,
  autoScrollPlugin,
  BaseSensor,
  DndObserver,
  Draggable,
  Droppable,
  KeyboardMotionSensor,
  KeyboardSensor,
  PointerSensor,
  resetTextSelectionLock,
  setTicker,
  startOffsetModifier,
  ticker,
  tickerPhases,
} from 'dragdoll';
import { AutoTicker } from 'tikki';
import { describe, expect, it, vi } from 'vitest';
import { getUserSelect } from './utils/default-page-styles.js';
import { defaultSetup } from './utils/default-setup.js';
import { waitNextFrame } from './utils/wait-next-frame.js';

class ManualSensor extends BaseSensor {
  begin() {
    this._start({ type: 'start', x: 0, y: 0 });
  }

  move(x: number, y: number) {
    this._move({ type: 'move', x, y });
  }

  end(x: number, y: number) {
    this._end({ type: 'end', x, y });
  }
}

function createBox(css = '') {
  const box = document.createElement('div');
  box.style.cssText = 'position:absolute;top:10px;left:10px;width:20px;height:20px;' + css;
  return box;
}

describe('Drag start, clipping and shadow roots', () => {
  defaultSetup();

  it('uses the supplied ticker and phases for both halves of a sampled move', () => {
    const original = ticker;
    const originalPhases = { ...tickerPhases };
    const read = Symbol();
    const write = Symbol();
    const between = Symbol();
    const custom = new AutoTicker({ phases: [read, between, write], paused: true });
    const sensor = new ManualSensor();
    const calls: string[] = [];
    setTicker(custom, { read, write });
    const draggable = new Draggable([sensor], {
      elements: () => null,
      onPrepareMove: () => calls.push('read'),
      onMove: () => calls.push('write'),
    });

    try {
      sensor.begin();
      custom.tick(100);
      sensor.move(10, 0);
      custom.once(between, () => calls.push('between'));
      custom.tick(110);
      expect(calls).toEqual(['read', 'between', 'write']);
    } finally {
      draggable.destroy();
      sensor.destroy();
      setTicker(original, originalPhases);
    }
  });

  it('applies each sampled keyboard move once when auto-scroll shares the frame', () => {
    const el = createBox();
    document.body.append(el);
    const sensor = new KeyboardMotionSensor(el, {
      startPredicate: () => ({ x: 0, y: 0 }),
      computeSpeed: () => 1000,
    });
    const moves: number[] = [];
    const draggable = new Draggable([sensor], {
      elements: () => [el],
      startPredicate: () => true,
      onMove: (drag) => moves.push(drag.items[0].position.x),
    }).use(autoScrollPlugin());

    try {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      ticker.tick(100);
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
      ticker.tick(110);
      expect(moves).toEqual([]);
      ticker.tick(120);
      ticker.tick(130);
      document.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowRight' }));
      ticker.tick(140);
      expect(moves).toEqual([20, 30]);
      expect(el.getBoundingClientRect().x).toBe(40);
    } finally {
      draggable.destroy();
      sensor.destroy();
      el.remove();
    }
  });

  it.each(['sampled', 'immediate'] as const)(
    'processes input received during preparemove from the correct position in %s mode',
    (sensorProcessingMode) => {
      const el = createBox();
      document.body.append(el);
      const sensor = new ManualSensor();
      const moves: number[] = [];
      const draggable = new Draggable([sensor], {
        elements: () => [el],
        sensorProcessingMode,
        onPrepareMove: (drag, instance) => {
          if (drag.moveEvent.x !== 10) return;
          sensor.move(25, 0);
          // The new setting only affects subsequent input.
          instance.updateSettings({
            sensorProcessingMode: sensorProcessingMode === 'sampled' ? 'immediate' : 'sampled',
          });
        },
        onMove: (drag) => moves.push(drag.prevMoveEvent.x),
      });

      try {
        sensor.begin();
        ticker.tick(100);
        sensor.move(10, 0);
        if (sensorProcessingMode === 'sampled') {
          ticker.tick(110);
          expect(moves).toEqual([10]);
          expect(draggable.drag!.moveEvent.x).toBe(25);
          expect(el.getBoundingClientRect().x).toBe(20);
          ticker.tick(120);
        }
        expect(moves).toEqual([10, 25]);
        expect(el.getBoundingClientRect().x).toBe(35);
      } finally {
        draggable.destroy();
        sensor.destroy();
        el.remove();
      }
    },
  );

  it('finishes the current immediate move before applying input from a move listener', () => {
    const sensor = new ManualSensor();
    const events: string[] = [];
    const draggable = new Draggable([sensor], {
      elements: () => null,
      sensorProcessingMode: 'immediate',
      onMove: (drag) => events.push('onMove ' + drag.prevMoveEvent.x),
    });
    draggable.on('move', (drag) => {
      events.push('move ' + drag.prevMoveEvent.x);
      if (drag.prevMoveEvent.x === 10) sensor.move(25, 0);
    });

    try {
      sensor.begin();
      sensor.move(10, 0);
      expect(events).toEqual(['move 10', 'onMove 10', 'move 25', 'onMove 25']);
    } finally {
      draggable.destroy();
      sensor.destroy();
    }
  });

  it('applies the start offset once when alignment is requested before the first frame', () => {
    const el = createBox();
    document.body.append(el);
    const sensor = new ManualSensor();
    const draggable = new Draggable([sensor], {
      elements: () => [el],
      startPredicate: ({ event }) => event.x >= 10 || undefined,
    });

    try {
      const start = el.getBoundingClientRect().x;
      sensor.begin();
      sensor.move(10, 0);
      draggable.align();
      ticker.tick(100);
      expect(el.getBoundingClientRect().x).toBeCloseTo(start + 10);
    } finally {
      draggable.destroy();
      sensor.destroy();
      el.remove();
    }
  });

  it('still delivers an explicit move at the same position', () => {
    const sensor = new ManualSensor();
    const onMove = vi.fn();
    const draggable = new Draggable([sensor], { elements: () => null, onMove });

    try {
      sensor.begin();
      ticker.tick(100);
      sensor.move(0, 0);
      ticker.tick(110);
      expect(onMove).toHaveBeenCalledOnce();
    } finally {
      draggable.destroy();
      sensor.destroy();
    }
  });

  it('finishes a sampled start before applying input after a switch to immediate mode', () => {
    const sensor = new ManualSensor();
    const events: string[] = [];
    const draggable = new Draggable([sensor], {
      elements: () => null,
      onPrepareStart: (_, instance) => {
        instance.updateSettings({ sensorProcessingMode: 'immediate' });
        sensor.move(10, 0);
      },
      onStart: () => events.push('start'),
      onMove: () => events.push('move'),
    });

    try {
      sensor.begin();
      ticker.tick(100);
      expect(events).toEqual(['start', 'move']);
    } finally {
      draggable.destroy();
      sensor.destroy();
    }
  });

  it('ignores sampled callbacks left over from a canceled drag', () => {
    const el = createBox();
    document.body.append(el);
    const sensor = new ManualSensor();
    const events: string[] = [];
    const draggable = new Draggable([sensor], {
      elements: () => [el],
      onStart: () => events.push('start'),
      onMove: () => events.push('move'),
      onEnd: () => events.push('end'),
    });

    try {
      ticker.once(tickerPhases.read, () => {
        sensor.cancel();
        sensor.begin();
        sensor.move(20, 0);
      });
      sensor.begin();
      sensor.move(10, 0);
      ticker.tick(100);
      expect(events).toEqual(['start', 'end']);
      ticker.tick(110);
      expect(events).toEqual(['start', 'end', 'start', 'move']);
      expect(el.getBoundingClientRect().x).toBeCloseTo(30);
    } finally {
      draggable.destroy();
      sensor.destroy();
      el.remove();
    }
  });

  it('reads native geometry in AutoScroll callbacks before and after settings changes', () => {
    const sensor = new ManualSensor();
    const el = createBox();
    document.body.append(el);
    const native = {
      getPosition: () => new DOMPoint(11, 12),
      getClientRect: () => new DOMRect(13, 14, 15, 16),
    };
    const draggable = new Draggable([sensor], {
      elements: () => [el],
      sensorProcessingMode: 'immediate',
    }).use(autoScrollPlugin(native));
    const plugin = draggable.plugins.autoscroll;

    try {
      sensor.begin();
      const proxy = plugin['_autoScrollProxy']!;
      expect(proxy.position).toEqual({ x: 11, y: 12 });
      expect(proxy.clientRect).toEqual({ x: 13, y: 14, width: 15, height: 16 });
      plugin.updateSettings({
        getPosition: () => ({ x: 1, y: 2 }),
        getClientRect: () => ({ x: 3, y: 4, width: 5, height: 6 }),
      });
      expect(proxy.position).toEqual({ x: 1, y: 2 });
      expect(proxy.clientRect).toEqual({ x: 3, y: 4, width: 5, height: 6 });
      plugin.updateSettings(native);
      expect(proxy.position).toEqual({ x: 11, y: 12 });
      expect(proxy.clientRect).toEqual({ x: 13, y: 14, width: 15, height: 16 });
      plugin.updateSettings({ getPosition: null, getClientRect: null });
      expect(proxy.position).toEqual({ x: 0, y: 0 });
      expect(proxy.clientRect).toEqual({ x: 0, y: 0, width: 0, height: 0 });
    } finally {
      draggable.destroy();
      sensor.destroy();
      el.remove();
    }
  });

  it('passes threshold movement through the start offset before locking an axis', () => {
    const button = document.createElement('button');
    document.body.append(button);
    const sensor = new PointerSensor(button, { sourceEvents: 'mouse' });
    const draggable = new Draggable([sensor], {
      elements: () => [button],
      sensorProcessingMode: 'immediate',
      positionModifiers: [
        startOffsetModifier,
        (change) => {
          change.y = 0;
          return change;
        },
      ],
    });
    try {
      const start = button.getBoundingClientRect();
      button.dispatchEvent(new MouseEvent('mousedown', { clientX: 10, clientY: 10 }));
      expect(draggable.drag).toBeNull();
      window.dispatchEvent(new MouseEvent('mousemove', { clientX: 18, clientY: 16 }));
      expect(draggable.getClientRect()).toMatchObject({ x: start.x + 8, y: start.y });
      window.dispatchEvent(new MouseEvent('mousemove', { clientX: 20, clientY: 18 }));
      expect(draggable.getClientRect()).toMatchObject({ x: start.x + 10, y: start.y });
    } finally {
      draggable.destroy();
      sensor.destroy();
      button.remove();
    }
  });

  it.each(['relative', 'absolute'] as const)(
    'skips clipping until rectangles overlap in %s mode',
    (visibilityLogic) => {
      const target = createBox();
      document.body.append(target);
      const sensor = new ManualSensor();
      const rect = { x: 30, y: 10, width: 10, height: 10 };
      const draggable = new Draggable([sensor], {
        sensorProcessingMode: 'immediate',
        elements: () => null,
        computeClientRect: () => rect,
      });
      const drop = new Droppable(target);
      const observer = new DndObserver<AdvancedCollisionData>();
      const detector = new AdvancedCollisionDetector(observer, { visibilityLogic });
      const targets = new Map([[drop.id, drop]]);
      const hits: AdvancedCollisionData[] = [];
      try {
        sensor.begin();
        const reads = vi.spyOn(target, 'assignedSlot', 'get');
        detector.detectCollisions(draggable, targets, hits);
        expect(hits).toHaveLength(0);
        expect(reads).not.toHaveBeenCalled();
        rect.x--;
        rect.width = 0;
        detector.detectCollisions(draggable, targets, hits);
        expect(reads).not.toHaveBeenCalled();
        rect.width = 10;
        detector.detectCollisions(draggable, targets, hits);
        expect(hits[0].intersectionRect.width).toBe(1);
        expect(reads).toHaveBeenCalledTimes(1);
        detector.clearCache();
        rect.x = 50;
        detector.detectCollisions(draggable, targets, hits);
        expect(hits).toHaveLength(0);
        expect(reads).toHaveBeenCalledTimes(1);
      } finally {
        detector.destroy();
        observer.destroy();
        drop.destroy();
        draggable.destroy();
        sensor.destroy();
        target.remove();
      }
    },
  );

  it.each(['light', 'open', 'closed'] as const)(
    'starts immediately on Enter from a focused button in a %s tree',
    async (mode) => {
      const host = createBox();
      const root = mode === 'light' ? host : host.attachShadow({ mode });
      const button = document.createElement('button');
      root.append(button);
      document.body.append(host);

      const sensor = new KeyboardSensor(button);
      const draggable = new Draggable([sensor], { elements: () => [button] });

      // Dispatch at the focused element so the browser builds its composed path.
      button.focus();
      button.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Enter',
          bubbles: true,
          composed: true,
          cancelable: true,
        }),
      );
      await waitNextFrame();
      const started = { sensor: !!sensor.drag, draggable: !!draggable.drag };

      sensor.cancel();
      draggable.destroy();
      sensor.destroy();
      host.remove();
      expect(started).toEqual({ sensor: true, draggable: true });
    },
  );

  it.each([
    ['relative', 'body'],
    ['absolute', 'body'],
    ['relative', 'contents'],
    ['absolute', 'contents'],
    ['relative', 'block'],
    ['absolute', 'block'],
  ] as const)(
    'uses %s clipping in the %s destination before the first scroll',
    async (visibilityLogic, destination) => {
      const clip = 'left:0;top:0;width:60px;height:60px;overflow:hidden';
      const source = createBox(clip);
      const overlay = destination === 'body' ? null : createBox(clip + ';display:' + destination);
      const item = createBox();
      source.append(item);
      const target = createBox('left:110px');
      document.body.append(source, target);
      if (overlay) document.body.append(overlay);
      const container = overlay ?? document.body;

      const sensor = new ManualSensor();
      const draggable = new Draggable([sensor], {
        elements: () => [item],
        container,
      });
      const droppable = new Droppable(target);
      const observer = new DndObserver<AdvancedCollisionData>({
        collisionDetector: (context) => new AdvancedCollisionDetector(context, { visibilityLogic }),
      });
      let entered = false;
      let dropped = false;
      observer.on('enter', (event) => {
        entered = event.contacts.has(droppable);
      });
      observer.on('end', (event) => {
        dropped = event.contacts.has(droppable);
      });
      observer.addDraggables([draggable]);
      observer.addDroppables([droppable]);

      sensor.begin();
      await waitNextFrame();
      sensor.move(100, 0);
      await waitNextFrame();
      const drawn = item.getBoundingClientRect();
      const goal = target.getBoundingClientRect();
      const inContainer = item.parentNode === container;
      const visible = document.elementsFromPoint(goal.x + 5, goal.y + 5).includes(item);
      const aligned = drawn.x === goal.x && drawn.y === goal.y;
      const cachedX = draggable.getClientRect()?.x;
      sensor.end(100, 0);

      observer.destroy();
      sensor.destroy();
      draggable.destroy();
      droppable.destroy();
      source.remove();
      target.remove();
      overlay?.remove();
      const shouldHit = destination !== 'block';
      expect({ inContainer, visible, aligned, cachedX, entered, dropped }).toEqual({
        inContainer: true,
        visible: shouldHit,
        aligned: true,
        cachedX: expect.closeTo(goal.x, 3),
        entered: shouldHit,
        dropped: shouldHit,
      });
    },
  );

  it('allows a new pointer press after rejecting a disconnected drag container', () => {
    const item = createBox();
    document.body.append(item);
    const sensor = new PointerSensor(item, { sourceEvents: 'pointer' });
    const container = createBox().attachShadow({ mode: 'closed' });
    const draggable = new Draggable([sensor], {
      elements: () => [item],
      container,
      sensorProcessingMode: 'immediate',
    });

    // Invoke the start listener directly to observe its synchronous error.
    const press = () => sensor['_onStart'](new PointerEvent('pointerdown', { pointerId: 1 }));
    const release = () => window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1 }));
    expect(press).toThrow('Drag container is not connected.');
    expect(item.parentNode).toBe(document.body);
    expect(draggable.drag).toBe(null);
    release();
    expect(sensor.drag).toBeNull();

    document.body.append(container.host);
    press();
    expect(item.parentNode).toBe(container);
    release();
    expect(item.parentNode).toBe(document.body);
    container.host.remove();
    item.remove();
    draggable.destroy();
    sensor.destroy();
  });

  it.each(['self', 'child', 'shadow child'])(
    'rejects a %s container before moving any item and allows a retry',
    (mode) => {
      const first = createBox();
      const last = createBox();
      const target = createBox();
      const child = createBox();
      const parent = mode === 'shadow child' ? last.attachShadow({ mode: 'closed' }) : last;
      parent.append(child);
      document.body.append(first, last, target);
      let destination = mode === 'self' ? last : child;
      const sensor = new ManualSensor();
      const draggable = new Draggable([sensor], {
        elements: () => [first, last],
        container: ({ element }) => (element === first ? target : destination),
        sensorProcessingMode: 'immediate',
      });
      try {
        expect(() => sensor.begin()).toThrow('Drag container must be outside the dragged element.');
        expect(draggable.drag).toBeNull();
        expect(first.parentNode).toBe(document.body);
        expect(last.parentNode).toBe(document.body);
        sensor.cancel();
        destination = target;
        sensor.begin();
        expect(Array.from(target.children)).toEqual([first, last]);
        sensor.cancel();
      } finally {
        draggable.destroy();
        sensor.destroy();
        first.remove();
        last.remove();
        target.remove();
      }
    },
  );

  it('keeps the shared frame and retries usable after a failed sampled start', async () => {
    const report = vi.spyOn(window, 'reportError').mockImplementation(() => {});
    const item = createBox();
    const other = createBox();
    const container = createBox();
    document.body.append(item, other);
    const sensor = new ManualSensor();
    const otherSensor = new ManualSensor();
    const onEnd = vi.fn();
    const onMove = vi.fn();
    const draggable = new Draggable([sensor], { elements: () => [item], container, onEnd, onMove });
    const sibling = new Draggable([otherSensor], { elements: () => [other] });

    try {
      sensor.begin();
      otherSensor.begin();
      await waitNextFrame();
      expect(report).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Drag container is not connected.',
        }),
      );
      expect(draggable.drag).toBeNull();
      expect(sibling.drag?.items[0].element).toBe(other);
      sensor.cancel();

      // Releasing before the next frame flushes a pending start in stop().
      sensor.begin();
      sensor.move(10, 0);
      sensor.end(0, 0);
      expect(report).toHaveBeenCalledTimes(2);
      expect(sensor.drag).toBeNull();
      expect(onEnd).not.toHaveBeenCalled();

      document.body.append(container);
      sensor.begin();
      await waitNextFrame();
      expect(item.parentNode).toBe(container);
      expect(onMove).not.toHaveBeenCalled();
      sensor.cancel();
      expect(item.parentNode).toBe(document.body);
      expect(onEnd).toHaveBeenCalledTimes(1);
    } finally {
      report.mockRestore();
      draggable.destroy();
      sibling.destroy();
      sensor.destroy();
      otherSensor.destroy();
      container.remove();
      item.remove();
      other.remove();
    }
  });

  it.each(['open', 'closed'] as const)(
    'keeps an item aligned across a scaled %s shadow host and its sibling',
    (mode) => {
      const wrapper = createBox('transform:scale(1.5);transform-origin:0 0');
      const host = createBox('left:100px');
      const overlay = createBox('left:250px');
      const root = host.attachShadow({ mode });
      const item = createBox();
      root.append(item);
      wrapper.append(host, overlay);
      document.body.append(wrapper);
      const sensor = new ManualSensor();
      const draggable = new Draggable([sensor], {
        elements: () => [item],
        container: overlay,
        sensorProcessingMode: 'immediate',
      });

      const before = item.getBoundingClientRect();
      sensor.begin();
      const start = item.getBoundingClientRect();
      sensor.move(30, 0);
      const moved = item.getBoundingClientRect();
      sensor.cancel();
      const end = item.getBoundingClientRect();
      draggable.destroy();
      sensor.destroy();
      wrapper.remove();
      expect(start.x).toBeCloseTo(before.x, 3);
      expect(moved.x).toBeCloseTo(before.x + 30, 3);
      expect(end.x).toBeCloseTo(before.x + 30, 3);
      for (const rect of [start, moved, end]) expect(rect.y).toBeCloseTo(before.y, 3);
    },
  );

  it('preserves a 3D transform origin when moving between scaled containers', () => {
    const source = createBox('transform:scale(1.25)');
    const overlay = createBox('left:180px;transform:scale(0.75)');
    const item = createBox('transform:rotateY(30deg);transform-origin:5px 8px 12px');
    source.append(item);
    document.body.append(source, overlay);
    const sensor = new ManualSensor();
    const draggable = new Draggable([sensor], {
      elements: () => [item],
      container: overlay,
      sensorProcessingMode: 'immediate',
    });
    try {
      const before = item.getBoundingClientRect();
      sensor.begin();
      sensor.move(17, -9);
      const moved = item.getBoundingClientRect();
      sensor.end(17, -9);
      expect(item.parentNode).toBe(source);
      for (const rect of [moved, item.getBoundingClientRect()]) {
        expect(rect.x).toBeCloseTo(before.x + 17, 2);
        expect(rect.y).toBeCloseTo(before.y - 9, 2);
        expect(rect.width).toBeCloseTo(before.width, 2);
      }
    } finally {
      draggable.destroy();
      sensor.destroy();
      source.remove();
      overlay.remove();
    }
  });

  it('tracks a scroll inside an open root when an ancestor is slotted', async () => {
    const host = createBox('height:80px;width:120px;top:0;left:0');
    const root = host.attachShadow({ mode: 'open' });
    const scroller = createBox('width:100px;height:80px;overflow:auto;top:0;left:0');
    scroller.append(document.createElement('slot'));
    root.append(scroller);
    const branch = createBox('position:relative;top:0;left:0;height:400px;width:80px');
    const holder = createBox('top:0;left:0;width:60px;height:200px');
    const item = createBox('top:50px');
    const target = createBox('top:80px');
    holder.append(item, target);
    branch.append(holder);
    host.append(branch);
    document.body.append(host);

    const sensor = new ManualSensor();
    const draggable = new Draggable([sensor], { elements: () => [item] });
    const droppable = new Droppable(target);
    const observer = new DndObserver();
    observer.addDraggables([draggable]);
    observer.addDroppables([droppable]);
    sensor.begin();
    await waitNextFrame();
    const startY = item.getBoundingClientRect().y;

    scroller.scrollTop = 30;
    await waitNextFrame();
    await waitNextFrame();
    await waitNextFrame();
    const result = {
      scrolled: scroller.scrollTop,
      drift: item.getBoundingClientRect().y - startY,
      stale: droppable.getClientRect().y - target.getBoundingClientRect().y,
    };

    sensor.cancel();
    observer.destroy();
    draggable.destroy();
    sensor.destroy();
    droppable.destroy();
    host.remove();
    expect(result).toEqual({ scrolled: 30, drift: 0, stale: 0 });
  });

  it('refreshes clipping and target bounds when the owning iframe resizes', async () => {
    const frame = document.createElement('iframe');
    frame.style.cssText = 'width:200px;border:0';
    // Install the fixtures in the loaded document, after the initial about:blank.
    frame.srcdoc = '<!doctype html><body></body>';
    await new Promise<void>((resolve) => {
      frame.onload = () => resolve();
      document.body.append(frame);
    });
    const clip = createBox('top:0;left:0;width:50vw;height:60px;overflow:hidden');
    const target = createBox('left:80px;width:10vw');
    const item = createBox('left:80px');
    clip.append(target);
    frame.contentDocument!.body.append(clip, item);
    const sensor = new ManualSensor();
    const draggable = new Draggable([sensor], { elements: () => [item] });
    const droppable = new Droppable(target);
    const observer = new DndObserver<AdvancedCollisionData>({
      collisionDetector: (context) => new AdvancedCollisionDetector(context),
    });
    observer.addDraggables([draggable]);
    observer.addDroppables([droppable]);
    const events: string[] = [];
    observer.on('enter', () => events.push('enter'));
    observer.on('leave', () => events.push('leave'));
    try {
      sensor.begin();
      await waitNextFrame();
      expect(events).toEqual(['enter']);
      const resized = new Promise<void>((resolve) => {
        frame.contentWindow!.addEventListener('resize', () => resolve(), { once: true });
      });
      frame.style.width = '120px';
      await resized;
      await waitNextFrame();
      await waitNextFrame();
      expect(droppable.getClientRect().width).toBe(target.getBoundingClientRect().width);
      expect(events).toEqual(['enter', 'leave']);
    } finally {
      sensor.cancel();
      observer.destroy();
      draggable.destroy();
      sensor.destroy();
      droppable.destroy();
      frame.remove();
    }
  });

  it('resets shadow locks without allowing a stale release to unlock a new drag', () => {
    const host = createBox();
    const root = host.attachShadow({ mode: 'closed' });
    const first = createBox();
    const second = createBox();
    root.append(first, second);
    document.body.append(host);
    const sensors = [new ManualSensor(), new ManualSensor()];
    const draggables = [first, second].map(
      (item, index) =>
        new Draggable([sensors[index]], {
          elements: () => [item],
          sensorProcessingMode: 'immediate',
        }),
    );

    sensors[0].begin();
    expect(root.adoptedStyleSheets).toHaveLength(1);
    resetTextSelectionLock();
    expect(root.adoptedStyleSheets).toHaveLength(0);
    expect(getUserSelect(first)).not.toBe('none');
    sensors[1].begin();
    sensors[0].cancel();
    expect(getUserSelect(second)).toBe('none');
    sensors[1].cancel();
    expect(root.adoptedStyleSheets).toHaveLength(0);
    draggables.forEach((draggable) => draggable.destroy());
    sensors.forEach((sensor) => sensor.destroy());
    host.remove();
  });

  it('preserves first-child styles in a shadow root during and after a drag', () => {
    const host = createBox();
    const root = host.attachShadow({ mode: 'open' });
    const item = createBox();
    const styles = new CSSStyleSheet();
    styles.replaceSync('div:first-child { width: 77px !important; }');
    root.adoptedStyleSheets = [styles];
    root.append(item);
    document.body.append(host);

    const initial = item.getBoundingClientRect().width;
    const sensor = new ManualSensor();
    const draggable = new Draggable([sensor], {
      elements: () => [item],
      sensorProcessingMode: 'immediate',
    });
    sensor.begin();
    const during = item.getBoundingClientRect().width;
    expect(getUserSelect(item)).toBe('none');
    sensor.cancel();
    draggable.destroy();
    sensor.destroy();
    expect(root.adoptedStyleSheets).toHaveLength(1);
    expect(root.adoptedStyleSheets[0]).toBe(styles);
    const final = item.getBoundingClientRect().width;
    host.remove();
    expect([initial, during, final]).toEqual([77, 77, 77]);
  });
});
