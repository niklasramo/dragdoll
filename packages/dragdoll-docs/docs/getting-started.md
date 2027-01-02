# Getting Started

`dragdoll` ships as ES modules. Import the public API from `dragdoll` or use the subpaths shown in the reference. Import `startOffsetModifier`, `StartOffsetSensor` and `StartOffsetSensorEvents` from the package root.

## Install

> [!NOTE]
> This guide covers DragDoll 2. While v2 is unpublished, use `npm ci` and `npm run build` from the repository root to try the workspace packages. The npm and CDN examples below target the v2 release.

```bash
npm install dragdoll@2
```

With peer dependencies:

```bash
npm install dragdoll@2 eventti@^4.1.0 tikki@^4.0.0
```

## Peer Dependencies

- [`eventti`](https://github.com/niklasramo/eventti) (^4.1.0)
  - Used for emitting all the events.
- [`tikki`](https://github.com/niklasramo/tikki) (^4.0.0)
  - Used for batching DOM operations when necessary (reads and writes).

## CDN Setup

It's possible to use `dragdoll` via CDN by adding an `importmap` to your HTML file. This is useful if you don't want to use a package manager or if you want to use `dragdoll` in a non-bundled environment.

```html
<script type="importmap">
  {
    "imports": {
      "eventti": "https://cdn.jsdelivr.net/npm/eventti@4.1.0/dist/index.js",
      "tikki": "https://cdn.jsdelivr.net/npm/tikki@4.0.0/dist/index.js",
      "dragdoll": "https://cdn.jsdelivr.net/npm/dragdoll@2.0.0/dist/index.js"
    }
  }
</script>
<script type="module">
  import { Draggable, PointerSensor } from 'dragdoll';
  // etc...
</script>
```

## Upgrading from v1

- Replace `createTouchDelayPredicate` with [`createDefaultStartPredicate`](/draggable-helpers#createdefaultstartpredicate). The default waits 250 ms on touch and requires 5 px of mouse or pen movement on click controls. Text entry and other controls activated on press keep their native behavior.
- [`startOffsetModifier`](/draggable-start-offset-modifier) is included by default. If you supply your own modifier list, put it first to preserve movement before the drag starts.
- Update the core's [peer dependencies](#peer-dependencies) to Eventti 4.1.0 or later in 4.x and [Tikki 4](https://github.com/niklasramo/tikki/releases/tag/4.0.0).
- The core no longer requires `mezr`. Update your import map and remove the dependency if nothing else uses it.
- When using an integration, install a release whose core peer range includes v2.

## Usage

```ts
import { Draggable, PointerSensor, KeyboardSensor } from 'dragdoll';

// Let's assume that you have this element in DOM and you want to drag it
// around. Make it focusable so keyboard users can reach it.
const element = document.querySelector('.draggable') as HTMLElement;
element.tabIndex = 0;

// First we need to instantiate a new PointerSensor for the element, which
// listens to DOM events and emits drag events for us to listen to. This does
// not yet make the element move.
const pointerSensor = new PointerSensor(element);

// Let's also create a keyboard sensor, which listens to keyboard events and
// emits drag events for us to listen to.
const keyboardSensor = new KeyboardSensor(element);

// Next, let's make the element move based on the events the PointerSensor
// and KeyboardSensor are emitting. Note that you can feed multiple sensors to
// a single draggable instance.
const draggable = new Draggable([pointerSensor, keyboardSensor], {
  // Here we need to provide a function which returns an array of all the
  // elements that we want to move around based on the provided sensor's
  // events. In this case we just want to move the element which we are
  // monitoring.
  elements: () => [element],
});

// Now you should be able to drag the element around using mouse, touch or
// keyboard.

// When you're done with your dragging needs you can destroy the sensors and
// draggable.
draggable.destroy();
pointerSensor.destroy();
keyboardSensor.destroy();
```

## Shared ticker

DragDoll schedules measurements in `tickerPhases.read` and DOM updates in `tickerPhases.write` on a shared `tikki` ticker. Register both callbacks before the tick starts to run them in the same frame. Tikki 4 defers callbacks added during a tick until the next tick.

```ts
import { ticker, tickerPhases } from 'dragdoll';

const card = document.querySelector<HTMLElement>('.card')!;
let width: number;

ticker.once(tickerPhases.read, () => {
  width = card.getBoundingClientRect().width;
});
ticker.once(tickerPhases.write, () => {
  card.style.setProperty('--measured-width', `${width}px`);
});
```

To use an existing Tikki `AutoTicker`, pass its read and write phase symbols to `setTicker` before starting any drags or scheduling work. Both symbols must belong to the ticker, with the read phase before the write phase. Other phases can run between them.

```ts
import { setTicker } from 'dragdoll';
import { AutoTicker } from 'tikki';

const read = Symbol('read');
const update = Symbol('update');
const write = Symbol('write');
const appTicker = new AutoTicker({ phases: [read, update, write] });

setTicker(appTicker, { read, write });
```

This changes the shared ticker for all DragDoll instances. Callbacks already scheduled on the old ticker stay there.

## Callback Errors

DragDoll invokes consumer-provided callbacks and event listeners directly. They must not throw. A thrown error propagates unchanged and may interrupt lifecycle processing, cleanup, or work queued on the shared ticker, potentially leaving affected instances unusable. Lifecycle and cleanup guarantees apply only when callbacks return successfully.

Catch expected failures inside your callbacks before they reach DragDoll. If an error escapes a callback on the shared ticker, Tikki 4 pauses it and cancels the pending frame. Further ticks on that ticker throw.
