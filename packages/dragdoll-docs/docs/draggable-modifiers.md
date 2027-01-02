[Draggable](/draggable) →

# Draggable Modifiers

Modifiers are a powerful feature of Draggable that allow you to fully control the placement of the draggable element during every step of the drag process.

A modifier function takes the current _position change_ data, transforms it as needed and then returns the updated position change data. You can chain multiple modifiers and split the logic into smaller pieces if you wish.

The first modifier in the chain will receive the default position change data. For "move" event this is the diff between client x and y coordinates of [`moveEvent`](/draggable-drag#moveevent) and [`prevMoveEvent`](/draggable-drag#prevmoveevent). The final result, after the position change data is processed through all the modifiers, is applied to the element via [`applyPosition`](/draggable#applyposition) function.

The modifiers should be provided to the [`positionModifiers`](/draggable#positionmodifiers) option. All the provided modifiers will be called for every draggable item on every "start", "move" and "end" event. The modifier function receives the phase of the drag operation as an argument, which can be used to apply different logic based on the current phase.

You can store temporary state data, which exists only for the duration of the drag operation, within the draggable item's [`data`](/draggable-drag-item#data) object. This data is automatically discarded (along with the whole [`DraggableDragItem`](/draggable-drag-item) instance) when drag ends. Just remember to store the state under a unique key so that it doesn't clash with other systems/plugins utilizing the data object also.

The position change data object can be mutated directly so you don't have to create a new return data object for each modifier. But you _can_ also create a new object if you prefer, either way will work.

A custom list replaces the defaults. Put [`startOffsetModifier`](/draggable-start-offset-modifier) first so the remaining modifiers see movement that occurred before the drag started. For example, an axis lock can keep the first 8 px of horizontal movement when a button crosses its 5 px threshold. Omit it when your modifier supplies its own starting position, such as centering the item under the pointer.

## Example

```ts
import { Draggable, startOffsetModifier } from 'dragdoll';
import { PointerSensor } from 'dragdoll/sensors/pointer';
import { KeyboardSensor } from 'dragdoll/sensors/keyboard';

const element = document.querySelector('.draggable') as HTMLElement;
const pointerSensor = new PointerSensor(element);
const keyboardSensor = new KeyboardSensor(element);
const draggable = new Draggable([pointerSensor, keyboardSensor], {
  elements: () => [element],
  positionModifiers: [
    startOffsetModifier,
    // Allow only vertical movement.
    (change) => {
      change.x = 0;
      return change;
    },
    // Invert the vertical movement.
    (change) => {
      change.y *= -1;
      return change;
    },
  ],
});
```

## Syntax

```ts
import type { DraggableModifier } from 'dragdoll/draggable';
```

```ts
type DraggableModifier<S extends Sensor> = (
  change: { x: number; y: number },
  data: DraggableModifierData<S>,
) => { x: number; y: number };
```

## Parameters

1. **change**
   - The current change data object with `x` and `y` properties representing the change in x and y coordinates.

2. **data**
   - A [`DraggableModifierData`](/draggable#draggablemodifierdata) object containing the following properties:
     - **draggable**: The [`Draggable`](/draggable) instance.
     - **drag**: The [`DraggableDrag`](/draggable-drag) instance.
     - **item**: The [`DraggableDragItem`](/draggable-drag-item) instance.
     - **phase**: The [`phase`](/draggable#draggablemodifierphase) of the drag operation.

## Returns

Returns the updated change data object with `x` and `y` properties representing the updated change in x and y coordinates. By default the `change` object is a reusable object whose value is reset after the modifier chain has been processed. So it's okay to mutate the object directly, but not store it for later use.
