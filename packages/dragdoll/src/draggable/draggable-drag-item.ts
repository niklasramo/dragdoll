import { IS_BROWSER } from '../constants.js';
import type { Sensor } from '../sensors/sensor.js';
import type { CSSProperties, Point, Rect } from '../types.js';
import { createMeasureElement } from '../utils/create-measure-element.js';
import { getClientOffset } from '../utils/get-client-offset.js';
import { getElementTransformMatrix } from '../utils/get-element-transform-matrix.js';
import { getOffsetContainer } from '../utils/get-offset-container.js';
import { getOffsetDiff } from '../utils/get-offset-diff.js';
import { getStyle } from '../utils/get-style.js';
import { getWorldTransformMatrix } from '../utils/get-world-transform-matrix.js';
import { isMatrixWarped } from '../utils/is-matrix-warped.js';
import type { ObjectCache } from '../utils/object-cache.js';
import { parseTransformOrigin } from '../utils/parse-transform-origin.js';
import { resetMatrix } from '../utils/reset-matrix.js';
import { getFlatTreeParentElement, isShadowRoot } from '../utils/shadow-dom.js';
import type { DragContainer, Draggable } from './draggable.js';
import { InvalidDragItemError } from './invalid-drag-item-error.js';

const MEASURE_ELEMENTS = new WeakMap<Document, HTMLElement>();
const NORMAL_TRANSFORM_MATRIX = IS_BROWSER ? new DOMMatrix() : null;

function isHTMLElement(value: unknown): value is HTMLElement {
  if (!value || typeof value !== 'object') return false;
  const element = value as HTMLElement;
  const HTMLElementConstructor = element.ownerDocument?.defaultView?.HTMLElement;
  return !!HTMLElementConstructor && element instanceof HTMLElementConstructor;
}

function getCoordinateElement(container: DragContainer): HTMLElement {
  return isShadowRoot(container) ? (container.host as HTMLElement) : container;
}

// DOM insertion rejects cycles across shadow boundaries too.
function containsContainer(element: Element, container: DragContainer) {
  let node: Node = container;
  while (!element.contains(node)) {
    const root = node.getRootNode();
    if (!isShadowRoot(root)) return false;
    node = root.host;
  }
  return true;
}

function getMeasureElement(doc: Document): HTMLElement {
  let element = MEASURE_ELEMENTS.get(doc);
  if (!element) {
    element = createMeasureElement(doc);
    MEASURE_ELEMENTS.set(doc, element);
  }
  return element;
}

// A probe in the host's light DOM may be hidden or projected into a slot.
// Retain the actual shadow root even when it is closed.
function getMeasureParent(container: DragContainer, offsetContainer: HTMLElement) {
  let root = container.getRootNode();
  while (isShadowRoot(root)) {
    if (root.host === offsetContainer) return root;
    root = root.host.getRootNode();
  }
  return offsetContainer.shadowRoot ?? offsetContainer;
}

export class DraggableDragItem<S extends Sensor = Sensor> {
  data: { [key: string]: any };
  readonly element: HTMLElement | SVGSVGElement;
  readonly elementContainer: DragContainer;
  readonly elementOffsetContainer: HTMLElement | SVGSVGElement | Window | Document;
  readonly dragContainer: DragContainer;
  readonly dragOffsetContainer: HTMLElement | SVGSVGElement | Window | Document;
  readonly elementTransformOrigin: { x: number; y: number; z: number };
  readonly elementTransformMatrix: DOMMatrix;
  readonly elementOffsetMatrix: DOMMatrix;
  readonly frozenStyles: CSSProperties | null;
  readonly unfrozenStyles: CSSProperties | null;
  readonly clientRect: Rect;
  readonly position: Point;
  readonly containerOffset: Point;
  readonly alignmentOffset: Point;
  protected _elementContainerElement: HTMLElement;
  protected _dragContainerElement: HTMLElement;
  protected _nextSibling: ChildNode | null;
  protected _moveDiff: Point;
  protected _alignDiff: Point;
  protected _matrixCache: ObjectCache<HTMLElement | SVGSVGElement, [DOMMatrix, DOMMatrix]>;
  protected _clientOffsetCache: ObjectCache<HTMLElement | SVGSVGElement | Window | Document, Point>;

  // Preview hooks use these same checks before inserting any proxies.
  protected static _getElementContainer(element: HTMLElement | SVGSVGElement) {
    if (!element.isConnected) {
      throw new InvalidDragItemError('Element is not connected');
    }
    const parent = element.parentNode;
    if (!isHTMLElement(parent) && !isShadowRoot(parent)) {
      throw new InvalidDragItemError(
        'Dragged element must have an HTMLElement or ShadowRoot parent.',
      );
    }
    return parent;
  }

