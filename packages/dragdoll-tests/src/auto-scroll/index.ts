import { ticker, tickerPhases } from 'dragdoll';
import {
  AUTO_SCROLL_AXIS,
  AutoScroll,
  type AutoScrollItem,
  type AutoScrollItemTarget,
} from 'dragdoll/auto-scroll';
import { expectWithContext } from '../utils/expect-with-context.js';
import { waitNextFrame } from '../utils/wait-next-frame.js';

class TestAutoScroll extends AutoScroll {
  get cachedActions() {
    return this._actionPool;
  }

  get cachedRequests() {
    return this._requestPool;
  }

  step(time: number) {
    this._frameRead(time);
    this._frameWrite();
  }

  getInternalState() {
    return {
      actionCount: this._actions.size,
      isTicking: this._isTicking,
      itemCount: this._items.size,
      requestCountX: this._requests[AUTO_SCROLL_AXIS.x].size,
      requestCountY: this._requests[AUTO_SCROLL_AXIS.y].size,
    };
  }
}

function createScrollElement() {
  const element = document.createElement('div');
  const content = document.createElement('div');

  Object.assign(element.style, {
    height: '100px',
    left: '0px',
    overflow: 'scroll',
    position: 'fixed',
    top: '0px',
    width: '100px',
  });
  Object.assign(content.style, {
    height: '1000px',
    width: '1000px',
  });

  element.appendChild(content);
  document.body.appendChild(element);

  return element;
}

function createAutoScrollItem(targets: AutoScrollItemTarget[]) {
  const position = { x: 0, y: 0 };
  const startDirections: string[] = [];
  const stopDirections: string[] = [];
  const item: AutoScrollItem = {
    targets,
    position,
    clientRect: { x: 75, y: 75, width: 10, height: 10 },
    inertAreaSize: 0,
    smoothStop: false,
    speed: 1000,
    onStart: (_element, direction) => startDirections.push(direction),
    onStop: (_element, direction) => stopDirections.push(direction),
  };

  return { item, position, startDirections, stopDirections };
}

async function waitForScroll(predicate: () => boolean) {
  for (let i = 0; i < 10; i++) {
    await waitNextFrame();
    if (predicate()) return;
  }

  throw new Error('Timed out waiting for autoscroll.');
}

