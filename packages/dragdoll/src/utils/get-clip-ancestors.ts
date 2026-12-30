import { getStyle } from './get-style.js';
import { getFlatTreeParentElement } from './shadow-dom.js';

const VISIBLE_OVERFLOW = 'visible';

// Compute the element's clip ancestor elements.
export function getClipAncestors(
  element: Element | null,
  includeElement: boolean,
  result: (Element | Window)[] = [],
) {
  let parent = element && !includeElement ? getFlatTreeParentElement(element) : element;

  // Reset the result array.
  result.length = 0;

  while (parent) {
    const style = getStyle(parent);
    // Only boxes that clip both axes participate. This misses one-axis
    // overflow: clip paired with visible, and ignores overflow-clip-margin.
    if (
      style.display !== 'contents' &&
      style.overflowY !== VISIBLE_OVERFLOW &&
      style.overflowX !== VISIBLE_OVERFLOW
    ) {
      result.push(parent);
    }
    parent = getFlatTreeParentElement(parent);
  }

  // Always push window to the results (as last clip container element).
  result.push(element?.ownerDocument.defaultView ?? window);

  return result;
}
