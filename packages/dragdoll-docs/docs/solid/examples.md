# Solid Examples

## Draggable Basic

A minimal setup showcasing multiple draggables powered by the SolidJS bindings.

<div class="example"><iframe src="/dragdoll/examples/solid/001-draggable-basic/index.html"></iframe><a class="example-link" target="_blank" href="/dragdoll/examples/solid/001-draggable-basic/index.html" title="Open in a new tab"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="currentColor" d="M320 0c-17.7 0-32 14.3-32 32s14.3 32 32 32l82.7 0L201.4 265.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L448 109.3l0 82.7c0 17.7 14.3 32 32 32s32-14.3 32-32l0-160c0-17.7-14.3-32-32-32L320 0zM80 32C35.8 32 0 67.8 0 112L0 432c0 44.2 35.8 80 80 80l320 0c44.2 0 80-35.8 80-80l0-112c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 112c0 8.8-7.2 16-16 16L80 448c-8.8 0-16-7.2-16-16l0-320c0-8.8 7.2-16 16-16l112 0c17.7 0 32-14.3 32-32s-14.3-32-32-32L80 32z"></path></svg></a></div>

::: code-group

```tsx [index.tsx]
/** @jsxImportSource solid-js */
import {
  useDraggable,
  useDraggableDrag,
  useKeyboardMotionSensor,
  usePointerSensor,
} from 'dragdoll-solid';
import { createSignal, For } from 'solid-js';
import { render } from 'solid-js/web';

function DraggableCard(props: { nextZIndex: () => number }) {
  let element: HTMLDivElement | null = null;
  const [pointerSensor, setPointerSensorRef] = usePointerSensor();
  const [keyboardSensor, setKeyboardSensorRef] = useKeyboardMotionSensor();
  const [zIndex, setZIndex] = createSignal(1);

  const draggable = useDraggable([pointerSensor, keyboardSensor], () => ({
    elements: () => (element ? [element] : []),
    onStart: () => {
      setZIndex(props.nextZIndex());
    },
  }));

  const drag = useDraggableDrag(draggable);

  const setElement = (node: HTMLDivElement | null) => {
    element = node;
    setPointerSensorRef(node);
    setKeyboardSensorRef(node);
  };

  return (
    <div
      ref={setElement}
      class={`card draggable ${drag() ? 'dragging' : ''}`}
      style={{ 'z-index': zIndex() }}
      tabIndex={0}
    >
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
        <path d="M278.6 9.4c-12.5-12.5-32.8-12.5-45.3 0l-64 64c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l9.4-9.4L224 224l-114.7 0 9.4-9.4c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-64 64c-12.5 12.5-12.5 32.8 0 45.3l64 64c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-9.4-9.4L224 288l0 114.7-9.4-9.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l64 64c12.5 12.5 32.8 12.5 45.3 0l64-64c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-9.4 9.4L288 288l114.7 0-9.4 9.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l64-64c12.5-12.5 12.5-32.8 0-45.3l-64-64c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l9.4 9.4L288 224l0-114.7 9.4 9.4c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-64-64z" />
      </svg>
    </div>
  );
}

const CARDS = [0, 1, 2, 3];

function App() {
  let currentZIndex = 1;
  const nextZIndex = () => ++currentZIndex;

  return (
    <div class="card-grid">
      <For each={CARDS}>{() => <DraggableCard nextZIndex={nextZIndex} />}</For>
    </div>
  );
}

const root = document.getElementById('root');
if (!root) {
  throw new Error('Failed to find the root element');
}

render(() => <App />, root);
```

```html [index.html]
<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Draggable Basic</title>
    <meta
      name="description"
      content="A minimal setup showcasing multiple draggables powered by the SolidJS bindings."
    />
    <meta
      name="viewport"
      content="user-scalable=no, width=device-width, initial-scale=1, maximum-scale=1"
    />
    <link rel="stylesheet" href="base.css" />
    <link rel="stylesheet" href="index.css" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="index.tsx"></script>
  </body>
</html>
```

```css [index.css]
body {
  width: 100%;
  height: 100%;
}

#root,
.card-grid {
  position: relative;
  width: 100%;
  height: 100%;
  padding: 10px;
  display: flex;
  flex-flow: row nowrap;
  justify-content: safe center;
  align-items: safe center;
  align-content: safe center;
  gap: 10px 10px;
}

.card.draggable {
  position: relative;
  flex-grow: 0;
  flex-shrink: 0;
}

@media (width < 430px) {
  .card.draggable {
    width: calc((100% - 50px) / 4);
    aspect-ratio: 1 / 1;
    height: auto;
  }
}
```

```css [base.css]
:root {
  --bg-color: #111;
  --color: rgba(255, 255, 245, 0.86);
  --theme-color: #ff5555;
  --card-color: rgba(0, 0, 0, 0.7);
  --card-bgColor: var(--theme-color);
  --card-color--focus: var(--card-color);
  --card-bgColor--focus: #db55ff;
  --card-color--drag: var(--card-color);
  --card-bgColor--drag: #55ff9c;
}

* {
  box-sizing: border-box;
}

html {
  height: 100%;
  background: var(--bg-color);
  color: var(--color);
  background-size: 40px 40px;
  background-image:
    linear-gradient(to right, rgba(255, 255, 255, 0.1) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255, 255, 255, 0.1) 1px, transparent 1px);
}

body {
  margin: 0;
  overflow: hidden;
}

.card {
  display: flex;
  justify-content: safe center;
  align-items: safe center;
  width: 100px;
  height: 100px;
  background-color: var(--card-bgColor);
  color: var(--card-color);
  border-radius: 7px;
  border: 1.5px solid var(--bg-color);
  font-size: 30px;

  & svg {
    width: 1em;
    height: 1em;
    fill: var(--card-color);
  }

  @media (hover: hover) and (pointer: fine) {
    &:hover,
    &:focus-visible {
      background-color: var(--card-bgColor--focus);
      color: var(--card-color--focus);

      & svg {
        fill: var(--card-color--focus);
      }
    }

    &:focus-visible {
      outline-offset: 4px;
      outline: 1px solid var(--card-bgColor--focus);
    }
  }

  &.draggable {
    cursor: grab;
    /* Allow native touch scroll/zoom. The default start predicate uses a
       long-press to start a drag on touch (and prevents scroll itself during an
       active drag), so `touch-action: none` is unnecessary and would just block
       scrolling. Only set `touch-action: none` on dedicated non-scrolling grips
       (e.g. a drag handle), and start the drag immediately there. */
    touch-action: manipulation;
  }

  &.dragging {
    cursor: grabbing;
    background-color: var(--card-bgColor--drag);
    color: var(--card-color--drag);

    & svg {
      fill: var(--card-color--drag);
    }

    @media (hover: hover) and (pointer: fine) {
      &:focus-visible {
        outline: 1px solid var(--card-bgColor--drag);
      }
    }
  }
}
```

:::

## Draggable Auto Scroll & Transforms

A comprehensive Solid transform-normalization stress test with nested transforms, calc(), min(), max(), clamp(), one- through three-component individual transforms, every transform-box reference box, subpixel geometry, and auto-scroll.

<div class="example"><iframe src="/dragdoll/examples/solid/002-draggable-auto-scroll/index.html"></iframe><a class="example-link" target="_blank" href="/dragdoll/examples/solid/002-draggable-auto-scroll/index.html" title="Open in a new tab"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="currentColor" d="M320 0c-17.7 0-32 14.3-32 32s14.3 32 32 32l82.7 0L201.4 265.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L448 109.3l0 82.7c0 17.7 14.3 32 32 32s32-14.3 32-32l0-160c0-17.7-14.3-32-32-32L320 0zM80 32C35.8 32 0 67.8 0 112L0 432c0 44.2 35.8 80 80 80l320 0c44.2 0 80-35.8 80-80l0-112c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 112c0 8.8-7.2 16-16 16L80 448c-8.8 0-16-7.2-16-16l0-320c0-8.8 7.2-16 16-16l112 0c17.7 0 32-14.3 32-32s-14.3-32-32-32L80 32z"></path></svg></a></div>

::: code-group

```tsx [index.tsx]
/** @jsxImportSource solid-js */
import {
  useDraggable,
  useDraggableAutoScroll,
  useDraggableDrag,
  useKeyboardMotionSensor,
  usePointerSensor,
} from 'dragdoll-solid';
import { createSignal, For } from 'solid-js';
import { render } from 'solid-js/web';

const CARD_TRANSFORMS = ['content', 'fill', 'stroke', 'view'] as const;

function DraggableCard(props: {
  transform: (typeof CARD_TRANSFORMS)[number];
  nextZIndex: () => number;
}) {
  let element: HTMLDivElement | null = null;
  const [zIndex, setZIndex] = createSignal(0);
  const [pointerSensor, setPointerSensorRef] = usePointerSensor();
  const [keyboardSensor, setKeyboardSensorRef] = useKeyboardMotionSensor({
    computeSpeed: () => 100,
  });

  const draggable = useDraggableAutoScroll(
    useDraggable([pointerSensor, keyboardSensor], () => ({
      elements: () => (element ? [element] : []),
      onStart: () => {
        setZIndex(props.nextZIndex());
      },
    })),
    {
      targets: [
        {
          element: window,
          axis: 'y' as const,
          padding: { top: Infinity, bottom: Infinity },
        },
      ],
    },
  );

  const drag = useDraggableDrag(draggable);

  const setRefs = (node: HTMLDivElement) => {
    element = node;
    setPointerSensorRef(node);
    setKeyboardSensorRef(node);
  };

  return (
    <div class="card-slot">
      <div
        ref={setRefs}
        class={`card draggable ${drag() ? 'dragging' : ''}`}
        data-transform={props.transform}
        style={{ 'z-index': zIndex() }}
        tabIndex={0}
      >
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
          <path d="M278.6 9.4c-12.5-12.5-32.8-12.5-45.3 0l-64 64c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l9.4-9.4L224 224l-114.7 0 9.4-9.4c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-64 64c-12.5 12.5-12.5 32.8 0 45.3l64 64c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-9.4-9.4L224 288l0 114.7-9.4-9.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l64 64c12.5 12.5 32.8 12.5 45.3 0l64-64c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-9.4 9.4L288 288l114.7 0-9.4 9.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l64-64c12.5-12.5 12.5-32.8 0-45.3l-64-64c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l9.4 9.4L288 224l0-114.7 9.4 9.4c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-64-64z" />
        </svg>
      </div>
    </div>
  );
}

function App() {
  let currentZIndex = 0;
  const nextZIndex = () => ++currentZIndex;

  return (
    <div class="card-container-outer">
      <div class="card-container">
        <For each={CARD_TRANSFORMS}>
          {(transform) => <DraggableCard transform={transform} nextZIndex={nextZIndex} />}
        </For>
      </div>
    </div>
  );
}

const root = document.getElementById('root');
if (!root) {
  throw new Error('Failed to find the root element');
}

render(() => <App />, root);
```

```html [index.html]
<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Draggable Auto Scroll &amp; Transforms</title>
    <meta
      name="description"
      content="A comprehensive Solid transform-normalization stress test with nested transforms, calc(), min(), max(), clamp(), one- through three-component individual transforms, every transform-box reference box, subpixel geometry, and auto-scroll."
    />
    <meta
      name="viewport"
      content="user-scalable=no, width=device-width, initial-scale=1, maximum-scale=1"
    />
    <link rel="stylesheet" href="base.css" />
    <link rel="stylesheet" href="index.css" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="index.tsx"></script>
  </body>
</html>
```

```css [index.css]
body {
  height: 300%;
  overflow-y: auto;
}

.card-container-outer {
  position: absolute;
  inset: 0;
  box-sizing: border-box;
  height: 100vh;
  padding: 17.25px;
  border: 3.5px solid transparent;
  transform-box: border-box;
  translate: calc(2% - 8px) calc(1% + 2px);
  rotate: -2deg;
  scale: 1.08 0.97;
  transform: translateX(calc(8px - 4px)) skew(calc(1deg / 2), calc(-1deg / 2));
  transform-origin: calc(50% + 11px) calc(50% - 7px);
}

.card-container {
  position: absolute;
  inset: 0;
  display: grid;
  grid-template-columns: repeat(2, 130px);
  place-content: center;
  gap: 34px 38px;
  translate: min(3%, 18px) clamp(4px, 2%, 16px);
  rotate: z 1deg;
  scale: 0.88 0.94;
  transform: skew(calc(-3deg + 0.5deg), calc(-2deg + 0.5deg));
  transform-origin: calc(50% - 13px) calc(50% + 9px);
}

.card-slot {
  position: relative;
  width: 130px;
  height: 130px;
}

.card.draggable {
  position: absolute;
  left: 14px;
  top: 14px;
  transform-origin: calc(50% + 3px) calc(50% - 5px) 2px;
}

.card.draggable[data-transform='content'] {
  box-sizing: content-box;
  width: 76.5px;
  height: 75.25px;
  padding: 10.25px;
  border-width: 2.5px;
  transform-box: content-box;
  translate: calc(25% * 2 - 38px) calc(25% - 17px);
  rotate: z calc(1deg + 2deg);
  scale: calc(1 + 0.1) calc(1 - 0.05);
  transform: translateX(calc(8px - 2%)) rotate(calc(1deg + 1deg)) skewY(calc(-2deg + 1deg));
}

.card.draggable[data-transform='fill'] {
  width: 101.5px;
  height: 99.75px;
  padding: 6.25px;
  transform-box: fill-box;
  translate: min(10%, 8px);
  rotate: x 12deg;
  scale: 105%;
  transform: translateY(clamp(2px, 6%, 9px)) rotate(calc(3deg - 1deg));
}

.card.draggable[data-transform='stroke'] {
  box-sizing: content-box;
  width: 77.5px;
  height: 76.25px;
  padding: 8.25px;
  border-width: 3.5px;
  transform-box: stroke-box;
  translate: calc(10% - 4px) calc(5% + 2px) 6px;
  rotate: 1 1 0 8deg;
  scale: -102% 98% 100%;
  transform: translate(calc(2px + 1px), calc(4px / 2)) rotate(-2deg) skewX(calc(2deg - 1deg));
}

.card.draggable[data-transform='view'] {
  width: 100.75px;
  height: 99.5px;
  padding: 7.75px;
  border-width: 2.5px;
  overflow: scroll;
  scrollbar-gutter: stable;
  transform-box: view-box;
  translate: max(-8%, -10px) calc(10% / 2);
  rotate: y -12deg;
  scale: 0.95 1.06;
  transform: translateX(calc(12px - 7px)) skew(calc(-1deg - 1deg), calc(0.5deg + 0.5deg));
}
```

```css [base.css]
:root {
  --bg-color: #111;
  --color: rgba(255, 255, 245, 0.86);
  --theme-color: #ff5555;
  --card-color: rgba(0, 0, 0, 0.7);
  --card-bgColor: var(--theme-color);
  --card-color--focus: var(--card-color);
  --card-bgColor--focus: #db55ff;
  --card-color--drag: var(--card-color);
  --card-bgColor--drag: #55ff9c;
}

* {
  box-sizing: border-box;
}

html {
  height: 100%;
  background: var(--bg-color);
  color: var(--color);
  background-size: 40px 40px;
  background-image:
    linear-gradient(to right, rgba(255, 255, 255, 0.1) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255, 255, 255, 0.1) 1px, transparent 1px);
}

body {
  margin: 0;
  overflow: hidden;
}

.card {
  display: flex;
  justify-content: safe center;
  align-items: safe center;
  width: 100px;
  height: 100px;
  background-color: var(--card-bgColor);
  color: var(--card-color);
  border-radius: 7px;
  border: 1.5px solid var(--bg-color);
  font-size: 30px;

  & svg {
    width: 1em;
    height: 1em;
    fill: var(--card-color);
  }

  @media (hover: hover) and (pointer: fine) {
    &:hover,
    &:focus-visible {
      background-color: var(--card-bgColor--focus);
      color: var(--card-color--focus);

      & svg {
        fill: var(--card-color--focus);
      }
    }

    &:focus-visible {
      outline-offset: 4px;
      outline: 1px solid var(--card-bgColor--focus);
    }
  }

  &.draggable {
    cursor: grab;
    /* Allow native touch scroll/zoom. The default start predicate uses a
       long-press to start a drag on touch (and prevents scroll itself during an
       active drag), so `touch-action: none` is unnecessary and would just block
       scrolling. Only set `touch-action: none` on dedicated non-scrolling grips
       (e.g. a drag handle), and start the drag immediately there. */
    touch-action: manipulation;
  }

  &.dragging {
    cursor: grabbing;
    background-color: var(--card-bgColor--drag);
    color: var(--card-color--drag);

    & svg {
      fill: var(--card-color--drag);
    }

    @media (hover: hover) and (pointer: fine) {
      &:focus-visible {
        outline: 1px solid var(--card-bgColor--drag);
      }
    }
  }
}
```

:::

## Draggable Locked Axis

