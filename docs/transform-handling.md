# Transform Handling

How `Draggable` keeps items aligned with the pointer under invertible 2D transforms. The final section covers limits with 3D transforms and perspective.

---

## The Problem

Pointer events report coordinates in **viewport space** (`clientX`/`clientY`). But a dragged element may live inside parents with `scale`, `rotate`, `skew`, or 3D transforms. In that context, a 1 px pointer movement to the right does **not** correspond to a 1 px CSS `translateX` — it depends on the entire ancestor transform chain.

The drag pipeline solves this analytically using matrix math. Transform resolution normally stays
inside native matrix APIs. A detached measurement element is available only as a drag-start
compatibility fallback when the rendering engine accepts newer transform syntax that its JavaScript
matrix APIs cannot yet resolve.

---

## Pipeline Overview

```
PointerSensor (x/y in viewport pixels)
  → Draggable._prepareMove()    compare the latest and last processed positions
    → _applyModifiers()         run positionModifiers (snap, containment, etc.)
      → item.position           accumulates the final delta (viewport pixels)
        → applyPosition()       builds a composite DOMMatrix, writes CSS transform
```

Every step operates in viewport pixels until the final `applyPosition` call, which converts into the element's local coordinate system via matrix inversion.

---

## Step-by-Step Breakdown

### 1. Initialization (Pre-Work at Drag Start)

Before any movement happens, the `DraggableDragItem` constructor captures the element's transform state and computes the container matrices needed for coordinate conversion.

#### 1.1. Capturing the Element's Transforms

**File:** `draggable-drag-item.ts` — constructor

At drag start the element's current transform state is captured into three pieces:

```ts
const individualMatrix = new DOMMatrix();
if (style.translate !== 'none' || style.rotate !== 'none' || style.scale !== 'none') {
  getElementTransformMatrix(element, individualMatrix, true, style);
}
const hasIndividualTransform = !individualMatrix.isIdentity;

this.elementTransformOrigin = parseTransformOrigin(style.transformOrigin);
this.elementOffsetMatrix = new DOMMatrix();
if (hasIndividualTransform) {
  this.elementOffsetMatrix.multiplySelf(individualMatrix).invertSelf();
}
this.elementTransformMatrix = individualMatrix;

if (style.transform !== 'none') {
  if (hasIndividualTransform) {
    normalTransformMatrix.setMatrixValue(style.transform);
    this.elementTransformMatrix.multiplySelf(normalTransformMatrix);
  } else {
    this.elementTransformMatrix.setMatrixValue(style.transform);
  }
}
```

- **`elementTransformOrigin`**: The parsed `transform-origin` (`x`, `y`, `z` in pixels).
- **`elementTransformMatrix`**: The full combined transform — individual properties (`translate`, `rotate`, `scale`) concatenated with the `transform` property. This is the element's complete original transform.
- **`elementOffsetMatrix`**: The **inverse** of just the individual properties (`translate`, `rotate`, `scale`). This is used later to cancel them out so they don't double-apply (see step 3.7).

#### 1.2. Individual Transform Normalization and Resolution

**Files:** `get-normalized-element-transform-string.ts`, `get-element-transform-matrix.ts`,
`resolve-transform-string.ts`, `get-element-transform-string.ts`

CSS has both individual transform properties (`translate`, `rotate`, `scale`) and the legacy `transform` property. The browser applies them in a fixed order: **translate -> rotate -> scale -> transform**. This function concatenates them in that order, producing a single transform string.

When called with `ignoreNormalTransform = true`, it returns only the individual properties. This is how `elementOffsetMatrix` captures just the individual transforms.

Computed individual properties need normalization before `DOMMatrix` can consume them:

- A bounded scanner splits only on top-level CSS whitespace, preserving nested `calc()`, `min()`,
  `max()`, and `clamp()` expressions.
- Every percentage token in the X or Y translation is resolved against that axis of the element's
  used transform reference box. All five `transform-box` keywords are honored for `HTMLElement`
  and `SVGSVGElement`; ordinary CSS layout boxes map `content-box`/`fill-box` to content geometry
  and `border-box`/`stroke-box`/`view-box` to border geometry. Table-wrapper and current
  engine-specific used-value behavior are detected against rendered geometry so the normalized
  matrix follows the browser actually performing the drag.
