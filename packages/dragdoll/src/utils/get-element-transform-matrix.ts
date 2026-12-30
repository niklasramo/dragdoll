import { getNormalizedElementTransformString } from './get-normalized-element-transform-string.js';
import { getStyle } from './get-style.js';
import { resolveTransformString } from './resolve-transform-string.js';

export function getElementTransformMatrix(
  element: HTMLElement | SVGSVGElement,
  result = new DOMMatrix(),
  ignoreNormalTransform = false,
  style = getStyle(element),
) {
  return resolveTransformString(
    element,
    getNormalizedElementTransformString(element, ignoreNormalTransform, style),
    result,
  );
}
