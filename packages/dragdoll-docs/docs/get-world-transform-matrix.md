# getWorldTransformMatrix

Combines an element's CSS transforms with those of its ancestors. Ordinary layout offsets and scrolling are excluded. Use `getBoundingClientRect()` when you need the element's current position in the viewport.

## Usage

```ts
import { getWorldTransformMatrix } from 'dragdoll';

const element = document.querySelector('.my-element') as HTMLElement;

// Compute the world transform matrix.
const matrix = getWorldTransformMatrix(element);
console.log(matrix.toString()); // e.g. "matrix(0.5, 0, 0, 0.5, 100, 200)"

// Reuse an existing DOMMatrix to avoid allocations.
const reusableMatrix = new DOMMatrix();
getWorldTransformMatrix(element, reusableMatrix);
```

## Signature

```ts
function getWorldTransformMatrix(el: HTMLElement | SVGSVGElement, result?: DOMMatrix): DOMMatrix;
```

## Parameters

### el

The element whose world transform matrix to compute.

### result

An optional `DOMMatrix` instance to write the result into. If provided, the matrix is reset to identity before computation and returned. This avoids allocating a new `DOMMatrix` on every call.

- Optional.
- Default is `new DOMMatrix()`.

## Return Value

A `DOMMatrix` containing the element's own transform and the ancestor transforms, including `translate`, `rotate`, `scale` and `transform` in CSS order. Each transform includes its `transform-origin` offsets.

## How It Works

The walk follows the [rendered tree](/shadow-dom) through assigned slots and shadow hosts. It skips untransformed elements and `display: contents` wrappers. For each transformed box, DragDoll takes these steps.

1. Reads its computed transform properties once and normalizes individual `translate`, `rotate`,
   and `scale` values in CSS composition order.
2. Resolves the complete transform directly into a reusable `DOMMatrix`, including mixed
   percentage/length translation math with subpixel precision and the browser's used
   `transform-box` reference geometry.
3. Reads the element's `transform-origin` from the same computed style declaration.
4. Constructs the effective local transform as `translate(originX, originY) * transform * translate(-originX, -originY)`.
5. Pre-multiplies the result matrix by this local transform.

Resolution uses `DOMMatrix` first and CSS Typed OM where available. A detached, per-document
measurement element is the final compatibility fallback for transform syntax accepted by CSS but
not by those JavaScript APIs. This fallback is not used for ordinary pixel transforms and does not
leave a node in the document.

## Common Use Cases

### Converting a movement to viewport pixels

For a 2D movement in a container's local axes, use the linear part of the container's matrix. Translation affects the starting position and cancels out when computing a delta.

```ts
import { getWorldTransformMatrix } from 'dragdoll';

const container = document.querySelector<HTMLElement>('.container')!;
const matrix = getWorldTransformMatrix(container);
const dx = 10;
const dy = 5;
const viewportX = matrix.m11 * dx + matrix.m21 * dy;
const viewportY = matrix.m12 * dx + matrix.m22 * dy;
```

### Inverting for CSS offset computation

[`getLocalOffset`](/get-local-offset) measures the element's current position and inverts the 2D part of its parent's matrix to compute the CSS offset needed to reach a viewport position.

## Exports

```ts
// Main entry
import { getWorldTransformMatrix } from 'dragdoll';
```

```ts
// Sub-path entry
import { getWorldTransformMatrix } from 'dragdoll/utils/get-world-transform-matrix';
```
