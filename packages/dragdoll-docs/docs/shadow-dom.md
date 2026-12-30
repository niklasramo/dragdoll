# Shadow DOM

DragDoll treats Shadow DOM as a normal place to build a draggable interface. Elements that are
physically inside open or closed shadow roots work with pointer and keyboard sensors, transforms,
scroll alignment, droppables, cleanup, and restoration. Light-DOM elements assigned to an exposed
open-root slot follow the slot's rendered ancestor chain. Wrappers with `display: contents` have no layout box, so DragDoll skips them when resolving positioning and clipping. Ancestors with a CSS `filter` or `backdrop-filter` can establish the positioning origin for absolute and fixed items.

The default [`container: null`](/draggable#container) is the most intuitive and safest choice: a
dragged element stays in its literal current parent, including a `ShadowRoot`. Use an explicit
container only when the drag really needs another rendering surface.

## Open root

No Shadow DOM-specific configuration is needed when the sensor observes the actual draggable
element:

```ts
import { Draggable, KeyboardSensor, PointerSensor } from 'dragdoll';

const host = document.querySelector<HTMLElement>('#card-host')!;
const root = host.attachShadow({ mode: 'open' });
const item = document.createElement('button');
item.textContent = 'Drag me';
root.append(item);

const pointerSensor = new PointerSensor(item);
const keyboardSensor = new KeyboardSensor(item);
const draggable = new Draggable([pointerSensor, keyboardSensor], {
  elements: () => [item],
});
```

The default start predicate reads the event's exposed composed path, so an interactive control
inside an open component keeps its normal click behavior when a sensor is attached higher in the
component.

## Component-owned closed root

A closed root is supported when component code retains the root reference and attaches sensors to
the actual internal draggable. Consumers do not need access through `host.shadowRoot`:

```ts
import { Draggable, KeyboardSensor, PointerSensor } from 'dragdoll';

class DraggableCard extends HTMLElement {
  #root: ShadowRoot;
  #item: HTMLButtonElement;
  #pointerSensor: PointerSensor;
  #keyboardSensor: KeyboardSensor;
  #draggable: Draggable<PointerSensor | KeyboardSensor>;

  constructor() {
    super();
    this.#root = this.attachShadow({ mode: 'closed' });
    this.#item = this.ownerDocument.createElement('button');
    this.#item.textContent = 'Drag me';
    this.#root.append(this.#item);

    this.#pointerSensor = new PointerSensor(this.#item);
    this.#keyboardSensor = new KeyboardSensor(this.#item);
    this.#draggable = new Draggable([this.#pointerSensor, this.#keyboardSensor], {
      elements: () => [this.#item],
      container: this.#root,
    });
  }

  disconnectedCallback() {
    this.#draggable.destroy();
    this.#pointerSensor.destroy();
    this.#keyboardSensor.destroy();
  }
}

customElements.define('draggable-card', DraggableCard);
```

An explicit `ShadowRoot` target may be open or closed, but it must be connected and owned by the
same document as the dragged element. The React and Solid integrations accept the same target in
`dragPreviewContainer`; their preview nodes are created in the source element's owner document.

## What is supported

| Level        | Scenario                                                                                    | Contract                                                                                                                                                |
| ------------ | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Guaranteed   | Elements physically inside open or closed roots, including nested roots                     | Pointer/mouse/touch/pen input, both keyboard sensors, 2D geometry, root scrolling, collision updates, cleanup, and restoration follow the actual tree.  |
| Guaranteed   | Light-DOM elements assigned to slots in open roots                                          | The exposed `assignedSlot`, shadow wrappers, host, and outer transforms, clipping, and scrolling participate in the rendered ancestor chain.            |
| Guaranteed   | `HTMLElement` and retained open/closed `ShadowRoot` containers                              | The target is validated before mutation; reparented items return to their original valid parent and sibling position.                                   |
| Guaranteed   | React/Solid direct-root sources and ShadowRoot preview targets                              | Preview creation, positioning, cleanup, and framework rendering use the source realm and literal target.                                                |
| Guaranteed   | Default predicate on an open custom-element host                                            | Controls exposed by the composed event path keep their normal button, input, and link behavior.                                                         |
| Best effort  | Focus and custom-element state on browsers without a usable native same-tree `moveBefore()` | Fallback insertion restores exposed focus without scrolling, but insertion can still run custom-element connection callbacks.                           |
| Best effort  | Touch text-selection suppression                                                            | DragDoll locks the document and actual observable source/drag roots; higher-priority CSS or a restrictive style CSP can win.                            |
| Intended gap | A light-DOM node assigned into a closed-root slot                                           | The platform hides `assignedSlot`, so DragDoll cannot reconstruct the internal rendered ancestor chain.                                                 |
| Intended gap | An explicit `HTMLElement` container that is itself a slotting shadow host                   | DragDoll does not predict a future automatic, manual, or closed slot assignment. Pass the retained `ShadowRoot` or a concrete internal wrapper instead. |
| Intended gap | Closed-root internal controls when only the host is supplied to a sensor                    | Event retargeting hides the internal control. Component code should attach the sensor to the actual internal draggable.                                 |
| Intended gap | Slot reassignment or arbitrary ancestry/style mutation during an active drag                | Geometry ancestry is captured at drag start. Scroll, resize, and explicit droppable additions remain supported invalidation paths.                      |
| Intended gap | Cross-document reparenting or frame-to-frame collision math                                 | Drags wholly inside one same-origin frame work, but a drag container must belong to the source document.                                                |
| Intended gap | Full perspective/flattened-3D, CSS motion paths, and arbitrary SVG graphics                 | Existing transform and SVG limitations remain unchanged across shadow boundaries.                                                                       |

For observable shadow roots, selection suppression uses a temporary adopted stylesheet. It leaves child order and selectors such as `:first-child` intact. The last active gesture in that root releases the stylesheet.

## Crossing a shadow boundary

Reparenting is a real DOM move, not a visual portal. While an item is in another root, native
platform behavior follows that new root:

- scoped styles, inherited custom properties, `::slotted`, and `::part` relationships can change;
- stacking, clipping, and event delegation follow the target tree;
- ID-based ARIA references, labels, and form association may stop resolving across the boundary;
- focus handling and custom-element connected/disconnected callbacks follow native browser rules.

For the least surprising behavior, leave core items in their original root. When a separate visual
surface is needed, put a fully styled preview in a retained root or concrete internal wrapper and
keep the framework-owned source in place. DragDoll preserves screen-space 2D movement across the
supported boundary, but it does not emulate the source root's CSS or accessibility relationships.