- Reference-box dimensions are read lazily only for axes containing percentages. The common path
  uses computed dimensions without `getBoundingClientRect()`; integer layout dimensions are read
  only when a classic scrollbar gutter is possible. Safari excludes the gutter from the content
  reference box. Its computed content size already excludes it, so only border-box sizing needs
  a deduction for that reference box. Computations preserve subpixel values even when the
  renderer snaps the reference box to device pixels. Rare table and `stroke-box` compatibility probes are cached once per document and
  never run in drag move frames.
- Keyword rotation axes become `rotateX()`, `rotateY()`, or `rotate()`. Numeric axes become
  `rotate3d()`.
- One/two-component scale uses `scale()` and three-component scale uses `scale3d()`.

Internal callers resolve the normalized list directly into a reusable matrix. Resolution follows a
capability ladder: `DOMMatrix` first, functional CSS Typed OM second when available, and finally an
isolated measurement element when CSS accepts a value that neither JavaScript API can resolve. The
last route performs a style write and computed-style read, but it is cold setup work only. The node
is reused per document, attached only for the read, and removed in `finally`.

The common case avoids this machinery entirely: elements without individual transforms keep their
fresh identity matrices, identity matrices are not copied or inverted, and untransformed ancestors
are skipped before matrix normalization.

The public `getElementTransformString()` utility uses the same normalizer. Simple values remain a
readable function list. Values containing nested numeric functions may be returned as an equivalent
`matrix()` or `matrix3d()` serialization.

#### 1.3. Computing World Transform Matrices

**File:** `draggable-drag-item.ts` — `_updateContainerMatrices()`

