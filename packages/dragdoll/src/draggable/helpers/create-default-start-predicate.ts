import type { PointerSensorEvents } from '../../sensors/pointer-sensor.js';
import { PointerSensor } from '../../sensors/pointer-sensor.js';
import type { Sensor } from '../../sensors/sensor.js';
import { SensorEventType } from '../../sensors/sensor.js';
import { getPointerEventData } from '../../utils/get-pointer-event-data.js';
import { getScrollableAncestors } from '../../utils/get-scrollable-ancestors.js';
import { isScrollable } from '../../utils/is-scrollable.js';
import { lockShadowRootSelection } from '../../utils/shadow-root-selection-lock.js';
import { lockTextSelection } from '../../utils/text-selection-lock.js';
import type { Draggable } from '../draggable.js';

// Natively click-activated elements: their action fires on "click" (pointerup),
// so a small movement threshold lets a stationary press through as a click.
const CLICK_INPUTS =
  '[type="submit" i],[type="reset" i],[type="button" i],' +
  '[type="image" i],[type="checkbox" i],[type="radio" i],' +
  '[type="color" i],[type="file" i]';

const CLICK_ACTIVATED = `a[href],area[href],button,summary,label,input:where(${CLICK_INPUTS})`;

// Natively "pointerdown" activated elements: caret/selection, slider thumb,
// dropdown open, media controls — the native behavior begins on pointerdown,
// so there's no safe threshold and we never start a drag from them.
const POINTERDOWN_ACTIVATED =
  'select,textarea,audio[controls],video[controls],' +
  '[contenteditable]:not([contenteditable="false"]),' +
  `input:not(${CLICK_INPUTS})`;

// Shared, immutable contextmenu listener options. Capture phase so that even if
// the user slides their finger and Chrome retargets the contextmenu to a
// different element, we still see it before the browser shows the native menu.
const CONTEXT_MENU_OPTS = { capture: true } as const;

function isElementTarget(target: unknown): target is Element {
  if (!target || typeof target !== 'object') return false;
  const ElementConstructor = (target as Element).ownerDocument?.defaultView?.Element;
  return !!ElementConstructor && target instanceof ElementConstructor;
}

function getScrollables(element: Element) {
  const scrollables: (Element | Window)[] = [];

  getScrollableAncestors(element, scrollables);

  if (isScrollable(element)) {
    scrollables.unshift(element);
  }

  return scrollables;
}

function getEventTarget(event: PointerSensorEvents['start']) {
  for (const target of event.srcEvent.composedPath?.() ?? []) {
    if (isElementTarget(target)) return target;
  }
  return isElementTarget(event.target) ? event.target : null;
}

// The mutable per-gesture state the default predicate stashes on the sensor's
// `predicateData` scratch object. The Draggable owns the lifecycle of this
// object (creating it per sensor and resetting it — calling `onReset` — on
// every transition back to a pending/rejected state and on unbind), so the
// predicate itself stays stateless and is safe to share across draggables.
interface DefaultPredicateData {
  onReset?: () => void;
  threshold?: number;
  dragAllowed?: boolean;
  timer?: number;
  isTouchSetup?: boolean;
  target?: Element | null;
}

type StartPredicateData<S extends Sensor> = Parameters<
  Draggable<S>['settings']['startPredicate']
>[0];

interface StartPredicateOptions<S extends Sensor> {
  touchStartDelay?: number;
  distanceThreshold?: number | ((data: StartPredicateData<S>) => number);
}

