import { Emitter } from 'eventti';
import { IS_BROWSER } from '../constants.js';
import { PointerSensor } from '../sensors/pointer-sensor.js';
import type { Sensor, SensorEventListenerId } from '../sensors/sensor.js';
import { SensorEventType } from '../sensors/sensor.js';
import { ticker, tickerPhases } from '../singletons/ticker.js';
import type { CSSProperties, Point, Rect, Writeable } from '../types.js';
import { areMatricesEqual } from '../utils/are-matrices-equal.js';
import { isMatrixWarped } from '../utils/is-matrix-warped.js';
import { moveBefore } from '../utils/move-before.js';
import { resetMatrix } from '../utils/reset-matrix.js';
import { roundNumber } from '../utils/round-number.js';
import { addShadowRoots } from '../utils/shadow-dom.js';
import { lockShadowRootSelection } from '../utils/shadow-root-selection-lock.js';
import { lockTextSelection } from '../utils/text-selection-lock.js';
import { defaultStartPredicate } from './helpers/create-default-start-predicate.js';
import { startOffsetModifier } from './modifiers/start-offset-modifier.js';
import { DraggableDrag } from './draggable-drag.js';
import { DraggableDragItem } from './draggable-drag-item.js';
import { InvalidDragItemError } from './invalid-drag-item-error.js';

const SCROLL_LISTENER_OPTIONS = { capture: true, passive: true };

const POSITION_CHANGE = { x: 0, y: 0 };

const ELEMENT_MATRIX = IS_BROWSER ? new DOMMatrix() : null;

// Resolve the document a drag lives in, for document-scoped side effects (e.g.
// the text-selection lock). Prefer the dragged element's document; fall back to
// the sensor's element document (covers drags with no items) and finally the
// ambient document. Duck-typed (no `instanceof`) so it stays correct across
// realms — an iframe-hosted Element or Window comes from a different global.
function resolveDragDocument(drag: DraggableDrag<Sensor>): Document {
  const itemDoc = drag.items[0]?.element?.ownerDocument;
  if (itemDoc) return itemDoc;
  // An Element (any realm) exposes `ownerDocument`; a Window exposes `document`.
  const sensorElement = (
    drag.sensor as {
      element?: { ownerDocument?: Document; document?: Document } | null;
    }
  ).element;
  return sensorElement?.ownerDocument ?? sensorElement?.document ?? document;
}

function restoreItems(items: DraggableDragItem[]): void {
  let remaining: Map<Node, DraggableDragItem> | undefined;
  for (const item of items) {
    if (item.elementContainer === item.dragContainer) continue;
    remaining ??= new Map();
    remaining.set(item.element, item);
  }
  if (!remaining) return;

  // Restore adjacent items from right to left so each nextSibling is
  // already in place. Removing entries as we go visits each item once.
  const pending: DraggableDragItem[] = [];
  for (const startItem of remaining.values()) {
    let item: DraggableDragItem | undefined = startItem;
    while (item) {
      pending.push(item);
      remaining.delete(item.element);
      const sibling: ChildNode | null = item['_nextSibling'];
      item = sibling ? remaining.get(sibling) : undefined;
    }

    while (pending.length) {
      const current = pending.pop()!;
      const parent = current.elementContainer;
      if (!parent.isConnected) continue;
      const sibling = current['_nextSibling'];
      moveBefore(parent, current.element, sibling?.parentNode === parent ? sibling : null);
    }
  }
}

enum DragStartPhase {
  None = 0,
  Init = 1,
  Prepare = 2,
  FinishPrepare = 3,
  Apply = 4,
  FinishApply = 5,
}

enum DraggableStartPredicateState {
  Pending = 0,
  Resolved = 1,
  Rejected = 2,
}

/**
 * Per-sensor scratch object handed to `startPredicate` on every event. The
 * Draggable creates a fresh object per sensor and resets it (replacing it with a
 * new object, after invoking the optional `onReset` callback) on every transition
 * back to a pending/rejected predicate state and when the sensor is unbound — so
 * a start predicate can cache per-gesture data and register teardown without
 * managing its own per-sensor state or lifecycle.
 */
export type DraggablePredicateData = { onReset?: () => void; [key: PropertyKey]: unknown };

export type AnyDraggable = Draggable<any, any>;

export type DraggableId = string | number | symbol;

export type DraggableDndGroup = string | number | symbol;

export type DragContainer = HTMLElement | ShadowRoot;

export const DraggableModifierPhase = {
  Start: 'start',
  Move: 'move',
  End: 'end',
} as const;

export type DraggableModifierPhase =
  (typeof DraggableModifierPhase)[keyof typeof DraggableModifierPhase];

export const DraggableSensorProcessingMode = {
  Immediate: 'immediate',
  Sampled: 'sampled',
} as const;

export type DraggableSensorProcessingMode =
  (typeof DraggableSensorProcessingMode)[keyof typeof DraggableSensorProcessingMode];

export const DraggableApplyPositionPhase = {
  Start: 'start',
  StartAlign: 'start-align',
  Move: 'move',
  Align: 'align',
  End: 'end',
  EndAlign: 'end-align',
} as const;

export type DraggableApplyPositionPhase =
  (typeof DraggableApplyPositionPhase)[keyof typeof DraggableApplyPositionPhase];

export type DraggableModifierData<S extends Sensor> = {
  draggable: Draggable<S>;
  drag: DraggableDrag<S>;
  item: DraggableDragItem<S>;
  phase: DraggableModifierPhase;
};

export type DraggableModifier<S extends Sensor> = (
  change: Point,
  data: DraggableModifierData<S>,
) => Point;

