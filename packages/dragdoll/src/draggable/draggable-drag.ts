import type { Sensor } from '../sensors/sensor.js';
import type { Point } from '../types.js';
import type { DraggableDragItem } from './draggable-drag-item.js';

export class DraggableDrag<S extends Sensor> {
  readonly sensor: S;
  readonly startEvent: S['_events_type']['start'] | S['_events_type']['move'];
  readonly prevMoveEvent: S['_events_type']['start'] | S['_events_type']['move'];
  readonly moveEvent: S['_events_type']['start'] | S['_events_type']['move'];
  readonly endEvent:
    S['_events_type']['end'] | S['_events_type']['cancel'] | S['_events_type']['destroy'] | null;
  readonly items: DraggableDragItem[];
  readonly isEnded: boolean;
  // Consumer-controlled metadata bag, scoped to a single drag. A new
  // DraggableDrag is constructed per drag so this is naturally fresh.
  data: { [key: string]: any };
  // Framework previews commit after layout or discard rejected proxies.
  declare protected _onStartResolved?: (started: boolean) => void;
  protected _matrixCache: Map<HTMLElement | SVGSVGElement, [DOMMatrix, DOMMatrix]>;
  protected _clientOffsetCache: Map<HTMLElement | SVGSVGElement | Window | Document, Point>;

  constructor(sensor: S, startEvent: S['_events_type']['start'] | S['_events_type']['move']) {
    this.sensor = sensor;
    this.startEvent = { ...startEvent };
    this.prevMoveEvent = { ...startEvent };
    this.moveEvent = { ...startEvent };
    this.endEvent = null;
    this.items = [];
    this.isEnded = false;
    this.data = {};
    this._matrixCache = new Map();
    this._clientOffsetCache = new Map();
  }
}