// Without a threshold callback, any draggable can share this predicate.
export function createDefaultStartPredicate(options?: {
  touchStartDelay?: number;
  distanceThreshold?: number;
}): <S extends Sensor>(data: StartPredicateData<S>) => boolean | undefined;
export function createDefaultStartPredicate<S extends Sensor>(
  options?: StartPredicateOptions<S>,
): Draggable<S>['settings']['startPredicate'];
export function createDefaultStartPredicate<S extends Sensor>(
  options: StartPredicateOptions<S> = {},
) {
  const { touchStartDelay = 250, distanceThreshold } = options;

  const startPredicate: Draggable<S>['settings']['startPredicate'] = (data) => {
    const { sensor, draggable } = data;
    // Keyboard events also have a composed path and start coordinates.
    // Only pointer presses should be classified against native controls.
    if (!(sensor instanceof PointerSensor)) return true;

    const event = data.event as PointerSensorEvents['start'] | PointerSensorEvents['move'];
    const pd = data.predicateData as DefaultPredicateData;

    // On the gesture start, classify from the PRESS target (subsequent move
    // events carry the moving target, so we must decide here and cache).
    if (event.type === SensorEventType.Start) {
      const target = getEventTarget(event);
      pd.target = target;

      // Never start a drag from a natively "pointerdown" activated element.
      // Returning false rejects the gesture, so this is not re-evaluated.
      if (target?.closest(POINTERDOWN_ACTIVATED)) {
        return false;
      }

      // Cache the resolved distance threshold for the rest of the gesture.
      pd.threshold =
        typeof distanceThreshold === 'function'
          ? distanceThreshold(data)
          : (distanceThreshold ?? (target?.closest(CLICK_ACTIVATED) ? 5 : 0));
    }

    // PointerSensor + touch: long-press to start (distance threshold unused).
    if (event.pointerType === 'touch') {
      // On the first event (touchstart/pointerdown) we store the start time and
      // bind the touchmove + contextmenu listeners that drive the long press.
      if (
        event.type === SensorEventType.Start &&
        (event.srcEvent.type === 'pointerdown' || event.srcEvent.type === 'touchstart') &&
        !pd.isTouchSetup
      ) {
        // Defensively tear down any previous setup still attached to this
        // scratch before we overwrite `onReset` below. The Draggable already
        // resets predicate data between gestures, so this is normally a no-op,
        // but it guarantees we never strand the previous gesture's listeners /
        // timer if a second setup ever lands on the same scratch.
        pd.onReset?.();

        // Prevent potentially scrollable nodes from scrolling so that native
        // scrolling does not interfere with dragging.
        const target = pd.target || null;
        const scrollables = target ? getScrollables(target) : [];

        // Suppress the browser's native long-press text selection (and the iOS
        // callout) for the duration of the gesture. The selection gesture is
        // time-based, so if it wins the race against our long-press it steals
        // the pointer and fires `pointercancel`, cancelling the drag. This must
        // be set now (at touchstart), before the gesture is recognized. Gated by
        // `preventTextSelection` and released (idempotently) in `onReset`.
        const selectionDoc = target?.ownerDocument ?? window.document;
        // Use the target's own window for window-scoped listeners so they fire
        // correctly even when the draggable lives inside an iframe.
        const eventWindow = selectionDoc.defaultView ?? window;
        const releaseSelection =
          draggable.settings.preventTextSelection !== false
            ? lockTextSelection(selectionDoc)
            : undefined;
        const releaseRootSelection =
          draggable.settings.preventTextSelection !== false && target
            ? lockShadowRootSelection(target.getRootNode())
            : null;

        const startTime = event.srcEvent.timeStamp;
        pd.dragAllowed = undefined;
        pd.isTouchSetup = true;

        // Block the long-press contextmenu while the touch delay is active.
        const onContextMenu = (ev: Event) => {
          if (ev.cancelable) ev.preventDefault();
        };

        // Pointer and touch IDs are independent. In pointer mode, capture
        // the corresponding touchstart on the pressed element.
        let touchId = event.srcEvent.type === 'touchstart' ? event.pointerId : null;
        const { x, y } = event;
        const onTouchStart = (ev: TouchEvent) => {
          // Ignore later presses if this pointer never produced a touchstart.
          if (touchId !== null || Math.abs(ev.timeStamp - startTime) > 50) return;
          // Several contacts can start in one event, in any order.
          let closest = Infinity;
          for (let i = 0; i < ev.changedTouches.length; i++) {
            const touch = ev.changedTouches[i];
            const node = touch.target as Node;
            if ((node.nodeType === 3 ? node.parentNode : node) !== target) continue;
            const distance = (touch.clientX - x) ** 2 + (touch.clientY - y) ** 2;
            if (distance < closest) {
              closest = distance;
              touchId = touch.identifier;
            }
          }
        };
        if (touchId === null) {
          target?.addEventListener('touchstart', onTouchStart as EventListener, {
            capture: true,
            passive: true,
          });
        }

        const onTouchMove = (ev: TouchEvent) => {
          if (touchId === null || !getPointerEventData(ev, touchId)) return;

          if (pd.dragAllowed) {
            ev.cancelable && ev.preventDefault();
            return;
          }

          if (pd.dragAllowed === undefined) {
            if (ev.cancelable && ev.timeStamp - startTime > touchStartDelay) {
              pd.dragAllowed = true;
              ev.preventDefault();
            } else {
              // Scroll intent detected before the long-press elapsed. Kill the
              // pending timer so the drag does NOT start once it fires —
              // otherwise the user gets a "loose" drag on top of their scroll.
              pd.dragAllowed = false;
              if (pd.timer !== undefined) pd.timer = void eventWindow.clearTimeout(pd.timer);
            }
          }
        };

        scrollables.forEach((scrollable) => {
          scrollable.addEventListener('touchmove', onTouchMove as EventListener, {
            passive: false,
            capture: true,
          });
        });
        eventWindow.addEventListener('contextmenu', onContextMenu, CONTEXT_MENU_OPTS);

        // Hand the Draggable a teardown for everything we just set up. It is
        // invoked automatically when the predicate data is reset (gesture end /
        // cancel / reject / unbind), so there's no manual end-listener bookwork.
        pd.onReset = () => {
          target?.removeEventListener('touchstart', onTouchStart as EventListener, true);
          eventWindow.removeEventListener('contextmenu', onContextMenu, CONTEXT_MENU_OPTS);
          scrollables.forEach((scrollable) => {
            scrollable.removeEventListener('touchmove', onTouchMove as EventListener, {
              capture: true,
            });
          });
          if (pd.timer !== undefined) pd.timer = void eventWindow.clearTimeout(pd.timer);
          releaseSelection?.();
          releaseRootSelection?.();
          pd.dragAllowed = undefined;
          pd.isTouchSetup = false;
        };

        // Allow the drag once the long-press delay elapses, then re-enter the
        // configured predicate so wrappers still get the final decision.
        // TODO: This will start drag sometimes when it's not actually possible
        // to prevent the native scrolling on touch devices. We'd need a way to
        // check if the first touchstart/touchmove is cancelable, but we seem to
        // need one touchmove event to know that, which is already too late.
        //
        // A nonpositive delay leaves activation to onTouchMove, so a
        // stationary press can still produce a tap. A positive delay also
        // allows a stationary long press to start a drag.
        if (touchStartDelay > 0) {
          pd.timer = eventWindow.setTimeout(() => {
            pd.dragAllowed = true;
            pd.timer = undefined;
            draggable.evaluateStartPredicate(sensor);
          }, touchStartDelay);
        }
      }

      return pd.dragAllowed;
    }

    // Mouse and pen gestures use a movement threshold.
    if (event.type === SensorEventType.Start) {
      if ('button' in event.srcEvent && event.srcEvent.button !== 0) return false;

      const target = pd.target || null;
      const selectionDoc = target?.ownerDocument ?? window.document;
      // Use the target's own window so listeners fire correctly inside iframes.
      const eventWindow = selectionDoc.defaultView ?? window;

      pd.onReset?.();

      // Block the contextmenu (right-click menu) so it can't interrupt an
      // active drag. Only a primary-button press reaches here (non-primary is
      // rejected above), so isolated right-clicks are unaffected.
      const onContextMenu = (ev: Event) => ev.preventDefault();
      eventWindow.addEventListener('contextmenu', onContextMenu, CONTEXT_MENU_OPTS);

      // Suppress native text selection for the whole drag. Doing it
      // preventively (vs the Draggable's reactive clearing) avoids the
      // selection flash during the pre-commit threshold window. Gated by
      // `preventTextSelection`, released (idempotently) in `onReset`.
      const releaseSelection =
        draggable.settings.preventTextSelection !== false
          ? lockTextSelection(selectionDoc)
          : undefined;
      const releaseRootSelection =
        draggable.settings.preventTextSelection !== false && target
          ? lockShadowRootSelection(target.getRootNode())
          : null;

      pd.onReset = () => {
        eventWindow.removeEventListener('contextmenu', onContextMenu, CONTEXT_MENU_OPTS);
        releaseSelection?.();
        releaseRootSelection?.();
      };
    }

    const threshold = pd.threshold ?? 0;
    if (threshold <= 0) return true;

    const dx = event.x - event.startX;
    const dy = event.y - event.startY;
    return dx * dx + dy * dy >= threshold * threshold ? true : undefined;
  };

  return startPredicate;
}

// The opinionated default. Stateless (per-gesture state lives on the sensor's
// `predicateData`), so a single shared instance is safe across draggables.
export const defaultStartPredicate = createDefaultStartPredicate();
