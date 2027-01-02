# Shadow DOM Internals

DragDoll supports actual draggable and droppable elements inside open, closed, and nested shadow
roots. It also follows the exposed flat-tree chain of a light-DOM element assigned to an open-root
slot. The public behavioral contract and user-facing gaps are documented in
`packages/dragdoll-docs/docs/shadow-dom.md`.

## Minimal model

The implementation uses three concepts rather than a generalized composed-tree abstraction:

- **Literal container:** the actual `parentNode`, restricted to `HTMLElement | ShadowRoot`. It is
  the public `elementContainer`/`dragContainer` value and exact restoration target.
- **Coordinate element:** the element used by containing-block, matrix, and offset math. A shadow
  root maps to its host; a current slot assignment is preserved.
- **Flat-tree parent element:** `assignedSlot`, otherwise `parentElement`, otherwise the host of an
  actual structural shadow root.

The shared helper is internal. It never guesses hidden ancestry and is not exported as a public API.
Realm checks are structural so elements and windows wholly inside one same-origin iframe continue
to work.

## Lifecycle and performance

- Before moving any item, validate the container type, connection and owner document. Reject a destination inside the dragged item itself, including across shadow boundaries. Invalid items release pending predicate locks and cancel queued start, move and alignment work. Immediate starts throw. Sampled
  starts report the error through `window.reportError` so other work in the frame continues, even
  when the sensor ends before the scheduled start. A later gesture can retry after the sensor ends.
  React and Solid validate source and target ownership before inserting temporary proxies.
  The internal `_onStartResolved` hook publishes previews after measurement and positioning.
  Rejected starts remove the temporary proxies without publishing or binding end listeners. PointerSensor binds its release listeners before emitting start, so an immediate rejection can still receive pointerup. Exceptions from user callbacks still propagate unchanged.
- Each item's literal parent and `nextSibling` are captured before moving. Restoration resolves
  adjacent siblings from right to left using a single map of remaining items in O(items).
  Drags that keep all items in place skip the map.
- Flat-tree walks and containing-block style reads happen during drag setup or explicit
  invalidation. Offset and clipping lookups skip `display: contents` ancestors, including positioned
  slots, because they have no layout box. Filtered ancestors establish the containing block for
  absolute and fixed descendants in current Chrome, Firefox and Safari. A missing `backdropFilter` property must not turn a static ancestor into a containing block.
- Matrices and client offsets keep the existing drag-scoped caches, keyed by coordinate elements.
- Draggable and DndObserver attach one capture/passive scroll listener per distinct observed
  `ShadowRoot` and owner window. Root discovery follows slots on ancestors and visits shared
  branches once per batch. DndObserver also listens for resize once per owner window. Both events invalidate clip masks and queue a single rectangle update before collision detection.
- Advanced collision detection starts from the intended drag container during preparation, before
  the write phase moves the item. This keeps overflow on the source from clipping an overlay.
- The document selection lock remains public. A small private, ref-counted style lock covers the
  observable source/drag shadow roots. Locked roots in the same document share one constructed
  stylesheet. The final release removes it from that root without changing child order or component
  selectors. `resetTextSelectionLock(doc)` also removes the sheet from that document's locked roots.

Only DragDoll's distance calculation and offset-container lookup were localized from the former
geometry dependency. The helpers are purpose-built, internal, and include only the paths the drag
pipeline consumes. See [the third-party notices](../packages/dragdoll/THIRD_PARTY_NOTICES.md) for attribution.

## Intentional gaps

- The platform hides `assignedSlot` for a light-DOM node assigned into a closed root. Internal slot
  ancestry cannot be reconstructed.
- Passing a slotting custom-element host as a future `HTMLElement` container does not predict its
  automatic/manual/closed slot assignment. Use the retained root or a concrete internal wrapper.
- A sensor attached only to a closed-root host cannot classify hidden internal controls. Component
  code should attach it to the actual internal draggable.
- Slot reassignment and arbitrary ancestry/style mutation are not observed during an active drag.
- Cross-document reparenting and frame-to-frame collision conversion are rejected.
- Selection suppression is best effort under higher-priority CSS or restrictive CSP.
- Cross-root fallback insertion may run custom-element connection callbacks; exposed focus is
  restored without scrolling where the platform permits.
- Full perspective/flattened-3D tracking, CSS motion paths, and arbitrary SVG graphics remain out
  of scope.

Cross-root reparenting intentionally follows native DOM behavior. It can change scoped styles,
custom-property inheritance, slot/part relationships, stacking and clipping, event delegation,
ID-based ARIA references, labels/forms, focus, and custom-element lifecycle. DragDoll preserves the
supported 2D viewport position; it does not emulate the source root's styling or semantics.
