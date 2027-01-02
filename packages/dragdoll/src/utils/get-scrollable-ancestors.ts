import { isScrollable } from './is-scrollable.js';
import { getFlatTreeParentElement } from './shadow-dom.js';

// Compute the element's scrollable ancestor elements.
export function getScrollableAncestors(element: Element, result: (Element | Window)[] = []) {
  let parent = getFlatTreeParentElement(element);

  // Reset the result array.
  result.length = 0;

  while (parent) {
    if (isScrollable(parent)) result.push(parent);
    parent = getFlatTreeParentElement(parent);
  }

  // Always push the element's own window to the results (as the last scrollable
  // element). Use the element's `ownerDocument.defaultView` rather than the
  // global `window` so the page-level scroll target is correct even when the
  // element lives inside an iframe.
  result.push(element.ownerDocument.defaultView ?? window);

  return result;
}