Here we have two elements which can be dragged on one axis only. You can use this example as the basis of building your own custom position modifiers (a powerful feature that allows you to control a dragged element's position at every step of the drag process).

<div class="example"><iframe src="/dragdoll/examples/solid/003-draggable-locked-axis/index.html"></iframe><a class="example-link" target="_blank" href="/dragdoll/examples/solid/003-draggable-locked-axis/index.html" title="Open in a new tab"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="currentColor" d="M320 0c-17.7 0-32 14.3-32 32s14.3 32 32 32l82.7 0L201.4 265.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L448 109.3l0 82.7c0 17.7 14.3 32 32 32s32-14.3 32-32l0-160c0-17.7-14.3-32-32-32L320 0zM80 32C35.8 32 0 67.8 0 112L0 432c0 44.2 35.8 80 80 80l320 0c44.2 0 80-35.8 80-80l0-112c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 112c0 8.8-7.2 16-16 16L80 448c-8.8 0-16-7.2-16-16l0-320c0-8.8 7.2-16 16-16l112 0c17.7 0 32-14.3 32-32s-14.3-32-32-32L80 32z"></path></svg></a></div>

::: code-group

```tsx [index.tsx]
/** @jsxImportSource solid-js */
import {
  useDraggable,
  useDraggableDrag,
  UseDraggableSettings,
  useKeyboardMotionSensor,
  usePointerSensor,
} from 'dragdoll-solid';
import { createSignal } from 'solid-js';
import { render } from 'solid-js/web';

function DraggableCard(props: { axis: 'x' | 'y'; nextZIndex: () => number }) {
  let element: HTMLDivElement | null = null;
  const [zIndex, setZIndex] = createSignal(1);
  const [pointerSensor, setPointerSensorRef] = usePointerSensor();
  const [keyboardSensor, setKeyboardSensorRef] = useKeyboardMotionSensor();

  const draggableSettings: UseDraggableSettings = {
    elements: () => (element ? [element] : []),
    positionModifiers: [
      (change) => {
        if (props.axis === 'x') change.y = 0;
        else change.x = 0;
        return change;
      },
    ],
    onStart: () => {
      setZIndex(props.nextZIndex());
    },
  };

  const draggable = useDraggable([pointerSensor, keyboardSensor], draggableSettings);
  const drag = useDraggableDrag(draggable);

  const setRefs = (node: HTMLDivElement) => {
    element = node;
    setPointerSensorRef(node);
    setKeyboardSensorRef(node);
  };

  const axisClass = props.axis === 'x' ? 'axis-x' : 'axis-y';
  const svgPath =
    props.axis === 'x'
      ? 'M406.6 374.6l96-96c12.5-12.5 12.5-32.8 0-45.3l-96-96c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3L402.7 224l-293.5 0 41.4-41.4c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-96 96c-12.5 12.5-12.5 32.8 0 45.3l96 96c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3L109.3 288l293.5 0-41.4 41.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0z'
      : 'M182.6 9.4c-12.5-12.5-32.8-12.5-45.3 0l-96 96c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L128 109.3l0 293.5L86.6 361.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l96 96c12.5 12.5 32.8 12.5 45.3 0l96-96c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0L192 402.7l0-293.5 41.4 41.4c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-96-96z';
  const svgViewBox = props.axis === 'x' ? '0 0 512 512' : '0 0 320 512';

  return (
    <div
      ref={setRefs}
      class={`card draggable ${axisClass} ${drag() ? 'dragging' : ''}`}
      style={{ 'z-index': zIndex() }}
      tabIndex={0}
    >
      <svg xmlns="http://www.w3.org/2000/svg" viewBox={svgViewBox}>
        <path d={svgPath} />
      </svg>
    </div>
  );
}

function App() {
  let currentZIndex = 1;
  const nextZIndex = () => ++currentZIndex;

  return (
    <>
      <DraggableCard axis="x" nextZIndex={nextZIndex} />
      <DraggableCard axis="y" nextZIndex={nextZIndex} />
    </>
  );
}

const root = document.getElementById('root');
if (!root) {
  throw new Error('Failed to find the root element');
}

render(() => <App />, root);
```

```html [index.html]
<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Draggable Locked Axis</title>
    <meta
      name="description"
      content="Here we have two elements which can be dragged on one axis only. You can use this example as the basis of building your own custom position modifiers (a powerful feature that allows you to control a dragged element's position at every step of the drag process)."
    />
    <meta
      name="viewport"
      content="user-scalable=no, width=device-width, initial-scale=1, maximum-scale=1"
    />
    <link rel="stylesheet" href="base.css" />
    <link rel="stylesheet" href="index.css" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="index.tsx"></script>
  </body>
</html>
```

```css [index.css]
body {
  width: 100%;
  height: 100%;
}

#root {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  flex-flow: row wrap;
  justify-content: safe center;
  align-items: safe center;
  align-content: safe center;
  gap: 10px 10px;
}

.card.draggable {
  position: relative;
  flex-grow: 0;
  flex-shrink: 0;

  &.axis-x {
    cursor: ew-resize;
  }

  &.axis-y {
    cursor: ns-resize;
  }
}
```

```css [base.css]
:root {
  --bg-color: #111;
  --color: rgba(255, 255, 245, 0.86);
  --theme-color: #ff5555;
  --card-color: rgba(0, 0, 0, 0.7);
  --card-bgColor: var(--theme-color);
  --card-color--focus: var(--card-color);
  --card-bgColor--focus: #db55ff;
  --card-color--drag: var(--card-color);
  --card-bgColor--drag: #55ff9c;
}

* {
  box-sizing: border-box;
}

html {
  height: 100%;
  background: var(--bg-color);
  color: var(--color);
  background-size: 40px 40px;
  background-image:
    linear-gradient(to right, rgba(255, 255, 255, 0.1) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255, 255, 255, 0.1) 1px, transparent 1px);
}

body {
  margin: 0;
  overflow: hidden;
}

.card {
  display: flex;
  justify-content: safe center;
  align-items: safe center;
  width: 100px;
  height: 100px;
  background-color: var(--card-bgColor);
  color: var(--card-color);
  border-radius: 7px;
  border: 1.5px solid var(--bg-color);
  font-size: 30px;

  & svg {
    width: 1em;
    height: 1em;
    fill: var(--card-color);
  }

  @media (hover: hover) and (pointer: fine) {
    &:hover,
    &:focus-visible {
      background-color: var(--card-bgColor--focus);
      color: var(--card-color--focus);

      & svg {
        fill: var(--card-color--focus);
      }
    }

    &:focus-visible {
      outline-offset: 4px;
      outline: 1px solid var(--card-bgColor--focus);
    }
  }

  &.draggable {
    cursor: grab;
    /* Allow native touch scroll/zoom. The default start predicate uses a
       long-press to start a drag on touch (and prevents scroll itself during an
       active drag), so `touch-action: none` is unnecessary and would just block
       scrolling. Only set `touch-action: none` on dedicated non-scrolling grips
       (e.g. a drag handle), and start the drag immediately there. */
    touch-action: manipulation;
  }

  &.dragging {
    cursor: grabbing;
    background-color: var(--card-bgColor--drag);
    color: var(--card-color--drag);

    & svg {
      fill: var(--card-color--drag);
    }

    @media (hover: hover) and (pointer: fine) {
      &:focus-visible {
        outline: 1px solid var(--card-bgColor--drag);
      }
    }
  }
}
```

:::

## Draggable Snap To Grid

A simple demo on how to use the built-in snap modifier.

<div class="example"><iframe src="/dragdoll/examples/solid/004-draggable-snap-to-grid/index.html"></iframe><a class="example-link" target="_blank" href="/dragdoll/examples/solid/004-draggable-snap-to-grid/index.html" title="Open in a new tab"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="currentColor" d="M320 0c-17.7 0-32 14.3-32 32s14.3 32 32 32l82.7 0L201.4 265.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L448 109.3l0 82.7c0 17.7 14.3 32 32 32s32-14.3 32-32l0-160c0-17.7-14.3-32-32-32L320 0zM80 32C35.8 32 0 67.8 0 112L0 432c0 44.2 35.8 80 80 80l320 0c44.2 0 80-35.8 80-80l0-112c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 112c0 8.8-7.2 16-16 16L80 448c-8.8 0-16-7.2-16-16l0-320c0-8.8 7.2-16 16-16l112 0c17.7 0 32-14.3 32-32s-14.3-32-32-32L80 32z"></path></svg></a></div>

::: code-group

```tsx [index.tsx]
/** @jsxImportSource solid-js */
import { createSnapModifier } from 'dragdoll';
import {
  useDraggable,
  useDraggableDrag,
  useKeyboardSensor,
  usePointerSensor,
} from 'dragdoll-solid';
import { render } from 'solid-js/web';

const GRID_WIDTH = 40;
const GRID_HEIGHT = 40;

function DraggableCard() {
  let element: HTMLDivElement | null = null;
  const [pointerSensor, setPointerSensorRef] = usePointerSensor();
  const [keyboardSensor, setKeyboardSensorRef] = useKeyboardSensor({
    moveDistance: { x: GRID_WIDTH, y: GRID_HEIGHT },
  });

  const draggable = useDraggable([pointerSensor, keyboardSensor], {
    elements: () => (element ? [element] : []),
    positionModifiers: [createSnapModifier(GRID_WIDTH, GRID_HEIGHT)],
  });

  const drag = useDraggableDrag(draggable);

  const setRefs = (node: HTMLDivElement) => {
    element = node;
    setPointerSensorRef(node);
    setKeyboardSensorRef(node);
  };

  return (
    <div ref={setRefs} class={`card draggable ${drag() ? 'dragging' : ''}`} tabIndex={0}>
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
        <path d="M278.6 9.4c-12.5-12.5-32.8-12.5-45.3 0l-64 64c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l9.4-9.4L224 224l-114.7 0 9.4-9.4c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-64 64c-12.5 12.5-12.5 32.8 0 45.3l64 64c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-9.4-9.4L224 288l0 114.7-9.4-9.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l64 64c12.5 12.5 32.8 12.5 45.3 0l64-64c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-9.4 9.4L288 288l114.7 0-9.4 9.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l64-64c12.5-12.5 12.5-32.8 0-45.3l-64-64c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l9.4 9.4L288 224l0-114.7 9.4 9.4c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-64-64z" />
      </svg>
    </div>
  );
}

function App() {
  return <DraggableCard />;
}

const root = document.getElementById('root');
if (!root) {
  throw new Error('Failed to find the root element');
}

render(() => <App />, root);
```

```html [index.html]
<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Draggable Snap To Grid</title>
    <meta name="description" content="A simple demo on how to use the built-in snap modifier." />
    <meta
      name="viewport"
      content="user-scalable=no, width=device-width, initial-scale=1, maximum-scale=1"
    />
    <link rel="stylesheet" href="base.css" />
    <link rel="stylesheet" href="index.css" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="index.tsx"></script>
  </body>
</html>
```

```css [index.css]
body {
  width: 100%;
  height: 100%;
}

#root {
  position: relative;
  width: 100%;
  height: 100%;
}

.card.draggable {
  position: absolute;
  left: 0;
  top: 0;
  width: 80px;
  height: 80px;
}
```

```css [base.css]
:root {
  --bg-color: #111;
  --color: rgba(255, 255, 245, 0.86);
  --theme-color: #ff5555;
  --card-color: rgba(0, 0, 0, 0.7);
  --card-bgColor: var(--theme-color);
  --card-color--focus: var(--card-color);
  --card-bgColor--focus: #db55ff;
  --card-color--drag: var(--card-color);
  --card-bgColor--drag: #55ff9c;
}

* {
  box-sizing: border-box;
}

html {
  height: 100%;
  background: var(--bg-color);
  color: var(--color);
  background-size: 40px 40px;
  background-image:
    linear-gradient(to right, rgba(255, 255, 255, 0.1) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255, 255, 255, 0.1) 1px, transparent 1px);
}

body {
  margin: 0;
  overflow: hidden;
}

.card {
  display: flex;
  justify-content: safe center;
  align-items: safe center;
  width: 100px;
  height: 100px;
  background-color: var(--card-bgColor);
  color: var(--card-color);
  border-radius: 7px;
  border: 1.5px solid var(--bg-color);
  font-size: 30px;

  & svg {
    width: 1em;
    height: 1em;
    fill: var(--card-color);
  }

  @media (hover: hover) and (pointer: fine) {
    &:hover,
    &:focus-visible {
      background-color: var(--card-bgColor--focus);
      color: var(--card-color--focus);

      & svg {
        fill: var(--card-color--focus);
      }
    }

    &:focus-visible {
      outline-offset: 4px;
      outline: 1px solid var(--card-bgColor--focus);
    }
  }

  &.draggable {
    cursor: grab;
    /* Allow native touch scroll/zoom. The default start predicate uses a
       long-press to start a drag on touch (and prevents scroll itself during an
       active drag), so `touch-action: none` is unnecessary and would just block
       scrolling. Only set `touch-action: none` on dedicated non-scrolling grips
       (e.g. a drag handle), and start the drag immediately there. */
    touch-action: manipulation;
  }

  &.dragging {
    cursor: grabbing;
    background-color: var(--card-bgColor--drag);
    color: var(--card-color--drag);

    & svg {
      fill: var(--card-color--drag);
    }

    @media (hover: hover) and (pointer: fine) {
      &:focus-visible {
        outline: 1px solid var(--card-bgColor--drag);
      }
    }
  }
}
```

:::

## Draggable Containment

A simple demo on how to use the built-in containment modifier. The first argument of `createContainmentModifier` should be a function that returns the client rect of the containment area. That function is called on every drag 'move' event and also on 'start' and 'end' events. The second argument is a boolean whose value is cached on start event to define if the modifier should track drifting of the sensor when the dragged element hits an edge of the containment area and the sensor keeps on moving away. If the drift is being tracked the draggable element will not be moved to the opposing direction until the sensor is back inside the containment area. By default the drift is tracked only for `PointerSensor`.

<div class="example"><iframe src="/dragdoll/examples/solid/005-draggable-containment/index.html"></iframe><a class="example-link" target="_blank" href="/dragdoll/examples/solid/005-draggable-containment/index.html" title="Open in a new tab"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="currentColor" d="M320 0c-17.7 0-32 14.3-32 32s14.3 32 32 32l82.7 0L201.4 265.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L448 109.3l0 82.7c0 17.7 14.3 32 32 32s32-14.3 32-32l0-160c0-17.7-14.3-32-32-32L320 0zM80 32C35.8 32 0 67.8 0 112L0 432c0 44.2 35.8 80 80 80l320 0c44.2 0 80-35.8 80-80l0-112c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 112c0 8.8-7.2 16-16 16L80 448c-8.8 0-16-7.2-16-16l0-320c0-8.8 7.2-16 16-16l112 0c17.7 0 32-14.3 32-32s-14.3-32-32-32L80 32z"></path></svg></a></div>

::: code-group

```tsx [index.tsx]
/** @jsxImportSource solid-js */
import { createContainmentModifier } from 'dragdoll';
import {
  useDraggable,
  useDraggableDrag,
  useKeyboardMotionSensor,
  usePointerSensor,
} from 'dragdoll-solid';
import { render } from 'solid-js/web';

function DraggableCard() {
  let element: HTMLDivElement | null = null;
  const [pointerSensor, setPointerSensorRef] = usePointerSensor();
  const [keyboardSensor, setKeyboardSensorRef] = useKeyboardMotionSensor();

  const draggable = useDraggable([pointerSensor, keyboardSensor], {
    elements: () => (element ? [element] : []),
    positionModifiers: [
      createContainmentModifier(() => {
        return {
          x: 0,
          y: 0,
          width: window.innerWidth,
          height: window.innerHeight,
        };
      }),
    ],
  });

  const drag = useDraggableDrag(draggable);

  const setRefs = (node: HTMLDivElement) => {
    element = node;
    setPointerSensorRef(node);
    setKeyboardSensorRef(node);
  };

  return (
    <div ref={setRefs} class={`card draggable ${drag() ? 'dragging' : ''}`} tabIndex={0}>
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
        <path d="M278.6 9.4c-12.5-12.5-32.8-12.5-45.3 0l-64 64c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l9.4-9.4L224 224l-114.7 0 9.4-9.4c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-64 64c-12.5 12.5-12.5 32.8 0 45.3l64 64c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-9.4-9.4L224 288l0 114.7-9.4-9.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l64 64c12.5 12.5 32.8 12.5 45.3 0l64-64c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-9.4 9.4L288 288l114.7 0-9.4 9.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l64-64c12.5-12.5 12.5-32.8 0-45.3l-64-64c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l9.4 9.4L288 224l0-114.7 9.4 9.4c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-64-64z" />
      </svg>
    </div>
  );
}

function App() {
  return <DraggableCard />;
}

const root = document.getElementById('root');
if (!root) {
  throw new Error('Failed to find the root element');
}

render(() => <App />, root);
```

```html [index.html]
<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Draggable Containment</title>
    <meta
      name="description"
      content="A simple demo on how to use the built-in containment modifier. The first argument of `createContainmentModifier` should be a function that returns the client rect of the containment area. That function is called on every drag 'move' event and also on 'start' and 'end' events. The second argument is a boolean whose value is cached on start event to define if the modifier should track drifting of the sensor when the dragged element hits an edge of the containment area and the sensor keeps on moving away. If the drift is being tracked the draggable element will not be moved to the opposing direction until the sensor is back inside the containment area. By default the drift is tracked only for `PointerSensor`."
    />
    <meta
      name="viewport"
      content="user-scalable=no, width=device-width, initial-scale=1, maximum-scale=1"
    />
    <link rel="stylesheet" href="base.css" />
    <link rel="stylesheet" href="index.css" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="index.tsx"></script>
  </body>
</html>
```

```css [index.css]
body {
  width: 100%;
  height: 100%;
}

#root {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  flex-flow: row wrap;
  justify-content: safe center;
  align-items: safe center;
  align-content: safe center;
  gap: 10px 10px;
}

.card.draggable {
  position: relative;
  flex-grow: 0;
  flex-shrink: 0;
}
```

```css [base.css]
:root {
  --bg-color: #111;
  --color: rgba(255, 255, 245, 0.86);
  --theme-color: #ff5555;
  --card-color: rgba(0, 0, 0, 0.7);
  --card-bgColor: var(--theme-color);
  --card-color--focus: var(--card-color);
  --card-bgColor--focus: #db55ff;
  --card-color--drag: var(--card-color);
  --card-bgColor--drag: #55ff9c;
}

* {
  box-sizing: border-box;
}

html {
  height: 100%;
  background: var(--bg-color);
  color: var(--color);
  background-size: 40px 40px;
  background-image:
    linear-gradient(to right, rgba(255, 255, 255, 0.1) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255, 255, 255, 0.1) 1px, transparent 1px);
}

body {
  margin: 0;
  overflow: hidden;
}

.card {
  display: flex;
  justify-content: safe center;
  align-items: safe center;
  width: 100px;
  height: 100px;
  background-color: var(--card-bgColor);
  color: var(--card-color);
  border-radius: 7px;
  border: 1.5px solid var(--bg-color);
  font-size: 30px;

  & svg {
    width: 1em;
    height: 1em;
    fill: var(--card-color);
  }

  @media (hover: hover) and (pointer: fine) {
    &:hover,
    &:focus-visible {
      background-color: var(--card-bgColor--focus);
      color: var(--card-color--focus);

      & svg {
        fill: var(--card-color--focus);
      }
    }

    &:focus-visible {
      outline-offset: 4px;
      outline: 1px solid var(--card-bgColor--focus);
    }
  }

  &.draggable {
    cursor: grab;
    /* Allow native touch scroll/zoom. The default start predicate uses a
       long-press to start a drag on touch (and prevents scroll itself during an
       active drag), so `touch-action: none` is unnecessary and would just block
       scrolling. Only set `touch-action: none` on dedicated non-scrolling grips
       (e.g. a drag handle), and start the drag immediately there. */
    touch-action: manipulation;
  }

  &.dragging {
    cursor: grabbing;
    background-color: var(--card-bgColor--drag);
    color: var(--card-color--drag);

    & svg {
      fill: var(--card-color--drag);
    }

    @media (hover: hover) and (pointer: fine) {
      &:focus-visible {
        outline: 1px solid var(--card-bgColor--drag);
      }
    }
  }
}
```

:::

## Draggable Combined Modifiers

Demonstrates grid-aware containment. The element has a distance threshold, snaps to a 40px grid, and is contained within the viewport without partial grid cells at the edges.

<div class="example"><iframe src="/dragdoll/examples/solid/006-draggable-combined-modifiers/index.html"></iframe><a class="example-link" target="_blank" href="/dragdoll/examples/solid/006-draggable-combined-modifiers/index.html" title="Open in a new tab"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="currentColor" d="M320 0c-17.7 0-32 14.3-32 32s14.3 32 32 32l82.7 0L201.4 265.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L448 109.3l0 82.7c0 17.7 14.3 32 32 32s32-14.3 32-32l0-160c0-17.7-14.3-32-32-32L320 0zM80 32C35.8 32 0 67.8 0 112L0 432c0 44.2 35.8 80 80 80l320 0c44.2 0 80-35.8 80-80l0-112c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 112c0 8.8-7.2 16-16 16L80 448c-8.8 0-16-7.2-16-16l0-320c0-8.8 7.2-16 16-16l112 0c17.7 0 32-14.3 32-32s-14.3-32-32-32L80 32z"></path></svg></a></div>

::: code-group

```tsx [index.tsx]
/** @jsxImportSource solid-js */
import { createContainmentModifier } from 'dragdoll';
import { useDraggable, useDraggableDrag, usePointerSensor } from 'dragdoll-solid';
import { render } from 'solid-js/web';

const GRID = 40;

function DraggableCard() {
  let element: HTMLDivElement | null = null;
  const [pointerSensor, setPointerSensorRef] = usePointerSensor();

  const draggable = useDraggable([pointerSensor], {
    elements: () => (element ? [element] : []),
    positionModifiers: [
      createContainmentModifier(
        () => ({
          x: 0,
          y: 0,
          width: window.innerWidth,
          height: window.innerHeight,
        }),
        { snapX: GRID, snapY: GRID },
      ),
    ],
  });
  const drag = useDraggableDrag(draggable);

  const setRefs = (node: HTMLDivElement) => {
    element = node;
    setPointerSensorRef(node);
  };

  return (
    <div ref={setRefs} class={`card draggable ${drag() ? 'dragging' : ''}`} tabIndex={0}>
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
        <path d="M278.6 9.4c-12.5-12.5-32.8-12.5-45.3 0l-64 64c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l9.4-9.4L224 224l-114.7 0 9.4-9.4c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-64 64c-12.5 12.5-12.5 32.8 0 45.3l64 64c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-9.4-9.4L224 288l0 114.7-9.4-9.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l64 64c12.5 12.5 32.8 12.5 45.3 0l64-64c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-9.4 9.4L288 288l114.7 0-9.4 9.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l64-64c12.5-12.5 12.5-32.8 0-45.3l-64-64c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l9.4 9.4L288 224l0-114.7 9.4 9.4c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-64-64z" />
      </svg>
    </div>
  );
}

function App() {
  return <DraggableCard />;
}

const root = document.getElementById('root');
if (!root) {
  throw new Error('Failed to find the root element');
}

render(() => <App />, root);
```

```html [index.html]
<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Draggable Combined Modifiers</title>
    <meta
      name="description"
      content="Demonstrates grid-aware containment. The element has a distance threshold, snaps to a 40px grid, and is contained within the viewport without partial grid cells at the edges."
    />
    <meta
      name="viewport"
      content="user-scalable=no, width=device-width, initial-scale=1, maximum-scale=1"
    />
    <link rel="stylesheet" href="base.css" />
    <link rel="stylesheet" href="index.css" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="index.tsx"></script>
  </body>
</html>
```

```css [index.css]
body {
  width: 100%;
  height: 100%;
}

.card.draggable {
  position: relative;
  left: 0;
  top: 0;
  width: 80px;
  height: 80px;
}
```

```css [base.css]
:root {
  --bg-color: #111;
  --color: rgba(255, 255, 245, 0.86);
  --theme-color: #ff5555;
  --card-color: rgba(0, 0, 0, 0.7);
  --card-bgColor: var(--theme-color);
  --card-color--focus: var(--card-color);
  --card-bgColor--focus: #db55ff;
  --card-color--drag: var(--card-color);
  --card-bgColor--drag: #55ff9c;
}

* {
  box-sizing: border-box;
}

html {
  height: 100%;
  background: var(--bg-color);
  color: var(--color);
  background-size: 40px 40px;
  background-image:
    linear-gradient(to right, rgba(255, 255, 255, 0.1) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255, 255, 255, 0.1) 1px, transparent 1px);
}

body {
  margin: 0;
  overflow: hidden;
}

.card {
  display: flex;
  justify-content: safe center;
  align-items: safe center;
  width: 100px;
  height: 100px;
  background-color: var(--card-bgColor);
  color: var(--card-color);
  border-radius: 7px;
  border: 1.5px solid var(--bg-color);
  font-size: 30px;

  & svg {
    width: 1em;
    height: 1em;
    fill: var(--card-color);
  }

  @media (hover: hover) and (pointer: fine) {
    &:hover,
    &:focus-visible {
      background-color: var(--card-bgColor--focus);
      color: var(--card-color--focus);

      & svg {
        fill: var(--card-color--focus);
      }
    }

    &:focus-visible {
      outline-offset: 4px;
      outline: 1px solid var(--card-bgColor--focus);
    }
  }

  &.draggable {
    cursor: grab;
    /* Allow native touch scroll/zoom. The default start predicate uses a
       long-press to start a drag on touch (and prevents scroll itself during an
       active drag), so `touch-action: none` is unnecessary and would just block
       scrolling. Only set `touch-action: none` on dedicated non-scrolling grips
       (e.g. a drag handle), and start the drag immediately there. */
    touch-action: manipulation;
  }

  &.dragging {
    cursor: grabbing;
    background-color: var(--card-bgColor--drag);
    color: var(--card-color--drag);

    & svg {
      fill: var(--card-color--drag);
    }

    @media (hover: hover) and (pointer: fine) {
      &:focus-visible {
        outline: 1px solid var(--card-bgColor--drag);
      }
    }
  }
}
```

:::

## Draggable Center To Pointer

Here we use a custom position modifier to align the dragged element's center with the pointer sensor's position on drag start.

<div class="example"><iframe src="/dragdoll/examples/solid/007-draggable-center-to-pointer/index.html"></iframe><a class="example-link" target="_blank" href="/dragdoll/examples/solid/007-draggable-center-to-pointer/index.html" title="Open in a new tab"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="currentColor" d="M320 0c-17.7 0-32 14.3-32 32s14.3 32 32 32l82.7 0L201.4 265.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L448 109.3l0 82.7c0 17.7 14.3 32 32 32s32-14.3 32-32l0-160c0-17.7-14.3-32-32-32L320 0zM80 32C35.8 32 0 67.8 0 112L0 432c0 44.2 35.8 80 80 80l320 0c44.2 0 80-35.8 80-80l0-112c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 112c0 8.8-7.2 16-16 16L80 448c-8.8 0-16-7.2-16-16l0-320c0-8.8 7.2-16 16-16l112 0c17.7 0 32-14.3 32-32s-14.3-32-32-32L80 32z"></path></svg></a></div>

::: code-group

```tsx [index.tsx]
/** @jsxImportSource solid-js */
import { PointerSensor } from 'dragdoll';
import {
  useDraggable,
  useDraggableDrag,
  UseDraggableSettings,
  useKeyboardMotionSensor,
  usePointerSensor,
} from 'dragdoll-solid';
import { render } from 'solid-js/web';

function DraggableCard() {
  let element: HTMLDivElement | null = null;
  const [pointerSensor, setPointerSensorRef] = usePointerSensor();
  const [keyboardSensor, setKeyboardSensorRef] = useKeyboardMotionSensor();

  const draggableSettings: UseDraggableSettings = {
    elements: () => (element ? [element] : []),
    // Intentionally overrides the default positionModifiers (which include
    // startOffsetModifier). "Center under pointer" and "keep the grab point"
    // are mutually exclusive, so we replace start-offset with this centering
    // modifier rather than composing with it.
    positionModifiers: [
      (change, { drag, item, phase }) => {
        // Align the dragged element so that the pointer
        // is in the center of the element.
        if (phase === 'start' && drag.sensor instanceof PointerSensor) {
          const { clientRect } = item;
          const { x, y } = drag.startEvent;
          const targetX = clientRect.x + clientRect.width / 2;
          const targetY = clientRect.y + clientRect.height / 2;
          change.x = x - targetX;
          change.y = y - targetY;
        }
        return change;
      },
    ],
  };

  const draggable = useDraggable([pointerSensor, keyboardSensor], draggableSettings);
  const drag = useDraggableDrag(draggable);

  const setRefs = (node: HTMLDivElement) => {
    element = node;
    setPointerSensorRef(node);
    setKeyboardSensorRef(node);
  };

  return (
    <div ref={setRefs} class={`card draggable ${drag() ? 'dragging' : ''}`} tabIndex={0}>
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
        <path d="M278.6 9.4c-12.5-12.5-32.8-12.5-45.3 0l-64 64c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l9.4-9.4L224 224l-114.7 0 9.4-9.4c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-64 64c-12.5 12.5-12.5 32.8 0 45.3l64 64c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-9.4-9.4L224 288l0 114.7-9.4-9.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l64 64c12.5 12.5 32.8 12.5 45.3 0l64-64c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-9.4 9.4L288 288l114.7 0-9.4 9.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l64-64c12.5-12.5 12.5-32.8 0-45.3l-64-64c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l9.4 9.4L288 224l0-114.7 9.4 9.4c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-64-64z" />
      </svg>
    </div>
  );
}

function App() {
  return <DraggableCard />;
}

const root = document.getElementById('root');
if (!root) {
  throw new Error('Failed to find the root element');
}

render(() => <App />, root);
```

```html [index.html]
<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Draggable Center To Pointer</title>
    <meta
      name="description"
      content="Here we use a custom position modifier to align the dragged element's center with the pointer sensor's position on drag start."
    />
    <meta
      name="viewport"
      content="user-scalable=no, width=device-width, initial-scale=1, maximum-scale=1"
    />
    <link rel="stylesheet" href="base.css" />
    <link rel="stylesheet" href="index.css" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="index.tsx"></script>
  </body>
</html>
```

```css [index.css]
body {
  width: 100%;
  height: 100%;
}

#root {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  flex-flow: row wrap;
  justify-content: safe center;
  align-items: safe center;
  align-content: safe center;
  gap: 10px 10px;
}

.card.draggable {
  position: relative;
  flex-grow: 0;
  flex-shrink: 0;
}
```

```css [base.css]
:root {
  --bg-color: #111;
  --color: rgba(255, 255, 245, 0.86);
  --theme-color: #ff5555;
  --card-color: rgba(0, 0, 0, 0.7);
  --card-bgColor: var(--theme-color);
  --card-color--focus: var(--card-color);
  --card-bgColor--focus: #db55ff;
  --card-color--drag: var(--card-color);
  --card-bgColor--drag: #55ff9c;
}

* {
  box-sizing: border-box;
}

html {
  height: 100%;
  background: var(--bg-color);
  color: var(--color);
  background-size: 40px 40px;
  background-image:
    linear-gradient(to right, rgba(255, 255, 255, 0.1) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255, 255, 255, 0.1) 1px, transparent 1px);
}

body {
  margin: 0;
  overflow: hidden;
}

.card {
  display: flex;
  justify-content: safe center;
  align-items: safe center;
  width: 100px;
  height: 100px;
  background-color: var(--card-bgColor);
  color: var(--card-color);
  border-radius: 7px;
  border: 1.5px solid var(--bg-color);
  font-size: 30px;

  & svg {
    width: 1em;
    height: 1em;
    fill: var(--card-color);
  }

  @media (hover: hover) and (pointer: fine) {
    &:hover,
    &:focus-visible {
      background-color: var(--card-bgColor--focus);
      color: var(--card-color--focus);

      & svg {
        fill: var(--card-color--focus);
      }
    }

    &:focus-visible {
      outline-offset: 4px;
      outline: 1px solid var(--card-bgColor--focus);
    }
  }

  &.draggable {
    cursor: grab;
    /* Allow native touch scroll/zoom. The default start predicate uses a
       long-press to start a drag on touch (and prevents scroll itself during an
       active drag), so `touch-action: none` is unnecessary and would just block
       scrolling. Only set `touch-action: none` on dedicated non-scrolling grips
       (e.g. a drag handle), and start the drag immediately there. */
    touch-action: manipulation;
  }

  &.dragging {
    cursor: grabbing;
    background-color: var(--card-bgColor--drag);
    color: var(--card-color--drag);

    & svg {
      fill: var(--card-color--drag);
    }

    @media (hover: hover) and (pointer: fine) {
      &:focus-visible {
        outline: 1px solid var(--card-bgColor--drag);
      }
    }
  }
}
```

:::

## Draggable Drag Handle

A simple example on how to create a drag handle. There is no built-in 'handle' option, because it would be too limiting. In this example the `PointerSensor` is used for the handle element while the `KeyboardMotionSensor` is used normally for the draggable element. You could also create the `KeyboardMotionSensor` for the handle element if you wished, it's really up to your preferences. Hopefully this showcases how flexible and customizable DragDoll really is with its sensor system.

<div class="example"><iframe src="/dragdoll/examples/solid/008-draggable-drag-handle/index.html"></iframe><a class="example-link" target="_blank" href="/dragdoll/examples/solid/008-draggable-drag-handle/index.html" title="Open in a new tab"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="currentColor" d="M320 0c-17.7 0-32 14.3-32 32s14.3 32 32 32l82.7 0L201.4 265.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L448 109.3l0 82.7c0 17.7 14.3 32 32 32s32-14.3 32-32l0-160c0-17.7-14.3-32-32-32L320 0zM80 32C35.8 32 0 67.8 0 112L0 432c0 44.2 35.8 80 80 80l320 0c44.2 0 80-35.8 80-80l0-112c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 112c0 8.8-7.2 16-16 16L80 448c-8.8 0-16-7.2-16-16l0-320c0-8.8 7.2-16 16-16l112 0c17.7 0 32-14.3 32-32s-14.3-32-32-32L80 32z"></path></svg></a></div>

::: code-group

```tsx [index.tsx]
/** @jsxImportSource solid-js */
import { PointerSensor } from 'dragdoll';
import {
  useDraggable,
  useDraggableDrag,
  UseDraggableSettings,
  useKeyboardMotionSensor,
  usePointerSensor,
} from 'dragdoll-solid';
import { createSignal } from 'solid-js';
import { render } from 'solid-js/web';

function DraggableCard() {
  let element: HTMLDivElement | null = null;
  const [pointerSensor, setPointerSensorRef] = usePointerSensor();
  const [keyboardSensor, setKeyboardSensorRef] = useKeyboardMotionSensor();
  const [sensorType, setSensorType] = createSignal<'pointer' | 'keyboard' | null>(null);

  const draggableSettings: UseDraggableSettings = {
    elements: () => (element ? [element] : []),
    // The handle is a dedicated grip (touch-action: none in CSS), so there's no
    // native scroll to disambiguate from — start the drag immediately instead
    // of using the default touch long-press.
    startPredicate: () => true,
    onStart: (drag) => {
      setSensorType(drag.sensor instanceof PointerSensor ? 'pointer' : 'keyboard');
    },
    onEnd: () => {
      setSensorType(null);
    },
  };

  const draggable = useDraggable([pointerSensor, keyboardSensor], draggableSettings);
  const drag = useDraggableDrag(draggable);

  const setElementRef = (node: HTMLDivElement) => {
    element = node;
    setKeyboardSensorRef(node);
  };

  return (
    <div
      ref={setElementRef}
      class={`card draggable ${drag() ? 'dragging' : ''} ${drag() && sensorType() ? `${sensorType()}-dragging` : ''}`}
      tabIndex={0}
    >
      <div ref={setPointerSensorRef} class="handle">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
          <path d="M278.6 9.4c-12.5-12.5-32.8-12.5-45.3 0l-64 64c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l9.4-9.4L224 224l-114.7 0 9.4-9.4c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-64 64c-12.5 12.5-12.5 32.8 0 45.3l64 64c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-9.4-9.4L224 288l0 114.7-9.4-9.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l64 64c12.5 12.5 32.8 12.5 45.3 0l64-64c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-9.4 9.4L288 288l114.7 0-9.4 9.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l64-64c12.5-12.5 12.5-32.8 0-45.3l-64-64c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l9.4 9.4L288 224l0-114.7 9.4 9.4c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-64-64z" />
        </svg>
      </div>
    </div>
  );
}

function App() {
  return <DraggableCard />;
}

const root = document.getElementById('root');
if (!root) {
  throw new Error('Failed to find the root element');
}

render(() => <App />, root);
```

```html [index.html]
<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Draggable Drag Handle</title>
    <meta
      name="description"
      content="A simple example on how to create a drag handle. There is no built-in 'handle' option, because it would be too limiting. In this example the `PointerSensor` is used for the handle element while the `KeyboardMotionSensor` is used normally for the draggable element. You could also create the `KeyboardMotionSensor` for the handle element if you wished, it's really up to your preferences. Hopefully this showcases how flexible and customizable DragDoll really is with its sensor system."
    />
    <meta
      name="viewport"
      content="user-scalable=no, width=device-width, initial-scale=1, maximum-scale=1"
    />
    <link rel="stylesheet" href="base.css" />
    <link rel="stylesheet" href="index.css" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="index.tsx"></script>
  </body>
</html>
```

```css [index.css]
body {
  width: 100%;
  height: 100%;
}

#root {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  flex-flow: row wrap;
  justify-content: safe center;
  align-items: safe center;
  align-content: safe center;
  gap: 10px 10px;
}

.card.draggable {
  position: relative;
  flex-grow: 0;
  flex-shrink: 0;
  cursor: auto;
  touch-action: auto;

  & .handle {
    touch-action: none;
    display: flex;
    justify-content: safe center;
    align-items: safe center;
    cursor: grab;
    border-radius: 4px;
    background-color: rgba(0, 0, 0, 0.2);
    width: 40px;
    height: 40px;
    position: absolute;
    top: 4px;
    right: 4px;

    .card.pointer-dragging & {
      cursor: grabbing;
    }

    .card.keyboard-dragging & {
      cursor: auto;
    }

    & svg {
      width: 24px;
      height: 24px;
    }

    @media (hover: hover) and (pointer: fine) {
      .card:not(.keyboard-dragging) &:hover,
      .card.pointer-dragging & {
        background-color: rgba(0, 0, 0, 0.3);
      }
    }
  }
}
```

```css [base.css]
:root {
  --bg-color: #111;
  --color: rgba(255, 255, 245, 0.86);
  --theme-color: #ff5555;
  --card-color: rgba(0, 0, 0, 0.7);
  --card-bgColor: var(--theme-color);
  --card-color--focus: var(--card-color);
  --card-bgColor--focus: #db55ff;
  --card-color--drag: var(--card-color);
  --card-bgColor--drag: #55ff9c;
}

* {
  box-sizing: border-box;
}

html {
  height: 100%;
  background: var(--bg-color);
  color: var(--color);
  background-size: 40px 40px;
  background-image:
    linear-gradient(to right, rgba(255, 255, 255, 0.1) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255, 255, 255, 0.1) 1px, transparent 1px);
}

body {
  margin: 0;
  overflow: hidden;
}

.card {
  display: flex;
  justify-content: safe center;
  align-items: safe center;
  width: 100px;
  height: 100px;
  background-color: var(--card-bgColor);
  color: var(--card-color);
  border-radius: 7px;
  border: 1.5px solid var(--bg-color);
  font-size: 30px;

  & svg {
    width: 1em;
    height: 1em;
    fill: var(--card-color);
  }

  @media (hover: hover) and (pointer: fine) {
    &:hover,
    &:focus-visible {
      background-color: var(--card-bgColor--focus);
      color: var(--card-color--focus);

      & svg {
        fill: var(--card-color--focus);
      }
    }

    &:focus-visible {
      outline-offset: 4px;
      outline: 1px solid var(--card-bgColor--focus);
    }
  }

  &.draggable {
    cursor: grab;
    /* Allow native touch scroll/zoom. The default start predicate uses a
       long-press to start a drag on touch (and prevents scroll itself during an
       active drag), so `touch-action: none` is unnecessary and would just block
       scrolling. Only set `touch-action: none` on dedicated non-scrolling grips
       (e.g. a drag handle), and start the drag immediately there. */
    touch-action: manipulation;
  }

  &.dragging {
    cursor: grabbing;
    background-color: var(--card-bgColor--drag);
    color: var(--card-color--drag);

    & svg {
      fill: var(--card-color--drag);
    }

    @media (hover: hover) and (pointer: fine) {
      &:focus-visible {
        outline: 1px solid var(--card-bgColor--drag);
      }
    }
  }
}
```

:::

## Draggable - Multiple Elements

Sometimes you might want to drag multiple elements at once and DragDoll provides you an easy way to do that. Just return an array of elements in the `elements` callback and you're good to go.

<div class="example"><iframe src="/dragdoll/examples/solid/009-draggable-multiple-elements/index.html"></iframe><a class="example-link" target="_blank" href="/dragdoll/examples/solid/009-draggable-multiple-elements/index.html" title="Open in a new tab"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="currentColor" d="M320 0c-17.7 0-32 14.3-32 32s14.3 32 32 32l82.7 0L201.4 265.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L448 109.3l0 82.7c0 17.7 14.3 32 32 32s32-14.3 32-32l0-160c0-17.7-14.3-32-32-32L320 0zM80 32C35.8 32 0 67.8 0 112L0 432c0 44.2 35.8 80 80 80l320 0c44.2 0 80-35.8 80-80l0-112c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 112c0 8.8-7.2 16-16 16L80 448c-8.8 0-16-7.2-16-16l0-320c0-8.8 7.2-16 16-16l112 0c17.7 0 32-14.3 32-32s-14.3-32-32-32L80 32z"></path></svg></a></div>

::: code-group

```tsx [index.tsx]
/** @jsxImportSource solid-js */
import { createDefaultStartPredicate } from 'dragdoll';
import {
  useDraggable,
  UseDraggableSettings,
  useKeyboardMotionSensor,
  usePointerSensor,
} from 'dragdoll-solid';
import { For } from 'solid-js';
import { render } from 'solid-js/web';

// Shared, stateless default start predicate. Composing it (instead of starting
// immediately) gives touch devices the long-press behavior, which keeps native
// scrolling working and stops the browser from cancelling the drag when it would
// otherwise claim the gesture as a scroll.
const defaultPredicate = createDefaultStartPredicate();

function DraggableCard(props: { id: number; elementRefsMap: Map<number, HTMLDivElement | null> }) {
  let element: HTMLDivElement | null = null;
  const [pointerSensor, setPointerSensorRef] = usePointerSensor();
  const [keyboardSensor, setKeyboardSensorRef] = useKeyboardMotionSensor();

  const draggableSettings: UseDraggableSettings = {
    elements: () => {
      return Array.from(props.elementRefsMap.values()).filter((ref) => !!ref);
    },
    // Don't re-start while already dragging; otherwise defer to the default.
    startPredicate: (data: Parameters<typeof defaultPredicate>[0]) =>
      element?.classList.contains('dragging') ? false : defaultPredicate(data),
    onStart: (drag) => {
      drag.items.forEach((item) => {
        item.element.classList.add('dragging');
      });
    },
    onEnd: (drag) => {
      drag.items.forEach((item) => {
        item.element.classList.remove('dragging');
      });
    },
  };

  useDraggable([pointerSensor, keyboardSensor], draggableSettings);

  const setRefs = (node: HTMLDivElement) => {
    element = node;
    setPointerSensorRef(node);
    setKeyboardSensorRef(node);
    props.elementRefsMap.set(props.id, node);
  };

  return (
    <div ref={setRefs} class="card draggable" tabIndex={0}>
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
        <path d="M278.6 9.4c-12.5-12.5-32.8-12.5-45.3 0l-64 64c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l9.4-9.4L224 224l-114.7 0 9.4-9.4c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-64 64c-12.5 12.5-12.5 32.8 0 45.3l64 64c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-9.4-9.4L224 288l0 114.7-9.4-9.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l64 64c12.5 12.5 32.8 12.5 45.3 0l64-64c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-9.4 9.4L288 288l114.7 0-9.4 9.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l64-64c12.5-12.5 12.5-32.8 0-45.3l-64-64c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l9.4 9.4L288 224l0-114.7 9.4 9.4c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-64-64z" />
      </svg>
    </div>
  );
}

const CARDS = [0, 1, 2, 3];

function App() {
  const elementRefsMap = new Map<number, HTMLDivElement | null>();
  return (
    <For each={CARDS}>{(id) => <DraggableCard id={id} elementRefsMap={elementRefsMap} />}</For>
  );
}

const root = document.getElementById('root');
if (!root) {
  throw new Error('Failed to find the root element');
}

render(() => <App />, root);
```

```html [index.html]
<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Draggable - Multiple Elements</title>
    <meta
      name="description"
      content="Sometimes you might want to drag multiple elements at once and DragDoll provides you an easy way to do that. Just return an array of elements in the `elements` callback and you're good to go."
    />
    <meta
      name="viewport"
      content="user-scalable=no, width=device-width, initial-scale=1, maximum-scale=1"
    />
    <link rel="stylesheet" href="base.css" />
    <link rel="stylesheet" href="index.css" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="index.tsx"></script>
  </body>
</html>
```

```css [index.css]
body {
  width: 100%;
  height: 100%;
}

#root {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  flex-flow: row nowrap;
  justify-content: safe center;
  align-items: safe center;
  align-content: safe center;
  gap: 10px 10px;
  padding: 10px;
}

.card.draggable {
  position: relative;
  flex-grow: 0;
  flex-shrink: 0;
}

@media (width < 430px) {
  .card.draggable {
    width: calc((100% - 50px) / 4);
    aspect-ratio: 1 / 1;
    height: auto;
  }
}
```

```css [base.css]
:root {
  --bg-color: #111;
  --color: rgba(255, 255, 245, 0.86);
  --theme-color: #ff5555;
  --card-color: rgba(0, 0, 0, 0.7);
  --card-bgColor: var(--theme-color);
  --card-color--focus: var(--card-color);
  --card-bgColor--focus: #db55ff;
  --card-color--drag: var(--card-color);
  --card-bgColor--drag: #55ff9c;
}

* {
  box-sizing: border-box;
}

html {
  height: 100%;
  background: var(--bg-color);
  color: var(--color);
  background-size: 40px 40px;
  background-image:
    linear-gradient(to right, rgba(255, 255, 255, 0.1) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255, 255, 255, 0.1) 1px, transparent 1px);
}

body {
  margin: 0;
  overflow: hidden;
}

.card {
  display: flex;
  justify-content: safe center;
  align-items: safe center;
  width: 100px;
  height: 100px;
  background-color: var(--card-bgColor);
  color: var(--card-color);
  border-radius: 7px;
  border: 1.5px solid var(--bg-color);
  font-size: 30px;

  & svg {
    width: 1em;
    height: 1em;
    fill: var(--card-color);
  }

  @media (hover: hover) and (pointer: fine) {
    &:hover,
    &:focus-visible {
      background-color: var(--card-bgColor--focus);
      color: var(--card-color--focus);

      & svg {
        fill: var(--card-color--focus);
      }
    }

    &:focus-visible {
      outline-offset: 4px;
      outline: 1px solid var(--card-bgColor--focus);
    }
  }

  &.draggable {
    cursor: grab;
    /* Allow native touch scroll/zoom. The default start predicate uses a
       long-press to start a drag on touch (and prevents scroll itself during an
       active drag), so `touch-action: none` is unnecessary and would just block
       scrolling. Only set `touch-action: none` on dedicated non-scrolling grips
       (e.g. a drag handle), and start the drag immediately there. */
    touch-action: manipulation;
  }

  &.dragging {
    cursor: grabbing;
    background-color: var(--card-bgColor--drag);
    color: var(--card-color--drag);

    & svg {
      fill: var(--card-color--drag);
    }

    @media (hover: hover) and (pointer: fine) {
      &:focus-visible {
        outline: 1px solid var(--card-bgColor--drag);
      }
    }
  }
}
```

:::

## Draggable - Start Threshold

A draggable link element showing the library's default drag activation with zero configuration. On desktop a plain click navigates the link while moving past a small threshold starts a drag; on touch a long-press starts the drag and native scrolling still works. The click after a real drag is suppressed automatically, and the element stays glued to the pointer.

<div class="example"><iframe src="/dragdoll/examples/solid/010-draggable-start-threshold/index.html"></iframe><a class="example-link" target="_blank" href="/dragdoll/examples/solid/010-draggable-start-threshold/index.html" title="Open in a new tab"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="currentColor" d="M320 0c-17.7 0-32 14.3-32 32s14.3 32 32 32l82.7 0L201.4 265.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L448 109.3l0 82.7c0 17.7 14.3 32 32 32s32-14.3 32-32l0-160c0-17.7-14.3-32-32-32L320 0zM80 32C35.8 32 0 67.8 0 112L0 432c0 44.2 35.8 80 80 80l320 0c44.2 0 80-35.8 80-80l0-112c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 112c0 8.8-7.2 16-16 16L80 448c-8.8 0-16-7.2-16-16l0-320c0-8.8 7.2-16 16-16l112 0c17.7 0 32-14.3 32-32s-14.3-32-32-32L80 32z"></path></svg></a></div>

::: code-group

```tsx [index.tsx]
/** @jsxImportSource solid-js */
import { useDraggable, useDraggableDrag, usePointerSensor } from 'dragdoll-solid';
import { createSignal } from 'solid-js';
import { render } from 'solid-js/web';

function DraggableCard() {
  let element: HTMLAnchorElement | null = null;
  const [zIndex, setZIndex] = createSignal(1);
  let zIndexCounter = 1;
  const [pointerSensor, setPointerSensorRef] = usePointerSensor();

  // No startPredicate or positionModifiers needed — the library defaults handle
  // a draggable link out of the box: a plain click navigates while a drag moves
  // it (mouse/pen distance threshold), touch long-press starts the drag (native
  // scroll otherwise), preventClickOnEnd blocks the post-drag click, and
  // start-offset keeps the element glued to the pointer. Customize via
  // `createDefaultStartPredicate({ ... })`.
  const draggable = useDraggable([pointerSensor], {
    elements: () => (element ? [element] : []),
    onStart: () => {
      setZIndex(++zIndexCounter);
    },
  });
  const drag = useDraggableDrag(draggable);

  const setRefs = (node: HTMLAnchorElement) => {
    element = node;
    setPointerSensorRef(node);
  };

  return (
    <a
      ref={setRefs}
      href="https://muuri.dev"
      class={`card draggable ${drag() ? 'dragging' : ''}`}
      style={{ 'z-index': zIndex() }}
      target="_blank"
      rel="noopener noreferrer"
      draggable={false}
    >
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 512">
        <path d="M579.8 267.7c56.5-56.5 56.5-148 0-204.5c-50-50-128.8-56.5-186.3-15.4l-1.6 1.1c-14.4 10.3-17.7 30.3-7.4 44.6s30.3 17.7 44.6 7.4l1.6-1.1c32.1-22.9 76-19.3 103.8 8.6c31.5 31.5 31.5 82.5 0 114L422.3 334.8c-31.5 31.5-82.5 31.5-114 0c-27.9-27.9-31.5-71.8-8.6-103.8l1.1-1.6c10.3-14.4 6.9-34.4-7.4-44.6s-34.4-6.9-44.6 7.4l-1.1 1.6C680.8 251.2 170.6 330 220.6 380c56.5 56.5 148 56.5 204.5 0L579.8 267.7zM60.2 244.3c-56.5 56.5-56.5 148 0 204.5c50 50 128.8 56.5 186.3 15.4l1.6-1.1c14.4-10.3 17.7-30.3 7.4-44.6s-30.3-17.7-44.6-7.4l-1.6 1.1c-32.1 22.9-76 19.3-103.8-8.6C74 372.1 74 321.1 105.5 289.5L217.7 177.2c31.5-31.5 82.5-31.5 114 0c27.9 27.9 31.5 71.8 8.6 103.9l-1.1 1.6c-10.3 14.4-6.9 34.4 7.4 44.6s34.4 6.9 44.6-7.4l1.1-1.6C540.8 260.8 470.6 182 420.6 132c-56.5-56.5-148-56.5-204.5 0L60.2 244.3z" />
      </svg>
      <span>muuri.dev</span>
    </a>
  );
}

function App() {
  return <DraggableCard />;
}

const root = document.getElementById('root');
if (!root) {
  throw new Error('Failed to find the root element');
}

render(() => <App />, root);
```

```html [index.html]
<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Draggable - Start Threshold</title>
    <meta
      name="description"
      content="A draggable link element showing the library's default drag activation with zero configuration. On desktop a plain click navigates the link while moving past a small threshold starts a drag; on touch a long-press starts the drag and native scrolling still works. The click after a real drag is suppressed automatically, and the element stays glued to the pointer."
    />
    <meta
      name="viewport"
      content="user-scalable=no, width=device-width, initial-scale=1, maximum-scale=1"
    />
    <link rel="stylesheet" href="base.css" />
    <link rel="stylesheet" href="index.css" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="index.tsx"></script>
  </body>
</html>
```

```css [index.css]
body {
  width: 100%;
  height: 100%;
}

#root {
  width: 100%;
  height: 100%;
  padding: 10px;
  display: flex;
  flex-flow: row nowrap;
  justify-content: safe center;
  align-items: safe center;
  align-content: safe center;
}

.card.draggable {
  position: relative;
  flex-grow: 0;
  flex-shrink: 0;
  flex-direction: column;
  gap: 8px;
  width: 120px;
  height: 120px;
  text-decoration: none;
  font-size: 16px;
  font-weight: 600;

  /* Native scroll/zoom stays available on touch (via base.css's
     `touch-action: manipulation`) until the long-press starts a drag. */

  /* Prevent tap highlight on mobile */
  -webkit-tap-highlight-color: transparent;

  /* Suppress iOS Safari's long-press callout (Copy / Look Up menu).
     createDefaultStartPredicate already handles the `contextmenu`
     event used by other browsers. */
  -webkit-touch-callout: none;

  & svg {
    width: 2em;
    height: 2em;
  }

  & span {
    color: inherit;
  }
}
```

```css [base.css]
:root {
  --bg-color: #111;
  --color: rgba(255, 255, 245, 0.86);
  --theme-color: #ff5555;
  --card-color: rgba(0, 0, 0, 0.7);
  --card-bgColor: var(--theme-color);
  --card-color--focus: var(--card-color);
  --card-bgColor--focus: #db55ff;
  --card-color--drag: var(--card-color);
  --card-bgColor--drag: #55ff9c;
}

* {
  box-sizing: border-box;
}

html {
  height: 100%;
  background: var(--bg-color);
  color: var(--color);
  background-size: 40px 40px;
  background-image:
    linear-gradient(to right, rgba(255, 255, 255, 0.1) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255, 255, 255, 0.1) 1px, transparent 1px);
}

body {
  margin: 0;
  overflow: hidden;
}

.card {
  display: flex;
  justify-content: safe center;
  align-items: safe center;
  width: 100px;
  height: 100px;
  background-color: var(--card-bgColor);
  color: var(--card-color);
  border-radius: 7px;
  border: 1.5px solid var(--bg-color);
  font-size: 30px;

  & svg {
    width: 1em;
    height: 1em;
    fill: var(--card-color);
  }

  @media (hover: hover) and (pointer: fine) {
    &:hover,
    &:focus-visible {
      background-color: var(--card-bgColor--focus);
      color: var(--card-color--focus);

      & svg {
        fill: var(--card-color--focus);
      }
    }

    &:focus-visible {
      outline-offset: 4px;
      outline: 1px solid var(--card-bgColor--focus);
    }
  }

  &.draggable {
    cursor: grab;
    /* Allow native touch scroll/zoom. The default start predicate uses a
       long-press to start a drag on touch (and prevents scroll itself during an
       active drag), so `touch-action: none` is unnecessary and would just block
       scrolling. Only set `touch-action: none` on dedicated non-scrolling grips
       (e.g. a drag handle), and start the drag immediately there. */
    touch-action: manipulation;
  }

  &.dragging {
    cursor: grabbing;
    background-color: var(--card-bgColor--drag);
    color: var(--card-color--drag);

    & svg {
      fill: var(--card-color--drag);
    }

    @media (hover: hover) and (pointer: fine) {
      &:focus-visible {
        outline: 1px solid var(--card-bgColor--drag);
      }
    }
  }
}
```

:::

## Draggable - Touch Delay

A draggable element with a 1 second touch delay. On touch devices, you must hold the element for 1 second before dragging starts, allowing normal scrolling. Mouse and pen input start dragging immediately.

<div class="example"><iframe src="/dragdoll/examples/solid/011-draggable-touch-delay/index.html"></iframe><a class="example-link" target="_blank" href="/dragdoll/examples/solid/011-draggable-touch-delay/index.html" title="Open in a new tab"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="currentColor" d="M320 0c-17.7 0-32 14.3-32 32s14.3 32 32 32l82.7 0L201.4 265.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L448 109.3l0 82.7c0 17.7 14.3 32 32 32s32-14.3 32-32l0-160c0-17.7-14.3-32-32-32L320 0zM80 32C35.8 32 0 67.8 0 112L0 432c0 44.2 35.8 80 80 80l320 0c44.2 0 80-35.8 80-80l0-112c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 112c0 8.8-7.2 16-16 16L80 448c-8.8 0-16-7.2-16-16l0-320c0-8.8 7.2-16 16-16l112 0c17.7 0 32-14.3 32-32s-14.3-32-32-32L80 32z"></path></svg></a></div>

::: code-group

```tsx [index.tsx]
/** @jsxImportSource solid-js */
import { createDefaultStartPredicate } from 'dragdoll';
import { useDraggable, useDraggableDrag, usePointerSensor } from 'dragdoll-solid';
import { render } from 'solid-js/web';

function DraggableCard() {
  let element: HTMLDivElement | null = null;
  const [pointerSensor, setPointerSensorRef] = usePointerSensor();

  const draggable = useDraggable([pointerSensor], {
    elements: () => (element ? [element] : []),
    // Customize the touch long-press delay (default 250ms). Start-offset
    // compensation is on by default, so no position modifier is needed.
    startPredicate: createDefaultStartPredicate({ touchStartDelay: 1000 }),
  });
  const drag = useDraggableDrag(draggable);

  const setRefs = (node: HTMLDivElement) => {
    element = node;
    setPointerSensorRef(node);
  };

  return (
    <div ref={setRefs} class={`card draggable ${drag() ? 'dragging' : ''}`} tabIndex={0}>
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
        <path d="M278.6 9.4c-12.5-12.5-32.8-12.5-45.3 0l-64 64c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l9.4-9.4L224 224l-114.7 0 9.4-9.4c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-64 64c-12.5 12.5-12.5 32.8 0 45.3l64 64c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-9.4-9.4L224 288l0 114.7-9.4-9.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l64 64c12.5 12.5 32.8 12.5 45.3 0l64-64c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-9.4 9.4L288 288l114.7 0-9.4 9.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l64-64c12.5-12.5 12.5-32.8 0-45.3l-64-64c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l9.4 9.4L288 224l0-114.7 9.4 9.4c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-64-64z" />
      </svg>
    </div>
  );
}

function App() {
  return <DraggableCard />;
}

const root = document.getElementById('root');
if (!root) {
  throw new Error('Failed to find the root element');
}

render(() => <App />, root);
```

```html [index.html]
<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Draggable - Touch Delay</title>
    <meta
      name="description"
      content="A draggable element with a 1 second touch delay. On touch devices, you must hold the element for 1 second before dragging starts, allowing normal scrolling. Mouse and pen input start dragging immediately."
    />
    <meta
      name="viewport"
      content="user-scalable=no, width=device-width, initial-scale=1, maximum-scale=1"
    />
    <link rel="stylesheet" href="base.css" />
    <link rel="stylesheet" href="index.css" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="index.tsx"></script>
  </body>
</html>
```

```css [index.css]
body {
  width: 100%;
  height: 100%;
}

#root {
  width: 100%;
  height: 100%;
  display: flex;
  justify-content: safe center;
  align-items: safe center;
}

.card.draggable {
  position: relative;
  flex-grow: 0;
  flex-shrink: 0;
  /* Native pan/zoom stays available on touch (via base.css's
     `touch-action: manipulation`) until the long-press starts a drag. */
}
```

```css [base.css]
:root {
  --bg-color: #111;
  --color: rgba(255, 255, 245, 0.86);
  --theme-color: #ff5555;
  --card-color: rgba(0, 0, 0, 0.7);
  --card-bgColor: var(--theme-color);
  --card-color--focus: var(--card-color);
  --card-bgColor--focus: #db55ff;
  --card-color--drag: var(--card-color);
  --card-bgColor--drag: #55ff9c;
}

* {
  box-sizing: border-box;
}

html {
  height: 100%;
  background: var(--bg-color);
  color: var(--color);
  background-size: 40px 40px;
  background-image:
    linear-gradient(to right, rgba(255, 255, 255, 0.1) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255, 255, 255, 0.1) 1px, transparent 1px);
}

body {
  margin: 0;
  overflow: hidden;
}

.card {
  display: flex;
  justify-content: safe center;
  align-items: safe center;
  width: 100px;
  height: 100px;
  background-color: var(--card-bgColor);
  color: var(--card-color);
  border-radius: 7px;
  border: 1.5px solid var(--bg-color);
  font-size: 30px;

  & svg {
    width: 1em;
    height: 1em;
    fill: var(--card-color);
  }

  @media (hover: hover) and (pointer: fine) {
    &:hover,
    &:focus-visible {
      background-color: var(--card-bgColor--focus);
      color: var(--card-color--focus);

      & svg {
        fill: var(--card-color--focus);
      }
    }

    &:focus-visible {
      outline-offset: 4px;
      outline: 1px solid var(--card-bgColor--focus);
    }
  }

  &.draggable {
    cursor: grab;
    /* Allow native touch scroll/zoom. The default start predicate uses a
       long-press to start a drag on touch (and prevents scroll itself during an
       active drag), so `touch-action: none` is unnecessary and would just block
       scrolling. Only set `touch-action: none` on dedicated non-scrolling grips
       (e.g. a drag handle), and start the drag immediately there. */
    touch-action: manipulation;
  }

  &.dragging {
    cursor: grabbing;
    background-color: var(--card-bgColor--drag);
    color: var(--card-color--drag);

    & svg {
      fill: var(--card-color--drag);
    }

    @media (hover: hover) and (pointer: fine) {
      &:focus-visible {
        outline: 1px solid var(--card-bgColor--drag);
      }
    }
  }
}
```

:::

## Draggable - Drag Preview

A drag preview inside a scrollable container with complex CSS transforms. The proxy element inherits ancestor transforms via the core's transform normalization, preserving the exact visual shape during drag. Auto-scroll keeps working across the transformed container.

<div class="example"><iframe src="/dragdoll/examples/solid/012-draggable-drag-preview/index.html"></iframe><a class="example-link" target="_blank" href="/dragdoll/examples/solid/012-draggable-drag-preview/index.html" title="Open in a new tab"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="currentColor" d="M320 0c-17.7 0-32 14.3-32 32s14.3 32 32 32l82.7 0L201.4 265.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L448 109.3l0 82.7c0 17.7 14.3 32 32 32s32-14.3 32-32l0-160c0-17.7-14.3-32-32-32L320 0zM80 32C35.8 32 0 67.8 0 112L0 432c0 44.2 35.8 80 80 80l320 0c44.2 0 80-35.8 80-80l0-112c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 112c0 8.8-7.2 16-16 16L80 448c-8.8 0-16-7.2-16-16l0-320c0-8.8 7.2-16 16-16l112 0c17.7 0 32-14.3 32-32s-14.3-32-32-32L80 32z"></path></svg></a></div>

::: code-group

```tsx [index.tsx]
/** @jsxImportSource solid-js */
import { getLocalOffset } from 'dragdoll';
import {
  DragPreview,
  useDraggable,
  useDraggableAutoScroll,
  useDraggableDrag,
  useKeyboardMotionSensor,
  usePointerSensor,
} from 'dragdoll-solid';
import { For } from 'solid-js';
import { render } from 'solid-js/web';

let zIndex = 0;

function DraggableCard(props: { getScrollContainer: () => HTMLElement | null }) {
  let cardElement: HTMLDivElement | null = null;
  const [pointerSensor, setPointerSensorRef] = usePointerSensor();
  const [keyboardSensor, setKeyboardSensorRef] = useKeyboardMotionSensor();

  const draggable = useDraggableAutoScroll(
    useDraggable([pointerSensor, keyboardSensor], {
      elements: () => (cardElement ? [cardElement] : []),
      dragPreview: true,
      onEnd: (drag: { items: { clientRect: { x: number; y: number } }[] }) => {
        const item = drag.items[0];
        if (!cardElement || !item) return;

        const offset = getLocalOffset(cardElement, item.clientRect.x, item.clientRect.y);
        const translateParts = (getComputedStyle(cardElement).translate || '').split(' ');
        const x = (parseFloat(translateParts[0]) || 0) + offset.x;
        const y = (parseFloat(translateParts[1]) || 0) + offset.y;
        cardElement.style.translate = `${x}px ${y}px`;
        cardElement.style.zIndex = String(++zIndex);
      },
    }),
    {
      targets: () => {
        const el = props.getScrollContainer();
        return el
          ? [{ element: el, axis: 'y' as const, padding: { top: Infinity, bottom: Infinity } }]
          : [];
      },
    },
  );

  const drag = useDraggableDrag(draggable);

  return (
    <>
      <div
        ref={(node) => {
          cardElement = node;
          setPointerSensorRef(node);
          setKeyboardSensorRef(node);
        }}
        class={`card draggable ${drag() ? 'dragging' : ''}`}
        tabIndex={0}
      >
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
          <path d="M278.6 9.4c-12.5-12.5-32.8-12.5-45.3 0l-64 64c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l9.4-9.4L224 224l-114.7 0 9.4-9.4c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-64 64c-12.5 12.5-12.5 32.8 0 45.3l64 64c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-9.4-9.4L224 288l0 114.7-9.4-9.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l64 64c12.5 12.5 32.8 12.5 45.3 0l64-64c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-9.4 9.4L288 288l114.7 0-9.4 9.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l64-64c12.5-12.5 12.5-32.8 0-45.3l-64-64c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l9.4 9.4L288 224l0-114.7 9.4 9.4c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-64-64z" />
        </svg>
      </div>
      <DragPreview draggable={draggable}>
        <div class="preview-content">PREVIEW</div>
      </DragPreview>
    </>
  );
}

const CARDS = [0, 1, 2, 3, 4, 5];

function App() {
  let scrollContainer: HTMLDivElement | null = null;

  return (
    <div class="transform-outer">
      <div ref={(el) => (scrollContainer = el)} class="transform-inner">
        <div class="scroll-content">
          <For each={CARDS}>
            {() => <DraggableCard getScrollContainer={() => scrollContainer} />}
          </For>
        </div>
      </div>
    </div>
  );
}

const root = document.getElementById('root');
if (!root) {
  throw new Error('Failed to find the root element');
}

render(() => <App />, root);
```

```html [index.html]
<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Draggable - Drag Preview</title>
    <meta
      name="description"
      content="A drag preview inside a scrollable container with complex CSS transforms. The proxy element inherits ancestor transforms via the core's transform normalization, preserving the exact visual shape during drag. Auto-scroll keeps working across the transformed container."
    />
    <meta
      name="viewport"
      content="user-scalable=no, width=device-width, initial-scale=1, maximum-scale=1"
    />
    <link rel="stylesheet" href="base.css" />
    <link rel="stylesheet" href="index.css" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="index.tsx"></script>
  </body>
</html>
```

```css [index.css]
.transform-outer {
  position: fixed;
  inset: 0;
  transform: scale(0.85) rotate(-2deg);
  transform-origin: center center;
  overflow: hidden;
}

.transform-inner {
  position: absolute;
  inset: 0;
  transform: skew(-3deg, -3deg);
  overflow-y: auto;
}

.scroll-content {
  position: relative;
  min-height: 250%;
  padding: 20px;
  display: flex;
  flex-flow: column nowrap;
  align-items: center;
  gap: 20px;
}

.card.draggable {
  position: relative;
  flex-shrink: 0;
  transform: scale(1.1) rotate(3deg);
  transform-origin: 50% 50%;

  &.dragging {
    opacity: 0.3;
  }
}

.preview-content {
  display: flex;
  justify-content: center;
  align-items: center;
  width: 100%;
  height: 100%;
  background-color: var(--card-bgColor--drag);
  color: var(--card-color--drag);
  border-radius: 7px;
  border: 1.5px solid var(--bg-color);
  font-size: 14px;
  font-weight: 600;
  font-family: monospace;
}
```

```css [base.css]
:root {
  --bg-color: #111;
  --color: rgba(255, 255, 245, 0.86);
  --theme-color: #ff5555;
  --card-color: rgba(0, 0, 0, 0.7);
  --card-bgColor: var(--theme-color);
  --card-color--focus: var(--card-color);
  --card-bgColor--focus: #db55ff;
  --card-color--drag: var(--card-color);
  --card-bgColor--drag: #55ff9c;
}

* {
  box-sizing: border-box;
}

html {
  height: 100%;
  background: var(--bg-color);
  color: var(--color);
  background-size: 40px 40px;
  background-image:
    linear-gradient(to right, rgba(255, 255, 255, 0.1) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255, 255, 255, 0.1) 1px, transparent 1px);
}

body {
  margin: 0;
  overflow: hidden;
}

.card {
  display: flex;
  justify-content: safe center;
  align-items: safe center;
  width: 100px;
  height: 100px;
  background-color: var(--card-bgColor);
  color: var(--card-color);
  border-radius: 7px;
  border: 1.5px solid var(--bg-color);
  font-size: 30px;

  & svg {
    width: 1em;
    height: 1em;
    fill: var(--card-color);
  }

  @media (hover: hover) and (pointer: fine) {
    &:hover,
    &:focus-visible {
      background-color: var(--card-bgColor--focus);
      color: var(--card-color--focus);

      & svg {
        fill: var(--card-color--focus);
      }
    }

    &:focus-visible {
      outline-offset: 4px;
      outline: 1px solid var(--card-bgColor--focus);
    }
  }

  &.draggable {
    cursor: grab;
    /* Allow native touch scroll/zoom. The default start predicate uses a
       long-press to start a drag on touch (and prevents scroll itself during an
       active drag), so `touch-action: none` is unnecessary and would just block
       scrolling. Only set `touch-action: none` on dedicated non-scrolling grips
       (e.g. a drag handle), and start the drag immediately there. */
    touch-action: manipulation;
  }

  &.dragging {
    cursor: grabbing;
    background-color: var(--card-bgColor--drag);
    color: var(--card-color--drag);

    & svg {
      fill: var(--card-color--drag);
    }

    @media (hover: hover) and (pointer: fine) {
      &:focus-visible {
        outline: 1px solid var(--card-bgColor--drag);
      }
    }
  }
}
```

:::

## Draggable - Multi-Item Drag Preview

One draggable moves three items simultaneously via drag previews. Each item sits inside its own overflow-hidden container with different complex CSS transforms (scale, skew, rotation). The core's transform normalization ensures every proxy matches its original's visual shape after reparenting to document.body.

<div class="example"><iframe src="/dragdoll/examples/solid/013-draggable-multi-drag-preview/index.html"></iframe><a class="example-link" target="_blank" href="/dragdoll/examples/solid/013-draggable-multi-drag-preview/index.html" title="Open in a new tab"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="currentColor" d="M320 0c-17.7 0-32 14.3-32 32s14.3 32 32 32l82.7 0L201.4 265.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L448 109.3l0 82.7c0 17.7 14.3 32 32 32s32-14.3 32-32l0-160c0-17.7-14.3-32-32-32L320 0zM80 32C35.8 32 0 67.8 0 112L0 432c0 44.2 35.8 80 80 80l320 0c44.2 0 80-35.8 80-80l0-112c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 112c0 8.8-7.2 16-16 16L80 448c-8.8 0-16-7.2-16-16l0-320c0-8.8 7.2-16 16-16l112 0c17.7 0 32-14.3 32-32s-14.3-32-32-32L80 32z"></path></svg></a></div>

::: code-group

```tsx [index.tsx]
/** @jsxImportSource solid-js */
import { getLocalOffset } from 'dragdoll';
import {
  DragPreview,
  useDraggable,
  useDraggableDrag,
  useKeyboardMotionSensor,
  usePointerSensor,
} from 'dragdoll-solid';
import { For } from 'solid-js';
import { render } from 'solid-js/web';

const LABELS = ['skew(-8deg)', 'rotate(12deg)', 'skew(5deg) rotate(-6deg)'];
const ITEM_COUNT = 3;

function Card(props: { id: number; elementRefs: (HTMLDivElement | null)[]; isDragging: boolean }) {
  return (
    <div
      ref={(node) => {
        props.elementRefs[props.id] = node;
      }}
      class={`card draggable ${props.isDragging ? 'dragging' : ''}`}
      tabIndex={0}
    >
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
        <path d="M278.6 9.4c-12.5-12.5-32.8-12.5-45.3 0l-64 64c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l9.4-9.4L224 224l-114.7 0 9.4-9.4c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-64 64c-12.5 12.5-12.5 32.8 0 45.3l64 64c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-9.4-9.4L224 288l0 114.7-9.4-9.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l64 64c12.5 12.5 32.8 12.5 45.3 0l64-64c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-9.4 9.4L288 288l114.7 0-9.4 9.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l64-64c12.5-12.5 12.5-32.8 0-45.3l-64-64c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l9.4 9.4L288 224l0-114.7 9.4 9.4c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-64-64z" />
      </svg>
    </div>
  );
}

function App() {
  const cardElementRefs: (HTMLDivElement | null)[] = new Array(ITEM_COUNT).fill(null);
  const containerRefs: (HTMLDivElement | null)[] = new Array(ITEM_COUNT).fill(null);

  const sensorSettings = {
    startPredicate: (e: Event) => {
      if ('button' in e && (e as MouseEvent).button > 0) return false;
      const target = e.target as Element | null;
      if (!target) return false;
      return containerRefs.some((container) => container?.contains(target));
    },
  };

  const keyboardSensorSettings = {
    startPredicate: () => {
      const focused = document.activeElement;
      if (!focused) return null;
      const card = cardElementRefs.find((el) => el?.contains(focused));
      if (!card) return null;
      const { left, top } = card.getBoundingClientRect();
      return { x: left, y: top };
    },
  };

  const [pointerSensor] = usePointerSensor(sensorSettings, window);
  const [keyboardSensor] = useKeyboardMotionSensor(keyboardSensorSettings, null);

  const draggableSettings = {
    dragPreview: true,
    elements: () => cardElementRefs.filter((el): el is HTMLDivElement => !!el),
    onEnd: (drag: { items: { clientRect: { x: number; y: number } }[] }) => {
      const items = drag.items;
      const xTranslations: number[] = [];
      const yTranslations: number[] = [];

      // Compute all the translations first in a single pass. This way we
      // don't cause extra reflows by updating the style of one element at a
      // time.
      for (let i = 0; i < items.length; i++) {
        const cardElement = cardElementRefs[i];
        const item = items[i];
        if (!cardElement || !item) continue;

        // Align the card element to the final viewport position of the drag
        // preview.
        const offset = getLocalOffset(cardElement, item.clientRect.x, item.clientRect.y);
        const translateParts = (getComputedStyle(cardElement).translate || '').split(' ');
        xTranslations[i] = (parseFloat(translateParts[0]) || 0) + offset.x;
        yTranslations[i] = (parseFloat(translateParts[1]) || 0) + offset.y;
      }

      // Apply all the translations in a single pass.
      for (let i = 0; i < items.length; i++) {
        const cardElement = cardElementRefs[i];
        if (!cardElement) continue;
        cardElement.style.translate = `${xTranslations[i]}px ${yTranslations[i]}px`;
      }
    },
  };

  const draggable = useDraggable([pointerSensor, keyboardSensor], draggableSettings);
  const drag = useDraggableDrag(draggable);

  return (
    <>
      <For each={[0, 1, 2]}>
        {(id) => (
          <div ref={(node) => (containerRefs[id] = node)} class="container">
            <div class="container-inner">
              <Card id={id} elementRefs={cardElementRefs} isDragging={!!drag()} />
            </div>
            <div class="container-label">{LABELS[id]}</div>
          </div>
        )}
      </For>
      <DragPreview draggable={draggable}>
        {({ index }) => <div class="preview-content">ITEM {index + 1}</div>}
      </DragPreview>
    </>
  );
}

const root = document.getElementById('root');
if (!root) {
  throw new Error('Failed to find the root element');
}

render(() => <App />, root);
```

```html [index.html]
<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Draggable - Multi-Item Drag Preview</title>
    <meta
      name="description"
      content="One draggable moves three items simultaneously via drag previews. Each item sits inside its own overflow-hidden container with different complex CSS transforms (scale, skew, rotation). The core's transform normalization ensures every proxy matches its original's visual shape after reparenting to document.body."
    />
    <meta
      name="viewport"
      content="user-scalable=no, width=device-width, initial-scale=1, maximum-scale=1"
    />
    <link rel="stylesheet" href="base.css" />
    <link rel="stylesheet" href="index.css" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="index.tsx"></script>
  </body>
</html>
```

```css [index.css]
#root {
  position: relative;
  width: 100%;
  height: 100vh;
  display: flex;
  flex-flow: row nowrap;
  justify-content: center;
  align-items: stretch;
  gap: 10px;
  padding: 10px;
}

.container {
  position: relative;
  flex: 1;
  overflow: hidden;
  border-radius: 10px;
  border: 1.5px solid rgba(255, 255, 255, 0.15);
  background: rgba(255, 255, 255, 0.03);
}

.container-inner {
  position: absolute;
  inset: 0;
  display: flex;
  justify-content: center;
  align-items: center;
}

.container:nth-child(1) .container-inner {
  transform: scale(0.7) skew(-8deg, -8deg);
}

.container:nth-child(2) .container-inner {
  transform: scale(0.6) rotate(12deg);
}

.container:nth-child(3) .container-inner {
  transform: scale(0.8) skew(5deg, 5deg) rotate(-6deg);
}

.card.draggable {
  position: relative;
  flex-shrink: 0;
  transform: scale(1.15);
  transform-origin: 50% 50%;

  &.dragging {
    opacity: 0.3;
  }
}

.container-label {
  position: absolute;
  bottom: 6px;
  left: 0;
  right: 0;
  text-align: center;
  font-size: 10px;
  font-family: monospace;
  color: rgba(255, 255, 255, 0.3);
  pointer-events: none;
}

.preview-content {
  display: flex;
  justify-content: center;
  align-items: center;
  width: 100%;
  height: 100%;
  background-color: var(--card-bgColor--drag);
  color: var(--card-color--drag);
  border-radius: 7px;
  border: 1.5px solid var(--bg-color);
  font-size: 12px;
  font-weight: 600;
  font-family: monospace;
}
```

```css [base.css]
:root {
  --bg-color: #111;
  --color: rgba(255, 255, 245, 0.86);
  --theme-color: #ff5555;
  --card-color: rgba(0, 0, 0, 0.7);
  --card-bgColor: var(--theme-color);
  --card-color--focus: var(--card-color);
  --card-bgColor--focus: #db55ff;
  --card-color--drag: var(--card-color);
  --card-bgColor--drag: #55ff9c;
}

* {
  box-sizing: border-box;
}

html {
  height: 100%;
  background: var(--bg-color);
  color: var(--color);
  background-size: 40px 40px;
  background-image:
    linear-gradient(to right, rgba(255, 255, 255, 0.1) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255, 255, 255, 0.1) 1px, transparent 1px);
}

body {
  margin: 0;
  overflow: hidden;
}

.card {
  display: flex;
  justify-content: safe center;
  align-items: safe center;
  width: 100px;
  height: 100px;
  background-color: var(--card-bgColor);
  color: var(--card-color);
  border-radius: 7px;
  border: 1.5px solid var(--bg-color);
  font-size: 30px;

  & svg {
    width: 1em;
    height: 1em;
    fill: var(--card-color);
  }

  @media (hover: hover) and (pointer: fine) {
    &:hover,
    &:focus-visible {
      background-color: var(--card-bgColor--focus);
      color: var(--card-color--focus);

      & svg {
        fill: var(--card-color--focus);
      }
    }

    &:focus-visible {
      outline-offset: 4px;
      outline: 1px solid var(--card-bgColor--focus);
    }
  }

  &.draggable {
    cursor: grab;
    /* Allow native touch scroll/zoom. The default start predicate uses a
       long-press to start a drag on touch (and prevents scroll itself during an
       active drag), so `touch-action: none` is unnecessary and would just block
       scrolling. Only set `touch-action: none` on dedicated non-scrolling grips
       (e.g. a drag handle), and start the drag immediately there. */
    touch-action: manipulation;
  }

  &.dragging {
    cursor: grabbing;
    background-color: var(--card-bgColor--drag);
    color: var(--card-color--drag);

    & svg {
      fill: var(--card-color--drag);
    }

    @media (hover: hover) and (pointer: fine) {
      &:focus-visible {
        outline: 1px solid var(--card-bgColor--drag);
      }
    }
  }
}
```

:::

## DndObserver - Basic

A basic example of using DndObserver with Draggable and Droppable elements. Here we highlight the dropzone element that overlaps most with the dragged element.

<div class="example"><iframe src="/dragdoll/examples/solid/014-dnd-basic/index.html"></iframe><a class="example-link" target="_blank" href="/dragdoll/examples/solid/014-dnd-basic/index.html" title="Open in a new tab"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="currentColor" d="M320 0c-17.7 0-32 14.3-32 32s14.3 32 32 32l82.7 0L201.4 265.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L448 109.3l0 82.7c0 17.7 14.3 32 32 32s32-14.3 32-32l0-160c0-17.7-14.3-32-32-32L320 0zM80 32C35.8 32 0 67.8 0 112L0 432c0 44.2 35.8 80 80 80l320 0c44.2 0 80-35.8 80-80l0-112c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 112c0 8.8-7.2 16-16 16L80 448c-8.8 0-16-7.2-16-16l0-320c0-8.8 7.2-16 16-16l112 0c17.7 0 32-14.3 32-32s-14.3-32-32-32L80 32z"></path></svg></a></div>

::: code-group

```tsx [index.tsx]
/** @jsxImportSource solid-js */
import {
  createDefaultStartPredicate,
  type KeyboardMotionSensor,
  type PointerSensor,
} from 'dragdoll';
import {
  DndObserverContext,
  useDndObserver,
  useDraggable,
  useDraggableDrag,
  useDroppable,
  useKeyboardMotionSensor,
  usePointerSensor,
} from 'dragdoll-solid';
import { createSignal, For } from 'solid-js';
import { render } from 'solid-js/web';

// Shared mutable counter — Solid components run once so this is stable.
let currentZIndex = 1;

// Shared, stateless default start predicate. Composing it (instead of starting
// immediately) gives touch devices the long-press behavior, which keeps native
// scrolling working and stops the browser from cancelling the drag when it would
// otherwise claim the gesture as a scroll.
const defaultPredicate = createDefaultStartPredicate<PointerSensor | KeyboardMotionSensor>();

function DraggableCard() {
  let element: HTMLDivElement | null = null;
  const [zIndex, setZIndex] = createSignal(1);
  const [pointerSensor, setPointerSensorRef] = usePointerSensor();
  const [keyboardSensor, setKeyboardSensorRef] = useKeyboardMotionSensor();

  // Settings object is created once (Solid components don't re-run).
  const draggable = useDraggable([pointerSensor, keyboardSensor], {
    elements: () => (element ? [element] : []),
    // Don't re-start while already dragging; otherwise defer to the default.
    startPredicate: (data: Parameters<typeof defaultPredicate>[0]) =>
      element?.classList.contains('dragging') ? false : defaultPredicate(data),
    onStart: () => {
      setZIndex(++currentZIndex);
    },
  });

  const drag = useDraggableDrag(draggable);

  return (
    <div
      ref={(node) => {
        element = node;
        setPointerSensorRef(node);
        setKeyboardSensorRef(node);
      }}
      class={`card draggable ${drag() ? 'dragging' : ''}`}
      style={{ 'z-index': zIndex() }}
      tabIndex={0}
    >
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
        <path d="M278.6 9.4c-12.5-12.5-32.8-12.5-45.3 0l-64 64c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l9.4-9.4L224 224l-114.7 0 9.4-9.4c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-64 64c-12.5 12.5-12.5 32.8 0 45.3l64 64c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-9.4-9.4L224 288l0 114.7-9.4-9.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l64 64c12.5 12.5 32.8 12.5 45.3 0l64-64c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-9.4 9.4L288 288l114.7 0-9.4 9.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l64-64c12.5-12.5 12.5-32.8 0-45.3l-64-64c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l9.4 9.4L288 224l0-114.7 9.4 9.4c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-64-64z" />
      </svg>
    </div>
  );
}

function DropZone() {
  // Each DropZone creates its own data object — stable since component runs once.
  const [_droppable, setDroppableRef] = useDroppable({
    data: {
      overIds: new Set<number>(),
      droppedIds: new Set<number>(),
    },
  });

  return <div ref={setDroppableRef} class="droppable" />;
}

const DRAGGABLES = [0, 1, 2, 3];
const DROPPABLES = [0, 1, 2, 3];

function App() {
  const dndObserver = useDndObserver({
    onStart: (data) => {
      const { draggable, targets } = data;
      targets.forEach((droppable) => {
        droppable.data.droppedIds.delete(draggable.id);
        if (droppable.data.droppedIds.size === 0) {
          droppable.element?.classList.remove('draggable-dropped');
        }
      });
    },

    onCollide: (data) => {
      const { draggable, contacts, removedContacts } = data;

      removedContacts.forEach((target) => {
        target.data.overIds.delete(draggable.id);
        if (target.data.overIds.size === 0) {
          target.element?.classList.remove('draggable-over');
        }
      });

      let i = 0;
      for (const droppable of contacts) {
        if (i === 0) {
          droppable.data.overIds.add(draggable.id);
          droppable.element?.classList.add('draggable-over');
        } else {
          droppable.data.overIds.delete(draggable.id);
          if (droppable.data.overIds.size === 0) {
            droppable.element?.classList.remove('draggable-over');
          }
        }
        ++i;
      }
    },

    onEnd: (data) => {
      const { draggable, contacts } = data;
      for (const droppable of contacts) {
        droppable.data.droppedIds.add(draggable.id);
        droppable.element?.classList.add('draggable-dropped');
        droppable.data.overIds.delete(draggable.id);
        if (droppable.data.overIds.size === 0) {
          droppable.element?.classList.remove('draggable-over');
        }
        return;
      }
    },
  });

  return (
    <DndObserverContext.Provider value={dndObserver}>
      <div class="draggables">
        <For each={DRAGGABLES}>{() => <DraggableCard />}</For>
      </div>
      <div class="droppables">
        <For each={DROPPABLES}>{() => <DropZone />}</For>
      </div>
    </DndObserverContext.Provider>
  );
}

const root = document.getElementById('root');
if (!root) {
  throw new Error('Failed to find the root element');
}

render(() => <App />, root);
```

```html [index.html]
<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>DndObserver - Basic</title>
    <meta
      name="description"
      content="A basic example of using DndObserver with Draggable and Droppable elements. Here we highlight the dropzone element that overlaps most with the dragged element."
    />
    <meta
      name="viewport"
      content="user-scalable=no, width=device-width, initial-scale=1, maximum-scale=1"
    />
    <link rel="stylesheet" href="base.css" />
    <link rel="stylesheet" href="index.css" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="index.tsx"></script>
  </body>
</html>
```

```css [index.css]
body {
  width: 100%;
  height: 100%;
}

#root {
  flex-flow: column nowrap;
  align-items: normal;
  justify-content: safe center;
  gap: 10px;
  width: 100%;
  height: 100%;
  padding: 10px;
  display: flex;
}

.draggables,
.droppables {
  width: 100%;
  display: flex;
  flex-flow: row nowrap;
  justify-content: safe center;
  align-items: safe center;
  align-content: safe center;
  gap: 10px;
}

.card.draggable {
  position: relative;
  flex-grow: 0;
  flex-shrink: 0;
}

.droppable {
  width: 100px;
  height: 100px;
  background-color: var(--bg-color);
  border-radius: 7px;
  border: 1.5px solid var(--theme-color);
  transition:
    border-color 0.2s ease-out,
    box-shadow 0.2s ease-out;
  box-shadow:
    0 0 0 2px transparent,
    0 0 0 3.5px transparent;

  &.draggable-dropped {
    border-color: var(--card-bgColor--drag);
    box-shadow:
      0 0 0 2px transparent,
      0 0 0 3.5px transparent;
  }

  &.draggable-over {
    border-color: var(--card-bgColor--focus);
    box-shadow:
      0 0 0 2px var(--bg-color),
      0 0 0 3.5px var(--card-bgColor--focus);
  }
}

@media (width < 430px) {
  .card.draggable,
  .droppable {
    width: calc((100% - 50px) / 4);
    aspect-ratio: 1 / 1;
    height: auto;
  }
}
```

```css [base.css]
:root {
  --bg-color: #111;
  --color: rgba(255, 255, 245, 0.86);
  --theme-color: #ff5555;
  --card-color: rgba(0, 0, 0, 0.7);
  --card-bgColor: var(--theme-color);
  --card-color--focus: var(--card-color);
  --card-bgColor--focus: #db55ff;
  --card-color--drag: var(--card-color);
  --card-bgColor--drag: #55ff9c;
}

* {
  box-sizing: border-box;
}

html {
  height: 100%;
  background: var(--bg-color);
  color: var(--color);
  background-size: 40px 40px;
  background-image:
    linear-gradient(to right, rgba(255, 255, 255, 0.1) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255, 255, 255, 0.1) 1px, transparent 1px);
}

body {
  margin: 0;
  overflow: hidden;
}

.card {
  display: flex;
  justify-content: safe center;
  align-items: safe center;
  width: 100px;
  height: 100px;
  background-color: var(--card-bgColor);
  color: var(--card-color);
  border-radius: 7px;
  border: 1.5px solid var(--bg-color);
  font-size: 30px;

  & svg {
    width: 1em;
    height: 1em;
    fill: var(--card-color);
  }

  @media (hover: hover) and (pointer: fine) {
    &:hover,
    &:focus-visible {
      background-color: var(--card-bgColor--focus);
      color: var(--card-color--focus);

      & svg {
        fill: var(--card-color--focus);
      }
    }

    &:focus-visible {
      outline-offset: 4px;
      outline: 1px solid var(--card-bgColor--focus);
    }
  }

  &.draggable {
    cursor: grab;
    /* Allow native touch scroll/zoom. The default start predicate uses a
       long-press to start a drag on touch (and prevents scroll itself during an
       active drag), so `touch-action: none` is unnecessary and would just block
       scrolling. Only set `touch-action: none` on dedicated non-scrolling grips
       (e.g. a drag handle), and start the drag immediately there. */
    touch-action: manipulation;
  }

  &.dragging {
    cursor: grabbing;
    background-color: var(--card-bgColor--drag);
    color: var(--card-color--drag);

    & svg {
      fill: var(--card-color--drag);
    }

    @media (hover: hover) and (pointer: fine) {
      &:focus-visible {
        outline: 1px solid var(--card-bgColor--drag);
      }
    }
  }
}
```

:::

## DndObserver - Advanced Collision Detector

Advanced collision detection with scrollable droppable lists. Here we can see how the advanced collision detector respects the visibility of the droppables. Only the visible parts of the droppables (as seen from the perspective of the draggable) are considered for collisions.

<div class="example"><iframe src="/dragdoll/examples/solid/015-dnd-advanced-collision-detector/index.html"></iframe><a class="example-link" target="_blank" href="/dragdoll/examples/solid/015-dnd-advanced-collision-detector/index.html" title="Open in a new tab"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="currentColor" d="M320 0c-17.7 0-32 14.3-32 32s14.3 32 32 32l82.7 0L201.4 265.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L448 109.3l0 82.7c0 17.7 14.3 32 32 32s32-14.3 32-32l0-160c0-17.7-14.3-32-32-32L320 0zM80 32C35.8 32 0 67.8 0 112L0 432c0 44.2 35.8 80 80 80l320 0c44.2 0 80-35.8 80-80l0-112c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 112c0 8.8-7.2 16-16 16L80 448c-8.8 0-16-7.2-16-16l0-320c0-8.8 7.2-16 16-16l112 0c17.7 0 32-14.3 32-32s-14.3-32-32-32L80 32z"></path></svg></a></div>

::: code-group

```tsx [index.tsx]
/** @jsxImportSource solid-js */
import {
  AdvancedCollisionData,
  AdvancedCollisionDetector,
  AnyDraggable,
  createDefaultStartPredicate,
  DndObserver,
  Droppable,
  type KeyboardMotionSensor,
  type PointerSensor,
} from 'dragdoll';
import {
  DndObserverContext,
  useDndObserver,
  useDraggable,
  useDraggableAutoScroll,
  useDraggableDrag,
  useDroppable,
  useKeyboardMotionSensor,
  usePointerSensor,
} from 'dragdoll-solid';
import { createSignal, For, JSX, Show } from 'solid-js';
import { render } from 'solid-js/web';

// Shared, stateless default start predicate. Composing it (instead of starting
// immediately) gives touch devices the long-press behavior, which keeps native
// scrolling (the lists scroll!) working and stops the browser from cancelling
// the drag when it would otherwise claim the gesture as a scroll.
const defaultPredicate = createDefaultStartPredicate<PointerSensor | KeyboardMotionSensor>();

type ListId = 'left' | 'right';

function getContainerInfo(container: HTMLElement): { listId: ListId; index: number } {
  return {
    listId: (container.getAttribute('data-list-id') || 'left') as ListId,
    index: parseInt(container.getAttribute('data-index') || '0', 10),
  };
}

const dragContainer = document.getElementById('drag-container') as HTMLElement;

function createDragPreviewElement(element: HTMLElement, draggableId: string): HTMLElement {
  const rect = element.getBoundingClientRect();
  const clone = element.cloneNode(true) as HTMLElement;
  clone.style.position = 'fixed';
  clone.style.width = `${rect.width}px`;
  clone.style.height = `${rect.height}px`;
  clone.style.left = `${rect.left}px`;
  clone.style.top = `${rect.top}px`;
  clone.style.transform = '';
  clone.classList.add('drag-preview', 'dragging');
  clone.setAttribute('aria-hidden', 'true');
  clone.setAttribute('data-id', draggableId);
  clone.tabIndex = -1;
  dragContainer.appendChild(clone);
  return clone;
}

function cleanupDrag(
  previewElement: HTMLElement | null,
  originalElement: HTMLElement | null,
  draggableId: string,
  bestMatch: Droppable | null,
  setHiddenIds: (fn: (prev: Set<string>) => Set<string>) => void,
  bestMatchMap: Map<AnyDraggable, Droppable>,
  draggable: AnyDraggable,
  includeAnimate = false,
) {
  try {
    previewElement?.remove();
  } catch {
    // Ignore removal errors
  }
  if (originalElement) {
    originalElement.classList.remove('dragging', 'hidden');
    if (includeAnimate) {
      originalElement.classList.remove('animate');
    }
  }
  setHiddenIds((prev) => {
    if (!prev.has(draggableId)) return prev;
    const next = new Set(prev);
    next.delete(draggableId);
    return next;
  });
  bestMatch?.element?.removeAttribute('data-draggable-over');
  bestMatchMap.delete(draggable);
}

function findBestMatch(contacts: ReadonlySet<Droppable>, draggableId: string): Droppable | null {
  for (const droppable of contacts) {
    const containedId = droppable.element?.getAttribute('data-draggable-contained') || '';
    if (containedId && containedId !== draggableId) continue;
    const overId = droppable.element?.getAttribute('data-draggable-over') || '';
    if (overId && overId !== draggableId) continue;
    return droppable;
  }
  return null;
}

function getTargetPosition(container: HTMLElement) {
  const rect = container.getBoundingClientRect();
  const style = getComputedStyle(container);
  const borderLeft = parseFloat(style.borderLeftWidth || '0') || 0;
  const borderTop = parseFloat(style.borderTopWidth || '0') || 0;
  return {
    left: rect.left + borderLeft + 10,
    top: rect.top + borderTop + 10,
  };
}

const collisionDetector = (ctx: DndObserver<AdvancedCollisionData>) =>
  new AdvancedCollisionDetector(ctx);

const ANIMATION_EPSILON = 0.5;

function DraggableCard(props: {
  draggableId: string;
  scrollContainers: HTMLElement[];
  onDragStart: (draggableId: string) => void;
  isHidden: boolean;
  elementMap: Map<string, HTMLDivElement>;
}) {
  let element: HTMLDivElement | null = null;
  const [pointerSensor, setPointerSensorRef] = usePointerSensor();
  const [keyboardSensor, setKeyboardSensorRef] = useKeyboardMotionSensor();

  const draggable = useDraggableAutoScroll(
    useDraggable([pointerSensor, keyboardSensor], {
      elements: () => {
        if (!element) return [];
        return [createDragPreviewElement(element, props.draggableId)];
      },
      frozenStyles: (): ('width' | 'height')[] => ['width', 'height'],
      // Don't start while the drop animation is playing; otherwise defer to the
      // default (touch long-press keeps the lists scrollable, mouse threshold).
      startPredicate: (data: Parameters<typeof defaultPredicate>[0]) =>
        element?.classList.contains('animate') ? false : defaultPredicate(data),
      onStart: () => {
        element?.classList.add('dragging', 'hidden');
        props.onDragStart(props.draggableId);
      },
    }),
    {
      targets: () =>
        props.scrollContainers.map((sc) => ({
          element: sc,
          axis: 'y' as const,
          padding: { top: 0, bottom: 0 },
        })),
    },
  );

  useDraggableDrag(draggable);

  return (
    <div
      ref={(node) => {
        element = node;
        props.elementMap.set(props.draggableId, node);
        setPointerSensorRef(node);
        setKeyboardSensorRef(node);
      }}
      class={`card draggable ${props.isHidden ? 'hidden' : ''}`}
      tabIndex={0}
      data-id={props.draggableId}
    >
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
        <path d="M278.6 9.4c-12.5-12.5-32.8-12.5-45.3 0l-64 64c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l9.4-9.4L224 224l-114.7 0 9.4-9.4c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-64 64c-12.5 12.5-12.5 32.8 0 45.3l64 64c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-9.4-9.4L224 288l0 114.7-9.4-9.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l64 64c12.5 12.5 32.8 12.5 45.3 0l64-64c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-9.4 9.4L288 288l114.7 0-9.4 9.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l64-64c12.5-12.5 12.5-32.8 0-45.3l-64-64c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l9.4 9.4L288 224l0-114.7 9.4 9.4c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-64-64z" />
      </svg>
    </div>
  );
}

function DroppableZone(props: {
  containedDraggableId?: string;
  listId: ListId;
  index: number;
  children?: JSX.Element;
}) {
  const [_droppable, setDroppableRef] = useDroppable({ data: {} });

  return (
    <div
      ref={setDroppableRef}
      class="droppable"
      data-list-id={props.listId}
      data-index={props.index}
      {...(props.containedDraggableId
        ? { 'data-draggable-contained': props.containedDraggableId }
        : {})}
    >
      {props.children}
    </div>
  );
}

function ScrollList(props: {
  listId: ListId;
  slots: Array<string | null>;
  hiddenIds: Set<string>;
  onDragStart: (draggableId: string) => void;
  scrollContainers: HTMLElement[];
  elementMap: Map<string, HTMLDivElement>;
}) {
  return (
    <div
      ref={(node) => {
        if (node && !props.scrollContainers.includes(node)) {
          props.scrollContainers.push(node);
        }
      }}
      class="scroll-list"
      data-list-id={props.listId}
    >
      <For each={props.slots}>
        {(slotDraggableId, i) => (
          <DroppableZone
            listId={props.listId}
            index={i()}
            containedDraggableId={slotDraggableId || undefined}
          >
            <Show when={slotDraggableId}>
              {(id) => (
                <DraggableCard
                  draggableId={id()}
                  scrollContainers={props.scrollContainers}
                  onDragStart={props.onDragStart}
                  isHidden={props.hiddenIds.has(id())}
                  elementMap={props.elementMap}
                />
              )}
            </Show>
          </DroppableZone>
        )}
      </For>
    </div>
  );
}

function App() {
  // Stable mutable refs — Solid components run once.
  const scrollContainers: HTMLElement[] = [];
  const bestMatchMap = new Map<AnyDraggable, Droppable>();
  // O(1) lookup for original elements by draggable id.
  const elementMap = new Map<string, HTMLDivElement>();

  const [leftSlots, setLeftSlots] = createSignal<Array<string | null>>(
    Array.from({ length: 16 }, (_, i) => (i === 0 ? '1' : null)),
  );
  const [rightSlots, setRightSlots] = createSignal<Array<string | null>>(
    Array.from({ length: 16 }, (_, i) => (i === 0 ? '2' : null)),
  );
  const [hiddenIds, setHiddenIds] = createSignal<Set<string>>(new Set());

  const onDragStart = (id: string) => {
    setHiddenIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  const updateSlot = (listId: ListId, index: number, value: string | null) => {
    const setter = listId === 'left' ? setLeftSlots : setRightSlots;
    setter((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  };

  const moveDraggable = (
    id: string,
    fromList: ListId,
    fromIndex: number,
    toList: ListId,
    toIndex: number,
  ) => {
    if (fromList === toList && fromIndex === toIndex) return;
    updateSlot(fromList, fromIndex, null);
    updateSlot(toList, toIndex, id);
  };

  const dndObserver = useDndObserver<AdvancedCollisionData>({
    collisionDetector,
    onCollide: ({ draggable, contacts }) => {
      const previewElement = draggable.drag?.items[0].element as HTMLElement | null;
      if (!previewElement) return;

      const draggableId = previewElement.getAttribute('data-id') || '';
      if (!draggableId) return;

      const nextBestMatch = findBestMatch(contacts, draggableId);
      const currentBestMatch = bestMatchMap.get(draggable);

      if (nextBestMatch && nextBestMatch !== currentBestMatch) {
        currentBestMatch?.element?.removeAttribute('data-draggable-over');
        nextBestMatch?.element?.setAttribute('data-draggable-over', draggableId);
        bestMatchMap.set(draggable, nextBestMatch);
      }
    },
    onEnd: ({ draggable, canceled }) => {
      const previewElement = draggable.drag?.items[0].element as HTMLElement | null;
      if (!previewElement) return;

      const draggableId = previewElement.getAttribute('data-id') || '';
      if (!draggableId) return;

      const bestMatch = bestMatchMap.get(draggable) || null;
      const originalElement = elementMap.get(draggableId) || null;
      const originalContainer = originalElement?.parentElement as HTMLElement | null;
      const targetContainer =
        !canceled && bestMatch ? (bestMatch.element as HTMLElement) : originalContainer;

      if (!originalContainer || !targetContainer) {
        cleanupDrag(
          previewElement,
          originalElement,
          draggableId,
          bestMatch,
          setHiddenIds,
          bestMatchMap,
          draggable,
        );
        return;
      }

      // Compute animation values BEFORE updating Solid state.
      // Solid re-renders synchronously, so the DOM changes
      // immediately when we call moveDraggable(). We need the
      // current positions before that happens.
      const from = getContainerInfo(originalContainer);
      const to = getContainerInfo(targetContainer);
      const baseLeft = parseFloat(previewElement.style.left || '0');
      const baseTop = parseFloat(previewElement.style.top || '0');
      const targetPos = getTargetPosition(targetContainer);
      const currentPos = previewElement.getBoundingClientRect();
      const deltaX = targetPos.left - currentPos.left;
      const deltaY = targetPos.top - currentPos.top;

      // Now update Solid state (triggers synchronous re-render).
      moveDraggable(draggableId, from.listId, from.index, to.listId, to.index);

      if (Math.abs(deltaX) < ANIMATION_EPSILON && Math.abs(deltaY) < ANIMATION_EPSILON) {
        cleanupDrag(
          previewElement,
          originalElement,
          draggableId,
          bestMatch,
          setHiddenIds,
          bestMatchMap,
          draggable,
        );
        return;
      }

      const finalTranslateX = targetPos.left - baseLeft;
      const finalTranslateY = targetPos.top - baseTop;
      previewElement.classList.add('animating');
      previewElement.clientHeight;
      previewElement.style.transform = `translate(${finalTranslateX}px, ${finalTranslateY}px)`;

      const onTransitionEnd = (e: TransitionEvent) => {
        if (e.target === previewElement && e.propertyName === 'transform') {
          cleanupDrag(
            previewElement,
            originalElement,
            draggableId,
            bestMatch,
            setHiddenIds,
            bestMatchMap,
            draggable,
            true,
          );
          document.body.removeEventListener('transitionend', onTransitionEnd);
        }
      };
      document.body.addEventListener('transitionend', onTransitionEnd);
    },
  });

  return (
    <DndObserverContext.Provider value={dndObserver}>
      <div class="container">
        <ScrollList
          listId="left"
          slots={leftSlots()}
          hiddenIds={hiddenIds()}
          onDragStart={onDragStart}
          scrollContainers={scrollContainers}
          elementMap={elementMap}
        />
        <ScrollList
          listId="right"
          slots={rightSlots()}
          hiddenIds={hiddenIds()}
          onDragStart={onDragStart}
          scrollContainers={scrollContainers}
          elementMap={elementMap}
        />
      </div>
    </DndObserverContext.Provider>
  );
}

const root = document.getElementById('root');
if (!root) {
  throw new Error('Failed to find the root element');
}

render(() => <App />, root);
```

```html [index.html]
<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>DndObserver - Advanced Collision Detector</title>
    <meta
      name="description"
      content="Advanced collision detection with scrollable droppable lists. Here we can see how the advanced collision detector respects the visibility of the droppables. Only the visible parts of the droppables (as seen from the perspective of the draggable) are considered for collisions."
    />
    <meta
      name="viewport"
      content="user-scalable=no, width=device-width, initial-scale=1, maximum-scale=1"
    />
    <link rel="stylesheet" href="base.css" />
    <link rel="stylesheet" href="index.css" />
  </head>
  <body>
    <div id="root"></div>
    <div id="drag-container"></div>
    <script type="module" src="index.tsx"></script>
  </body>
</html>
```

```css [index.css]
body {
  width: 100%;
  height: 100%;
}

#drag-container {
  position: fixed;
  inset: 0;
  pointer-events: none;
  contain: layout;
  z-index: 9999;
}

#root {
  display: flex;
  align-items: safe center;
  justify-content: safe center;
  width: 100%;
  height: 100%;
}

.container {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: safe center;
  justify-content: safe center;
  flex-direction: row;
  gap: 20px;
  padding: 20px;
}

.scroll-list {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  justify-content: safe center;
  gap: 20px;
  padding: 20px;
  display: grid;
  position: relative;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 7px;
  width: 260px;
  height: min(520px, 100%);
  overflow: hidden scroll;
}

.droppable {
  position: relative;
  width: 100%;
  min-width: 0;
  aspect-ratio: 1 / 1;
  background-color: var(--bg-color);
  border-radius: 17px;
  border: 1.5px solid var(--theme-color);
  transition:
    border-color 0.2s ease-out,
    box-shadow 0.2s ease-out;
  box-shadow:
    0 0 0 2px transparent,
    0 0 0 3.5px transparent;

  &[data-draggable-over] {
    border-color: var(--card-bgColor--focus);
    box-shadow:
      0 0 0 2px var(--bg-color),
      0 0 0 3.5px var(--card-bgColor--focus);
  }
}

.card.draggable {
  position: absolute;
  top: 10px;
  left: 10px;
  width: calc(100% - 20px);
  height: calc(100% - 20px);
  z-index: 100;

  &.animate {
    transition: transform 0.3s cubic-bezier(0.33, 0.975, 0, 1.65);
  }
}

.card.draggable.hidden {
  visibility: hidden;
}

.drag-preview {
  z-index: 1000;
  pointer-events: none;

  &.animating {
    transition: transform 0.3s cubic-bezier(0.33, 0.975, 0, 1.65);
  }
}

@media (width < 600px) {
  .scroll-list {
    grid-template-columns: repeat(1, minmax(0, 1fr));
    justify-content: safe center;
  }
}
```

```css [base.css]
:root {
  --bg-color: #111;
  --color: rgba(255, 255, 245, 0.86);
  --theme-color: #ff5555;
  --card-color: rgba(0, 0, 0, 0.7);
  --card-bgColor: var(--theme-color);
  --card-color--focus: var(--card-color);
  --card-bgColor--focus: #db55ff;
  --card-color--drag: var(--card-color);
  --card-bgColor--drag: #55ff9c;
}

* {
  box-sizing: border-box;
}

html {
  height: 100%;
  background: var(--bg-color);
  color: var(--color);
  background-size: 40px 40px;
  background-image:
    linear-gradient(to right, rgba(255, 255, 255, 0.1) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255, 255, 255, 0.1) 1px, transparent 1px);
}

body {
  margin: 0;
  overflow: hidden;
}

.card {
  display: flex;
  justify-content: safe center;
  align-items: safe center;
  width: 100px;
  height: 100px;
  background-color: var(--card-bgColor);
  color: var(--card-color);
  border-radius: 7px;
  border: 1.5px solid var(--bg-color);
  font-size: 30px;

  & svg {
    width: 1em;
    height: 1em;
    fill: var(--card-color);
  }

  @media (hover: hover) and (pointer: fine) {
    &:hover,
    &:focus-visible {
      background-color: var(--card-bgColor--focus);
      color: var(--card-color--focus);

      & svg {
        fill: var(--card-color--focus);
      }
    }

    &:focus-visible {
      outline-offset: 4px;
      outline: 1px solid var(--card-bgColor--focus);
    }
  }

  &.draggable {
    cursor: grab;
    /* Allow native touch scroll/zoom. The default start predicate uses a
       long-press to start a drag on touch (and prevents scroll itself during an
       active drag), so `touch-action: none` is unnecessary and would just block
       scrolling. Only set `touch-action: none` on dedicated non-scrolling grips
       (e.g. a drag handle), and start the drag immediately there. */
    touch-action: manipulation;
  }

  &.dragging {
    cursor: grabbing;
    background-color: var(--card-bgColor--drag);
    color: var(--card-color--drag);

    & svg {
      fill: var(--card-color--drag);
    }

    @media (hover: hover) and (pointer: fine) {
      &:focus-visible {
        outline: 1px solid var(--card-bgColor--drag);
      }
    }
  }
}
```

:::

## Sortable List - Accessible

A sortable list with two interaction modes. (1) Pointer drag: drag items via mouse or touch -- a DragPreview proxy follows the pointer while the original stays in-flow as a translucent placeholder; DndObserver detects collisions to trigger reorder. (2) Keyboard reorder: focus an item and press Shift+Space or Shift+Enter to pick up, arrow keys to move, Space/Enter to drop, Escape to cancel. During either interaction, items are repositioned visually with CSS transforms while the DOM order stays fixed. The final DOM reorder only happens on drop. A live region announces every position change for screen readers.

<div class="example"><iframe src="/dragdoll/examples/solid/016-sortable-accessible/index.html"></iframe><a class="example-link" target="_blank" href="/dragdoll/examples/solid/016-sortable-accessible/index.html" title="Open in a new tab"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="currentColor" d="M320 0c-17.7 0-32 14.3-32 32s14.3 32 32 32l82.7 0L201.4 265.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L448 109.3l0 82.7c0 17.7 14.3 32 32 32s32-14.3 32-32l0-160c0-17.7-14.3-32-32-32L320 0zM80 32C35.8 32 0 67.8 0 112L0 432c0 44.2 35.8 80 80 80l320 0c44.2 0 80-35.8 80-80l0-112c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 112c0 8.8-7.2 16-16 16L80 448c-8.8 0-16-7.2-16-16l0-320c0-8.8 7.2-16 16-16l112 0c17.7 0 32-14.3 32-32s-14.3-32-32-32L80 32z"></path></svg></a></div>

::: code-group

```tsx [index.tsx]
/** @jsxImportSource solid-js */

// Sortable list with pointer drag and keyboard reorder.
//
// Pointer: drag items via mouse/touch. A DragPreview proxy
// follows the pointer while the original stays in-flow as a
// placeholder. DndObserver handles collision-based reorder.
//
// Keyboard: Shift+Space/Enter to pick up, arrows to move,
// Space/Enter to drop, Escape to cancel.
//
// Items are visually repositioned with CSS transforms during
// drag. DOM order only changes on drop.

import {
  AdvancedCollisionData,
  AdvancedCollisionDetector,
  createDefaultStartPredicate,
  DndObserver,
  DraggableModifier,
  Droppable,
  PointerSensor,
  startOffsetModifier,
} from 'dragdoll';
import {
  DndObserverContext,
  DragPreview,
  useDndObserver,
  useDraggable,
  useDraggableAutoScroll,
  useDroppable,
  usePointerSensor,
} from 'dragdoll-solid';
import { createEffect, createSignal, For, onCleanup } from 'solid-js';
import { render } from 'solid-js/web';

// ---------
// Constants
// ---------

const ITEM_COUNT = 100;

// Shared, stateless default start predicate reused by every item's sensor.
const pointerStartPredicate = createDefaultStartPredicate<PointerSensor>();
const SWAP_ANIM_DURATION = 150;
const DROP_ANIM_DURATION = 150;
const CANCEL_ANIM_DURATION = 200;
const SWAP_OVERLAP_THRESHOLD = 51;
const DRAG_PREVIEW_EXIT_TIMEOUT = CANCEL_ANIM_DURATION + 50;

// -----
// Types
// -----

interface ItemData {
  id: string;
  label: string;
  domIndex: number;
}

interface PointerDragState {
  itemId: string;
  originalIndex: number;
  cancelled: boolean;
}

interface A11yDragState {
  itemId: string;
  originalIndex: number;
  currentIndex: number;
}

// ---------
// Utilities
// ---------

const detector = (ctx: DndObserver<AdvancedCollisionData>) => new AdvancedCollisionDetector(ctx);

// ---
// App
// ---

function App() {
  // ---------
  // DOM refs
  // ---------

  let listEl: HTMLUListElement | null = null;
  let liveRegion: HTMLDivElement | null = null;
  const dragContainer = document.getElementById('drag-container') as HTMLElement;
  const itemElements = new Map<string, HTMLLIElement>();
  const itemsByElement = new Map<HTMLLIElement, ItemData>();

  // -----
  // State
  // -----

  const [items, setItems] = createSignal<ItemData[]>(
    Array.from({ length: ITEM_COUNT }, (_, i) => ({
      id: `item-${i}`,
      label: `Item ${i + 1}`,
      domIndex: i,
    })),
  );

  let itemHeight = 0;
  let itemStride = 0;
  let listOffsetTop = 0;
  let virtualOrder: number[] | null = null;
  let virtualIndexOf: number[] | null = null;
  let cachedListRect: DOMRect | null = null;
  let lastSwapFromIdx = -1;

  const [pointerDrag, setPointerDrag] = createSignal<PointerDragState | null>(null);
  const [a11yDrag, setA11yDrag] = createSignal<A11yDragState | null>(null);
  const [draggingId, setDraggingId] = createSignal<string | null>(null);

  // -----------
  // Measurement
  // -----------

  function measure() {
    const its = items();
    if (its.length < 2) return;
    const el0 = itemElements.get(its[0].id);
    const el1 = itemElements.get(its[1].id);
    if (!el0 || !el1 || !listEl) return;
    const r0 = el0.getBoundingClientRect();
    const r1 = el1.getBoundingClientRect();
    itemHeight = r0.height;
    itemStride = r1.top - r0.top;
    listOffsetTop = r0.top - listEl.getBoundingClientRect().top;
  }

  function invalidateCache() {
    cachedListRect = null;
  }

  function getListRect(): DOMRect {
    return (cachedListRect ??= listEl!.getBoundingClientRect());
  }

  // --------------
  // Virtual layout
  // --------------

  function initVirtual() {
    measure();
    const its = items();
    virtualOrder = its.map((_, i) => i);
    virtualIndexOf = its.map((_, i) => i);
  }

  function vIdx(domIndex: number): number {
    return virtualIndexOf ? virtualIndexOf[domIndex] : domIndex;
  }

  function vSwap(from: number, to: number, animate = true) {
    if (!virtualOrder || !virtualIndexOf || from === to) return;

    const lo = Math.min(from, to);
    const hi = Math.max(from, to);

    const [moved] = virtualOrder.splice(from, 1);
    virtualOrder.splice(to, 0, moved);

    for (let i = lo; i <= hi; i++) {
      virtualIndexOf[virtualOrder[i]] = i;
    }

    const its = items();
    for (let i = lo; i <= hi; i++) {
      const di = virtualOrder[i];
      const el = itemElements.get(its[di].id);
      if (!el) continue;

      const newY = (i - di) * itemStride;
      const prev = parseFloat(el.style.transform?.match(/translateY\((.+?)px\)/)?.[1] || '0');
      if (prev === newY) continue;

      el.style.transform = newY === 0 ? '' : `translateY(${newY}px)`;

      if (animate) {
        const a = el.getAnimations();
        for (let j = 0; j < a.length; j++) a[j].cancel();
        el.animate(
          [
            { transform: `translateY(${prev}px)` },
            {
              transform: newY === 0 ? 'translateY(0px)' : `translateY(${newY}px)`,
            },
          ],
          { duration: SWAP_ANIM_DURATION, easing: 'ease' },
        );
      }
    }
  }

  function commitOrder() {
    if (!virtualOrder) return;

    const its = items();
    const next = virtualOrder.map((di) => ({
      ...its[di],
      domIndex: 0,
    }));
    for (let i = 0; i < next.length; i++) {
      next[i].domIndex = i;
    }

    virtualOrder = null;
    virtualIndexOf = null;
    clearTransforms();
    setItems(next);

    // Rebuild the element→item map after reorder.
    itemsByElement.clear();
    for (const it of next) {
      const el = itemElements.get(it.id);
      if (el) itemsByElement.set(el, it);
    }
  }

  function clearTransforms() {
    for (const el of itemElements.values()) {
      const a = el.getAnimations();
      for (let i = 0; i < a.length; i++) a[i].cancel();
      el.style.transform = '';
    }
  }

  function animToZero(dur: number) {
    for (const el of itemElements.values()) {
      const t = el.style.transform;
      if (!t || t === 'translateY(0px)') continue;
      const a = el.getAnimations();
      for (let i = 0; i < a.length; i++) a[i].cancel();
      el.style.transform = '';
      el.animate([{ transform: t }, { transform: 'translateY(0px)' }], {
        duration: dur,
        easing: 'ease',
      });
    }
  }

  function announce(msg: string) {
    if (liveRegion) liveRegion.textContent = msg;
  }

  // Measure after first render.
  createEffect(() => {
    items();
    measure();
    clearTransforms();
  });

  // -----------
  // DndObserver
  // -----------

  const observer = useDndObserver<AdvancedCollisionData>({
    collisionDetector: detector,
    onCollide: ({ collisions }) => {
      const d = pointerDrag();
      if (!d || !virtualOrder || !virtualIndexOf) return;

      const obs = obsRef;
      const its = items();
      const draggedItem = its.find((it) => it.id === d.itemId);
      if (!draggedItem) return;

      for (const c of collisions) {
        if (c.intersectionScore < SWAP_OVERLAP_THRESHOLD) break;

        const drop = obs?.droppables.get(c.droppableId);
        if (!drop) continue;

        const tid = (drop as Droppable).data.itemId as string;
        if (tid === d.itemId) continue;

        const target = its.find((it) => it.id === tid);
        if (!target) continue;

        const cur = vIdx(draggedItem.domIndex);
        const tgt = vIdx(target.domIndex);
        if (cur === tgt || tgt === lastSwapFromIdx) continue;

        lastSwapFromIdx = cur;
        vSwap(cur, tgt);
        invalidateCache();
        obs?.updateDroppableClientRects();
        break;
      }
    },
  });

  let obsRef: DndObserver<AdvancedCollisionData> | null = null;
  createEffect(() => {
    obsRef = observer();
  });

  // Track drag start/end for placeholder styling.
  createEffect(() => {
    const obs = observer();
    if (!obs) return;
    const sId = obs.on('start', () => {
      const d = pointerDrag();
      if (d) setDraggingId(d.itemId);
    });
    const eId = obs.on('end', () => setDraggingId(null));
    onCleanup(() => {
      obs.off('start', sId);
      obs.off('end', eId);
    });
  });

  // ----------------
  // Keyboard reorder
  // ----------------

  function a11yStart(itemId: string) {
    const its = items();
    const item = its.find((it) => it.id === itemId);
    if (!item) return;

    initVirtual();

    setA11yDrag({
      itemId,
      originalIndex: item.domIndex,
      currentIndex: item.domIndex,
    });

    const el = itemElements.get(itemId);
    if (el) el.scrollIntoView({ block: 'nearest' });

    announce(
      `Picked up ${item.label}. Position ` +
        `${item.domIndex + 1} of ${its.length}. ` +
        `Use arrow keys to move, Space or Enter ` +
        `to drop, Escape to cancel.`,
    );
  }

  function a11yMove(dir: -1 | 1) {
    const d = a11yDrag();
    if (!d || !virtualOrder) return;

    const ni = d.currentIndex + dir;
    if (ni < 0 || ni >= virtualOrder.length) return;

    vSwap(d.currentIndex, ni, false);
    setA11yDrag({ ...d, currentIndex: ni });

    const fr = listEl!.getBoundingClientRect();
    const gap = itemStride - itemHeight;
    const top = fr.top + listOffsetTop + ni * itemStride;
    const bot = top + itemHeight;
    if (top - gap < 0) {
      window.scrollBy(0, top - gap);
    } else if (bot + gap > window.innerHeight) {
      window.scrollBy(0, bot + gap - window.innerHeight);
    }

    const its = items();
    const item = its.find((it) => it.id === d.itemId);
    announce(`${item?.label || ''}, position ` + `${ni + 1} of ${virtualOrder.length}.`);
  }

  function a11yEnd(cancel: boolean) {
    const d = a11yDrag();
    if (!d) return;

    setA11yDrag(null);

    const its = items();
    const item = its.find((it) => it.id === d.itemId);

    if (cancel) {
      animToZero(CANCEL_ANIM_DURATION);
      virtualOrder = null;
      virtualIndexOf = null;
    } else {
      commitOrder();
    }

    announce(
      cancel
        ? `${item?.label || ''} reorder cancelled. ` +
            `Returned to position ` +
            `${d.originalIndex + 1}.`
        : `${item?.label || ''} dropped at position ` + `${d.currentIndex + 1} of ${its.length}.`,
    );

    const el = itemElements.get(d.itemId);
    el?.querySelector('a')?.focus({ preventScroll: true });
  }

  // ----------------
  // Keyboard handler
  // ----------------

  createEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (a11yDrag()) {
        switch (e.key) {
          case 'ArrowUp':
            e.preventDefault();
            return a11yMove(-1);
          case 'ArrowDown':
            e.preventDefault();
            return a11yMove(1);
          case ' ':
          case 'Enter':
            e.preventDefault();
            return a11yEnd(false);
          case 'Escape':
            e.preventDefault();
            return a11yEnd(true);
        }
        return;
      }

      if (e.shiftKey && (e.key === ' ' || e.key === 'Enter')) {
        const li = (e.target as Element).closest('.sortable-item') as HTMLLIElement | null;
        const item = li && itemsByElement.get(li);
        if (item) {
          e.preventDefault();
          a11yStart(item.id);
        }
      }
    };

    document.addEventListener('keydown', onKey);
    onCleanup(() => document.removeEventListener('keydown', onKey));
  });

  // ------------
  // SortableItem
  // ------------

  function SortableItem(props: { item: ItemData }) {
    let liRef: HTMLLIElement | null = null;

    // Register element in shared maps.
    createEffect(() => {
      const li = liRef;
      if (li) {
        itemElements.set(props.item.id, li);
        itemsByElement.set(li, props.item);
      }
      onCleanup(() => {
        itemElements.delete(props.item.id);
        if (li) itemsByElement.delete(li);
      });
    });

    const [sensor, setSensorRef] = usePointerSensor();

    // Droppable — rect computed arithmetically.
    const [, setDropRef] = useDroppable({
      data: { itemId: props.item.id },
      computeClientRect: () => {
        if (!listEl || !itemStride) {
          return { x: 0, y: 0, width: 0, height: 0 };
        }
        const idx = vIdx(props.item.domIndex);
        const r = getListRect();
        return {
          x: r.left,
          y: r.top + listOffsetTop + idx * itemStride,
          width: r.width,
          height: itemHeight,
        };
      },
    });

    function onScroll() {
      invalidateCache();
      obsRef?.updateDroppableClientRects();
    }

    // Draggable with drag preview.
    const draggable = useDraggableAutoScroll(
      useDraggable([sensor], {
        elements: () => {
          const li = liRef;
          if (!li) return [];

          // Runs before DndObserver reads rects.
          initVirtual();
          invalidateCache();

          return [li];
        },
        dragPreview: true,
        dragPreviewContainer: dragContainer,
        dragPreviewExitTimeout: DRAG_PREVIEW_EXIT_TIMEOUT,
        // Use the default start predicate (mouse/pen distance threshold, touch
        // long-press, native interactive content left alone), but never start a
        // pointer drag while an accessible keyboard drag is in progress.
        startPredicate: (data: Parameters<typeof pointerStartPredicate>[0]) =>
          a11yDrag() ? false : pointerStartPredicate(data),
        // Overrides positionModifiers, so startOffsetModifier (a default
        // modifier) must be re-included explicitly here.
        positionModifiers: [
          startOffsetModifier,
          ((c) => {
            c.x = 0;
            return c;
          }) as DraggableModifier<PointerSensor>,
        ],
        frozenStyles: (): ('width' | 'height')[] => ['width', 'height'],
        onStart: () => {
          liRef?.classList.add('placeholder');
          lastSwapFromIdx = -1;
          setPointerDrag({
            itemId: props.item.id,
            originalIndex: props.item.domIndex,
            cancelled: false,
          });
          listEl?.classList.add('is-dragging');
          window.addEventListener('scroll', onScroll);
        },
        onMove: () => {
          lastSwapFromIdx = -1;
        },
        onEnd: ({ endEvent }: { endEvent?: { type: string } | null }) => {
          window.removeEventListener('scroll', onScroll);
          const d = pointerDrag();
          if (!d) return;

          const cancelled = endEvent?.type === 'cancel';
          setPointerDrag({ ...d, cancelled });

          if (cancelled) {
            animToZero(CANCEL_ANIM_DURATION);
            virtualOrder = null;
            virtualIndexOf = null;
          }

          listEl?.classList.remove('is-dragging');
        },
      }),
      {
        targets: [
          {
            element: window,
            axis: 'y' as const,
            padding: { top: Infinity, bottom: Infinity },
          },
        ],
      },
    );

    const cn = () =>
      'sortable-item' +
      (draggingId() === props.item.id ? ' placeholder' : '') +
      (a11yDrag()?.itemId === props.item.id ? ' a11y-dragging' : '');

    return (
      <>
        <li
          ref={(n) => {
            liRef = n;
            setDropRef(n);
          }}
          class={cn()}
        >
          <a
            ref={(n) => setSensorRef(n)}
            href="https://muuri.dev"
            target="_blank"
            rel="noopener noreferrer"
            draggable={false}
            aria-roledescription="sortable item"
            aria-describedby="dnd-instructions"
          >
            {props.item.label}
          </a>
        </li>
        <DragPreview draggable={draggable}>
          {({ sourceElement, exiting, done }) => {
            let contentEl: HTMLDivElement | null = null;

            // Run exit animation after the content div
            // is inserted into the proxy by DragPreview.
            if (exiting) {
              queueMicrotask(() => {
                if (!contentEl) {
                  done();
                  return;
                }

                // The proxy is the parent of our content
                // (DragPreview uses insert(), no wrapper).
                const proxy = contentEl.parentElement as HTMLElement;
                const source = sourceElement as HTMLElement;
                const d = pointerDrag();
                const li = liRef;

                // Finish swap animations on the source.
                if (li) {
                  const a = li.getAnimations();
                  for (let i = 0; i < a.length; i++) a[i].finish();
                }

                const pR = proxy.getBoundingClientRect();
                const tR = source.getBoundingClientRect();
                const dx = tR.left - pR.left;
                const dy = tR.top - pR.top;

                const dur = d?.cancelled ? CANCEL_ANIM_DURATION : DROP_ANIM_DURATION;

                const cleanup = () => {
                  if (li) li.classList.remove('placeholder');
                  if (!d?.cancelled) commitOrder();
                  setPointerDrag(null);
                  done();
                };

                if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) {
                  cleanup();
                  return;
                }

                const anim = proxy.animate(
                  [{ translate: '0px 0px' }, { translate: `${dx}px ${dy}px` }],
                  {
                    duration: dur,
                    easing: 'ease',
                    fill: 'forwards',
                    composite: 'add',
                  },
                );
                anim.onfinish = cleanup;
              });
            }

            return (
              <div
                ref={(el) => (contentEl = el)}
                class="sortable-item drag-preview"
                aria-hidden="true"
              >
                <a>{props.item.label}</a>
              </div>
            );
          }}
        </DragPreview>
      </>
    );
  }

  // ----------
  // Render
  // ----------

  return (
    <DndObserverContext.Provider value={observer}>
      <div id="dnd-instructions" class="sr-only">
        Press Shift plus Space or Shift plus Enter to reorder. Use arrow keys to move. Press Space
        or Enter to drop, or Escape to cancel.
      </div>
      <div
        id="dnd-live-region"
        ref={(el) => (liveRegion = el)}
        class="sr-only"
        aria-live="assertive"
        aria-atomic="true"
      />
      <ul id="sortable-list" ref={(el) => (listEl = el)} role="list" aria-label="Sortable items">
        <For each={items()}>{(item) => <SortableItem item={item} />}</For>
      </ul>
    </DndObserverContext.Provider>
  );
}

const root = document.getElementById('root');
if (!root) throw new Error('Failed to find root.');

render(() => <App />, root);
```

```html [index.html]
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Sortable List - Accessible</title>
    <meta
      name="description"
      content="A sortable list with two interaction modes. (1) Pointer drag: drag items via mouse or touch -- a DragPreview proxy follows the pointer while the original stays in-flow as a translucent placeholder; DndObserver detects collisions to trigger reorder. (2) Keyboard reorder: focus an item and press Shift+Space or Shift+Enter to pick up, arrow keys to move, Space/Enter to drop, Escape to cancel. During either interaction, items are repositioned visually with CSS transforms while the DOM order stays fixed. The final DOM reorder only happens on drop. A live region announces every position change for screen readers."
    />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <link rel="stylesheet" href="base.css" />
    <link rel="stylesheet" href="index.css" />
  </head>
  <body>
    <div id="root"></div>
    <div id="drag-container"></div>
    <script type="module" src="index.tsx"></script>
  </body>
</html>
```

```css [index.css]
:root {
  --color: rgba(255, 255, 245, 0.86);
  --bg-color: #111;

  --list-gap: 6px;

  --item-border-radius: 6px;
  --item-height: 40px;
  --item-padding-inline: 12px;

  --item-color: rgba(255, 255, 245, 0.86);
  --item-color-hover: rgba(255, 255, 245, 0.9);
  --item-color-focus: #fff;
  --item-color-dragging: rgba(255, 255, 245, 1);
  --item-bg-color: #222;
  --item-bg-color-hover: #2a2a2a;
  --item-bg-color-focus: #333;
  --item-bg-color-dragging: #1a3a1a;
  --item-border-color: #333;
  --item-border-color-hover: #444;
  --item-border-color-focus: #555;
  --item-border-color-dragging: #55ff9c;
}

* {
  box-sizing: border-box;
}

html {
  height: 100%;
  background: var(--bg-color);
  color: var(--color);
  background-size: 40px 40px;
  background-image:
    linear-gradient(to right, rgba(255, 255, 255, 0.1) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255, 255, 255, 0.1) 1px, transparent 1px);
}

body {
  margin: 0;
  overflow: auto;
  font-family:
    system-ui,
    -apple-system,
    BlinkMacSystemFont,
    'Segoe UI',
    Roboto,
    sans-serif;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  clip-path: inset(100%);
  border: 0;
  white-space: nowrap;
}

#drag-container {
  position: fixed;
  inset: 0;
  pointer-events: none;
  contain: layout;
  z-index: 9999;
}

#sortable-list {
  position: relative;
  list-style: none;
  margin: 0;
  padding: 20px 0;
  width: 100%;
  max-width: 400px;
  margin-inline: auto;
  display: flex;
  flex-direction: column;
  gap: var(--list-gap);
}

[data-drag-preview-proxy] {
  z-index: 1000;
}

.sortable-item {
  list-style: none;
  overflow-anchor: none;
  margin: 0;
  padding: 0;
  border-radius: var(--item-border-radius);

  &.placeholder {
    opacity: 0.4;
  }

  &.a11y-dragging {
    position: relative;
    z-index: 1;
  }

  &.drag-preview {
    pointer-events: none;
  }

  & a {
    display: flex;
    align-items: center;
    height: var(--item-height);
    padding: 0 var(--item-padding-inline);
    color: var(--item-color);
    background: var(--item-bg-color);
    border: 1px solid var(--item-border-color);
    /* No touch-action: none — the default start predicate uses a long-press on
       touch, so the list stays natively scrollable until a drag starts. */
    touch-action: manipulation;
    border-radius: inherit;
    text-decoration: none;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    cursor: pointer;
    outline: none;
    user-select: none;
    -webkit-tap-highlight-color: transparent;
    -webkit-touch-callout: none;

    box-shadow: 0 4px 16px rgba(0, 0, 0, 0);

    transition:
      color 150ms ease,
      background-color 150ms ease,
      border-color 150ms ease,
      box-shadow 150ms ease;

    :not(.is-dragging) > .sortable-item > &:hover {
      color: var(--item-color-hover);
      background: var(--item-bg-color-hover);
      border-color: var(--item-border-color-hover);
    }

    &:focus {
      outline: none;
    }

    &:focus-visible {
      color: var(--item-color-focus);
      background: var(--item-bg-color-focus);
      border-color: var(--item-border-color-focus);
      box-shadow: 0 0 0 2px var(--item-border-color-focus);
    }

    .sortable-item.drag-preview & {
      color: var(--item-color-dragging);
      background: var(--item-bg-color-dragging);
      border-color: var(--item-border-color-dragging);
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
      cursor: grabbing;
    }

    .sortable-item.a11y-dragging & {
      color: var(--item-color-dragging);
      background: var(--item-bg-color-dragging);
      border-color: var(--item-border-color-dragging);
    }
  }
}
```

```css [base.css]
:root {
  --bg-color: #111;
  --color: rgba(255, 255, 245, 0.86);
  --theme-color: #ff5555;
  --card-color: rgba(0, 0, 0, 0.7);
  --card-bgColor: var(--theme-color);
  --card-color--focus: var(--card-color);
  --card-bgColor--focus: #db55ff;
  --card-color--drag: var(--card-color);
  --card-bgColor--drag: #55ff9c;
}

* {
  box-sizing: border-box;
}

html {
  height: 100%;
  background: var(--bg-color);
  color: var(--color);
  background-size: 40px 40px;
  background-image:
    linear-gradient(to right, rgba(255, 255, 255, 0.1) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255, 255, 255, 0.1) 1px, transparent 1px);
}

body {
  margin: 0;
  overflow: hidden;
}

.card {
  display: flex;
  justify-content: safe center;
  align-items: safe center;
  width: 100px;
  height: 100px;
  background-color: var(--card-bgColor);
  color: var(--card-color);
  border-radius: 7px;
  border: 1.5px solid var(--bg-color);
  font-size: 30px;

  & svg {
    width: 1em;
    height: 1em;
    fill: var(--card-color);
  }

  @media (hover: hover) and (pointer: fine) {
    &:hover,
    &:focus-visible {
      background-color: var(--card-bgColor--focus);
      color: var(--card-color--focus);

      & svg {
        fill: var(--card-color--focus);
      }
    }

    &:focus-visible {
      outline-offset: 4px;
      outline: 1px solid var(--card-bgColor--focus);
    }
  }

  &.draggable {
    cursor: grab;
    /* Allow native touch scroll/zoom. The default start predicate uses a
       long-press to start a drag on touch (and prevents scroll itself during an
       active drag), so `touch-action: none` is unnecessary and would just block
       scrolling. Only set `touch-action: none` on dedicated non-scrolling grips
       (e.g. a drag handle), and start the drag immediately there. */
    touch-action: manipulation;
  }

  &.dragging {
    cursor: grabbing;
    background-color: var(--card-bgColor--drag);
    color: var(--card-color--drag);

    & svg {
      fill: var(--card-color--drag);
    }

    @media (hover: hover) and (pointer: fine) {
      &:focus-visible {
        outline: 1px solid var(--card-bgColor--drag);
      }
    }
  }
}
```

:::

## Virtualized Kanban - Solid

A Solid DragDoll virtualized Kanban demo with three independently scrolling columns, transform-positioned cards, layout-derived synthetic rects for mounted item droppables, one shared pointer sensor and draggable, independent column auto-scroll, empty-column drops, and cross-column sorting. This pointer-focused example omits keyboard sorting; production boards should add keyboard controls and live-region announcements.

<div class="example"><iframe src="/dragdoll/examples/solid/017-virtualized-kanban/index.html"></iframe><a class="example-link" target="_blank" href="/dragdoll/examples/solid/017-virtualized-kanban/index.html" title="Open in a new tab"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="currentColor" d="M320 0c-17.7 0-32 14.3-32 32s14.3 32 32 32l82.7 0L201.4 265.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L448 109.3l0 82.7c0 17.7 14.3 32 32 32s32-14.3 32-32l0-160c0-17.7-14.3-32-32-32L320 0zM80 32C35.8 32 0 67.8 0 112L0 432c0 44.2 35.8 80 80 80l320 0c44.2 0 80-35.8 80-80l0-112c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 112c0 8.8-7.2 16-16 16L80 448c-8.8 0-16-7.2-16-16l0-320c0-8.8 7.2-16 16-16l112 0c17.7 0 32-14.3 32-32s-14.3-32-32-32L80 32z"></path></svg></a></div>

::: code-group

```tsx [index.tsx]
/** @jsxImportSource solid-js */
import {
  AdvancedCollisionData,
  AdvancedCollisionDetector,
  AutoScrollItemTarget,
  createDefaultStartPredicate,
  DndObserver,
  DraggableOptions,
  Droppable,
  PointerSensor,
  SensorEventType,
} from 'dragdoll';
import {
  useDndObserver,
  useDraggable,
  useDraggableAutoScroll,
  usePointerSensor,
  useSensorCallback,
} from 'dragdoll-solid';
import { onCleanup, onMount } from 'solid-js';
import { render } from 'solid-js/web';

const COLUMN_IDS = ['todo', 'doing', 'done'] as const;
const INITIAL_CARD_COUNT = 1000;
const CARD_HEIGHT = 40;
const CARD_GAP = 8;
const CARD_STRIDE = CARD_HEIGHT + CARD_GAP;
const COLUMN_HEIGHT = 500;
const COLUMN_WIDTH = 200;
const COLUMN_PADDING = 16;
const OVERSCAN = 5;
const SWAP_OVERLAP_THRESHOLD = 51;
const MOUSE_START_DISTANCE = 5;
const TOUCH_START_DELAY = 250;
const PREVIEW_EXIT_FALLBACK_TIMEOUT = 1000;
const PREVIEW_EXIT_TIMEOUT_PADDING = 50;
const DND_GROUP = 'kanban-card';
const DND_GROUPS = new Set([DND_GROUP]);
const FROZEN_STYLES: NonNullable<DraggableOptions<PointerSensor>['frozenStyles']> = () => [
  'width',
  'height',
];
const CAPTURE_POINTER: NonNullable<DraggableOptions<PointerSensor>['capturePointer']> = ({
  drag,
}) => drag.items[0]?.element || null;
const PREVENT_NATIVE_DRAG = (event: DragEvent) => event.preventDefault();
const CLIENT_RECT = { x: 0, y: 0, width: 0, height: 0 };
const EMPTY_CLIENT_RECT = { x: 0, y: 0, width: 0, height: 0 };

type ColumnId = (typeof COLUMN_IDS)[number];

type Card = {
  id: string;
  title: string;
};

type Column = {
  id: ColumnId;
  title: string;
  cards: Card[];
};

type CardLocation = {
  columnId: ColumnId;
  index: number;
};

const COLLISION_TARGET: CardLocation = { columnId: 'todo', index: 0 };

type ColumnLayout = {
  columnId: ColumnId;
  scrollElement: HTMLElement;
  listElement: HTMLElement;
  countElement: HTMLElement;
  containerDroppable: Droppable;
  itemDroppables: Map<string, Droppable>;
  droppablesToAdd: Droppable[];
  droppablesToRemove: Droppable[];
  mountedShells: Map<string, HTMLElement>;
  scrollTop: number;
  cardCount: number;
  viewportWidth: number;
  viewportHeight: number;
  clientRect: DOMRect | null;
  firstVisibleIndex: number;
  lastVisibleIndex: number;
  renderStart: number;
  renderEnd: number;
  frameId: number;
  scrollHandler: () => void;
  transitionStartHandler: (event: TransitionEvent) => void;
  transitionEndHandler: (event: TransitionEvent) => void;
  positioningFrames: Map<Element, number>;
  layoutFrames: Map<Element, number>;
  enteringFrames: Map<Element, number>;
  exitTimers: Map<Element, number>;
  exitingShells: Map<string, HTMLElement>;
  previousY: Map<string, number>;
};

type KanbanDroppableData =
  { type: 'card'; cardId: string; columnId: ColumnId } | { type: 'column'; columnId: ColumnId };

type PendingStart = {
  cardId: string;
  shell: HTMLElement;
};

type DragState = {
  cardId: string;
  preview: HTMLElement;
  originalLocation: CardLocation;
  originalRect: DOMRect;
};

type PingPongSlot = {
  columnId: ColumnId;
  index: number;
};

function createCards(columnId: ColumnId, count: number): Card[] {
  const cards: Card[] = [];
  for (let i = 0; i < count; i++) {
    cards.push({ id: `${columnId}-${i}`, title: `${columnId.toUpperCase()} card ${i + 1}` });
  }
  return cards;
}

class VirtualKanbanController {
  private readonly columnById = new Map<ColumnId, Column>();
  private readonly layoutById = new Map<ColumnId, ColumnLayout>();
  private readonly cardLocation = new Map<string, CardLocation>();
  private readonly defaultStartPredicate = createDefaultStartPredicate<PointerSensor>({
    touchStartDelay: TOUCH_START_DELAY,
    distanceThreshold: MOUSE_START_DISTANCE,
  });

  private pendingStart: PendingStart | null = null;
  private activeDrag: DragState | null = null;
  private readonly pingPongSlot: PingPongSlot = { columnId: 'todo', index: 0 };
  private hasPingPongSlot = false;
  private addedCardCount = 0;
  private resizeFrameId = 0;
  private enteringCardIds = new Set<string>();
  private exitingCardIds = new Set<string>();
  private exitingPreviews = new Map<HTMLElement, () => void>();
  private autoScrollTargetList: AutoScrollItemTarget[] = [];

  constructor(
    private readonly board: HTMLElement,
    private readonly dndObserver: DndObserver<AdvancedCollisionData>,
  ) {}

  init() {
    this.initColumns();
    this.renderBoard();
    this.board.addEventListener('click', this.onBoardClick);
    this.board.addEventListener('scroll', this.onViewportScroll, { passive: true });
    window.addEventListener('scroll', this.onViewportScroll, { passive: true });
    window.addEventListener('resize', this.onResize, { passive: true });
  }

  destroy() {
    this.board.removeEventListener('click', this.onBoardClick);
    this.board.removeEventListener('scroll', this.onViewportScroll);
    window.removeEventListener('scroll', this.onViewportScroll);
    window.removeEventListener('resize', this.onResize);
    if (this.resizeFrameId) cancelAnimationFrame(this.resizeFrameId);
    this.resizeFrameId = 0;

    for (const columnId of COLUMN_IDS) {
      const layout = this.layoutById.get(columnId);
      if (!layout) continue;

      layout.scrollElement.removeEventListener('scroll', layout.scrollHandler);
      layout.listElement.removeEventListener('transitionstart', layout.transitionStartHandler);
      layout.listElement.removeEventListener('transitionend', layout.transitionEndHandler);
      layout.listElement.removeEventListener('transitioncancel', layout.transitionEndHandler);
      if (layout.frameId) cancelAnimationFrame(layout.frameId);
      for (const frameId of layout.positioningFrames.values()) cancelAnimationFrame(frameId);
      layout.positioningFrames.clear();
      for (const frameId of layout.layoutFrames.values()) cancelAnimationFrame(frameId);
      layout.layoutFrames.clear();
      for (const frameId of layout.enteringFrames.values()) cancelAnimationFrame(frameId);
      layout.enteringFrames.clear();
      for (const timerId of layout.exitTimers.values()) window.clearTimeout(timerId);
      layout.exitTimers.clear();
      layout.exitingShells.clear();

      for (const droppable of layout.itemDroppables.values()) {
        this.dndObserver.removeDroppables([droppable]);
        droppable.destroy();
      }
      this.dndObserver.removeDroppables([layout.containerDroppable]);
      layout.containerDroppable.destroy();
      layout.listElement.textContent = '';
    }

    this.activeDrag?.preview.remove();
    for (const cleanup of this.exitingPreviews.values()) cleanup();
    this.exitingPreviews.clear();
    this.layoutById.clear();
    this.columnById.clear();
    this.cardLocation.clear();
    this.pendingStart = null;
    this.activeDrag = null;
    this.hasPingPongSlot = false;
    this.enteringCardIds.clear();
    this.exitingCardIds.clear();
    this.autoScrollTargetList.length = 0;
  }

  elements(): HTMLElement[] | null {
    const pending = this.pendingStart;
    this.pendingStart = null;
    if (!pending?.shell.isConnected) return null;

    const sourceRect = pending.shell.getBoundingClientRect();
    const originalLocation = this.cardLocation.get(pending.cardId);
    if (!originalLocation) return null;

    const preview = this.createPreview(pending.shell, sourceRect);
    this.activeDrag = {
      cardId: pending.cardId,
      preview,
      originalLocation: { ...originalLocation },
      originalRect: new DOMRect(sourceRect.x, sourceRect.y, sourceRect.width, sourceRect.height),
    };

    return [preview];
  }

  startPredicate: NonNullable<DraggableOptions<PointerSensor>['startPredicate']> = (data) => {
    if (this.activeDrag) {
      this.pendingStart = null;
      return false;
    }

    if (data.event.type === 'start') {
      if (this.isInteractiveTarget(data.event.target)) {
        this.pendingStart = null;
        return false;
      }

      const shell = this.getStartShell(data.event.target);
      const cardId = shell?.dataset.sgKey || '';
      if (!shell || !this.cardLocation.has(cardId)) {
        this.pendingStart = null;
        return false;
      }
      this.pendingStart = { cardId, shell };
    } else if (!this.pendingStart) {
      return false;
    }

    const result = this.defaultStartPredicate(data);
    if (result === false) this.pendingStart = null;
    return result;
  };

  onStart() {
    this.hasPingPongSlot = false;
    if (!this.activeDrag) return;

    const location = this.cardLocation.get(this.activeDrag.cardId);
    if (location) this.renderColumn(location.columnId);
  }

  onMove() {
    this.hasPingPongSlot = false;
  }

  onEnd(endEventType: string | undefined) {
    this.finishDrag(endEventType === 'cancel');
    this.pendingStart = null;
  }

  clearPendingStart() {
    this.pendingStart = null;
  }

  onCollide(collisions: readonly AdvancedCollisionData[]) {
    if (!this.activeDrag) return;

    const target = this.collisionTarget(collisions);
    if (!target) return;

    const current = this.cardLocation.get(this.activeDrag.cardId);
    if (!current) return;

    const targetCards = this.columnById.get(target.columnId)!.cards;
    const isContainerEnd = target.index >= targetCards.length;
    const isAlreadyAtEnd = current.index === targetCards.length - 1;
    if (
      current.columnId === target.columnId &&
      (current.index === target.index || (isContainerEnd && isAlreadyAtEnd))
    ) {
      return;
    }

    if (
      this.hasPingPongSlot &&
      this.pingPongSlot.columnId === target.columnId &&
      this.pingPongSlot.index === target.index
    ) {
      return;
    }

    this.moveCard(this.activeDrag.cardId, target.columnId, target.index, true);
  }

  autoScrollTargets() {
    return this.autoScrollTargetList;
  }

  private initColumns() {
    this.columnById.set('todo', {
      id: 'todo',
      title: 'Todo',
      cards: createCards('todo', INITIAL_CARD_COUNT),
    });
    this.columnById.set('doing', {
      id: 'doing',
      title: 'Doing',
      cards: createCards('doing', INITIAL_CARD_COUNT),
    });
    this.columnById.set('done', { id: 'done', title: 'Done', cards: [] });

    for (const columnId of COLUMN_IDS) {
      const column = this.columnById.get(columnId)!;
      this.updateLocationRange(column, 0);
    }
  }

  private updateLocationRange(column: Column, startIndex: number, endIndex = column.cards.length) {
    const cards = column.cards;
    const end = Math.min(cards.length, endIndex);
    for (let i = startIndex; i < end; i++) {
      const cardId = cards[i].id;
      const location = this.cardLocation.get(cardId);
      if (location) {
        location.columnId = column.id;
        location.index = i;
      } else {
        this.cardLocation.set(cardId, { columnId: column.id, index: i });
      }
    }
  }

  private createAddedCard(columnId: ColumnId): Card {
    const number = ++this.addedCardCount;
    return {
      id: `${columnId}-added-${number}`,
      title: `${columnId.toUpperCase()} new card ${number}`,
    };
  }

  addCard(columnId: ColumnId) {
    const column = this.columnById.get(columnId);
    const layout = this.layoutById.get(columnId);
    if (!column || !layout) return;

    const previousY = this.captureColumnY(columnId);
    const card = this.createAddedCard(columnId);
    this.enteringCardIds.add(card.id);
    column.cards.unshift(card);
    this.updateLocationRange(column, 0);
    layout.scrollElement.scrollTop = 0;
    layout.scrollTop = 0;
    this.renderColumn(columnId, previousY);
    if (this.activeDrag) this.refreshAfterRender();
  }

  removeCard(cardId: string) {
    if (this.activeDrag?.cardId === cardId) return;

    const location = this.cardLocation.get(cardId);
    if (!location) return;

    const layout = this.layoutById.get(location.columnId)!;
    const removedShell = layout.mountedShells.get(cardId);
    const activeElement = document.activeElement;
    const shouldRestoreFocus = !!removedShell?.contains(activeElement);
    if (shouldRestoreFocus && activeElement instanceof HTMLElement) activeElement.blur();

    const previousY = this.captureColumnY(location.columnId);
    const column = this.columnById.get(location.columnId)!;
    column.cards.splice(location.index, 1);
    this.cardLocation.delete(cardId);
    this.enteringCardIds.delete(cardId);
    this.exitingCardIds.add(cardId);
    this.updateLocationRange(column, location.index);

    this.renderColumn(location.columnId, previousY);
    if (shouldRestoreFocus) {
      const focusCard = column.cards[Math.min(location.index, column.cards.length - 1)];
      const focusTarget =
        (focusCard
          ? layout.mountedShells.get(focusCard.id)?.querySelector<HTMLButtonElement>('button')
          : null) ??
        this.board.querySelector<HTMLButtonElement>(`[data-add-card="${location.columnId}"]`);
      focusTarget?.focus();
    }
    if (this.activeDrag) this.refreshAfterRender();
  }

  private getColumnRect(layout: ColumnLayout): DOMRect {
    return (layout.clientRect ??= layout.scrollElement.getBoundingClientRect());
  }

  private invalidateColumnRect(layout: ColumnLayout) {
    layout.clientRect = null;
  }

  private invalidateAllColumnRects() {
    for (const layout of this.layoutById.values()) this.invalidateColumnRect(layout);
  }

  private getCardClientRect(columnId: ColumnId, index: number) {
    const layout = this.layoutById.get(columnId)!;
    const rect = this.getColumnRect(layout);
    CLIENT_RECT.x = rect.left + COLUMN_PADDING;
    CLIENT_RECT.y = rect.top + COLUMN_PADDING + index * CARD_STRIDE - layout.scrollTop;
    CLIENT_RECT.width = layout.viewportWidth - COLUMN_PADDING * 2;
    CLIENT_RECT.height = CARD_HEIGHT;
    return CLIENT_RECT;
  }

  private getColumnClientRect(layout: ColumnLayout) {
    const rect = this.getColumnRect(layout);
    CLIENT_RECT.x = rect.left;
    CLIENT_RECT.y = rect.top;
    CLIENT_RECT.width = layout.viewportWidth;
    CLIENT_RECT.height = layout.viewportHeight;
    return CLIENT_RECT;
  }

  private getListHeight(cardCount: number) {
    return Math.max(
      cardCount > 0 ? cardCount * CARD_STRIDE - CARD_GAP + COLUMN_PADDING * 2 : 0,
      COLUMN_HEIGHT,
    );
  }

  private computeVisibleRange(layout: ColumnLayout) {
    const column = this.columnById.get(layout.columnId)!;
    const count = column.cards.length;
    if (count < layout.cardCount) {
      const maxScrollTop = Math.max(0, this.getListHeight(count) - layout.viewportHeight);
      if (layout.scrollTop > maxScrollTop) layout.scrollTop = maxScrollTop;
    }
    layout.cardCount = count;

    if (count === 0) {
      layout.firstVisibleIndex = 0;
      layout.lastVisibleIndex = -1;
      layout.renderStart = 0;
      layout.renderEnd = -1;
      return;
    }

    const firstVisibleIndex = Math.floor(layout.scrollTop / CARD_STRIDE);
    const visibleCount = Math.ceil(layout.viewportHeight / CARD_STRIDE);
    layout.firstVisibleIndex = firstVisibleIndex;
    layout.lastVisibleIndex = Math.min(count - 1, firstVisibleIndex + visibleCount);
    layout.renderStart = Math.max(0, firstVisibleIndex - OVERSCAN);
    layout.renderEnd = Math.min(count - 1, firstVisibleIndex + visibleCount + OVERSCAN);
  }

  private createCardShell(card: Card): HTMLElement {
    const shell = document.createElement('div');
    shell.className = 'kanban-card-shell';
    shell.dataset.sgKey = card.id;
    shell.draggable = false;
    shell.setAttribute('role', 'listitem');

    const cardElement = document.createElement('div');
    cardElement.className = 'kanban-card';
    cardElement.draggable = false;

    const title = document.createElement('span');
    title.className = 'kanban-card-title';
    title.textContent = card.title;

    const removeButton = document.createElement('button');
    removeButton.className = 'kanban-card-remove';
    removeButton.type = 'button';
    removeButton.dataset.removeCard = card.id;
    removeButton.setAttribute('aria-label', `Remove ${card.title}`);
    removeButton.textContent = 'x';
    removeButton.draggable = false;

    cardElement.append(title, removeButton);
    shell.appendChild(cardElement);

    shell.addEventListener('dragstart', PREVENT_NATIVE_DRAG);
    return shell;
  }

  private setShellY(shell: HTMLElement, y: number) {
    const nextY = `${y}px`;
    if (shell.style.getPropertyValue('--kanban-card-y') === nextY) return false;
    shell.style.setProperty('--kanban-card-y', nextY);
    return true;
  }

  private getShellY(shell: HTMLElement) {
    const y = Number.parseFloat(shell.style.getPropertyValue('--kanban-card-y'));
    return Number.isFinite(y) ? y : 0;
  }

  private captureColumnY(columnId: ColumnId) {
    const layout = this.layoutById.get(columnId)!;
    const positions = layout.previousY;
    positions.clear();

    for (const [cardId, shell] of layout.mountedShells) {
      positions.set(cardId, this.getShellY(shell));
    }

    return positions;
  }

  private cancelShellLayoutFrame(layout: ColumnLayout, shell: HTMLElement) {
    const frameId = layout.layoutFrames.get(shell);
    if (frameId !== undefined) {
      cancelAnimationFrame(frameId);
      layout.layoutFrames.delete(shell);
    }
  }

  private scheduleShellLayoutTransition(layout: ColumnLayout, shell: HTMLElement, offsetY: number) {
    this.cancelShellLayoutFrame(layout, shell);
    shell.classList.add('kanban-card-no-layout-transition');
    shell.style.setProperty('--kanban-card-offset-y', `${offsetY}px`);

    const frameId = requestAnimationFrame(() => {
      layout.layoutFrames.delete(shell);
      shell.classList.remove('kanban-card-no-layout-transition');
      shell.style.setProperty('--kanban-card-offset-y', '0px');
    });
    layout.layoutFrames.set(shell, frameId);
  }

  private removeExitingShell(layout: ColumnLayout, cardId: string) {
    const shell = layout.exitingShells.get(cardId);
    if (!shell) return;

    this.exitingCardIds.delete(cardId);
    const timerId = layout.exitTimers.get(shell);
    if (timerId !== undefined) {
      window.clearTimeout(timerId);
      layout.exitTimers.delete(shell);
    }
    layout.exitingShells.delete(cardId);
    shell.remove();
  }

  private scheduleShellExit(layout: ColumnLayout, cardId: string, shell: HTMLElement) {
    this.exitingCardIds.delete(cardId);
    this.cancelShellLayoutFrame(layout, shell);
    shell.style.setProperty('--kanban-card-offset-y', '0px');
    shell.classList.add('kanban-card-exiting');
    shell.setAttribute('aria-hidden', 'true');
    layout.exitingShells.set(cardId, shell);

    const timerId = window.setTimeout(() => {
      layout.exitTimers.delete(shell);
      layout.exitingShells.delete(cardId);
      shell.remove();
    }, 350);
    layout.exitTimers.set(shell, timerId);
  }

  private scheduleShellEnter(layout: ColumnLayout, shell: HTMLElement, cardId: string) {
    this.enteringCardIds.delete(cardId);
    shell.classList.add('kanban-card-entering');

    const firstFrame = requestAnimationFrame(() => {
      const secondFrame = requestAnimationFrame(() => {
        layout.enteringFrames.delete(shell);
        shell.classList.remove('kanban-card-entering');
      });
      layout.enteringFrames.set(shell, secondFrame);
    });
    layout.enteringFrames.set(shell, firstFrame);
  }

  private createCardDroppable(cardId: string, shell: HTMLElement): Droppable {
    const location = this.cardLocation.get(cardId)!;
    return new Droppable(shell, {
      accept: DND_GROUPS,
      data: { type: 'card', cardId, columnId: location.columnId } satisfies KanbanDroppableData,
      computeClientRect: (droppable) => {
        const data = droppable.data as KanbanDroppableData;
        if (data.type !== 'card') return EMPTY_CLIENT_RECT;
        const current = this.cardLocation.get(data.cardId);
        if (!current) return EMPTY_CLIENT_RECT;
        data.columnId = current.columnId;
        return this.getCardClientRect(current.columnId, current.index);
      },
    });
  }

  private syncColumnWindow(columnId: ColumnId, previousY?: Map<string, number>) {
    const column = this.columnById.get(columnId)!;
    const layout = this.layoutById.get(columnId)!;
    const mounted = layout.mountedShells;
    const cards = column.cards;
    const droppablesToAdd = layout.droppablesToAdd;
    const droppablesToRemove = layout.droppablesToRemove;
    droppablesToAdd.length = 0;
    droppablesToRemove.length = 0;

    const listHeight = `${this.getListHeight(cards.length)}px`;
    const cardCount = `${cards.length}`;
    if (layout.listElement.style.height !== listHeight) {
      layout.listElement.style.height = listHeight;
    }
    const countChanged = layout.countElement.textContent !== cardCount;
    if (countChanged) layout.countElement.textContent = cardCount;

    let previousShell: HTMLElement | null = null;
    for (let i = layout.renderStart; i <= layout.renderEnd; i++) {
      const card = cards[i];
      if (!card) continue;

      let shell = mounted.get(card.id);
      const isNewShell = !shell;
      const isPlaceholder = this.activeDrag?.cardId === card.id;
      const y = i * CARD_STRIDE;
      if (!shell) {
        this.removeExitingShell(layout, card.id);
        shell = this.createCardShell(card);
        mounted.set(card.id, shell);
        shell.classList.toggle('kanban-card-placeholder', isPlaceholder);
        if (this.enteringCardIds.has(card.id)) {
          this.scheduleShellEnter(layout, shell, card.id);
        }

        const droppable = this.createCardDroppable(card.id, shell);
        layout.itemDroppables.set(card.id, droppable);
        droppablesToAdd.push(droppable);
      }

      const positionChanged = this.setShellY(shell, y);
      shell.classList.toggle('kanban-card-placeholder', isPlaceholder);
      if (isNewShell || positionChanged) shell.setAttribute('aria-posinset', `${i + 1}`);
      if (isNewShell || countChanged) shell.setAttribute('aria-setsize', cardCount);
      const oldY = previousY?.get(card.id);
      if (oldY !== undefined && oldY !== y && !this.enteringCardIds.has(card.id)) {
        this.scheduleShellLayoutTransition(layout, shell, oldY - y);
      }

      const referenceNode: ChildNode | null = previousShell
        ? previousShell.nextSibling
        : layout.listElement.firstChild;
      if (shell !== referenceNode) {
        layout.listElement.insertBefore(shell, referenceNode);
      }
      previousShell = shell;
    }

    for (const [cardId, shell] of mounted) {
      const location = this.cardLocation.get(cardId);
      if (
        location?.columnId === columnId &&
        location.index >= layout.renderStart &&
        location.index <= layout.renderEnd
      ) {
        continue;
      }

      const droppable = layout.itemDroppables.get(cardId);
      if (droppable) {
        droppablesToRemove.push(droppable);
        layout.itemDroppables.delete(cardId);
      }

      const enteringFrame = layout.enteringFrames.get(shell);
      if (enteringFrame !== undefined) {
        cancelAnimationFrame(enteringFrame);
        layout.enteringFrames.delete(shell);
      }
      mounted.delete(cardId);
      if (this.exitingCardIds.has(cardId)) {
        this.scheduleShellExit(layout, cardId, shell);
      } else {
        this.cancelShellLayoutFrame(layout, shell);
        shell.remove();
      }
    }

    if (droppablesToRemove.length) {
      this.dndObserver.removeDroppables(droppablesToRemove);
      for (const droppable of droppablesToRemove) droppable.destroy();
    }
    if (droppablesToAdd.length) this.dndObserver.addDroppables(droppablesToAdd);
  }

  private renderColumn(columnId: ColumnId, previousY?: Map<string, number>) {
    const layout = this.layoutById.get(columnId)!;
    this.computeVisibleRange(layout);
    this.syncColumnWindow(columnId, previousY);
  }

  private refreshAfterRender(clearTargets = false) {
    if (clearTargets) this.dndObserver.clearTargets();
    this.dndObserver.updateDroppableClientRects();
    if (this.activeDrag) this.dndObserver.detectCollisions();
  }

  private scheduleColumnRefresh(columnId: ColumnId) {
    const layout = this.layoutById.get(columnId)!;
    if (layout.frameId) return;

    layout.frameId = requestAnimationFrame(() => {
      layout.frameId = 0;
      this.renderColumn(columnId);
      if (this.activeDrag) this.refreshAfterRender();
    });
  }

  private createPositioningTransitionHandlers(listElement: HTMLElement) {
    const positioningFrames = new Map<Element, number>();

    const transitionStartHandler = (event: TransitionEvent) => {
      const target = event.target as HTMLElement;
      if (event.propertyName !== 'transform' || target.parentElement !== listElement) return;

      const pendingFrame = positioningFrames.get(target);
      if (pendingFrame !== undefined) cancelAnimationFrame(pendingFrame);
      positioningFrames.delete(target);
      target.classList.add('kanban-card-positioning');
    };

    const transitionEndHandler = (event: TransitionEvent) => {
      const target = event.target as HTMLElement;
      if (event.propertyName !== 'transform' || target.parentElement !== listElement) return;

      const pendingFrame = requestAnimationFrame(() => {
        positioningFrames.delete(target);
        target.classList.remove('kanban-card-positioning');
      });
      positioningFrames.set(target, pendingFrame);
    };

    return { transitionStartHandler, transitionEndHandler, positioningFrames };
  }

  private createColumnLayout(columnId: ColumnId): ColumnLayout {
    const columnRoot = this.board.querySelector(`[data-column-id="${columnId}"]`) as HTMLElement;
    const scrollElement = columnRoot.querySelector('[data-column-scroll]') as HTMLElement;
    const listElement = columnRoot.querySelector('[data-column-list]') as HTMLElement;
    const countElement = this.board.querySelector(
      `[data-column-count="${columnId}"]`,
    ) as HTMLElement;

    const scrollHandler = () => {
      const layout = this.layoutById.get(columnId);
      if (!layout) return;
      layout.scrollTop = scrollElement.scrollTop;
      this.scheduleColumnRefresh(columnId);
    };
    const { transitionStartHandler, transitionEndHandler, positioningFrames } =
      this.createPositioningTransitionHandlers(listElement);

    const layout = {
      columnId,
      scrollElement,
      listElement,
      countElement,
      containerDroppable: null as unknown as Droppable,
      itemDroppables: new Map<string, Droppable>(),
      droppablesToAdd: [],
      droppablesToRemove: [],
      mountedShells: new Map<string, HTMLElement>(),
      scrollTop: scrollElement.scrollTop,
      cardCount: this.columnById.get(columnId)!.cards.length,
      viewportWidth: scrollElement.clientWidth || COLUMN_WIDTH,
      viewportHeight: scrollElement.clientHeight || COLUMN_HEIGHT,
      clientRect: null,
      firstVisibleIndex: 0,
      lastVisibleIndex: -1,
      renderStart: 0,
      renderEnd: -1,
      frameId: 0,
      scrollHandler,
      transitionStartHandler,
      transitionEndHandler,
      positioningFrames,
      layoutFrames: new Map<Element, number>(),
      enteringFrames: new Map<Element, number>(),
      exitTimers: new Map<Element, number>(),
      exitingShells: new Map<string, HTMLElement>(),
      previousY: new Map<string, number>(),
    } satisfies ColumnLayout;

    layout.containerDroppable = new Droppable(scrollElement, {
      accept: DND_GROUPS,
      data: { type: 'column', columnId } satisfies KanbanDroppableData,
      computeClientRect: () => this.getColumnClientRect(layout),
    });

    scrollElement.addEventListener('scroll', scrollHandler, { passive: true });
    listElement.addEventListener('transitionstart', transitionStartHandler);
    listElement.addEventListener('transitionend', transitionEndHandler);
    listElement.addEventListener('transitioncancel', transitionEndHandler);
    return layout;
  }

  private renderBoard() {
    this.board.style.setProperty('--column-width', `${COLUMN_WIDTH}px`);
    this.board.style.setProperty('--column-height', `${COLUMN_HEIGHT}px`);
    this.autoScrollTargetList.length = 0;

    for (const columnId of COLUMN_IDS) {
      const layout = this.createColumnLayout(columnId);
      this.layoutById.set(columnId, layout);
      this.dndObserver.addDroppables([layout.containerDroppable]);
      this.autoScrollTargetList.push({
        element: layout.scrollElement,
        axis: 'y',
        priority: 2,
        scrollPadding: { top: Infinity, bottom: Infinity },
      });
    }

    for (const columnId of COLUMN_IDS) this.renderColumn(columnId);

    this.autoScrollTargetList.push({
      element: window,
      axis: 'y',
      priority: 0,
      padding: { top: Infinity, bottom: Infinity },
    });
  }

  private isInteractiveTarget(target: EventTarget | null): boolean {
    const element = target instanceof Element ? target : null;
    return !!element?.closest(
      'button,a,input,textarea,select,[contenteditable]:not([contenteditable="false"])',
    );
  }

  private onBoardClick = (event: MouseEvent) => {
    const target = event.target instanceof Element ? event.target : null;
    const addButton = target?.closest('[data-add-card]') as HTMLButtonElement | null;
    const columnId = addButton?.dataset.addCard as ColumnId | undefined;
    if (addButton && columnId && this.board.contains(addButton) && this.columnById.has(columnId)) {
      this.addCard(columnId);
      return;
    }

    const removeButton = target?.closest('[data-remove-card]') as HTMLButtonElement | null;
    const cardId = removeButton?.dataset.removeCard;
    if (removeButton && cardId && this.board.contains(removeButton)) {
      this.removeCard(cardId);
    }
  };

  private getStartShell(target: EventTarget | null): HTMLElement | null {
    const element = target instanceof Element ? target : null;
    const shell = element?.closest('[data-sg-key]') as HTMLElement | null;
    return shell && this.board.contains(shell) ? shell : null;
  }

  private createPreview(shell: HTMLElement, sourceRect: DOMRect): HTMLElement {
    const preview = shell.cloneNode(true) as HTMLElement;
    const boardStyle = getComputedStyle(this.board);
    const style = preview.style;

    preview.classList.add('kanban-drag-preview');
    preview.classList.remove('kanban-card-placeholder');
    preview.classList.remove(
      'kanban-card-entering',
      'kanban-card-exiting',
      'kanban-card-no-layout-transition',
      'kanban-card-positioning',
    );
    preview.setAttribute('aria-hidden', 'true');
    style.left = `${sourceRect.left}px`;
    style.top = `${sourceRect.top}px`;
    style.width = `${sourceRect.width}px`;
    style.height = `${sourceRect.height}px`;
    style.transform = 'none';
    style.setProperty('--kanban-card-y', '0px');
    style.setProperty('--kanban-card-offset-y', '0px');
    style.setProperty(
      '--kanban-layout-duration',
      boardStyle.getPropertyValue('--kanban-layout-duration'),
    );
    style.setProperty(
      '--kanban-layout-easing',
      boardStyle.getPropertyValue('--kanban-layout-easing'),
    );
    document.body.appendChild(preview);
    return preview;
  }

  private durationToMilliseconds(value: string): number | null {
    const duration = value.trim();
    if (!duration) return null;

    if (duration.endsWith('ms')) {
      const milliseconds = Number.parseFloat(duration);
      return Number.isFinite(milliseconds) ? milliseconds : null;
    }

    if (duration.endsWith('s')) {
      const seconds = Number.parseFloat(duration);
      return Number.isFinite(seconds) ? seconds * 1000 : null;
    }

    return null;
  }

  private getPreviewExitTimeout(preview: HTMLElement) {
    const duration = this.durationToMilliseconds(
      getComputedStyle(preview).getPropertyValue('--kanban-layout-duration'),
    );
    return (duration ?? PREVIEW_EXIT_FALLBACK_TIMEOUT) + PREVIEW_EXIT_TIMEOUT_PADDING;
  }

  private getTargetRect(cardId: string, fallbackRect: DOMRect): DOMRect {
    const location = this.cardLocation.get(cardId);
    if (!location) return fallbackRect;

    const layout = this.layoutById.get(location.columnId)!;
    const droppable = layout.itemDroppables.get(cardId);
    const rect =
      droppable?.getClientRect() ?? this.getCardClientRect(location.columnId, location.index);
    return new DOMRect(rect.x, rect.y, rect.width, rect.height);
  }

  private animatePreviewToRect(preview: HTMLElement, targetRect: DOMRect, onDone: () => void) {
    const currentRect = preview.getBoundingClientRect();
    const dx = targetRect.left - currentRect.left;
    const dy = targetRect.top - currentRect.top;
    const currentTransform = preview.style.transform;
    const hasMovement = Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5;
    let cleaned = false;

    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      window.clearTimeout(timeoutId);
      preview.removeEventListener('transitionend', onTransitionEnd);
      preview.removeEventListener('transitioncancel', onTransitionEnd);
      onDone();
    };
    const onTransitionEnd = (e: TransitionEvent) => {
      if (e.target === preview && e.propertyName === (hasMovement ? 'transform' : 'opacity')) {
        cleanup();
      }
    };
    const timeoutId = window.setTimeout(cleanup, this.getPreviewExitTimeout(preview));

    preview.addEventListener('transitionend', onTransitionEnd);
    preview.addEventListener('transitioncancel', onTransitionEnd);
    preview.classList.add('is-exiting');
    void preview.offsetHeight;
    if (hasMovement) {
      preview.style.transform = `translate(${dx}px, ${dy}px) ${currentTransform}`;
    }
    return cleanup;
  }

  private restoreOriginalLocation(drag: DragState) {
    const current = this.cardLocation.get(drag.cardId);
    if (!current) return;

    this.moveCard(drag.cardId, drag.originalLocation.columnId, drag.originalLocation.index, false);
  }

  private finishDrag(cancelled: boolean) {
    const drag = this.activeDrag;
    if (!drag) return;

    this.activeDrag = null;
    this.hasPingPongSlot = false;

    if (cancelled) this.restoreOriginalLocation(drag);
    this.enteringCardIds.delete(drag.cardId);
    this.exitingCardIds.delete(drag.cardId);

    for (const columnId of COLUMN_IDS) this.renderColumn(columnId);
    this.dndObserver.updateDroppableClientRects();

    const targetRect = cancelled
      ? drag.originalRect
      : this.getTargetRect(drag.cardId, drag.originalRect);
    const cleanup = this.animatePreviewToRect(drag.preview, targetRect, () => {
      this.exitingPreviews.delete(drag.preview);
      drag.preview.remove();
    });
    this.exitingPreviews.set(drag.preview, cleanup);
  }

  private moveCard(cardId: string, toColumnId: ColumnId, toIndex: number, updateGuard: boolean) {
    const from = this.cardLocation.get(cardId);
    if (!from) return false;

    const fromColumnId = from.columnId;
    const fromIndex = from.index;
    const fromColumn = this.columnById.get(fromColumnId)!;
    const toColumn = this.columnById.get(toColumnId)!;
    const fromCards = fromColumn.cards;
    const toCards = toColumn.cards;
    const maxIndex = toCards.length;
    const nextIndex = Math.max(0, Math.min(toIndex, maxIndex));

    if (fromColumnId === toColumnId && fromIndex === nextIndex) return false;
    if (updateGuard) {
      this.pingPongSlot.columnId = fromColumnId;
      this.pingPongSlot.index = fromIndex;
      this.hasPingPongSlot = true;
    }

    const fromPreviousY = this.captureColumnY(fromColumnId);
    const toPreviousY =
      fromColumnId === toColumnId ? fromPreviousY : this.captureColumnY(toColumnId);
    const card = fromCards[fromIndex];
    fromCards.splice(fromIndex, 1);
    if (fromColumnId !== toColumnId) {
      this.enteringCardIds.add(cardId);
      this.exitingCardIds.add(cardId);
    }
    toCards.splice(nextIndex, 0, card);

    if (fromColumnId === toColumnId) {
      this.updateLocationRange(
        fromColumn,
        Math.min(fromIndex, nextIndex),
        Math.max(fromIndex, nextIndex) + 1,
      );
    } else {
      this.updateLocationRange(fromColumn, fromIndex);
      this.updateLocationRange(toColumn, nextIndex);
    }

    this.renderColumn(fromColumnId, fromPreviousY);
    if (fromColumnId !== toColumnId) this.renderColumn(toColumnId, toPreviousY);
    this.refreshAfterRender(fromColumnId !== toColumnId);
    return true;
  }

  private collisionTarget(collisions: readonly AdvancedCollisionData[]) {
    let closestColumn: ColumnId | null = null;
    let closestCardId: string | null = null;
    let closestCardScore = 0;
    let activeCardHasTopScore = false;
    const activeCardId = this.activeDrag?.cardId;
    if (!activeCardId) return null;

    for (let i = 0; i < collisions.length; i++) {
      const collision = collisions[i]!;
      const droppable = this.dndObserver.droppables.get(collision.droppableId);
      const data = droppable?.data as KanbanDroppableData | undefined;
      if (!data) continue;

      if (i === 0 && data.type === 'column' && collision.intersectionScore > 50) {
        closestColumn = data.columnId;
        continue;
      }

      if (data.type === 'card') {
        if (collision.intersectionScore < SWAP_OVERLAP_THRESHOLD) {
          closestColumn = null;
          break;
        }

        if (!closestCardScore) {
          closestCardScore = collision.intersectionScore;
          closestColumn = null;
        } else if (collision.intersectionScore < closestCardScore) {
          break;
        }

        if (data.cardId === activeCardId) {
          activeCardHasTopScore = true;
        } else if (!closestCardId) {
          closestCardId = data.cardId;
        }
        continue;
      }
    }

    if (closestCardId && !activeCardHasTopScore) {
      const location = this.cardLocation.get(closestCardId);
      if (location) {
        COLLISION_TARGET.columnId = location.columnId;
        COLLISION_TARGET.index = location.index;
        return COLLISION_TARGET;
      }
    }

    if (!closestColumn) return null;
    const cards = this.columnById.get(closestColumn)!.cards;
    COLLISION_TARGET.columnId = closestColumn;
    COLLISION_TARGET.index = cards.length;
    return COLLISION_TARGET;
  }

  private onResize = () => {
    if (this.resizeFrameId) return;
    this.resizeFrameId = requestAnimationFrame(() => {
      this.resizeFrameId = 0;
      for (const columnId of COLUMN_IDS) {
        const layout = this.layoutById.get(columnId)!;
        layout.scrollTop = layout.scrollElement.scrollTop;
        layout.viewportWidth = layout.scrollElement.clientWidth || COLUMN_WIDTH;
        layout.viewportHeight = layout.scrollElement.clientHeight || COLUMN_HEIGHT;
        layout.clientRect = layout.scrollElement.getBoundingClientRect();
      }
      for (const columnId of COLUMN_IDS) this.renderColumn(columnId);
      if (this.activeDrag) this.refreshAfterRender();
    });
  };

  private onViewportScroll = () => {
    this.invalidateAllColumnRects();
  };
}

function KanbanBoard() {
  let boardElement: HTMLDivElement | undefined;
  let controller: VirtualKanbanController | null = null;

  const dndObserver = useDndObserver<AdvancedCollisionData>({
    collisionDetector: (ctx) => new AdvancedCollisionDetector(ctx),
    onStart: () => controller?.onStart(),
    onMove: () => controller?.onMove(),
    onCollide: ({ collisions }) => controller?.onCollide(collisions),
  });
  const [pointerSensor, setPointerSensorRef] = usePointerSensor({ sourceEvents: 'pointer' });
  useSensorCallback(pointerSensor, SensorEventType.Cancel, (_event) =>
    controller?.clearPendingStart(),
  );
  useSensorCallback(pointerSensor, SensorEventType.End, (_event) =>
    controller?.clearPendingStart(),
  );
  const draggable = useDraggable([pointerSensor], () => ({
    elements: () => controller?.elements() ?? null,
    startPredicate: (data) => (controller ? controller.startPredicate(data) : false),
    dndGroups: DND_GROUPS,
    frozenStyles: FROZEN_STYLES,
    capturePointer: CAPTURE_POINTER,
    onEnd: ({ endEvent }) => controller?.onEnd(endEvent?.type),
    dndObserver: dndObserver(),
  }));
  useDraggableAutoScroll(draggable, {
    smoothStop: true,
    targets: () => controller?.autoScrollTargets() ?? [],
  });

  onMount(() => {
    const observer = dndObserver();
    if (!boardElement || !observer) return;

    controller = new VirtualKanbanController(boardElement, observer);
    controller.init();
  });

  onCleanup(() => {
    controller?.destroy();
    controller = null;
  });

  return (
    <main class="kanban-demo" aria-label="Virtualized Kanban board">
      <div
        ref={(node) => {
          boardElement = node;
          setPointerSensorRef(node);
        }}
        class="kanban-board"
        data-kanban-board
      >
        <section
          class="kanban-column"
          data-column-id="todo"
          aria-labelledby="kanban-column-title-todo"
        >
          <header class="kanban-column-header">
            <h2 id="kanban-column-title-todo" class="kanban-column-title">
              Todo
            </h2>
            <span class="kanban-header-actions">
              <span class="kanban-count" data-column-count="todo">
                0
              </span>
              <button
                class="kanban-add-card"
                type="button"
                data-add-card="todo"
                aria-label="Add card to Todo"
              >
                +
              </button>
            </span>
          </header>
          <div class="kanban-scroll" data-column-scroll>
            <div
              class="kanban-list"
              data-column-list
              role="list"
              aria-labelledby="kanban-column-title-todo"
            />
          </div>
        </section>

        <section
          class="kanban-column"
          data-column-id="doing"
          aria-labelledby="kanban-column-title-doing"
        >
          <header class="kanban-column-header">
            <h2 id="kanban-column-title-doing" class="kanban-column-title">
              Doing
            </h2>
            <span class="kanban-header-actions">
              <span class="kanban-count" data-column-count="doing">
                0
              </span>
              <button
                class="kanban-add-card"
                type="button"
                data-add-card="doing"
                aria-label="Add card to Doing"
              >
                +
              </button>
            </span>
          </header>
          <div class="kanban-scroll" data-column-scroll>
            <div
              class="kanban-list"
              data-column-list
              role="list"
              aria-labelledby="kanban-column-title-doing"
            />
          </div>
        </section>

        <section
          class="kanban-column"
          data-column-id="done"
          aria-labelledby="kanban-column-title-done"
        >
          <header class="kanban-column-header">
            <h2 id="kanban-column-title-done" class="kanban-column-title">
              Done
            </h2>
            <span class="kanban-header-actions">
              <span class="kanban-count" data-column-count="done">
                0
              </span>
              <button
                class="kanban-add-card"
                type="button"
                data-add-card="done"
                aria-label="Add card to Done"
              >
                +
              </button>
            </span>
          </header>
          <div class="kanban-scroll" data-column-scroll>
            <div
              class="kanban-list"
              data-column-list
              role="list"
              aria-labelledby="kanban-column-title-done"
            />
          </div>
        </section>
      </div>
    </main>
  );
}

const root = document.getElementById('root');
if (!root) {
  throw new Error('Failed to find the root element');
}

render(() => <KanbanBoard />, root);
```

```html [index.html]
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Virtualized Kanban - Solid</title>
    <meta
      name="description"
      content="A Solid DragDoll virtualized Kanban demo with three independently scrolling columns, transform-positioned cards, layout-derived synthetic rects for mounted item droppables, one shared pointer sensor and draggable, independent column auto-scroll, empty-column drops, and cross-column sorting. This pointer-focused example omits keyboard sorting; production boards should add keyboard controls and live-region announcements."
    />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <link rel="stylesheet" href="base.css" />
    <link rel="stylesheet" href="index.css" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="index.tsx"></script>
  </body>
</html>
```

```css [index.css]
:root {
  --color: rgba(255, 255, 245, 0.86);
  --bg-color: #111;
  --column-width: 200px;
  --column-height: 500px;
  --column-padding: 16px;
  --card-height: 40px;
  --card-radius: 6px;
  --kanban-hidden-scale: 0.8;
  --kanban-layout-duration: 0.25s;
  --kanban-layout-easing: linear(
    0,
    0.04 4%,
    0.16 10%,
    0.4 20%,
    0.66 32%,
    0.86 44%,
    0.98 54%,
    1.04 64%,
    1.05 72%,
    1.03 80%,
    1.01 90%,
    1
  );
  --kanban-visibility-duration: 0.25s;
  --kanban-visibility-easing: linear(
    0,
    0.04 4%,
    0.16 10%,
    0.4 20%,
    0.66 32%,
    0.86 44%,
    0.98 54%,
    1.04 64%,
    1.05 72%,
    1.03 80%,
    1.01 90%,
    1
  );
}

* {
  box-sizing: border-box;
}

html {
  min-height: 100%;
  background: var(--bg-color);
  color: var(--color);
}

body {
  margin: 0;
  font-family:
    system-ui,
    -apple-system,
    BlinkMacSystemFont,
    'Segoe UI',
    Roboto,
    sans-serif;
}

.kanban-demo {
  min-height: 600px;
  padding: 32px;
  display: grid;
  place-items: center;
}

.kanban-board {
  display: flex;
  gap: 24px;
  align-items: flex-start;
  max-width: 100%;
  overflow-x: auto;
  padding: 4px;
}

.kanban-column {
  width: var(--column-width);
  flex: 0 0 var(--column-width);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 8px;
  background: rgba(24, 24, 24, 0.92);
  overflow: hidden;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.24);
}

.kanban-column-header {
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 0 var(--column-padding);
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  font-size: 13px;
  font-weight: 650;
  letter-spacing: 0;
}

.kanban-column-title {
  margin: 0;
  font: inherit;
}

.kanban-header-actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.kanban-count {
  min-width: 28px;
  height: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0 7px;
  border-radius: 999px;
  color: rgba(255, 255, 245, 0.72);
  background: rgba(255, 255, 255, 0.08);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.kanban-add-card {
  width: 24px;
  height: 24px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 24px;
  padding: 0;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 6px;
  color: rgba(255, 255, 245, 0.78);
  background: rgba(255, 255, 255, 0.07);
  font: inherit;
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
}

.kanban-add-card:hover {
  color: rgba(255, 255, 245, 0.96);
  background: rgba(255, 255, 255, 0.12);
  border-color: rgba(255, 255, 255, 0.2);
}

.kanban-add-card:focus-visible {
  outline: 2px solid #65d98a;
  outline-offset: 2px;
}

.kanban-scroll {
  height: var(--column-height);
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.28) transparent;
}

.kanban-scroll::-webkit-scrollbar {
  width: 10px;
}

.kanban-scroll::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.24);
  border: 3px solid rgba(24, 24, 24, 0.92);
  border-radius: 999px;
}

.kanban-list {
  position: relative;
  min-height: 100%;
  padding: var(--column-padding);
}

.kanban-card-shell {
  --kanban-card-y: 0px;
  --kanban-card-offset-y: 0px;
  position: absolute;
  top: var(--column-padding);
  left: var(--column-padding);
  width: calc(100% - var(--column-padding) * 2);
  height: var(--card-height);
  transform: translateY(var(--kanban-card-y)) translateY(var(--kanban-card-offset-y));
  overflow-anchor: none;
  contain: layout;
  transition: transform var(--kanban-layout-duration) var(--kanban-layout-easing);
}

.kanban-card-shell.kanban-card-no-layout-transition {
  transition: none;
}

.kanban-card-shell.kanban-card-positioning {
  z-index: 2;
}

.kanban-card {
  height: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 10px;
  border: 1px solid rgba(255, 255, 255, 0.13);
  border-radius: var(--card-radius);
  color: rgba(255, 255, 245, 0.88);
  background: #242424;
  font-size: 13px;
  line-height: 1;
  text-decoration: none;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: grab;
  user-select: none;
  touch-action: manipulation;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
  transition:
    opacity var(--kanban-visibility-duration) var(--kanban-visibility-easing),
    transform var(--kanban-visibility-duration) var(--kanban-visibility-easing),
    background-color 120ms ease,
    border-color 120ms ease;
}

.kanban-card::before {
  content: '';
  width: 6px;
  height: 6px;
  flex: 0 0 6px;
  border-radius: 50%;
  background: #65d98a;
}

.kanban-card-title {
  min-width: 0;
  flex: 1 1 auto;
  overflow: hidden;
  text-overflow: ellipsis;
}

.kanban-card-remove {
  width: 22px;
  height: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 22px;
  padding: 0;
  border: 0;
  border-radius: 5px;
  color: rgba(255, 255, 245, 0.58);
  background: transparent;
  font: inherit;
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
}

.kanban-card-remove:hover {
  color: rgba(255, 255, 245, 0.94);
  background: rgba(255, 255, 255, 0.08);
}

.kanban-card-remove:focus-visible {
  outline: 2px solid #65d98a;
  outline-offset: -2px;
}

.kanban-card:hover {
  background: #2b2b2b;
  border-color: rgba(255, 255, 255, 0.22);
}

.kanban-card:focus-visible {
  outline: 2px solid #65d98a;
  outline-offset: -2px;
}

.kanban-card-placeholder .kanban-card {
  opacity: 0.34;
}

.kanban-card-entering .kanban-card {
  opacity: 0;
  transform: scale(var(--kanban-hidden-scale));
}

.kanban-card-exiting {
  z-index: 1;
  pointer-events: none;
}

.kanban-card-exiting .kanban-card {
  opacity: 0;
  transform: scale(var(--kanban-hidden-scale));
}

.kanban-drag-preview {
  position: fixed;
  pointer-events: none;
  z-index: 9999;
  margin: 0;
  contain: layout;
  transition: none;
}

.kanban-drag-preview .kanban-card {
  cursor: grabbing;
  color: #fff;
  background: #163621;
  border-color: #65d98a;
  box-shadow: 0 12px 34px rgba(0, 0, 0, 0.42);
}

.kanban-drag-preview.is-exiting {
  transition:
    opacity var(--kanban-layout-duration) ease-out,
    transform var(--kanban-layout-duration) var(--kanban-layout-easing);
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .kanban-board {
    --kanban-layout-duration: 0.01ms;
    --kanban-visibility-duration: 0.01ms;
  }
}

@media (max-width: 760px) {
  .kanban-demo {
    justify-content: start;
    padding: 20px;
  }
}
```

```css [base.css]
:root {
  --bg-color: #111;
  --color: rgba(255, 255, 245, 0.86);
  --theme-color: #ff5555;
  --card-color: rgba(0, 0, 0, 0.7);
  --card-bgColor: var(--theme-color);
  --card-color--focus: var(--card-color);
  --card-bgColor--focus: #db55ff;
  --card-color--drag: var(--card-color);
  --card-bgColor--drag: #55ff9c;
}

* {
  box-sizing: border-box;
}

html {
  height: 100%;
  background: var(--bg-color);
  color: var(--color);
  background-size: 40px 40px;
  background-image:
    linear-gradient(to right, rgba(255, 255, 255, 0.1) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255, 255, 255, 0.1) 1px, transparent 1px);
}

body {
  margin: 0;
  overflow: hidden;
}

.card {
  display: flex;
  justify-content: safe center;
  align-items: safe center;
  width: 100px;
  height: 100px;
  background-color: var(--card-bgColor);
  color: var(--card-color);
  border-radius: 7px;
  border: 1.5px solid var(--bg-color);
  font-size: 30px;

  & svg {
    width: 1em;
    height: 1em;
    fill: var(--card-color);
  }

  @media (hover: hover) and (pointer: fine) {
    &:hover,
    &:focus-visible {
      background-color: var(--card-bgColor--focus);
      color: var(--card-color--focus);

      & svg {
        fill: var(--card-color--focus);
      }
    }

    &:focus-visible {
      outline-offset: 4px;
      outline: 1px solid var(--card-bgColor--focus);
    }
  }

  &.draggable {
    cursor: grab;
    /* Allow native touch scroll/zoom. The default start predicate uses a
       long-press to start a drag on touch (and prevents scroll itself during an
       active drag), so `touch-action: none` is unnecessary and would just block
       scrolling. Only set `touch-action: none` on dedicated non-scrolling grips
       (e.g. a drag handle), and start the drag immediately there. */
    touch-action: manipulation;
  }

  &.dragging {
    cursor: grabbing;
    background-color: var(--card-bgColor--drag);
    color: var(--card-color--drag);

    & svg {
      fill: var(--card-color--drag);
    }

    @media (hover: hover) and (pointer: fine) {
      &:focus-visible {
        outline: 1px solid var(--card-bgColor--drag);
      }
    }
  }
}
```

:::
