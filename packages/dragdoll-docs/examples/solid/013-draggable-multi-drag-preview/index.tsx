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
const root = document.getElementById('root')!;

function App() {
  // All cards share a single drag. Ignore presses in the gaps.
  const [pointerSensor] = usePointerSensor(
    {
      startPredicate: (event) => {
        if ('button' in event && event.button > 0) return false;
        return event.target instanceof Element && !!event.target.closest('.card');
      },
    },
    root,
  );
  const [keyboardSensor] = useKeyboardMotionSensor(
    {
      startPredicate: (event) => {
        const card = event.target;
        if (!(card instanceof Element) || !card.matches('.card')) return null;
        const { x, y } = card.getBoundingClientRect();
        return { x, y };
      },
    },
    root,
  );

  const draggable = useDraggable([pointerSensor, keyboardSensor], {
    dragPreview: true,
    elements: () => Array.from(root.querySelectorAll<HTMLElement>('.card')),
    onEnd: ({ items }) => {
      const cards = root.querySelectorAll<HTMLElement>('.card');
      // Convert each preview's final position to its card's local coordinates.
      // Finish measuring the whole group before moving any cards.
      const translations = items.map(({ clientRect }, i) => {
        const card = cards[i];
        const offset = getLocalOffset(card, clientRect.x, clientRect.y);
        const [x, y] = card.style.translate.split(' ').map(parseFloat);
        return `${(x || 0) + offset.x}px ${(y || 0) + offset.y}px`;
      });

      items.forEach((_, i) => {
        cards[i].style.translate = translations[i];
      });
    },
  });
  const drag = useDraggableDrag(draggable);

  return (
    <>
      <For each={LABELS}>
        {(label) => (
          <div class="container">
            <div class="container-inner">
              <div
                class={`card draggable ${drag() ? 'dragging' : ''}`}
                tabIndex={0}
                onBlur={() => keyboardSensor()?.cancel()}
              >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
                  <path d="M278.6 9.4c-12.5-12.5-32.8-12.5-45.3 0l-64 64c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l9.4-9.4L224 224l-114.7 0 9.4-9.4c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-64 64c-12.5 12.5-12.5 32.8 0 45.3l64 64c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-9.4-9.4L224 288l0 114.7-9.4-9.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l64 64c12.5 12.5 32.8 12.5 45.3 0l64-64c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-9.4 9.4L288 288l114.7 0-9.4 9.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l64-64c12.5-12.5 12.5-32.8 0-45.3l-64-64c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l9.4 9.4L288 224l0-114.7 9.4 9.4c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-64-64z" />
                </svg>
              </div>
            </div>
            <div class="container-label">{label}</div>
          </div>
        )}
      </For>
      <DragPreview draggable={draggable}>
        {({ index }) => <div class="preview-content">ITEM {index + 1}</div>}
      </DragPreview>
    </>
  );
}

render(() => <App />, root);
