[Draggable](/draggable) →

# DraggableDrag

DraggableDrag class instance holds all the information about the current drag process. It's available via the Draggable instance's [`drag`](/draggable#drag) property.

## Class

```ts
declare class DraggableDrag<S extends Sensor> {
  constructor(sensor: S, startEvent: S['_events_type']['start'] | S['_events_type']['move']);
}
```

The DraggableDrag class is a generic that accepts the following type variables:

1. **S** - A union type representing the sensor types that the DraggableDrag will use as inputs for moving the provided elements around.

The constructor accepts the following arguments:

1. **sensor**
   - The sensor instance that is tracked for this drag process.
2. **startEvent**
   - The sensor event that initiated the drag.

## Properties

All the properties are read-only.

### sensor

```ts
type sensor = S;
```

The sensor that is tracked for this drag process. Read-only.

### startEvent

```ts
type startEvent = S['_events_type']['start'] | S['_events_type']['move'];
```

A shallow copy of the event that resolved the start predicate. This can be a move event when activation is delayed. Read-only.

### prevMoveEvent

```ts
type prevMoveEvent = S['_events_type']['start'] | S['_events_type']['move'];
```

During [`preparemove`](/draggable#preparemove), this holds the last processed sensor position, initially the start position. During [`move`](/draggable#move), it holds the position DragDoll just processed. If a sensor sends new input during preparation, `moveEvent` can already be ahead of it. Copy the coordinates during `preparemove` if you need the previous values later. Read-only.

### moveEvent

```ts
type moveEvent = S['_events_type']['start'] | S['_events_type']['move'];
```

The latest sensor position, initially a copy of `startEvent`. DragDoll updates this object in place. Several sensor moves can arrive before a single frame is processed. Read-only.

### endEvent

```ts
type endEvent =
  S['_events_type']['end'] | S['_events_type']['cancel'] | S['_events_type']['destroy'] | null;
```

The sensor event that ended the drag. This will stay `null` (even when drag ends) if [`draggable.stop()`](/draggable#stop) is called manually, because there is no specific event to link the ending to. Read-only.

### items

```ts
type items = DraggableDragItem<S>[];
```

An array of [`DraggableDragItem`](/draggable-drag-item) instances, which correspond to the drag elements as provided via the [`elements`](/draggable#elements) option. Read-only.

### isEnded

```ts
type isEnded = boolean;
```

A boolean that indicates whether the drag process has ended. Read-only.

### data

```ts
type data = { [key: string]: any };
```

A consumer-controlled key-value bag scoped to a single drag. A fresh empty object is created at the start of every drag, so there's no leakage between drags and no cleanup needed.

Use this to attach per-drag metadata (the item being dragged, source/target ids, modifier-key state at drag-start, etc.) without keeping an external `Map` keyed by drag instance. Items the drag is moving have their own [`DraggableDragItem.data`](/draggable-drag-item#data) slot for per-item metadata.

See the [Per-drag custom data](/tips-and-tricks#per-drag-custom-data) tips section for the canonical "one shared Draggable backing N items" pattern.