  protected static _validateContainer(container: DragContainer, doc: Document, preview = false) {
    const label = preview ? 'Drag preview container' : 'Drag container';
    if (!isHTMLElement(container) && !isShadowRoot(container)) {
      throw new InvalidDragItemError(label + ' must be an HTMLElement or ShadowRoot.');
    }
    if (!container.isConnected) {
      throw new InvalidDragItemError(label + ' is not connected.');
    }
    if (container.ownerDocument !== doc) {
      throw new InvalidDragItemError(
        preview
          ? 'Drag preview container must belong to the source element owner document.'
          : 'Drag container must belong to the dragged element owner document.',
      );
    }
  }

  constructor(element: HTMLElement | SVGSVGElement, draggable: Draggable<S>) {
    const elementContainer = DraggableDragItem._getElementContainer(element);

    // Make sure drag is defined.
    const { drag } = draggable;
    if (!drag) {
      throw new Error('Drag is not defined');
    }

    const style = getStyle(element);
    const clientRect = element.getBoundingClientRect();
    const translate = style.translate;
    const rotate = style.rotate;
    const scale = style.scale;
    const transform = style.transform;
    const elementTransformMatrix = new DOMMatrix();
    if (
      (translate && translate !== 'none') ||
      (rotate && rotate !== 'none') ||
      (scale && scale !== 'none')
    ) {
      getElementTransformMatrix(element, elementTransformMatrix, true, style);
    }
    const hasIndividualTransform = !elementTransformMatrix.isIdentity;
    const elementOffsetMatrix = new DOMMatrix();
    if (hasIndividualTransform) {
      elementOffsetMatrix.multiplySelf(elementTransformMatrix).invertSelf();
    }
    if (transform && transform !== 'none') {
      if (hasIndividualTransform) {
        NORMAL_TRANSFORM_MATRIX!.setMatrixValue(transform);
        elementTransformMatrix.multiplySelf(NORMAL_TRANSFORM_MATRIX!);
      } else {
        elementTransformMatrix.setMatrixValue(transform);
      }
    }

    this.data = {};
    this.element = element;
    this.elementTransformOrigin = parseTransformOrigin(style.transformOrigin);
    this.elementTransformMatrix = elementTransformMatrix;
    this.elementOffsetMatrix = elementOffsetMatrix;
    this.frozenStyles = null;
    this.unfrozenStyles = null;
    this.position = { x: 0, y: 0 };
    this.containerOffset = { x: 0, y: 0 };
    this.alignmentOffset = { x: 0, y: 0 };
    this._moveDiff = { x: 0, y: 0 };
    this._alignDiff = { x: 0, y: 0 };
    this._matrixCache = drag['_matrixCache'];
    this._clientOffsetCache = drag['_clientOffsetCache'];

    // Use the element's literal parent as the element container.
    this.elementContainer = elementContainer;
    this._nextSibling = element.nextSibling;

    const elementContainerElement = getFlatTreeParentElement(element);
    if (!elementContainerElement) {
      throw new InvalidDragItemError('Dragged element does not have a layout parent element.');
    }
    this._elementContainerElement = elementContainerElement;

    // Get element's drag parent, default to element's parent element.
    const containerSetting = draggable.settings.container;
    const dragContainer =
      (typeof containerSetting === 'function'
        ? containerSetting({ draggable, drag, element })
        : containerSetting) ?? elementContainer;

    if (dragContainer !== elementContainer) {
      DraggableDragItem._validateContainer(dragContainer, element.ownerDocument);
      if (containsContainer(element, dragContainer)) {
        throw new InvalidDragItemError('Drag container must be outside the dragged element.');
      }
    }
    this.dragContainer = dragContainer;
    this._dragContainerElement =
      dragContainer === elementContainer
        ? elementContainerElement
        : getCoordinateElement(dragContainer);

    // Make sure that the element is fixed or absolute positioned if there
    // is a drag container.
    if (elementContainer !== dragContainer) {
      const { position } = style;
      if (position !== 'fixed' && position !== 'absolute') {
        throw new InvalidDragItemError(
          `Dragged element has "${position}" position, but only "fixed" or "absolute" are allowed when using a custom drag container.`,
        );
      }
    }

    // Compute element's offset container.
    const elementOffsetContainer = getOffsetContainer(element) || element;
    this.elementOffsetContainer = elementOffsetContainer;

    // Get drag container's offset container.
    const dragOffsetContainer =
      dragContainer === elementContainer
        ? elementOffsetContainer
        : getOffsetContainer(element, { container: dragContainer })!;
    if (!dragOffsetContainer) {
      throw new InvalidDragItemError('Drag offset container could not be resolved.');
    }
    this.dragOffsetContainer = dragOffsetContainer;

    // Compute element's client rect.
    {
      const { width, height, x, y } = clientRect;
      this.clientRect = { width, height, x, y };
    }

    // Compute container matrices and offset.
    this._updateContainerMatrices();
    this._updateContainerOffset();

    // Get element's frozen props.
    const frozenStyles = draggable.settings.frozenStyles({
      draggable,
      drag,
      item: this,
      style,
    });
    if (Array.isArray(frozenStyles)) {
      if (frozenStyles.length) {
        const props: CSSProperties = {};
        for (const prop of frozenStyles) {
          props[prop] = style[prop];
        }
        this.frozenStyles = props;
      } else {
        this.frozenStyles = null;
      }
    } else {
      this.frozenStyles = frozenStyles;
    }

    // Lastly, let's compute the unfrozen props. We store the current inline
    // style values for all frozen props so that we can restore them after the
    // drag process is over.
    if (this.frozenStyles) {
      const unfrozenStyles: CSSProperties = {};
      for (const key in this.frozenStyles) {
        unfrozenStyles[key as keyof CSSProperties] = element.style[key as keyof CSSProperties];
      }
      this.unfrozenStyles = unfrozenStyles;
    }
  }