export interface DraggableSettings<S extends Sensor> {
  container:
    | DragContainer
    | null
    | ((data: {
        draggable: Draggable<S>;
        drag: DraggableDrag<S>;
        element: HTMLElement | SVGSVGElement;
      }) => DragContainer | null);
  startPredicate: (data: {
    draggable: Draggable<S>;
    sensor: S;
    event: S['_events_type']['start'] | S['_events_type']['move'];
    predicateData: DraggablePredicateData;
  }) => boolean | undefined;
  elements: (data: {
    draggable: Draggable<S>;
    drag: DraggableDrag<S>;
  }) => (HTMLElement | SVGSVGElement)[] | null;
  frozenStyles: (data: {
    draggable: Draggable<S>;
    drag: DraggableDrag<S>;
    item: DraggableDragItem<S>;
    style: CSSStyleDeclaration;
  }) => CSSProperties | (keyof CSSProperties)[] | null;
  positionModifiers: DraggableModifier<S>[];
  applyPosition: (data: {
    draggable: Draggable<S>;
    drag: DraggableDrag<S>;
    item: DraggableDragItem<S>;
    phase: DraggableApplyPositionPhase;
  }) => void;
  computeClientRect?: (data: {
    draggable: Draggable<S>;
    drag: DraggableDrag<S>;
  }) => Readonly<Rect> | null;
  sensorProcessingMode?: DraggableSensorProcessingMode;
  dndGroups?: Set<DraggableDndGroup>;
  // Suppress the click that fires after a (pointer) drag ends. `true` (the
  // default) suppresses it whenever a drag was committed; `false` never does. A
  // function receives the drag data at drag end and returns whether to suppress,
  // for custom logic (e.g. only when the pointer actually moved).
  preventClickOnEnd?:
    boolean | ((data: { draggable: Draggable<S>; drag: DraggableDrag<S> }) => boolean);
  preventTextSelection?: boolean;
  // Controls pointer capture when a drag is confirmed. Only
  // applies when the active sensor is a PointerSensor (or a
  // subclass) using pointer events. When capture is active,
  // pointerenter/pointerleave events on other elements are
  // suppressed per the Pointer Events spec.
  //
  // Pointer capture provides two key benefits:
  //
  // 1. Iframe protection -- pointer events keep firing even
  //    when the pointer moves over iframes, which would
  //    otherwise swallow the events.
  // 2. Framework interoperability -- UI frameworks (React,
  //    Vue, etc.) may remount or move the source element
  //    during drag (e.g. list reordering). Capturing on a
  //    stable element prevents accidental drag cancellation.
  //
  // Accepted values:
  //
  // - `true` (default): capture on the first item's
  //   `ownerDocument.body`.
  // - `false`: no capture.
  // - Function: invoked once when the drag is applied; the
  //   returned element is captured. Return `null` to skip
  //   capture. Useful when pointer events should follow a
  //   custom element (e.g. a drag preview mounted to body).
  capturePointer?:
    boolean | ((data: { draggable: Draggable<S>; drag: DraggableDrag<S> }) => Element | null);
  onPrepareStart?: (drag: DraggableDrag<S>, draggable: Draggable<S>) => void;
  onStart?: (drag: DraggableDrag<S>, draggable: Draggable<S>) => void;
  onPrepareMove?: (drag: DraggableDrag<S>, draggable: Draggable<S>) => void;
  onMove?: (drag: DraggableDrag<S>, draggable: Draggable<S>) => void;
  onEnd?: (drag: DraggableDrag<S>, draggable: Draggable<S>) => void;
  onDestroy?: (draggable: Draggable<S>) => void;
}

export interface DraggableOptions<S extends Sensor> extends Partial<DraggableSettings<S>> {
  id?: DraggableId;
}

export interface DraggablePlugin {
  name: string;
  version: string;
}

export type DraggablePluginMap = Record<string, DraggablePlugin | undefined>;

export const DraggableEventType = {
  PrepareStart: 'preparestart',
  Start: 'start',
  PrepareMove: 'preparemove',
  Move: 'move',
  End: 'end',
  Destroy: 'destroy',
} as const;

export type DraggableEventType = (typeof DraggableEventType)[keyof typeof DraggableEventType];

export interface DraggableEventCallbacks<S extends Sensor> {
  [DraggableEventType.PrepareStart]: (drag: DraggableDrag<S>, draggable: Draggable<S>) => void;
  [DraggableEventType.Start]: (drag: DraggableDrag<S>, draggable: Draggable<S>) => void;
  [DraggableEventType.PrepareMove]: (drag: DraggableDrag<S>, draggable: Draggable<S>) => void;
  [DraggableEventType.Move]: (drag: DraggableDrag<S>, draggable: Draggable<S>) => void;
  [DraggableEventType.End]: (drag: DraggableDrag<S>, draggable: Draggable<S>) => void;
  [DraggableEventType.Destroy]: () => void;
}

export type DraggableEventCallback<
  S extends Sensor = Sensor,
  K extends keyof DraggableEventCallbacks<S> = keyof DraggableEventCallbacks<S>,
> = DraggableEventCallbacks<S>[K];

