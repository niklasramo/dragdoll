# getElementTransformString

A utility function that reads an element's computed CSS transform properties (`translate`, `rotate`, `scale`, `transform`) and returns a single coalesced transform string.

## Usage

```ts
import { getElementTransformString } from 'dragdoll';

const element = document.querySelector('.my-element') as HTMLElement;

// Get the full transform string (all CSS transform properties coalesced).
const transformString = getElementTransformString(element);
// e.g. "translate(10px,20px) rotate(45deg) scale(1.5) matrix(1, 0, 0, 1, 0, 0)"

// Get the transform string without the `transform` property.
const withoutTransform = getElementTransformString(element, true);
// e.g. "translate(10px,20px) rotate(45deg) scale(1.5)"
```

## Signature

```ts
function getElementTransformString(
  el: HTMLElement | SVGSVGElement,
  ignoreNormalTransform?: boolean,
): string;
```

## Parameters

### el

The element whose computed transform properties to read.

### ignoreNormalTransform

If `true`, excludes the `transform` CSS property from the result. Only `translate`, `rotate`, and `scale` shorthand properties are included. Useful when you want to read only the individual shorthand transforms without the legacy `transform` property.

- Optional.
- Default is `false`.

## Return Value

A string containing all non-trivial CSS transforms coalesced in the order: `translate`, `rotate`, `scale`, `transform`. Returns an empty string if the element has no transforms.

Simple values are normally returned as a readable transform-function list. If an individual
transform contains nested numeric functions such as `calc()`, `min()`, `max()`, or `clamp()`, the
result may instead be an equivalent `matrix()` or `matrix3d()` string. Treat the returned geometry,
not its exact serialization, as the contract.

## How It Works

Modern CSS has four transform-related properties: `translate`, `rotate`, `scale`, and `transform`. Browsers apply them in that order per the spec. This function reads all four from the element's computed style (via [`getStyle`](/get-style)) and normalizes their computed values into a single geometrically equivalent string.

Supported computed individual-transform forms include:

- one-, two-, and three-component translations;
- mixed percentage/length translation math, including nested native numeric functions;
- angle, keyword-axis, and numeric-axis rotations;
- one-, two-, and three-component scales; and
- normal `transform` values composed after the individual properties.

Translation percentages use the element's browser-rendered transform reference box: X percentages
resolve against its width and Y percentages against its height. All five `transform-box` values are
honored for `HTMLElement` and `SVGSVGElement`, including table-wrapper behavior and current browser
differences. For example, Safari excludes space reserved for classic scrollbars from the content
reference box. Only axes containing percentages need reference-box measurements. Calculations
preserve subpixel precision, so the browser's final pixel rounding can produce small differences
in the rendered position. The normal `transform` property is omitted only when
`ignoreNormalTransform` is `true`.

The function tries `DOMMatrix` first for complex values, then functional CSS Typed OM where
available. As a forward-compatibility fallback, it can briefly attach an isolated hidden resolver
element when CSS accepts syntax that those JavaScript APIs reject. That fallback never mutates the
source element and removes the resolver immediately after reading the computed matrix.

Internal drag and world-matrix code shares this normalization but resolves directly into reusable
matrices, avoiding a matrix-to-string-to-matrix round trip.

## Exports

```ts
// Main entry
import { getElementTransformString } from 'dragdoll';
```

```ts
// Sub-path entry
import { getElementTransformString } from 'dragdoll/utils/get-element-transform-string';
```
