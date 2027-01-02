import { IS_SAFARI } from '../constants.js';

const TABLE_CONTENT_BOX_BEHAVIOR = new WeakMap<Document, boolean>();
const STROKE_BOX_BEHAVIOR = new WeakMap<Document, boolean>();
const PROBE_STYLE =
  'all:initial!important;position:fixed!important;inset:0 auto auto 0!important;' +
  'box-sizing:border-box!important;width:100px!important;height:100px!important;' +
  'visibility:hidden!important';

function uses100PixelTransformBoxBasis(ownerDocument: Document, type: 'stroke' | 'table') {
  const isTable = type === 'table';
  const behaviorCache = isTable ? TABLE_CONTENT_BOX_BEHAVIOR : STROKE_BOX_BEHAVIOR;
  const cachedResult = behaviorCache.get(ownerDocument);
  if (cachedResult !== undefined) {
    return cachedResult;
  }

  const element = ownerDocument.createElement(isTable ? 'table' : 'div');
  const style = element.style;
  style.cssText = `${PROBE_STYLE};display:${isTable ? 'table' : 'block'}!important;transform-box:${
    isTable ? 'content-box' : 'stroke-box'
  }!important${isTable ? ';padding:10px!important;border:10px solid transparent!important' : ''}`;

  ownerDocument.documentElement.append(element);
  style.setProperty('translate', `${isTable ? 60 : 0}px 0`, 'important');
  const lowerRect = element.getBoundingClientRect();
  style.setProperty('translate', '100px 0', 'important');
  const upperRect = element.getBoundingClientRect();
  style.setProperty('translate', '100% 0', 'important');
  const actualRect = element.getBoundingClientRect();
  element.remove();

  if (!actualRect.width && !actualRect.height) {
    return !isTable;
  }

  const lowerDistance = (actualRect.x - lowerRect.x) ** 2 + (actualRect.y - lowerRect.y) ** 2;
  const upperDistance = (actualRect.x - upperRect.x) ** 2 + (actualRect.y - upperRect.y) ** 2;
  const result = upperDistance < lowerDistance;
  behaviorCache.set(ownerDocument, result);
  return result;
}

function getAxisSize(
  element: HTMLElement | SVGSVGElement,
  isXAxis: boolean,
  style: CSSStyleDeclaration,
  usesContentBox: boolean,
  boxSizing: string,
) {
  const size = parseFloat(isXAxis ? style.width : style.height) || 0;
  const borderBox = boxSizing === 'border-box';
  if (borderBox && !usesContentBox) return size;

  // Safari excludes classic scrollbars from the content reference box.
  // Its computed content-box dimensions already exclude that space.
  if (!borderBox && usesContentBox && IS_SAFARI) return size;

  const paddingStart = parseFloat(isXAxis ? style.paddingLeft : style.paddingTop) || 0;
  const paddingEnd = parseFloat(isXAxis ? style.paddingRight : style.paddingBottom) || 0;
  const borderStart = parseFloat(isXAxis ? style.borderLeftWidth : style.borderTopWidth) || 0;
  const borderEnd = parseFloat(isXAxis ? style.borderRightWidth : style.borderBottomWidth) || 0;
  const paddingSize = paddingStart + paddingEnd;
  const borderSize = borderStart + borderEnd;

  let contentBoxSize = borderBox ? Math.max(0, size - paddingSize - borderSize) : size;
  if (borderBox && !IS_SAFARI) return contentBoxSize;

  const overflow = isXAxis ? style.overflowY : style.overflowX;
  const mayHaveScrollbarGutter =
    overflow === 'auto' ||
    overflow === 'scroll' ||
    (overflow === 'hidden' && style.scrollbarGutter !== 'auto');

  if (mayHaveScrollbarGutter && 'offsetWidth' in element) {
    const offsetSize = isXAxis ? element.offsetWidth : element.offsetHeight;
    const clientSize = isXAxis ? element.clientWidth : element.clientHeight;
    const scrollbarAndBorder = offsetSize - clientSize;
    const scrollbarSize = Math.max(
      0,
      Number.isInteger(element.ownerDocument.defaultView?.devicePixelRatio)
        ? scrollbarAndBorder - Math.round(borderSize)
        : scrollbarAndBorder - borderSize,
    );

    if (scrollbarSize > 0) {
      if (borderBox) return Math.max(0, contentBoxSize - scrollbarSize);
      const declaredBorderBoxSize = size + paddingSize + borderSize;
      const errorWithoutScrollbar = Math.abs(offsetSize - declaredBorderBoxSize);
      const errorWithScrollbar = Math.abs(offsetSize - declaredBorderBoxSize - scrollbarSize);
      if (errorWithScrollbar < errorWithoutScrollbar) {
        contentBoxSize += scrollbarSize;
      }
    }
  }

  return usesContentBox ? contentBoxSize : contentBoxSize + paddingSize + borderSize;
}

export function getTransformReferenceBoxSize(
  element: HTMLElement | SVGSVGElement,
  style: CSSStyleDeclaration,
  resolveXAxis: boolean,
  resolveYAxis: boolean,
  result: { x: number; y: number },
) {
  if (!resolveXAxis && !resolveYAxis) {
    return result;
  }

  const transformBox = style.transformBox;
  const isTable = element.localName === 'table';
  let usesContentBox = transformBox === 'content-box' || transformBox === 'fill-box';

  if (usesContentBox && isTable && uses100PixelTransformBoxBasis(element.ownerDocument, 'table')) {
    usesContentBox = false;
  }

  if (
    transformBox === 'stroke-box' &&
    !isTable &&
    !uses100PixelTransformBoxBasis(element.ownerDocument, 'stroke')
  ) {
    if (resolveXAxis) result.x = 0;
    if (resolveYAxis) result.y = 0;
    return result;
  }

  const boxSizing = style.boxSizing;
  if (resolveXAxis) result.x = getAxisSize(element, true, style, usesContentBox, boxSizing);
  if (resolveYAxis) result.y = getAxisSize(element, false, style, usesContentBox, boxSizing);
  return result;
}
