import { resetMatrix } from './reset-matrix.js';
import { setStyles } from './set-styles.js';

const RESOLVER_ELEMENTS = new WeakMap<Document, HTMLElement>();
const CSS_STYLE_VALUE_CLASSES = new WeakMap<Window, CSSStyleValueConstructor | null>();

type CSSStyleValueConstructor = {
  parse(property: string, value: string): CSSStyleValue;
};

type MatrixStyleValue = CSSStyleValue & {
  toMatrix(): DOMMatrix;
};

function getResolverElement(ownerDocument: Document) {
  let element = RESOLVER_ELEMENTS.get(ownerDocument);

  if (!element) {
    element = ownerDocument.createElement('div');
    element.classList.add('dragdoll-transform-resolver');
    setStyles(
      element,
      {
        all: 'initial',
        display: 'block',
        position: 'fixed',
        inset: '0px auto auto 0px',
        width: '0px',
        height: '0px',
        padding: '0px',
        margin: '0px',
        border: 'none',
        opacity: '0',
        visibility: 'hidden',
        contain: 'strict',
        transform: 'none',
        'transform-origin': '0 0',
        transition: 'none',
        animation: 'none',
        'pointer-events': 'none',
      },
      true,
    );
    RESOLVER_ELEMENTS.set(ownerDocument, element);
  }

  return element;
}

function getCSSStyleValueClass(sourceWindow: Window) {
  let CSSStyleValueClass = CSS_STYLE_VALUE_CLASSES.get(sourceWindow);

  if (CSSStyleValueClass === undefined) {
    const candidate = (
      sourceWindow as typeof sourceWindow & {
        CSSStyleValue?: CSSStyleValueConstructor;
      }
    ).CSSStyleValue;
    CSSStyleValueClass = typeof candidate?.parse === 'function' ? candidate : null;
    CSS_STYLE_VALUE_CLASSES.set(sourceWindow, CSSStyleValueClass);
  }

  return CSSStyleValueClass;
}

export function resolveTransformString(
  element: HTMLElement | SVGSVGElement,
  value: string,
  result: DOMMatrix,
) {
  if (!value) {
    return resetMatrix(result);
  }

  let resolutionError: unknown;

  try {
    return result.setMatrixValue(value);
  } catch (error) {
    resolutionError = error;
  }

  const ownerDocument = element.ownerDocument;
  const sourceWindow = ownerDocument.defaultView;
  if (!sourceWindow) {
    throw resolutionError;
  }

  const CSSStyleValueClass = getCSSStyleValueClass(sourceWindow);
  if (CSSStyleValueClass) {
    try {
      const parsedValue = CSSStyleValueClass.parse('transform', value) as Partial<MatrixStyleValue>;
      if (typeof parsedValue.toMatrix === 'function') {
        resetMatrix(result).multiplySelf(parsedValue.toMatrix());
        return result;
      }
    } catch (error) {
      resolutionError = error;
    }
  }

  if (!sourceWindow.CSS?.supports('transform', value)) {
    throw resolutionError;
  }

  const resolverElement = getResolverElement(ownerDocument);

  try {
    resolverElement.style.setProperty('transform', value, 'important');
    ownerDocument.documentElement.append(resolverElement);
    const computedTransform = sourceWindow.getComputedStyle(resolverElement).transform;
    if (!computedTransform || computedTransform === 'none') {
      throw new SyntaxError(`Could not resolve transform value: "${value}".`);
    }
    return result.setMatrixValue(computedTransform);
  } catch {
    throw new SyntaxError(`Could not resolve transform value: "${value}".`, {
      cause: resolutionError,
    });
  } finally {
    resolverElement.remove();
    resolverElement.style.setProperty('transform', 'none', 'important');
  }
}
