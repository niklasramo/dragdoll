[Draggable Modifiers](/draggable-modifiers) →

# Start Offset Modifier

Offsets the dragged element's position on drag start to compensate for any cursor/pointer movement that occurred before the drag was initiated. This is useful when using a deferred [`startPredicate`](/draggable#startpredicate) (e.g. a distance threshold or touch long-press), where the sensor moves before the drag begins.

> [!NOTE]
> This modifier is included in the `Draggable`'s default [`positionModifiers`](/draggable#positionmodifiers), so it is active out of the box and pairs with the default [`startPredicate`](/draggable#startpredicate). You only need to reference it explicitly when you **override** `positionModifiers` and want to keep the start-offset behavior — in which case include it in your array (typically first).

For a custom sensor, provide `startX` and `startY` on `sensor.drag` or on the event that starts the drag. The modifier prefers the coordinates on `sensor.drag` and does nothing if either coordinate is missing. The exported `StartOffsetSensor` and `StartOffsetSensorEvents` types describe these optional fields.

## Example

```ts
import { Draggable } from 'dragdoll/draggable';
import { PointerSensor } from 'dragdoll/sensors/pointer';
import { startOffsetModifier } from 'dragdoll';
import { createContainmentModifier } from 'dragdoll/draggable/modifiers/containment';

const element = document.querySelector('.draggable') as HTMLElement;
const pointerSensor = new PointerSensor(element);
const draggable = new Draggable([pointerSensor], {
  elements: () => [element],
  // Overriding positionModifiers drops the default startOffsetModifier, so
  // re-include it (first) to keep the element glued to the pointer when the
  // default predicate's threshold / long-press defers the start.
  positionModifiers: [
    startOffsetModifier,
    createContainmentModifier(() => ({
      x: 0,
      y: 0,
      width: window.innerWidth,
      height: window.innerHeight,
    })),
  ],
});
```

## Syntax

```ts
declare const startOffsetModifier: DraggableModifier<Sensor>;
```

## Returns

A [modifier](/draggable#draggablemodifier) function that can be provided to the [`positionModifiers`](/draggable#positionmodifiers) option of the [`Draggable`](/draggable) constructor. Typed against the base [`Sensor`](/sensor) (it only reads optional `startX`/`startY`), so it composes with any sensor type without a cast.