export const DraggableDefaultSettings: DraggableSettings<any> = {
  container: null,
  startPredicate: defaultStartPredicate,
  elements: () => null,
  frozenStyles: () => null,
  applyPosition: ({ item, phase }) => {
    const isEndPhase =
      phase === DraggableApplyPositionPhase.End || phase === DraggableApplyPositionPhase.EndAlign;
    const [containerMatrix, inverseContainerMatrix] = item.getContainerMatrix();
    const [_dragContainerMatrix, inverseDragContainerMatrix] = item.getDragContainerMatrix();
    const {
      position,
      alignmentOffset,
      containerOffset,
      elementTransformMatrix,
      elementTransformOrigin,
      elementOffsetMatrix,
    } = item;
    const { x: oX, y: oY, z: oZ } = elementTransformOrigin;
    const needsOriginOffset =
      !elementTransformMatrix.isIdentity && (oX !== 0 || oY !== 0 || oZ !== 0);
    const tX = position.x + alignmentOffset.x + containerOffset.x;
    const tY = position.y + alignmentOffset.y + containerOffset.y;

    // Reset the matrix to identity.
    resetMatrix(ELEMENT_MATRIX!);

    // First of all negate the element's transform origin.
    if (needsOriginOffset) {
      if (oZ === 0) {
        ELEMENT_MATRIX!.translateSelf(-oX, -oY);
      } else {
        ELEMENT_MATRIX!.translateSelf(-oX, -oY, -oZ);
      }
    }

    // Invert the current container's matrix, so we can apply the
    // translation in world space coordinates. If this is the end phase the
    // element will have been appended back to the original container if
    // there was a drag container defined. Otherwise the element will be
    // appended to the drag container (if defined).
    if (isEndPhase) {
      if (!inverseContainerMatrix.isIdentity) {
        ELEMENT_MATRIX!.multiplySelf(inverseContainerMatrix);
      }
    } else {
      if (!inverseDragContainerMatrix.isIdentity) {
        ELEMENT_MATRIX!.multiplySelf(inverseDragContainerMatrix);
      }
    }

    // Apply the translation (in world space coordinates).
    ELEMENT_MATRIX!.translateSelf(tX, tY);

    // Apply the element's original container's world matrix so we can apply
    // the element's original transform as if it was in the original
    // container's local space coordinates.
    if (!containerMatrix.isIdentity) {
      ELEMENT_MATRIX!.multiplySelf(containerMatrix);
    }

    // Undo the transform origin negation.
    if (needsOriginOffset) {
      ELEMENT_MATRIX!.translateSelf(oX, oY, oZ);
    }

    // Apply the element's original transform.
    if (!elementTransformMatrix.isIdentity) {
      ELEMENT_MATRIX!.multiplySelf(elementTransformMatrix);
    }

    // Apply the element's offset matrix. The offset matrix is in practice the
    // inverse transform matrix of the element's individual transforms
    // (translate, rotate and scale). These individual transforms are applied
    // before the element's transform matrix, so we need to premultiply the
    // final matrix with the offset matrix.
    if (!elementOffsetMatrix.isIdentity) {
      ELEMENT_MATRIX!.preMultiplySelf(elementOffsetMatrix);
    }

    // Apply the matrix to the element.
    item.element.style.transform = `${ELEMENT_MATRIX!}`;
  },
  computeClientRect: ({ drag }) => {
    return drag.items[0]?.clientRect ?? null;
  },
  positionModifiers: [startOffsetModifier],
  sensorProcessingMode: DraggableSensorProcessingMode.Sampled,
  dndGroups: undefined,
  preventClickOnEnd: true,
  preventTextSelection: true,
  capturePointer: true,
} as const;