export default () => {
  describe('AutoScroll', () => {
    it('does not carry time from a canceled frame into the next drag', () => {
      const element = createScrollElement();
      const scroll = new AutoScroll({ overlapCheckInterval: 0 });
      const { item, position } = createAutoScrollItem([{ element, axis: 'x' }]);

      try {
        ticker.once(tickerPhases.read, () => scroll.removeItem(item));
        scroll.addItem(item);
        ticker.tick(100);
        scroll.addItem(item);
        position.x = 1;
        ticker.tick(1100);
        expect(element.scrollLeft).toBe(0);
        ticker.tick(1110);
        ticker.tick(1120);
        expect(element.scrollLeft).toBe(10);
      } finally {
        scroll.destroy();
        element.remove();
      }
    });

    it('keeps the right edge finite when the left padding is infinite', () => {
      const element = createScrollElement();
      const scroll = new TestAutoScroll({ overlapCheckInterval: 0 });
      const { item, position, startDirections, stopDirections } = createAutoScrollItem([
        {
          element,
          axis: 'x',
          padding: { left: Infinity, right: 10 },
          scrollPadding: { left: Infinity, right: 20 },
        },
      ]);
      const right = element.clientWidth;

      try {
        scroll.addItem(item);
        item.clientRect.x = right + 5;
        position.x = 1;
        scroll.step(100);
        scroll.step(110);
        scroll.step(120);
        expect(startDirections).toEqual(['right']);

        item.clientRect.x = right + 15;
        position.x++;
        scroll.step(130);
        expect(stopDirections).toEqual([]);
        expect(element.scrollLeft).toBeGreaterThan(0);

        item.clientRect.x = right + 25;
        position.x++;
        scroll.step(140);
        expect(stopDirections).toEqual(['right']);
        expect(scroll.isItemScrolling(item)).toBe(false);
      } finally {
        scroll.destroy();
        element.remove();
      }
    });

    it('only scrolls axes still requested when the write phase runs', () => {
      const element = createScrollElement();
      const scroll = new AutoScroll({ overlapCheckInterval: 0 });
      const x = createAutoScrollItem([{ element, axis: 'x' }]);
      const y = createAutoScrollItem([{ element, axis: 'y' }]);

      try {
        element.scrollLeft = 7;
        const initialLeft = element.scrollLeft;
        scroll.addItem(x.item);
        scroll.addItem(y.item);
        x.position.x = 1;
        y.position.y = 1;
        ticker.tick(100);
        ticker.tick(110);
        ticker.once(tickerPhases.read, () => scroll.removeItem(x.item));
        ticker.tick(120);
        expect(element.scrollLeft).toBe(initialLeft);
        expect(element.scrollTop).toBe(10);
        ticker.once(tickerPhases.read, () => scroll.removeItem(y.item));
        ticker.tick(130);
        expect(element.scrollTop).toBe(10);
      } finally {
        scroll.destroy();
        element.remove();
      }
    });

    it.each(['element', 'window'])('scrolls an RTL %s in physical directions', (kind) => {
      const frame = document.createElement('iframe');
      frame.style.cssText = 'width:200px;height:120px;border:0';
      document.body.append(frame);
      const doc = frame.contentDocument!;
      doc.documentElement.dir = 'rtl';
      doc.body.style.margin = '0';
      const box = createScrollElement();
      doc.body.append(box);
      if (kind === 'window') box.style.cssText = 'width:2000px;height:20px';
      const element = kind === 'window' ? frame.contentWindow! : box;
      const root = kind === 'window' ? doc.scrollingElement! : box;
      const width = kind === 'window' ? frame.contentWindow!.innerWidth : box.clientWidth;
      const max = root.scrollWidth - root.clientWidth;
      const scroll = new TestAutoScroll({ overlapCheckInterval: 0 });
      let time = 0;
      function move(x: number) {
        const entry = createAutoScrollItem([{ element, axis: 'x' }]);
        entry.item.clientRect.x = x < 0 ? 8 : width - 18;
        entry.item.clientRect.y = 5;
        scroll.addItem(entry.item);
        entry.position.x = x;
        for (let i = 0; i < 4; i++) scroll.step((time += 10));
        scroll.removeItem(entry.item);
        return entry.startDirections;
      }
      try {
        expect(max).toBeGreaterThan(200);
        expect(move(1)).toEqual([]);
        const scroller = kind === 'window' ? doc.documentElement : box;
        scroller.style.scrollBehavior = 'smooth';
        expect(move(-1)).toEqual(['left']);
        expect(root.scrollLeft).toBe(-20);
        scroller.style.scrollBehavior = 'auto';
        root.scrollLeft = -120;
        expect(move(1)).toEqual(['right']);
        expect(root.scrollLeft).toBe(-100);
        root.scrollLeft = -max;
        expect(move(-1)).toEqual([]);
        expect(move(1)).toEqual(['right']);
        expect(root.scrollLeft).toBe(-max + 20);
        if (kind === 'element') {
          Object.defineProperty(root, 'scrollLeft', { get: () => -max + 0.5 });
          expect(move(-1)).toEqual([]);
          expect(move(1)).toEqual(['right']);
        }
      } finally {
        scroll.destroy();
        frame.remove();
      }
    });

    it('reuses actions up to the cap and stops every request above both caps', () => {
      const elements = Array.from({ length: 101 }, () => createScrollElement());
      const entries = elements.map((element) => createAutoScrollItem([{ element, threshold: 40 }]));
      const scroll = new TestAutoScroll({ overlapCheckInterval: 0 });
      function start(index: number) {
        const { item, position } = entries[index];
        scroll.addItem(item);
        position.x = position.y = 1;
      }

      try {
        for (let i = 0; i < 20; i++) start(i);
        scroll.step(10);
        scroll.step(20);
        scroll.step(30);
        const warmed = new Set(scroll.cachedActions);
        expect(warmed.size).toBe(20);
        for (let time = 40; time <= 100; time += 10) scroll.step(time);
        expect(scroll.cachedActions.every((action) => warmed.has(action))).toBe(true);

        for (let i = 20; i < entries.length; i++) start(i);
        scroll.step(110);
        scroll.step(120);
        expect(scroll.cachedActions).toHaveLength(20);
        for (const { item, stopDirections } of entries) {
          expect(scroll.isItemScrolling(item)).toBe(true);
          scroll.removeItem(item);
          expect(stopDirections).toEqual(['right', 'down']);
        }
        expect(scroll.cachedRequests).toHaveLength(200);
        scroll.destroy();
        expect(scroll.cachedActions).toHaveLength(0);
        expect(scroll.cachedRequests).toHaveLength(0);
      } finally {
        scroll.destroy();
        elements.forEach((element) => element.remove());
      }
    });

    it('should scroll five active items independently and destroy all state', async () => {
      const elements = Array.from({ length: 5 }, () => createScrollElement());
      const entries = elements.map((element) =>
        createAutoScrollItem([{ element, axis: 'xy', threshold: 100 }]),
      );
      const autoScroll = new TestAutoScroll({ overlapCheckInterval: 0 });

      try {
        for (const entry of entries) {
          autoScroll.addItem(entry.item);
          entry.position.x = 1;
          entry.position.y = 1;
        }

        await waitForScroll(() =>
          elements.every((element) => element.scrollLeft > 0 && element.scrollTop > 0),
        );

        for (let i = 0; i < entries.length; i++) {
          const entry = entries[i];
          expectWithContext(autoScroll.isItemScrollingX(entry.item), `item ${i} scrolling x`).toBe(
            true,
          );
          expectWithContext(autoScroll.isItemScrollingY(entry.item), `item ${i} scrolling y`).toBe(
            true,
          );
          expectWithContext(entry.startDirections, `item ${i} start directions`).toStrictEqual([
            'right',
            'down',
          ]);
        }

        expectWithContext(autoScroll.getInternalState(), 'active internal state').toStrictEqual({
          actionCount: 0,
          isTicking: true,
          itemCount: 5,
          requestCountX: 5,
          requestCountY: 5,
        });

        autoScroll.destroy();

        expectWithContext(autoScroll.getInternalState(), 'destroyed internal state').toStrictEqual({
          actionCount: 0,
          isTicking: false,
          itemCount: 0,
          requestCountX: 0,
          requestCountY: 0,
        });

        for (let i = 0; i < entries.length; i++) {
          const entry = entries[i];
          expectWithContext(entry.stopDirections, `item ${i} stop directions`).toStrictEqual([
            'right',
            'down',
          ]);
        }

        autoScroll.destroy();

        for (let i = 0; i < entries.length; i++) {
          expectWithContext(
            entries[i].stopDirections,
            `item ${i} repeated destroy stop directions`,
          ).toStrictEqual(['right', 'down']);
        }
      } finally {
        autoScroll.destroy();
        for (const element of elements) element.remove();
      }
    });

    it('should combine different items requesting different axes of one element', async () => {
      const element = createScrollElement();
      const entryX = createAutoScrollItem([{ element, axis: 'x', threshold: 100 }]);
      const entryY = createAutoScrollItem([{ element, axis: 'y', threshold: 100 }]);
      const autoScroll = new AutoScroll({ overlapCheckInterval: 0 });

      try {
        autoScroll.addItem(entryX.item);
        autoScroll.addItem(entryY.item);
        entryX.position.x = 1;
        entryY.position.y = 1;

        await waitForScroll(() => element.scrollLeft > 0 && element.scrollTop > 0);

        expectWithContext(autoScroll.isItemScrollingX(entryX.item), 'x item scrolling x').toBe(
          true,
        );
        expectWithContext(autoScroll.isItemScrollingY(entryX.item), 'x item scrolling y').toBe(
          false,
        );
        expectWithContext(autoScroll.isItemScrollingX(entryY.item), 'y item scrolling x').toBe(
          false,
        );
        expectWithContext(autoScroll.isItemScrollingY(entryY.item), 'y item scrolling y').toBe(
          true,
        );
        expectWithContext(entryX.startDirections, 'x item start directions').toStrictEqual([
          'right',
        ]);
        expectWithContext(entryY.startDirections, 'y item start directions').toStrictEqual([
          'down',
        ]);
      } finally {
        autoScroll.destroy();
        element.remove();
      }
    });

    it('should allow only one active item per element axis and hand off ownership', async () => {
      const element = createScrollElement();
      const entries = Array.from({ length: 3 }, () =>
        createAutoScrollItem([{ element, axis: 'x', threshold: 100 }]),
      );
      const autoScroll = new AutoScroll({ overlapCheckInterval: 0 });

      try {
        for (const entry of entries) {
          autoScroll.addItem(entry.item);
          entry.position.x = 1;
        }

        await waitForScroll(() => element.scrollLeft > 0);

        const activeEntry = entries.find((entry) => autoScroll.isItemScrollingX(entry.item))!;
        expectWithContext(
          entries.filter((entry) => autoScroll.isItemScrollingX(entry.item)).length,
          'initial active x item count',
        ).toBe(1);
        expectWithContext(
          entries.reduce((count, entry) => count + entry.startDirections.length, 0),
          'initial start count',
        ).toBe(1);

        const scrollLeft = element.scrollLeft;
        autoScroll.removeItem(activeEntry.item);
        for (const entry of entries) {
          if (entry !== activeEntry) entry.position.x = 2;
        }

        await waitForScroll(() => element.scrollLeft > scrollLeft);

        expectWithContext(
          entries.filter((entry) => autoScroll.isItemScrollingX(entry.item)).length,
          'handoff active x item count',
        ).toBe(1);
        expectWithContext(
          entries.reduce((count, entry) => count + entry.startDirections.length, 0),
          'handoff start count',
        ).toBe(2);
        expectWithContext(
          activeEntry.stopDirections,
          'previous owner stop directions',
        ).toStrictEqual(['right']);
      } finally {
        autoScroll.destroy();
        element.remove();
      }
    });

    it('should prioritize targets independently for each item', async () => {
      const lowPriorityElements = [createScrollElement(), createScrollElement()];
      const highPriorityElements = [createScrollElement(), createScrollElement()];
      const entries = highPriorityElements.map((highPriorityElement, i) =>
        createAutoScrollItem([
          {
            element: lowPriorityElements[i],
            axis: 'x',
            priority: 0,
            threshold: 100,
          },
          { element: highPriorityElement, axis: 'x', priority: 1, threshold: 100 },
        ]),
      );
      const autoScroll = new AutoScroll({ overlapCheckInterval: 0 });

      try {
        for (const entry of entries) {
          autoScroll.addItem(entry.item);
          entry.position.x = 1;
        }

        await waitForScroll(() => highPriorityElements.every((element) => element.scrollLeft > 0));

        for (let i = 0; i < entries.length; i++) {
          expectWithContext(
            lowPriorityElements[i].scrollLeft,
            `item ${i} low-priority scroll`,
          ).toBe(0);
          expectWithContext(entries[i].startDirections, `item ${i} start directions`).toStrictEqual(
            ['right'],
          );
        }
      } finally {
        autoScroll.destroy();
        for (const element of lowPriorityElements) element.remove();
        for (const element of highPriorityElements) element.remove();
      }
    });

    it('should keep independent element axes isolated after a diagonal scroll', async () => {
      const firstElement = createScrollElement();
      const secondElement = createScrollElement();
      const targets: AutoScrollItemTarget[] = [
        { element: firstElement, axis: 'xy', threshold: 100 },
      ];
      const position = { x: 0, y: 0 };
      const item: AutoScrollItem = {
        targets,
        position,
        clientRect: { x: 75, y: 75, width: 10, height: 10 },
        inertAreaSize: 0,
        smoothStop: false,
        speed: 1000,
      };
      const autoScroll = new AutoScroll({ overlapCheckInterval: 0 });

      try {
        autoScroll.addItem(item);
        position.x = 1;
        position.y = 1;

        await waitForScroll(() => firstElement.scrollLeft > 0 && firstElement.scrollTop > 0);

        const firstScrollLeft = firstElement.scrollLeft;
        targets.splice(
          0,
          targets.length,
          { element: firstElement, axis: 'x', threshold: 100 },
          { element: secondElement, axis: 'y', threshold: 100 },
        );
        position.x = 2;
        position.y = 2;

        await waitForScroll(() => secondElement.scrollTop > 0);

        expectWithContext(secondElement.scrollLeft, 'y target horizontal scroll').toBe(0);
        expectWithContext(
          firstElement.scrollLeft > firstScrollLeft,
          'x target continued scrolling',
        ).toBe(true);
      } finally {
        autoScroll.destroy();
        firstElement.remove();
        secondElement.remove();
      }
    });
  });
};