For each container (the element's original parent and the drag container), the library computes a world transform matrix and its inverse, then caches both. A literal `ShadowRoot` is represented by its host for coordinate math while the literal root remains the ownership/restoration target:

```ts
[this._elementContainerElement, this._dragContainerElement].forEach((container) => {
  if (this._matrixCache.has(container)) return;
  const matrix = getWorldTransformMatrix(container);
  this._matrixCache.set(container, [matrix, matrix.inverse()]);
});
```

The `[worldMatrix, inverseWorldMatrix]` pair for each coordinate element is stored in a shared cache on the `DraggableDrag` instance (see Caching Strategy below). If multiple drag items share the same coordinate element, the matrix is computed only once.

#### 1.4. World Transform Matrix

**File:** `get-world-transform-matrix.ts`

The world transform matrix is the accumulated product of every ancestor's transform from the element up to the document root.

```ts
while (currentElement) {
  const style = getStyle(currentElement);
  const translate = style.translate;
  const rotate = style.rotate;
  const scale = style.scale;
  const transform = style.transform;
  if (
    style.display !== 'contents' &&
    ((translate && translate !== 'none') ||
      (rotate && rotate !== 'none') ||
      (scale && scale !== 'none') ||
      (transform && transform !== 'none'))
  ) {
    getElementTransformMatrix(currentElement, MATRIX!, false, style);
    if (!MATRIX!.isIdentity) {
      parseTransformOrigin(style.transformOrigin, ORIGIN);
      const { x, y, z } = ORIGIN;

      // Apply transform-origin: T(origin) * M * T(-origin)
      if (z === 0) {
        MATRIX!.translateSelf(-x, -y);
        resetMatrix(ORIGIN_MATRIX!).translateSelf(x, y);
      } else {
        MATRIX!.translateSelf(-x, -y, -z);
        resetMatrix(ORIGIN_MATRIX!).translateSelf(x, y, z);
      }
      MATRIX!.preMultiplySelf(ORIGIN_MATRIX!);

      result.preMultiplySelf(MATRIX!);
    }
  }
  currentElement = getFlatTreeParentElement(currentElement);
}
```

Key details:

- Uses `preMultiplySelf` because CSS transforms compose right-to-left (innermost child applies first visually, outermost ancestor is the leftmost matrix factor).
- Wraps each element's transform with `translate(origin) ... translate(-origin)` to account for `transform-origin`. This mirrors how the browser applies transforms internally.
- Traverses the exposed flat tree: an assigned slot first, then the DOM parent, then a shadow host. This includes open-root slot wrappers and lets a direct closed-root child reach its host without exposing the root.
- Ignores transform declarations on `display: contents` nodes because they do not generate a box and the browser does not apply those transforms.
- The result combines CSS transforms. Its linear 2D part maps local movement vectors to viewport deltas. Absolute positions also depend on layout offsets and scroll positions, which the matrix excludes.

#### 1.5. Computing Container Offset

**File:** `draggable-drag-item.ts` — `_updateContainerOffset()`

When an element is reparented to a different drag container during drag, the library computes the positional difference between the two containers' coordinate systems so the element doesn't jump.

Two strategies depending on the transform type:

- **Warped matrices** (scale, rotate, skew, 3D): Appends a temporary invisible measure element into the offset container with the inverse transform applied, measures its `getBoundingClientRect()`, then removes it. If the offset container is a shadow host, the probe goes into the item's own shadow root or the host's exposed root. An unslotted light-DOM probe has no layout box and would return zero coordinates.
- **Simple 2D translations**: Subtracts `m41`/`m42` (the translation components) from the client offset, avoiding any DOM manipulation.

The `isMatrixWarped()` utility detects which case applies by checking whether any matrix component other than `m41`/`m42` differs from the identity.

### 2. Pointer Delta Calculation

**File:** `draggable.ts` — `_prepareMove()`

```ts
const diffX = moveEvent.x - prevMoveEvent.x;
const diffY = moveEvent.y - prevMoveEvent.y;
```

The delta is always in **viewport space**. After modifiers process this delta it accumulates on the item:

```ts
item.position.x += positionChange.x;
item.position.y += positionChange.y;
```

`item.position` represents the total viewport-space translation since drag start.

### 3. The `applyPosition` Function

**File:** `draggable.ts` — `DraggableDefaultSettings.applyPosition`

This is the core of the transform handling. It builds a composite `DOMMatrix` that, when applied as the element's CSS `transform`, places the element at the correct viewport position while preserving its original transforms.

The matrix is built in this exact order:

#### 3.1. Negate Transform Origin

```ts
if (needsOriginOffset) {
  if (oZ === 0) {
    ELEMENT_MATRIX.translateSelf(-oX, -oY);
  } else {
    ELEMENT_MATRIX.translateSelf(-oX, -oY, -oZ);
  }
}
```

CSS applies transforms relative to the element's `transform-origin`. The matrix math operates from `(0, 0)`, so the origin is temporarily shifted to the top-left corner. The 2D path is used when `oZ === 0` as an optimization. This will be undone in step 3.5.

#### 3.2. Invert the Container's World Matrix

```ts
if (!inverseDragContainerMatrix.isIdentity) {
  ELEMENT_MATRIX.multiplySelf(inverseDragContainerMatrix);
}
```

Multiplies by the **inverse** of the drag container's world transform matrix. This "undoes" all ancestor transforms, effectively transforming coordinates from the container's local space into **world (viewport) space**.

During the end phase (when the element returns to its original container), the original container's inverse matrix is used instead.

#### 3.3. Apply the Translation in World Space

```ts
ELEMENT_MATRIX.translateSelf(tX, tY);
```

`translateSelf` post-multiplies the translation directly into the working matrix. `tX` is the sum of `position.x`, `alignmentOffset.x` and `containerOffset.x`. The same calculation applies to `tY`.

Because the previous step moved us into world space, this translation maps directly to viewport pixels. **This is why the element moves in sync with the pointer** — 1 px of pointer movement results in exactly 1 px of visual movement, regardless of ancestor transforms.

#### 3.4. Re-apply the Container's World Matrix

```ts
if (!containerMatrix.isIdentity) {
  ELEMENT_MATRIX.multiplySelf(containerMatrix);
}
```

Transforms back from world space into the **original** container's local coordinate system. This ensures the element renders correctly within its parent's transform context.

Note: this always uses the original container's matrix (not the drag container's), so the element's own transform is always composed relative to its original parent. This matters when the element is temporarily reparented to a drag container during the drag.

#### 3.5. Undo the Transform Origin Negation

```ts
if (needsOriginOffset) {
  ELEMENT_MATRIX.translateSelf(oX, oY, oZ);
}
```

Restores the transform-origin offset that was negated in step 3.1.

#### 3.6. Apply the Element's Original Transform

```ts
if (!elementTransformMatrix.isIdentity) {
  ELEMENT_MATRIX.multiplySelf(elementTransformMatrix);
}
```

The `elementTransformMatrix` preserves the element's original transforms. At drag start the constructor resolves individual properties directly into a matrix, then combines it with the computed `transform`.

