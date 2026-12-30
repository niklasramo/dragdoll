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
    // TODO: Account for clip value, which is special. We will need to
    // provide offset values for the clip container in the result array.
    // At the moment this logic does not account for senario where we have
    // clip and visible overflow on the same element for different axes. And
    // also it does not account for overflow-clip-margin property, which is
    // a bit experimental atm.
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