export class Draggable<
  S extends Sensor = Sensor,
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  P extends DraggablePluginMap = {},
> {
  readonly id: DraggableId;
  protected _sensors: readonly S[];
  readonly settings: DraggableSettings<S>;
  readonly plugins: P;
  readonly drag: DraggableDrag<S> | null;
  readonly isDestroyed: boolean;
  protected _sensorData: Map<
    S,
    {
      predicateState: DraggableStartPredicateState;
      predicateEvent: S['_events_type']['start'] | S['_events_type']['move'] | null;
      predicateData: DraggablePredicateData;
      onMove: (e: Parameters<Draggable<S, P>['_onMove']>[0]) => void;
      onEnd: (e: Parameters<Draggable<S, P>['_onEnd']>[0]) => void;
    }
  >;
  protected _emitter: Emitter<{
    [K in keyof DraggableEventCallbacks<S>]: DraggableEventCallbacks<S>[K];
  }>;
  protected _startPhase: DragStartPhase;
  protected _startId: symbol;
  protected _moveId: symbol;
  protected _alignId: symbol;
  // A motion sensor can queue the next frame before this one reads its input.
  // Track new input separately from the move ready for the write phase.
  protected _pendingMoveMode: DraggableSensorProcessingMode | null = null;
  protected _hasPreparedMove = false;
  protected _preparingMove: DraggableDrag<S>['moveEvent'] | null = null;
  protected _modifierData: DraggableModifierData<S>;
  protected _releaseTextSelection: (() => void) | null = null;

  protected _scrollRoots: Set<ShadowRoot> = new Set();

  protected _scrollWindow: Window | null = null;

  protected _pointerCaptureTarget: Element | null = null;

  protected _pointerCaptureId: number | null = null;

  constructor(sensors: readonly S[], options: DraggableOptions<S> = {}) {
    const { id = Symbol(), ...restOptions } = options;
    this.id = id;
    this._sensors = sensors;
    this.settings = this._parseSettings(restOptions as Partial<DraggableSettings<S>>);
    this.plugins = {} as P;
    this.drag = null;
    this.isDestroyed = false;

    this._sensorData = new Map();
    this._emitter = new Emitter();
    this._startPhase = DragStartPhase.None;
    this._startId = Symbol();
    this._moveId = Symbol();
    this._alignId = Symbol();
    this._modifierData = {
      draggable: this,
      drag: null!,
      item: null!,
      phase: DraggableModifierPhase.Start,
    };

    // Bind methods (that need binding).
    this._onMove = this._onMove.bind(this);
    this._onScroll = this._onScroll.bind(this);
    this._onEnd = this._onEnd.bind(this);
    this._applyStart = this._applyStart.bind(this);
    this._prepareMove = this._prepareMove.bind(this);
    this._applyMove = this._applyMove.bind(this);
    this._prepareAlign = this._prepareAlign.bind(this);
    this._applyAlign = this._applyAlign.bind(this);

    // Bind sensors.
    this._sensors.forEach((sensor) => {
      this._bindSensor(sensor);
    });
  }

  get sensors(): ReadonlyArray<S> {
    return this._sensors;
  }

  set sensors(sensors: readonly S[]) {
    const currentSensors = this._sensors;

    // Early return if same array reference.
    if (sensors === currentSensors) return;

    // Find sensors to remove and add.
    const sensorsToRemove = currentSensors.filter((s) => !sensors.includes(s));
    const sensorsToAdd = sensors.filter((s) => !currentSensors.includes(s));

    // Update internal array.
    this._sensors = sensors;

    // Unbind removed sensors.
    sensorsToRemove.forEach((sensor) => {
      this._unbindSensor(sensor);
    });

    // Bind added sensors.
    sensorsToAdd.forEach((sensor) => {
      this._bindSensor(sensor);
    });

    // If there is an active drag and a sensor being removed is the active drag
    // sensor, stop the drag. We do this as the last step to prevent recursion
    // causing issues. E.g. if sensors are set again due to the stop() call it
    // would cause wrong order of events.
    const activeSensor = this.drag?.sensor;
    if (activeSensor && sensorsToRemove.includes(activeSensor)) {
      this.stop();
    }
  }

  protected _bindSensor(sensor: S) {
    this._sensorData.set(sensor, {
      predicateState: DraggableStartPredicateState.Pending,
      predicateEvent: null,
      predicateData: {},
      onMove: (e) => this._onMove(e, sensor),
      onEnd: (e) => this._onEnd(e, sensor),
    });
    const { onMove, onEnd } = this._sensorData.get(sensor)!;
    sensor.on(SensorEventType.Start, onMove, onMove);
    sensor.on(SensorEventType.Move, onMove, onMove);
    sensor.on(SensorEventType.Cancel, onEnd, onEnd);
    sensor.on(SensorEventType.End, onEnd, onEnd);
  }

  protected _unbindSensor(sensor: S) {
    const sensorData = this._sensorData.get(sensor);
    if (!sensorData) return;

    const { onMove, onEnd } = sensorData;
    sensor.off(SensorEventType.Start, onMove);
    sensor.off(SensorEventType.Move, onMove);
    sensor.off(SensorEventType.Cancel, onEnd);
    sensor.off(SensorEventType.End, onEnd);

    this._resetPredicateData(sensorData);
    this._sensorData.delete(sensor);
  }

  // Invoke a start predicate's optional teardown and replace the sensor's
  // predicate data with a fresh object. Called on every transition back to a
  // pending/rejected predicate state and on unbind — never while a drag stays
  // resolved (the resolving sensor's teardown defers to drag end).
  protected _resetPredicateData(sensorData: { predicateData: DraggablePredicateData }) {
    sensorData.predicateData.onReset?.();
    sensorData.predicateData = {};
  }

  protected _parseSettings(
    options?: Partial<this['settings']>,
    defaults: this['settings'] = DraggableDefaultSettings,
  ): this['settings'] {
    const {
      container = defaults.container,
      startPredicate = defaults.startPredicate,
      elements = defaults.elements,
      frozenStyles = defaults.frozenStyles,
      positionModifiers = defaults.positionModifiers,
      applyPosition = defaults.applyPosition,
      computeClientRect = defaults.computeClientRect,
      sensorProcessingMode = defaults.sensorProcessingMode,
      dndGroups = defaults.dndGroups,
      preventClickOnEnd = defaults.preventClickOnEnd,
      preventTextSelection = defaults.preventTextSelection,
      capturePointer = defaults.capturePointer,
      onPrepareStart = defaults.onPrepareStart,
      onStart = defaults.onStart,
      onPrepareMove = defaults.onPrepareMove,
      onMove = defaults.onMove,
      onEnd = defaults.onEnd,
      onDestroy = defaults.onDestroy,
    } = options || {};

    return {
      container,
      startPredicate,
      elements,
      frozenStyles,
      positionModifiers,
      applyPosition,
      computeClientRect,
      sensorProcessingMode,
      dndGroups,
      preventClickOnEnd,
      preventTextSelection,
      capturePointer,
      onPrepareStart,
      onStart,
      onPrepareMove,
      onMove,
      onEnd,
      onDestroy,
    };
  }

  protected _emit<K extends keyof DraggableEventCallbacks<S>>(
    type: K,
    ...e: Parameters<DraggableEventCallbacks<S>[K]>
  ) {
    this._emitter.emit(type, ...e);
  }

  protected _onMove(e: S['_events_type']['start'] | S['_events_type']['move'], sensor: S) {
    const sensorData = this._sensorData.get(sensor);
    if (!sensorData) return;

    switch (sensorData.predicateState) {
      case DraggableStartPredicateState.Pending: {
        this.evaluateStartPredicate(sensor, e);
        break;
      }
      case DraggableStartPredicateState.Resolved: {
        const drag = this.drag;
        if (!drag || drag.isEnded) return;

        // Only copy the sample if a callback sends new input during preparation.
        if (this._preparingMove === drag.moveEvent) {
          this._preparingMove = { ...drag.moveEvent };
        }
        Object.assign(drag.moveEvent, e);
        this._pendingMoveMode =
          this.settings.sensorProcessingMode ?? DraggableSensorProcessingMode.Sampled;

        if (this._pendingMoveMode === DraggableSensorProcessingMode.Immediate) {
          this._flushImmediateMove();
        } else {
          ticker.once(tickerPhases.read, this._prepareMove, this._moveId);
          ticker.once(tickerPhases.write, this._applyMove, this._moveId);
        }
        break;
      }
    }
  }

  protected _onScroll() {
    this.align();
  }

  protected _bindScrollListeners(drag: DraggableDrag<S>) {
    const roots = this._scrollRoots;
    const visited = new Set<Element>();

    for (const item of drag.items) {
      addShadowRoots(item.element, roots, visited);
      if (item.dragContainer !== item.elementContainer) {
        addShadowRoots(item.dragContainer, roots, visited);
      }
    }

    this._scrollWindow = resolveDragDocument(drag).defaultView;
    this._scrollWindow?.addEventListener('scroll', this._onScroll, SCROLL_LISTENER_OPTIONS);
    roots.forEach((root) => {
      root.addEventListener('scroll', this._onScroll, SCROLL_LISTENER_OPTIONS);
    });
  }

  protected _unbindScrollListeners() {
    this._scrollWindow?.removeEventListener('scroll', this._onScroll, SCROLL_LISTENER_OPTIONS);
    this._scrollWindow = null;
    this._scrollRoots.forEach((root) => {
      root.removeEventListener('scroll', this._onScroll, SCROLL_LISTENER_OPTIONS);
    });
    this._scrollRoots.clear();
  }

  protected _onEnd(e: S['_events_type']['end'] | S['_events_type']['cancel'], sensor: S) {
    const sensorData = this._sensorData.get(sensor);
    if (!sensorData) return;

    // If there is no active drag yet, let's reset the sensor's start predicate
    // so that it can try starting drag again.
    if (!this.drag) {
      sensorData.predicateState = DraggableStartPredicateState.Pending;
      sensorData.predicateEvent = null;
      this._resetPredicateData(sensorData);
    }
    // Otherwise, if drag is active AND the sensor is the one that triggered the
    // drag process, let's reset all sensors' start predicate states. The
    // predicate-data teardown (including the resolving sensor's deferred
    // teardown) happens in `stop()` below, the single drag-end chokepoint.
    else if (sensorData.predicateState === DraggableStartPredicateState.Resolved) {
      (this.drag as Writeable<typeof this.drag>).endEvent = { ...e };
      this._sensorData.forEach((data) => {
        data.predicateState = DraggableStartPredicateState.Pending;
        data.predicateEvent = null;
      });
      this.stop();
    }
  }

  protected _cancelTicks() {
    this._pendingMoveMode = null;
    this._hasPreparedMove = false;
    this._preparingMove = null;
    ticker.off(tickerPhases.read, this._startId);
    ticker.off(tickerPhases.write, this._startId);
    ticker.off(tickerPhases.read, this._moveId);
    ticker.off(tickerPhases.write, this._moveId);
    ticker.off(tickerPhases.read, this._alignId);
    ticker.off(tickerPhases.write, this._alignId);
  }

  protected _prepareStart(immediate = false) {
    const drag = this.drag;
    if (!drag || this._startPhase !== DragStartPhase.Init) return;

    // Update start phase.
    this._startPhase = DragStartPhase.Prepare;

    try {
      // The preview hooks validate the container while resolving elements.
      const elements = this.settings.elements({ draggable: this, drag }) || [];
      (drag as Writeable<typeof drag>).items = elements.map(
        (element) => new DraggableDragItem(element, this),
      );
    } catch (error) {
      if (!(error instanceof InvalidDragItemError)) throw error;

      // Validation failed before any start events or reparenting.
      this._cancelTicks();
      this._startPhase = DragStartPhase.None;
      (this as Writeable<this>).drag = null;
      this._sensorData.forEach((data) => {
        data.predicateState =
          data.predicateState === DraggableStartPredicateState.Resolved
            ? DraggableStartPredicateState.Rejected
            : DraggableStartPredicateState.Pending;
        this._resetPredicateData(data);
      });

      drag['_onStartResolved']?.(false);

      // Throwing from a scheduled start would abort the shared frame.
      if (immediate) throw error;
      window.reportError(error);
      return;
    }

    // Apply modifiers for the start phase.
    this._applyModifiers(DraggableModifierPhase.Start, 0, 0);

    // Emit preparestart event.
    this._emit(DraggableEventType.PrepareStart, drag, this);

    // Call onPrepareStart callback.
    this.settings.onPrepareStart?.(drag, this);

    this._startPhase = DragStartPhase.FinishPrepare;
  }

  protected _applyStart() {
    const drag = this.drag;
    if (!drag || this._startPhase !== DragStartPhase.FinishPrepare) return;

    // Update start phase.
    this._startPhase = DragStartPhase.Apply;

    // NB: The click-after-drag suppression (`preventClickOnEnd`) is armed in
    // `stop()`, not here — a custom function depends on what happened during the
    // drag, which is only known at drag end, and `stop()` runs synchronously on
    // pointerup, before the native click, so the capture-phase blocker still
    // installs in time.

    // Default to the first item's document body. Itemless drags need
    // a custom target. Capture can fail if the pointer has already ended.
    if (this.settings.capturePointer) {
      const sensor = drag.sensor;
      if (sensor instanceof PointerSensor && sensor.drag) {
        let target: Element | null = null;
        if (typeof this.settings.capturePointer === 'function') {
          target = this.settings.capturePointer({ draggable: this, drag });
        } else {
          target = drag.items[0]?.element?.ownerDocument?.body ?? null;
        }
        if (target) {
          try {
            target.setPointerCapture(sensor.drag.pointerId);
            this._pointerCaptureTarget = target;
            this._pointerCaptureId = sensor.drag.pointerId;
          } catch {
            // Silently ignore if capture fails (e.g., invalid pointer id).
          }
        }
      }
    }

    this._bindScrollListeners(drag);

    for (const item of drag.items) {
      // Append element within the container element if such is provided.
      if (item.dragContainer !== item.elementContainer) {
        moveBefore(item.dragContainer, item.element);
      }

      // Freeze element's props if such are provided.
      if (item.frozenStyles) {
        Object.assign(item.element.style, item.frozenStyles);
      }

      // Set element's start position.
      this.settings.applyPosition({
        phase: DraggableApplyPositionPhase.Start,
        draggable: this,
        drag,
        item,
      });
    }

    // Compute the start offset (if needed).
    for (const item of drag.items) {
      const containerMatrix = item.getContainerMatrix()[0];
      const dragContainerMatrix = item.getDragContainerMatrix()[0];

      // If both container matrices are equal, we can skip the computation.
      if (areMatricesEqual(containerMatrix, dragContainerMatrix)) {
        continue;
      }

      // We can also skip computation if both matrices contain only 2D
      // translations.
      if (!isMatrixWarped(containerMatrix) && !isMatrixWarped(dragContainerMatrix)) {
        continue;
      }

      const rect = item.element.getBoundingClientRect();
      const { alignmentOffset } = item;

      // Round the align diff to nearest 3rd decimal to avoid applying it if
      // the value is so small that it's not visible.
      alignmentOffset.x += roundNumber(item.clientRect.x - rect.x, 3);
      alignmentOffset.y += roundNumber(item.clientRect.y - rect.y, 3);
    }

    // Apply start offset (if needed).
    for (const item of drag.items) {
      const { alignmentOffset } = item;
      if (alignmentOffset.x !== 0 || alignmentOffset.y !== 0) {
        this.settings.applyPosition({
          phase: DraggableApplyPositionPhase.StartAlign,
          draggable: this,
          drag,
          item,
        });
      }
    }

    // Suppress native text selection document-wide for the duration of the
    // committed drag. Only acquire the lock while the drag is still live
    // because `stop()` can finish a pending start after marking it ended. The
    // default predicate also holds a lock for the gesture; ref-counting
    // composes the two cleanly.
    if (this.settings.preventTextSelection && !drag.isEnded) {
      this._releaseTextSelection?.();
      const releases: (() => void)[] = [lockTextSelection(resolveDragDocument(drag))];
      this._scrollRoots.forEach((root) => {
        const release = lockShadowRootSelection(root);
        if (release) releases.push(release);
      });
      this._releaseTextSelection = () => {
        for (const release of releases) release();
      };
    }

    // Mount preview content after the items have been measured and moved.
    const onStartResolved = drag['_onStartResolved'];
    if (onStartResolved) {
      drag['_onStartResolved'] = undefined;
      onStartResolved(true);
    }

    // Emit start event.
    this._emit(DraggableEventType.Start, drag, this);

    // Call onStart callback.
    this.settings.onStart?.(drag, this);

    this._startPhase = DragStartPhase.FinishApply;
    this._flushImmediateMove();
  }

  // Release the committed-drag text-selection lock.
  protected _releaseTextSelectionLock() {
    this._releaseTextSelection?.();
    this._releaseTextSelection = null;
  }

  protected _prepareMove() {
    const drag = this.drag;
    if (
      !this._pendingMoveMode ||
      !drag ||
      drag.isEnded ||
      this._startPhase === DragStartPhase.Init
    ) {
      return;
    }
    this._pendingMoveMode = null;

    // Compare the latest sensor position with the last processed position.
    const { moveEvent, prevMoveEvent } = drag;
    const diffX = moveEvent.x - prevMoveEvent.x;
    const diffY = moveEvent.y - prevMoveEvent.y;

    if (diffX || diffY) {
      this._preparingMove = moveEvent;
      this._applyModifiers(DraggableModifierPhase.Move, diffX, diffY);
      this._emit(DraggableEventType.PrepareMove, drag, this);
      if (drag.isEnded) return;

      this.settings.onPrepareMove?.(drag, this);
      if (drag.isEnded) return;

      Object.assign(prevMoveEvent, this._preparingMove);
      this._preparingMove = null;
    }

    this._hasPreparedMove = true;
  }

  protected _applyMove() {
    const drag = this.drag;
    if (!this._hasPreparedMove || !drag || drag.isEnded) return;

    // Reset movement diff and move the element.
    for (const item of drag.items) {
      item['_moveDiff'].x = 0;
      item['_moveDiff'].y = 0;

      this.settings.applyPosition({
        phase: DraggableApplyPositionPhase.Move,
        draggable: this,
        drag,
        item,
      });
    }

    // Emit move event.
    this._emit(DraggableEventType.Move, drag, this);

    // Make sure that the drag is still active.
    if (drag.isEnded) return;

    // Call onMove callback.
    this.settings.onMove?.(drag, this);

    this._hasPreparedMove = false;
    this._flushImmediateMove();
  }

  // Input can arrive while a start or move is being prepared. Finish the
  // current write before processing that input, even if the mode changed.
  protected _flushImmediateMove() {
    if (
      this._pendingMoveMode === DraggableSensorProcessingMode.Immediate &&
      !this._hasPreparedMove &&
      !this._preparingMove &&
      this._startPhase === DragStartPhase.FinishApply
    ) {
      this._prepareMove();
      this._applyMove();
    }
  }

  protected _prepareAlign() {
    const { drag } = this;
    if (!drag || drag.isEnded) return;

    for (const item of drag.items) {
      const { x, y } = item.element.getBoundingClientRect();

      // Note that we INTENTIONALLY DO NOT UPDATE THE CLIENT RECT COORDINATES
      // here. The point of this method is to update the POSITION of the
      // draggable item based on how much the client rect has drifted so that
      // the element is visually repositioned to the correct place.

      // Update horizontal position data.
      const alignDiffX = item.clientRect.x - item['_moveDiff'].x - x;
      item.alignmentOffset.x = item.alignmentOffset.x - item['_alignDiff'].x + alignDiffX;
      item['_alignDiff'].x = alignDiffX;

      // Update vertical position data.
      const alignDiffY = item.clientRect.y - item['_moveDiff'].y - y;
      item.alignmentOffset.y = item.alignmentOffset.y - item['_alignDiff'].y + alignDiffY;
      item['_alignDiff'].y = alignDiffY;
    }
  }

  protected _applyAlign() {
    const { drag } = this;
    if (!drag || drag.isEnded) return;

    for (const item of drag.items) {
      item['_alignDiff'].x = 0;
      item['_alignDiff'].y = 0;

      this.settings.applyPosition({
        phase: DraggableApplyPositionPhase.Align,
        draggable: this,
        drag,
        item,
      });
    }
  }

  protected _applyModifiers(phase: DraggableModifierPhase, changeX: number, changeY: number) {
    const { drag } = this;
    if (!drag) return;

    const positionModifiers = this.settings.positionModifiers;
    const modifierData = this._modifierData;
    modifierData.drag = drag;

    for (const item of drag.items) {
      let positionChange = POSITION_CHANGE;
      positionChange.x = changeX;
      positionChange.y = changeY;
      modifierData.item = item;
      modifierData.phase = phase;
      for (const modifier of positionModifiers) {
        positionChange = modifier(positionChange, modifierData);
      }
      item.position.x += positionChange.x;
      item.position.y += positionChange.y;
      item.clientRect.x += positionChange.x;
      item.clientRect.y += positionChange.y;
      if (phase === 'move') {
        item['_moveDiff'].x += positionChange.x;
        item['_moveDiff'].y += positionChange.y;
      }
    }
  }

  on<T extends keyof DraggableEventCallbacks<S>>(
    type: T,
    listener: DraggableEventCallbacks<S>[T],
    listenerId?: SensorEventListenerId,
  ): SensorEventListenerId {
    return this._emitter.on(type, listener, listenerId);
  }

  off<T extends keyof DraggableEventCallbacks<S>>(
    type: T,
    listenerId: SensorEventListenerId,
  ): void {
    this._emitter.off(type, listenerId);
  }

  evaluateStartPredicate(
    sensor: S,
    e?: S['_events_type']['start'] | S['_events_type']['move'],
  ): boolean | undefined {
    const sensorData = this._sensorData.get(sensor);
    if (!sensorData || sensorData.predicateState !== DraggableStartPredicateState.Pending) {
      return undefined;
    }

    const event = e || sensorData.predicateEvent;
    if (!event) return undefined;

    sensorData.predicateEvent = event;

    // Check if drag should start.
    const shouldStart = this.settings.startPredicate({
      draggable: this,
      sensor,
      event,
      predicateData: sensorData.predicateData,
    });

    // Resolve procedure (start move process).
    if (shouldStart === true) {
      this.resolveStartPredicate(sensor, event);
    }
    // Reject procedure.
    else if (shouldStart === false) {
      this.rejectStartPredicate(sensor);
    }

    return shouldStart;
  }

  resolveStartPredicate(sensor: S, e?: S['_events_type']['start'] | S['_events_type']['move']) {
    const sensorData = this._sensorData.get(sensor);
    if (!sensorData) return;

    const startEvent = e || sensorData.predicateEvent;

    if (sensorData.predicateState === DraggableStartPredicateState.Pending && startEvent) {
      // Update start phase.
      this._startPhase = DragStartPhase.Init;

      // Resolve the provided sensor's start predicate.
      sensorData.predicateState = DraggableStartPredicateState.Resolved;
      sensorData.predicateEvent = null;

      const drag = new DraggableDrag(sensor, startEvent);
      (this as Writeable<this>).drag = drag;

      // Reject other sensors' start predicates. The resolving sensor keeps its
      // predicate data (its teardown defers to drag end).
      this._sensorData.forEach((data, s) => {
        if (s === sensor) return;
        data.predicateState = DraggableStartPredicateState.Rejected;
        data.predicateEvent = null;
        this._resetPredicateData(data);
      });

      // Queue drag start.
      if (this.settings.sensorProcessingMode === DraggableSensorProcessingMode.Immediate) {
        this._prepareStart(true);
        this._applyStart();
      } else {
        // Canceling the drag can't remove callbacks from a running tick.
        ticker.once(
          tickerPhases.read,
          () => {
            if (this.drag === drag) this._prepareStart();
          },
          this._startId,
        );
        ticker.once(tickerPhases.write, this._applyStart, this._startId);
      }
    }
  }

  rejectStartPredicate(sensor: S) {
    const sensorData = this._sensorData.get(sensor);
    if (sensorData?.predicateState === DraggableStartPredicateState.Pending) {
      sensorData.predicateState = DraggableStartPredicateState.Rejected;
      sensorData.predicateEvent = null;
      this._resetPredicateData(sensorData);
    }
  }

  stop() {
    // Release the committed-drag text-selection lock.
    this._releaseTextSelectionLock();

    const drag = this.drag;
    if (!drag || drag.isEnded) return;

    // Throw an error if drag is being stopped in the middle of the start
    // prepare or apply process. This is not allowed.
    if (this._startPhase === DragStartPhase.Prepare || this._startPhase === DragStartPhase.Apply) {
      throw new Error('Cannot stop drag start process at this point');
    }

    // Mark drag process as ended.
    (drag as Writeable<typeof drag>).isEnded = true;

    // The drag has ended, so tear down every sensor's predicate data here
    // (the single drag-end chokepoint — reached via sensor end, `destroy()`,
    // or a direct `stop()` call). This is where the resolving sensor's
    // deferred teardown (e.g. the default touch long-press listeners/timer)
    // fires. Non-resolved sensors were already reset when they were rejected,
    // so this is a no-op for them.
    this._sensorData.forEach((data) => this._resetPredicateData(data));

    // A quick release can arrive before the first sampled frame. Finish
    // the pending start here. Queued moves are discarded by _cancelTicks.
    this._prepareStart();
    if (this.drag !== drag) return;
    this._applyStart();

    // Suppress the click that fires after a pointer drag ends. This is a
    // PointerSensor-only concern. Decided here, after any pending start work,
    // so a custom function observes the initialized drag data. `stop()` runs
    // synchronously on pointerup, before the native click, so the
    // capture-phase blocker still installs in time.
    const preventClick = this.settings.preventClickOnEnd;
    if (preventClick && drag.sensor instanceof PointerSensor) {
      const suppress =
        typeof preventClick === 'function' ? preventClick({ draggable: this, drag }) : true;
      if (suppress) {
        drag.sensor.preventClickOnEnd();
      }
    }

    // Reset drag start phase.
    this._startPhase = DragStartPhase.None;

    // Cancel all queued ticks.
    this._cancelTicks();

    // Unbind scroll listeners.
    this._unbindScrollListeners();

    // Release pointer capture if it was set.
    if (this._pointerCaptureTarget && this._pointerCaptureId !== null) {
      try {
        this._pointerCaptureTarget.releasePointerCapture(this._pointerCaptureId);
      } catch {
        // Silently ignore if release fails (e.g., pointer already released).
      }
      this._pointerCaptureTarget = null;
      this._pointerCaptureId = null;
    }

    // Apply modifiers for the end phase.
    this._applyModifiers(DraggableModifierPhase.End, 0, 0);

    restoreItems(drag.items);

    for (const item of drag.items) {
      // Reset alignment and container offsets for reparented elements.
      if (item.elementContainer !== item.dragContainer) {
        item.alignmentOffset.x = 0;
        item.alignmentOffset.y = 0;
        item.containerOffset.x = 0;
        item.containerOffset.y = 0;
      }

      // Unfreeze element's props if such are provided.
      if (item.unfrozenStyles) {
        for (const key in item.unfrozenStyles) {
          item.element.style[key as keyof CSSProperties] =
            item.unfrozenStyles[key as keyof CSSProperties] || '';
        }
      }

      // Set (maybe) final position after drag.
      this.settings.applyPosition({
        phase: DraggableApplyPositionPhase.End,
        draggable: this,
        drag,
        item,
      });
    }

    // Make sure that all elements that were reparented during the drag
    // process are actually aligned with the item's cached client rect data.
    // NB: This procedure causes a reflow, but it's necessary to ensure that
    // the elements are visually aligned correctly. We do the DOM reading in a
    // separate loop to avoid layout thrashing more than necessary.
    for (const item of drag.items) {
      if (item.elementContainer !== item.dragContainer) {
        const itemRect = item.element.getBoundingClientRect();
        // Round the align diff to nearest 3rd decimal to avoid applying it if
        // the value is so small that it's not visible.
        item.alignmentOffset.x = roundNumber(item.clientRect.x - itemRect.x, 3);
        item.alignmentOffset.y = roundNumber(item.clientRect.y - itemRect.y, 3);
      }
    }

    // Apply final alignment to all the elements that need it.
    for (const item of drag.items) {
      if (
        item.elementContainer !== item.dragContainer &&
        (item.alignmentOffset.x !== 0 || item.alignmentOffset.y !== 0)
      ) {
        this.settings.applyPosition({
          phase: DraggableApplyPositionPhase.EndAlign,
          draggable: this,
          drag,
          item,
        });
      }
    }

    // Emit end event.
    this._emit(DraggableEventType.End, drag, this);

    // Call onEnd callback.
    this.settings.onEnd?.(drag, this);

    // Reset drag data.
    (this as Writeable<this>).drag = null;

    // Reset modifier data.
    const modifierData = this._modifierData;
    modifierData.drag = null!;
    modifierData.item = null!;
  }

  align(instant = false) {
    // Before the start write, the initial offset would look like drift.
    if (!this.drag || this.drag.isEnded || this._startPhase < DragStartPhase.Apply) return;
    if (instant || this.settings.sensorProcessingMode === DraggableSensorProcessingMode.Immediate) {
      this._prepareAlign();
      this._applyAlign();
    } else {
      ticker.once(tickerPhases.read, this._prepareAlign, this._alignId);
      ticker.once(tickerPhases.write, this._applyAlign, this._alignId);
    }
  }

  getClientRect() {
    const { drag, settings } = this;
    if (!drag) return null;
    return settings.computeClientRect?.({ draggable: this, drag }) || null;
  }

  updateSettings(options: Partial<this['settings']>) {
    const prevCapturePointer = this.settings.capturePointer;
    const prevStartPredicate = this.settings.startPredicate;
    (this as Writeable<this>).settings = this._parseSettings(options, this.settings);

    // If the start predicate was swapped, reset the predicate data of every
    // sensor that isn't currently driving an active drag. This releases any
    // resources the previous predicate set up for an in-flight (pending)
    // gesture — e.g. long-press timers/listeners — instead of leaving them to
    // linger until the gesture ends, and hands the new predicate a clean slate.
    // The active (resolved) sensor is left untouched: its predicate data may
    // hold teardown that must survive until the drag actually ends.
    if (prevStartPredicate !== this.settings.startPredicate) {
      this._sensorData.forEach((data) => {
        if (data.predicateState !== DraggableStartPredicateState.Resolved) {
          this._resetPredicateData(data);
        }
      });
    }

    // If capturePointer was disabled during an active drag,
    // release immediately.
    if (prevCapturePointer && !this.settings.capturePointer && this._pointerCaptureTarget) {
      if (this._pointerCaptureId !== null) {
        try {
          this._pointerCaptureTarget.releasePointerCapture(this._pointerCaptureId);
        } catch {
          // Silently ignore.
        }
      }
      this._pointerCaptureTarget = null;
      this._pointerCaptureId = null;
    }
  }

  use<SS extends S, PP extends P>(plugin: (draggable: this) => Draggable<SS, PP>) {
    return plugin(this);
  }

  destroy() {
    if (this.isDestroyed) return;
    (this as Writeable<this>).isDestroyed = true;

    this.stop();

    // Reset every sensor's predicate data.
    this._sensorData.forEach((data) => this._resetPredicateData(data));

    this._sensors.forEach((sensor) => {
      this._unbindSensor(sensor);
    });

    this._emit(DraggableEventType.Destroy);

    this.settings.onDestroy?.(this);

    this._emitter.off();
  }
}