#### 3.7. Pre-multiply the Element Offset Matrix

```ts
if (!elementOffsetMatrix.isIdentity) {
  ELEMENT_MATRIX.preMultiplySelf(elementOffsetMatrix);
}
```

The `elementOffsetMatrix` is the **inverse** of the element's individual CSS transform properties (`translate`, `rotate`, `scale` — excluding the `transform` property). Pre-multiplying cancels these out so they don't double-apply, since the `elementTransformMatrix` in step 3.6 already includes them.

#### Complete Matrix Formula

In matrix notation (right-to-left evaluation):

```
Final = OffsetMatrix
      * (-Origin)
      * InverseDragContainerMatrix
      * Translate(tX, tY)
      * ContainerMatrix
      * (+Origin)
      * ElementTransformMatrix
```

### 4. Alignment Drift Correction

**File:** `draggable.ts` — `_prepareAlign()`

During scroll or ancestor layout changes, the element can visually drift from its expected position. The alignment system corrects this:

```ts
const { x, y } = item.element.getBoundingClientRect();
const alignDiffX = item.clientRect.x - item['_moveDiff'].x - x;
item.alignmentOffset.x = item.alignmentOffset.x - item['_alignDiff'].x + alignDiffX;
```

1. Measures the element's actual viewport position via `getBoundingClientRect()`.
2. Compares it against the expected position (`clientRect` minus the pending movement in `_moveDiff`).
3. Adjusts `alignmentOffset` to compensate for the drift.
4. Applies the corrected offset in `_applyAlign()` with the `align` phase when needed.

This runs on scroll events and ensures the element stays locked to the pointer even when the page scrolls during a drag.

---

## `getLocalOffset` — Analytical Coordinate Conversion

**File:** `get-local-offset.ts`

A standalone utility that converts a target viewport position into the CSS offset delta needed to place an element there. Used outside the main drag pipeline (e.g., for drag preview positioning).

```ts
// Extract the 2x2 linear subpart of the parent's world matrix.
// This IS the Jacobian that maps CSS offset deltas to viewport deltas.
const m11 = worldMatrix.m11;
const m12 = worldMatrix.m12;
const m21 = worldMatrix.m21;
const m22 = worldMatrix.m22;

// Measure how far the element is from the target.
const rect = element.getBoundingClientRect();
const dx = targetX - rect.left;
const dy = targetY - rect.top;

// Invert the 2x2 Jacobian to convert viewport delta to CSS offset delta.
const det = m11 * m22 - m12 * m21;
if (Math.abs(det) < 1e-10) {
  res.x = dx;
  res.y = dy;
  return res;
}
const invDet = 1 / det;
res.x = (m22 * dx - m21 * dy) * invDet;
res.y = (-m12 * dx + m11 * dy) * invDet;
```

This achieves the same coordinate conversion as the `applyPosition` sandwich (invert container -> translate -> re-apply container), but in a single step by directly inverting the 2x2 Jacobian. For invertible 2D ancestor transforms it measures the element once with `getBoundingClientRect()`. Reading ancestor styles and resolving transform reference boxes can also require layout.

Falls back to a simple `dx`/`dy` if the determinant is near zero (degenerate/collapsed matrix).

---

## Caching Strategy

Transform computations are expensive and the same values are often needed for multiple items in the same drag. The caching system avoids redundant work:

