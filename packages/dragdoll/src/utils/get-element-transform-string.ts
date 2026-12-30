import { IS_BROWSER } from '../constants.js';
import { getNormalizedElementTransformString } from './get-normalized-element-transform-string.js';
import { resolveTransformString } from './resolve-transform-string.js';

const MATRIX = IS_BROWSER ? new DOMMatrix() : null;

function hasNestedFunction(value: string) {
  let openIndex = value.indexOf('(');

  while (openIndex !== -1) {
    const nextOpenIndex = value.indexOf('(', openIndex + 1);
    if (nextOpenIndex === -1) {
      return false;
    }

    const closeIndex = value.indexOf(')', openIndex + 1);
    if (closeIndex === -1 || nextOpenIndex < closeIndex) {
      return true;
    }

    openIndex = nextOpenIndex;
  }

  return false;
}

export function getElementTransformString(
  el: HTMLElement | SVGSVGElement,
  ignoreNormalTransform = false,
) {
  const transformString = getNormalizedElementTransformString(el, ignoreNormalTransform);

  return hasNestedFunction(transformString)
    ? resolveTransformString(el, transformString, MATRIX!).toString()
    : transformString;
}
