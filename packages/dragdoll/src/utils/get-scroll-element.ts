import { isWindow } from './is-window.js';

export function getScrollElement(element: Element | Window) {
  if (isWindow(element)) return element;
  const ownerDocument = element.ownerDocument;
  if (element === ownerDocument.documentElement || element === ownerDocument.body) {
    return ownerDocument.defaultView!;
  } else {
    return element;
  }
}
