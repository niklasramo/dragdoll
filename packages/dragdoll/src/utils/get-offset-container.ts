import type { DragContainer } from '../draggable/draggable.js';
import { getStyle } from './get-style.js';
import { getFlatTreeParentElement, isShadowRoot } from './shadow-dom.js';

type OffsetContainer = HTMLElement | SVGSVGElement | Document | Window;

// Match whole properties in the comma-separated will-change list.
const WILL_CHANGE_TRANSFORM =
  /(?:^|,)\s*(?:transform|translate|rotate|scale|perspective|contain)\s*(?:,|$)/;
const WILL_CHANGE_FILTER = /(?:^|,)\s*(?:backdrop-)?filter\s*(?:,|$)/;

function isFixedContainingBlock(style: CSSStyleDeclaration): boolean {
  const willChange = style.willChange;
  const backdropFilter = style.backdropFilter;
  if (
    style.filter !== 'none' ||
    (backdropFilter && backdropFilter !== 'none') ||
    (willChange !== 'auto' && WILL_CHANGE_FILTER.test(willChange))
  )
    return true;

  if (style.display === 'inline') return false;

  if (
    style.transform !== 'none' ||
    style.translate !== 'none' ||
    style.rotate !== 'none' ||
    style.scale !== 'none' ||
    style.perspective !== 'none' ||
    style.contentVisibility === 'auto' ||
    style.contentVisibility === 'hidden'
  )
    return true;

  const contain = style.contain;
  return (
    contain === 'strict' ||
    contain === 'content' ||
    contain.includes('paint') ||
    contain.includes('layout') ||
    (willChange !== 'auto' && WILL_CHANGE_TRANSFORM.test(willChange))
  );
}

export function getOffsetContainer(
  element: HTMLElement | SVGSVGElement,
  options: { container?: DragContainer; skipDisplayNone?: boolean } = {},
): OffsetContainer | null {
  const { display, position } = getStyle(element);
  if (display === 'none' || display === 'contents') return null;
  if (position === 'relative') return element;
  if (position !== 'fixed' && position !== 'absolute') return null;

  const doc = element.ownerDocument;
  const absolute = position === 'absolute';
  const viewport = absolute ? doc : doc.defaultView;
  if (element === doc.documentElement) return viewport;

  const { container } = options;
  let parent = container
    ? isShadowRoot(container)
      ? (container.host as HTMLElement)
      : container
    : getFlatTreeParentElement(element);

  while (parent) {
    const style = getStyle(parent);
    // A positioned wrapper without a layout box cannot establish an offset origin.
    if (style.display === 'none') {
      if (!options.skipDisplayNone) return null;
    } else if (
      style.display !== 'contents' &&
      ((absolute && style.position !== 'static') || isFixedContainingBlock(style))
    ) {
      return parent;
    }
    parent = getFlatTreeParentElement(parent);
  }
  return viewport;
}