- **Matrix cache** (`_matrixCache` on `DraggableDrag`): Stores `[worldMatrix, inverseWorldMatrix]` pairs keyed by coordinate element. A literal `ShadowRoot` maps to its host, while a currently slotted source maps through its exposed slot. All `DraggableDragItem` instances in a drag share this map. The next drag starts with a new map.
- **Client offset cache** (`_clientOffsetCache`): Same pattern for offset container positions.
- **Module-level singletons** reuse `ELEMENT_MATRIX` for positioning and `MATRIX` and `ORIGIN_MATRIX` for ancestor transforms. See [Performance Patterns #4](performance-patterns.md) for details.
- **Resolver elements**: At most one detached compatibility resolver is retained per `Document` in
  a `WeakMap`. It is used only if both native JavaScript matrix routes reject syntax that CSS itself
  accepts; it is never used during move frames.

---

## Limitations: 3D Transforms and Perspective

The transform handling is designed for **2D transforms**. While the code uses `DOMMatrix` (4x4) and can represent 3D values, 3D-related CSS features are not fully supported. This is a deliberate design choice — not an oversight.

### Why We Don't Handle 3D/Perspective

The core issue is that there is no clear "correct" behavior for dragging an element inside a 3D/perspective context. The pointer moves in 2D (screen plane), but the element exists in a 3D scene. These two facts create a fundamental conflict:

- **If the element tracks the pointer 1:1 on screen**, it must move along a curved path in 3D space to compensate for perspective foreshortening. The further it moves from the vanishing point, the more the 3D translation diverges from the screen-space translation. This requires per-frame non-linear solving — the current linear matrix sandwich is no longer sufficient.
- **If the element moves linearly in 3D space**, the on-screen movement won't be 1:1 with the pointer. The element will appear to accelerate or decelerate as perspective foreshortening varies across the screen.

Neither behavior is universally "right." The first option is what users intuitively expect (pointer tracking), but the element warps in unexpected ways as it drags through the perspective projection. The second option is mathematically clean but the element visually drifts from the pointer.

On top of the ambiguous UX, these scenarios are rare in practice. Drag-and-drop in real applications — kanban boards, sortable lists, dashboards, file managers — operates in 2D. The few 3D use cases (card flips, carousels) typically involve rotating a container as a gesture, not dragging individual children through a perspective-projected space.

For the rare case where perspective-aware dragging is truly needed, a custom `applyPosition` function can be provided to handle the specific 3D setup without burdening the core library.

### What Is and Isn't Supported

| Transform type                                                                 | Supported |
| ------------------------------------------------------------------------------ | --------- |
| 2D `translate`, `translateX`, `translateY`                                     | Yes       |
| 2D `rotate`                                                                    | Yes       |
| 2D `scale`, `scaleX`, `scaleY`                                                 | Yes       |
| 2D `skew`, `skewX`, `skewY`                                                    | Yes       |
| Any nesting depth of 2D transforms                                             | Yes       |
| `transform-origin` (2D and 3D)                                                 | Yes       |
| Element's own 3D transforms (preserved, not used for pointer tracking)         | Yes       |
| `perspective` CSS property on ancestors                                        | No        |
| `perspective()` function in `transform`                                        | No        |
| 3D rotations on ancestors with `transform-style: flat`                         | No        |
| 3D rotations on ancestors with `transform-style: preserve-3d` (no perspective) | Partial   |

#### `perspective` CSS Property

The `perspective` CSS property (set on a parent, e.g., `perspective: 500px`) is **not read** from computed styles. The library reads `translate`, `rotate`, `scale`, and `transform` through its transform resolver, but never reads the `perspective` property. Since `perspective` is separate from `transform` in the CSS spec (it is not reflected in `getComputedStyle().transform`), it is invisible to the world matrix computation. The dragged element will drift from the pointer.

#### `perspective()` Transform Function

The `perspective()` function inside the `transform` property (e.g., `transform: perspective(500px) rotateY(45deg)`) IS captured by `getComputedStyle().transform` and included in the `DOMMatrix`. However, perspective projection is **non-linear** — the browser divides by the W component after matrix multiplication. The "invert, translate, re-apply" sandwich assumes a linear mapping, so the element will drift from the pointer, especially at larger Z depths.

#### 3D Transforms with `transform-style: flat` (Default)

The library does not read `transform-style`. When computing world matrices, it multiplies all ancestor matrices together as if `transform-style: preserve-3d` were set everywhere. The browser default is `transform-style: flat`, which flattens 3D to 2D at each parent-child boundary. The library's simple matrix product does not account for this per-level flattening, producing an incorrect world matrix when ancestors have 3D rotations.

#### 3D Transforms with `transform-style: preserve-3d` (No Perspective)

When all ancestors use `preserve-3d` and no perspective is involved, the matrix accumulation is correct. However, the drag translation is always 2D (`translateSelf(tX, tY)`), so the element only moves in the XY plane of the un-transformed coordinate system.

---

## Key Insight

The fundamental technique is: **invert into world space, translate there, transform back**. By sandwiching the translation between `InverseContainerMatrix` and `ContainerMatrix`, the library guarantees that 1 px of pointer movement equals 1 px of visual element movement, regardless of how deeply nested or how wildly transformed the ancestors are — as long as the transforms are 2D.