  protected _updateContainerMatrices() {
    [this._elementContainerElement, this._dragContainerElement].forEach((container) => {
      if (!this._matrixCache.isValid(container)) {
        const matrices = this._matrixCache.get(container) || [new DOMMatrix(), new DOMMatrix()];
        const [matrix, inverseMatrix] = matrices;
        getWorldTransformMatrix(container, matrix);
        resetMatrix(inverseMatrix).multiplySelf(matrix).invertSelf();
        this._matrixCache.set(container, matrices);
      }
    });
  }

  protected _updateContainerOffset() {
    const {
      elementOffsetContainer,
      dragOffsetContainer,
      containerOffset,
      _clientOffsetCache,
      _matrixCache,
    } = this;

    // If element's offset container is different than drag container's
    // offset container let's compute the offset between the offset containers.
    if (elementOffsetContainer !== dragOffsetContainer) {
      // Get the client offsets for the element and drag containers.
      const [dragOffset, elementOffset] = (
        [
          [this._dragContainerElement, dragOffsetContainer, this.dragContainer],
          [this._elementContainerElement, elementOffsetContainer, this.elementContainer],
        ] as const
      ).map(([container, offsetContainer, parent]) => {
        // Get the client offset from the cache or create a new one.
        const offset = _clientOffsetCache.get(offsetContainer) || { x: 0, y: 0 };

        // If the client offset is not cached let's compute it.
        if (!_clientOffsetCache.isValid(offsetContainer)) {
          // Get the world transform matrices.
          const matrices = _matrixCache.get(container);

          // If the offset container is a valid HTMLElement and the matrix is
          // not an identity matrix we need to do some extra work.
          if (isHTMLElement(offsetContainer) && matrices && !matrices[0].isIdentity) {
            // If the matrix is scaled, rotated, skewed or 3d translated we
            // (unfortunately) need to add a temporary measure element to
            // compute the untransformed offset from the window's top-left
            // corner. If there was a way to compute the offset without
            // manipulating the DOM, we would definitely do that, but
            // unfortunately, there seems to be no way to do that accurately
            // with subpixel precision.
            if (isMatrixWarped(matrices[0])) {
              const measureElement = getMeasureElement(offsetContainer.ownerDocument);
              measureElement.style.setProperty('transform', matrices[1].toString(), 'important');
              getMeasureParent(parent, offsetContainer).append(measureElement);
              getClientOffset(measureElement, offset);
              measureElement.remove();
            }
            // If the matrix only contains a 2d translation we can compute the
            // client offset normally and subtract the translation values from
            // the offset.
            else {
              getClientOffset(offsetContainer, offset);
              offset.x -= matrices[0].m41;
              offset.y -= matrices[0].m42;
            }
          }
          // In all other cases, let's compute the client offset normally.
          else {
            getClientOffset(offsetContainer, offset);
          }
        }

        // Cache the client offset.
        _clientOffsetCache.set(offsetContainer, offset);

        return offset;
      });

      getOffsetDiff(dragOffset, elementOffset, containerOffset);
    } else {
      containerOffset.x = 0;
      containerOffset.y = 0;
    }
  }

  getContainerMatrix() {
    return this._matrixCache.get(this._elementContainerElement)!;
  }

  getDragContainerMatrix() {
    return this._matrixCache.get(this._dragContainerElement)!;
  }

  updateSize(dimensions?: { width: number; height: number }) {
    if (dimensions) {
      this.clientRect.width = dimensions.width;
      this.clientRect.height = dimensions.height;
    } else {
      const { width, height } = this.element.getBoundingClientRect();
      this.clientRect.width = width;
      this.clientRect.height = height;
    }
  }
}
