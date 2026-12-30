import {
  AUTO_SCROLL_AXIS,
  AutoScroll,
  type AutoScrollItem,
  type AutoScrollItemTarget,
} from 'dragdoll/auto-scroll';
import { expectWithContext } from '../utils/expect-with-context.js';
import { waitNextFrame } from '../utils/wait-next-frame.js';

class TestAutoScroll extends AutoScroll {
  getInternalState() {
    return {
      actionCount: this._actions.length,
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
