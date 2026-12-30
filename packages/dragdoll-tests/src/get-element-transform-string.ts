import { getElementTransformString } from 'dragdoll';
import { defaultSetup } from './utils/default-setup.js';
import { expectWithContext } from './utils/expect-with-context.js';

function parseTranslatePixels(transformString: string): { x: number; y: number } | null {
  const match = transformString.match(/translate\(([^,]+),([^)]+)\)/);
  if (!match) return null;
  return {
    x: parseFloat(match[1]),
    y: parseFloat(match[2]),
  };
}

function getTransformMatrix(el: HTMLElement | SVGSVGElement, ignoreNormalTransform = false) {
  const transform = getElementTransformString(el, ignoreNormalTransform);
  return transform ? new DOMMatrix(transform) : new DOMMatrix();
}

function expectMatrixClose(
  actual: DOMMatrix,
  expected: DOMMatrix,
  label: string,
  tolerance = 0.0001,
) {
  const actualValues = actual.toFloat64Array();
  const expectedValues = expected.toFloat64Array();

  for (let i = 0; i < actualValues.length; i++) {
    const diff = Math.abs(actualValues[i] - expectedValues[i]);
    expectWithContext(diff < tolerance, `${label}: matrix component ${i} differs by ${diff}`).toBe(
      true,
    );
  }
}

function createTransformElement(styles: Partial<CSSStyleDeclaration>) {
  const el = document.createElement('div');
  el.style.position = 'absolute';
  el.style.boxSizing = 'border-box';
  el.style.width = '200.5px';
  el.style.height = '120.25px';
  Object.assign(el.style, styles);
  document.body.appendChild(el);
  return el;
}

function expectRenderedTranslation(
  element: HTMLElement | SVGSVGElement,
  translate: string,
  label: string,
  // Safari snaps the reference box to device pixels before translating.
  // Arithmetic tests below check the unrounded CSS values separately.
  tolerance = 0.5 / window.devicePixelRatio,
) {
  element.style.translate = 'none';
  const startRect = element.getBoundingClientRect();
  element.style.translate = translate;
  const translatedRect = element.getBoundingClientRect();
  const expected = new DOMMatrix().translateSelf(
    translatedRect.x - startRect.x,
    translatedRect.y - startRect.y,
  );

  expectMatrixClose(getTransformMatrix(element), expected, label, tolerance);
}

function createComputedStyle(overrides: Partial<CSSStyleDeclaration> = {}) {
  return {
    translate: 'none',
    rotate: 'none',
    scale: 'none',
    transform: 'none',
    transformOrigin: '0px 0px',
    boxSizing: 'border-box',
    width: '200.5px',
    height: '120.25px',
    ...overrides,
  } as CSSStyleDeclaration;
}

function mockComputedStyle(element: Element, style: CSSStyleDeclaration) {
  const sourceWindow = element.ownerDocument.defaultView!;
  const getComputedStyle = sourceWindow.getComputedStyle;
  return vi.spyOn(sourceWindow, 'getComputedStyle').mockImplementation((target, pseudoElement) => {
    return target === element ? style : getComputedStyle.call(sourceWindow, target, pseudoElement);
  });
}

function rejectDOMMatrixValue(fragment: string) {
  const setMatrixValue = DOMMatrix.prototype.setMatrixValue;
  return vi.spyOn(DOMMatrix.prototype, 'setMatrixValue').mockImplementation(function (
    this: DOMMatrix,
    value: string,
  ) {
    if (value.includes(fragment)) {
      throw new SyntaxError(`Forced DOMMatrix rejection for ${fragment}.`);
    }
    return setMatrixValue.call(this, value);
  });
}

// Shared scaffolding for translate-50% tests. The browser's rendered
// displacement is the expected result so the test does not duplicate the
// library's reference-box arithmetic.
function assertTranslate50(opts: {
  label: string;
  boxSizing: 'content-box' | 'border-box';
  width: number;
  height: number;
  padding?: string;
  border?: string;
  scrollbar?: boolean;
  tolerance?: number;
}) {
  const el = document.createElement('div');
  el.style.position = 'absolute';
  el.style.boxSizing = opts.boxSizing;
  el.style.width = `${opts.width}px`;
  el.style.height = `${opts.height}px`;
  el.style.padding = opts.padding ?? '0px';
  el.style.border = opts.border ?? '0 solid black';
  if (opts.scrollbar) el.style.overflow = 'scroll';
  document.body.appendChild(el);

  if (opts.scrollbar) {
    const child = document.createElement('div');
    child.style.width = `${opts.width * 5}px`;
    child.style.height = `${opts.height * 5}px`;
    el.appendChild(child);
  }

  const startRect = el.getBoundingClientRect();
  el.style.translate = '50% 50%';
  const translatedRect = el.getBoundingClientRect();
  const expectedX = translatedRect.x - startRect.x;
  const expectedY = translatedRect.y - startRect.y;
  const tolerance = opts.tolerance ?? 1;

  const result = getElementTransformString(el);
  const translate = parseTranslatePixels(result);

  expectWithContext(translate !== null, `${opts.label}: translate parsed`).toBe(true);
  expectWithContext(
    Math.abs(translate!.x - expectedX) < tolerance,
    `${opts.label}: x should be ~${expectedX}, got ${translate!.x}`,
  ).toBe(true);
  expectWithContext(
    Math.abs(translate!.y - expectedY) < tolerance,
    `${opts.label}: y should be ~${expectedY}, got ${translate!.y}`,
  ).toBe(true);

  el.remove();
}

export default () => {
  describe('getElementTransformString', () => {
    defaultSetup();

    // --- default border-box transform reference geometry ---

    it('border-box minimal (no padding, no border, no scroll)', () => {
      assertTranslate50({
        label: 'border-box minimal',
        boxSizing: 'border-box',
        width: 100,
        height: 100,
      });
    });

    it('border-box with padding and border (no scroll)', () => {
      assertTranslate50({
        label: 'border-box pad+border',
        boxSizing: 'border-box',
        width: 200,
        height: 100,
        padding: '10px',
        border: '5px solid black',
      });
    });

    it('border-box minimal + scrollbar', () => {
      assertTranslate50({
        label: 'border-box minimal + scroll',
        boxSizing: 'border-box',
        width: 100,
        height: 100,
        scrollbar: true,
      });
    });

    it('border-box with padding + border + scrollbar', () => {
      assertTranslate50({
        label: 'border-box pad+border+scroll',
        boxSizing: 'border-box',
        width: 200,
        height: 200,
        padding: '10px',
        border: '5px solid black',
        scrollbar: true,
      });
    });

    // --- content-box: intrinsic = content + padding + border + scrollbar ---

    it('content-box minimal (no padding, no border, no scroll)', () => {
      assertTranslate50({
        label: 'content-box minimal',
        boxSizing: 'content-box',
        width: 100,
        height: 100,
      });
    });

    it('content-box subpixel (no padding, no border, no scroll)', () => {
      assertTranslate50({
        label: 'content-box subpixel',
        boxSizing: 'content-box',
        width: 100.5,
        height: 100.5,
        // WebKit can round the reference box to a device pixel before halving it.
        tolerance: 0.25 / window.devicePixelRatio + 0.0001,
      });
    });

    it('content-box with padding only (no border, no scroll)', () => {
      assertTranslate50({
        label: 'content-box padding-only',
        boxSizing: 'content-box',
        width: 100,
        height: 80,
        padding: '15px',
      });
    });

    it('content-box with border only (no padding, no scroll)', () => {
      assertTranslate50({
        label: 'content-box border-only',
        boxSizing: 'content-box',
        width: 100,
        height: 80,
        border: '8px solid black',
      });
    });

    it('content-box with padding + border (no scroll)', () => {
      assertTranslate50({
        label: 'content-box pad+border',
        boxSizing: 'content-box',
        width: 100,
        height: 80,
        padding: '10px',
        border: '5px solid black',
      });
    });

    it('content-box with scrollbar (no padding, no border)', () => {
      assertTranslate50({
        label: 'content-box scroll',
        boxSizing: 'content-box',
        width: 100,
        height: 100,
        scrollbar: true,
      });
    });

    it('content-box with padding + scrollbar (no border)', () => {
      assertTranslate50({
        label: 'content-box padding+scroll',
        boxSizing: 'content-box',
        width: 100,
        height: 100,
        padding: '15px',
        scrollbar: true,
      });
    });

    it('content-box with border + scrollbar (no padding)', () => {
      assertTranslate50({
        label: 'content-box border+scroll',
        boxSizing: 'content-box',
        width: 100,
        height: 100,
        border: '8px solid black',
        scrollbar: true,
      });
    });

    it('content-box with padding + border + scrollbar (no double-count)', () => {
      assertTranslate50({
        label: 'content-box pad+border+scroll',
        boxSizing: 'content-box',
        width: 100,
        height: 100,
        padding: '10px',
        border: '5px solid black',
        scrollbar: true,
      });
    });

    it('content-box subpixel + scrollbar (preserves subpixel on border-box)', () => {
      assertTranslate50({
        label: 'content-box subpixel+scroll',
        boxSizing: 'content-box',
        width: 100.5,
        height: 100.5,
        scrollbar: true,
        tolerance: 1,
      });
    });

    it('should use the rendered transform-box reference dimensions', () => {
      const transformBoxes = [
        'content-box',
        'border-box',
        'fill-box',
        'stroke-box',
        'view-box',
      ] as const;

      for (const boxSizing of ['content-box', 'border-box'] as const) {
        for (const transformBox of transformBoxes) {
          const el = document.createElement('div');
          Object.assign(el.style, {
            position: 'absolute',
            boxSizing,
            width: '200.5px',
            height: '120.25px',
            padding: '7.25px 13.5px',
            border: '3.5px solid black',
            transformBox,
          });
          document.body.appendChild(el);

          expectRenderedTranslation(
            el,
            '50% 25%',
            `${boxSizing} with transform-box ${transformBox}`,
          );

          el.remove();
        }
      }
    });

    it('should match rendered transform-box dimensions with classic scrollbars', () => {
      const scrollbarStyles = document.createElement('style');
      scrollbarStyles.textContent = `
        .dragdoll-transform-box-scrollbars::-webkit-scrollbar {
          width: 31px;
          height: 23px;
        }
      `;
      document.head.appendChild(scrollbarStyles);

      try {
        for (const overflow of ['scroll', 'hidden'] as const) {
          for (const boxSizing of ['content-box', 'border-box'] as const) {
            for (const transformBox of ['content-box', 'fill-box', 'border-box'] as const) {
              const el = document.createElement('div');
              el.className = 'dragdoll-transform-box-scrollbars';
              Object.assign(el.style, {
                position: 'absolute',
                boxSizing,
                width: '200.5px',
                height: '120.25px',
                padding: '7px 13px',
                border: '3px solid black',
                overflow,
                scrollbarGutter: 'stable',
                transformBox,
              });

              const child = document.createElement('div');
              child.style.width = '1000px';
              child.style.height = '1000px';
              el.appendChild(child);
              document.body.appendChild(el);

              expectRenderedTranslation(
                el,
                'calc(50% - 10px) calc(25% + 3px)',
                `${boxSizing} ${overflow} gutter with transform-box ${transformBox}`,
                1,
              );

              el.remove();
            }
          }
        }
      } finally {
        scrollbarStyles.remove();
      }
    });

    it('should use the browser table reference box behavior', () => {
      for (const boxSizing of ['content-box', 'border-box'] as const) {
        for (const transformBox of [
          'content-box',
          'border-box',
          'fill-box',
          'stroke-box',
          'view-box',
        ] as const) {
          const table = document.createElement('table');
          Object.assign(table.style, {
            position: 'absolute',
            boxSizing,
            width: '200.5px',
            height: '120.25px',
            padding: '11px',
            border: '5px solid black',
            transformBox,
          });
          table.insertRow().insertCell().textContent = 'DragDoll';
          document.body.appendChild(table);

          expectRenderedTranslation(
            table,
            '50% 25%',
            `${boxSizing} table transform-box ${transformBox}`,
            1,
          );

          table.remove();
        }
      }
    });

    it('should use the rendered SVGSVGElement reference dimensions', () => {
      for (const boxSizing of ['content-box', 'border-box'] as const) {
        for (const transformBox of [
          'content-box',
          'border-box',
          'fill-box',
          'stroke-box',
          'view-box',
        ] as const) {
          const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
          el.setAttribute('viewBox', '0 0 401 241');
          Object.assign(el.style, {
            position: 'absolute',
            boxSizing,
            width: '200.5px',
            height: '120.25px',
            padding: '7px',
            border: '3px solid black',
            transformBox,
          });
          document.body.appendChild(el);

          expectRenderedTranslation(
            el,
            '50% 25%',
            `${boxSizing} SVGSVGElement transform-box ${transformBox}`,
          );

          el.remove();
        }
      }
    });

    it('should detect browser transform-box behavior under a transformed document root', () => {
      const iframe = document.createElement('iframe');
      document.body.appendChild(iframe);
      const ownerDocument = iframe.contentDocument!;
      const strokeBoxElement = ownerDocument.createElement('div');
      const table = ownerDocument.createElement('table');
      Object.assign(strokeBoxElement.style, {
        position: 'absolute',
        boxSizing: 'border-box',
        width: '100px',
        height: '100px',
        transformBox: 'stroke-box',
      });
      Object.assign(table.style, {
        position: 'absolute',
        boxSizing: 'border-box',
        width: '100px',
        height: '100px',
        padding: '10px',
        border: '10px solid transparent',
        transformBox: 'content-box',
      });
      ownerDocument.body.append(strokeBoxElement, table);

      try {
        strokeBoxElement.style.translate = 'none';
        const strokeStart = strokeBoxElement.getBoundingClientRect();
        strokeBoxElement.style.translate = '100% 0px';
        const strokeEnd = strokeBoxElement.getBoundingClientRect();
        const expectedStrokeBox = strokeEnd.x - strokeStart.x;

        table.style.translate = 'none';
        const tableStart = table.getBoundingClientRect();
        table.style.translate = '100% 0px';
        const tableEnd = table.getBoundingClientRect();
        const expectedTable = tableEnd.x - tableStart.x;

        ownerDocument.documentElement.style.transformOrigin = '0px 0px';
        ownerDocument.documentElement.style.transform = 'matrix(0.8, 0.6, -0.4, 1.1, 17, 23)';

        expectWithContext(
          Math.abs(getTransformMatrix(strokeBoxElement).m41 - expectedStrokeBox) < 0.05,
          'stroke-box behavior under a transformed root',
        ).toBe(true);
        expectWithContext(
          Math.abs(getTransformMatrix(table).m41 - expectedTable) < 0.05,
          'table behavior under a transformed root',
        ).toBe(true);
      } finally {
        iframe.remove();
      }
    });

    // --- miscellaneous (non-reference-box) ---

    it('should pass through pixel translate values unchanged', () => {
      const el = document.createElement('div');
      el.style.position = 'absolute';
      el.style.width = '100px';
      el.style.height = '100px';
      el.style.translate = '10px 20px';
      document.body.appendChild(el);

      const result = getElementTransformString(el);
      const translate = parseTranslatePixels(result);

      expectWithContext(translate !== null, 'translate should be parsed').toBe(true);
      expectWithContext(Math.abs(translate!.x - 10) < 0.01, 'x should be 10px').toBe(true);
      expectWithContext(Math.abs(translate!.y - 20) < 0.01, 'y should be 20px').toBe(true);

      el.remove();
    });

    it('should resolve mixed percentage and length math with subpixel precision', () => {
      const el = createTransformElement({
        translate: 'calc(50% - 10px) calc(25% + 3px)',
      });
      const observer = new MutationObserver(() => {});
      observer.observe(document.documentElement, { childList: true, subtree: true });

      const actual = getTransformMatrix(el);
      const mutations = observer.takeRecords();

      observer.disconnect();
      expectMatrixClose(
        actual,
        new DOMMatrix().translateSelf(90.25, 33.0625),
        'mixed percentage translation',
      );
      expectWithContext(mutations.length, 'native resolution should not mutate DOM').toBe(0);

      el.remove();
    });

    it('should resolve nested translation math functions', () => {
      const translate = 'min(50%, 80px) clamp(10px, 25%, 40px)';
      if (!CSS.supports('translate', translate)) return;

      const el = createTransformElement({ translate });
      const actual = getTransformMatrix(el);

      expectMatrixClose(
        actual,
        new DOMMatrix().translateSelf(80, 30.0625),
        'nested translation math',
      );

      el.remove();
    });

    it('should resolve signed and scientific percentage tokens', () => {
      const translate = 'calc(-.5% + 2px) calc(1e2% - 1px)';
      const el = document.createElement('div');
      const getComputedStyle = vi.spyOn(window, 'getComputedStyle').mockReturnValue({
        translate,
        rotate: 'none',
        scale: 'none',
        transform: 'none',
        boxSizing: 'border-box',
        width: '200.5px',
        height: '120.25px',
      } as CSSStyleDeclaration);

      try {
        expectMatrixClose(
          getTransformMatrix(el),
          new DOMMatrix().translateSelf(0.9975, 119.25),
          'signed and scientific translation',
        );
      } finally {
        getComputedStyle.mockRestore();
      }
    });

    it('should resolve multiplication and division in translation math', () => {
      const translate = 'max(10%, 30px) calc(50% * 2 / 1)';
      if (!CSS.supports('translate', translate)) return;

      const el = createTransformElement({ translate });

      expectMatrixClose(
        getTransformMatrix(el),
        new DOMMatrix().translateSelf(30, 120.25),
        'multiplication and division translation',
      );

      el.remove();
    });

    it('should normalize one-axis and 3d translations', () => {
      const el = createTransformElement({ translate: '12.5px' });

      expectMatrixClose(
        getTransformMatrix(el),
        new DOMMatrix().translateSelf(12.5, 0),
        'one-axis translation',
      );

      el.style.translate = '10px 20px 30px';
      expectMatrixClose(
        getTransformMatrix(el),
        new DOMMatrix().translateSelf(10, 20, 30),
        '3d translation',
      );

      el.remove();
    });

    it('should normalize computed rotation axes', () => {
      const el = createTransformElement({});
      const cases = [
        ['x 45deg', 'rotateX(45deg)'],
        ['y -30deg', 'rotateY(-30deg)'],
        ['z 15deg', 'rotate(15deg)'],
        ['1 2 3 20deg', 'rotate3d(1,2,3,20deg)'],
      ] as const;

      for (const [rotate, transform] of cases) {
        el.style.rotate = rotate;
        expectMatrixClose(getTransformMatrix(el), new DOMMatrix(transform), `rotation ${rotate}`);
      }

      el.remove();
    });

    it('should resolve computed rotation math', () => {
      const rotate = 'calc(20deg + 25deg)';
      if (!CSS.supports('rotate', rotate)) return;

      const el = createTransformElement({ rotate });

      expectMatrixClose(getTransformMatrix(el), new DOMMatrix('rotate(45deg)'), 'rotation math');

      el.remove();
    });

    it('should normalize percentage, negative, zero and 3d scale values', () => {
      const el = createTransformElement({});
      const cases = [
        ['50%', 'scale(0.5)'],
        ['0 125%', 'scale(0,1.25)'],
        ['-150% 75% 200%', 'scale3d(-1.5,0.75,2)'],
      ] as const;

      for (const [scale, transform] of cases) {
        el.style.scale = scale;
        expectMatrixClose(getTransformMatrix(el), new DOMMatrix(transform), `scale ${scale}`);
      }

      el.remove();
    });

    it('should resolve SVG translation percentages against its transform reference box', () => {
      const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      el.style.position = 'absolute';
      el.style.width = '200.5px';
      el.style.height = '120.25px';
      el.style.translate = '50% 25%';
      document.body.appendChild(el);

      const transform = getElementTransformString(el);
      const actual = transform ? new DOMMatrix(transform) : new DOMMatrix();

      expectMatrixClose(
        actual,
        new DOMMatrix().translateSelf(100.25, 30.0625),
        'SVG percentage translation',
      );

      el.remove();
    });

    it('should not read transform reference-box data without translation percentages', () => {
      const el = document.createElement('div');
      const style = createComputedStyle({ translate: '10px 20px' });
      for (const property of ['width', 'height', 'transformBox'] as const) {
        Object.defineProperty(style, property, {
          get() {
            throw new Error(`Unexpected ${property} read.`);
          },
        });
      }
      Object.defineProperties(el, {
        offsetWidth: {
          get() {
            throw new Error('Unexpected offset width read.');
          },
        },
        offsetHeight: {
          get() {
            throw new Error('Unexpected offset height read.');
          },
        },
        clientWidth: {
          get() {
            throw new Error('Unexpected client width read.');
          },
        },
        clientHeight: {
          get() {
            throw new Error('Unexpected client height read.');
          },
        },
      });
      const getComputedStyle = mockComputedStyle(el, style);

      try {
        expectMatrixClose(
          getTransformMatrix(el),
          new DOMMatrix().translateSelf(10, 20),
          'pixel translation',
        );
      } finally {
        getComputedStyle.mockRestore();
      }
    });

    it('should not read integer layout dimensions without a possible scrollbar gutter', () => {
      const el = document.createElement('div');
      const style = createComputedStyle({
        boxSizing: 'content-box',
        transformBox: 'content-box',
        translate: '50% 25%',
        overflowX: 'visible',
        overflowY: 'visible',
      });
      Object.defineProperties(el, {
        offsetWidth: {
          get() {
            throw new Error('Unexpected offset width read.');
          },
        },
        offsetHeight: {
          get() {
            throw new Error('Unexpected offset height read.');
          },
        },
        clientWidth: {
          get() {
            throw new Error('Unexpected client width read.');
          },
        },
        clientHeight: {
          get() {
            throw new Error('Unexpected client height read.');
          },
        },
      });
      const getComputedStyle = mockComputedStyle(el, style);

      try {
        expectMatrixClose(
          getTransformMatrix(el),
          new DOMMatrix().translateSelf(100.25, 30.0625),
          'content-box without scrollbar gutter',
        );
      } finally {
        getComputedStyle.mockRestore();
      }
    });

    it('should read shared reference-box styles once and detect HTML structurally', () => {
      const el = document.createElement('div');
      const style = createComputedStyle({
        translate: '50% 25%',
        overflowX: 'auto',
        overflowY: 'auto',
      });
      let transformBoxReads = 0;
      let boxSizingReads = 0;
      Object.defineProperties(style, {
        transformBox: {
          get() {
            transformBoxReads++;
            return 'content-box';
          },
        },
        boxSizing: {
          get() {
            boxSizingReads++;
            return 'content-box';
          },
        },
      });
      Object.defineProperties(el, {
        namespaceURI: {
          get() {
            throw new Error('Unexpected namespace URI read.');
          },
        },
        offsetWidth: { value: 201 },
        offsetHeight: { value: 120 },
        clientWidth: { value: 201 },
        clientHeight: { value: 120 },
      });
      const getComputedStyle = mockComputedStyle(el, style);

      try {
        expectMatrixClose(
          getTransformMatrix(el),
          new DOMMatrix().translateSelf(100.25, 30.0625),
          'shared reference-box styles',
        );
        expectWithContext(transformBoxReads, 'transform-box read count').toBe(1);
        expectWithContext(boxSizingReads, 'box-sizing read count').toBe(1);
      } finally {
        getComputedStyle.mockRestore();
      }
    });

    it('should preserve explicit identity individual transforms', () => {
      const el = createTransformElement({ translate: '0px', rotate: '0deg', scale: '1' });
      const transform = getElementTransformString(el);

      expectWithContext(transform.length > 0, 'explicit identities should be serialized').toBe(
        true,
      );
      expectWithContext(
        new DOMMatrix(transform).isIdentity,
        'explicit identities should be inert',
      ).toBe(true);

      el.remove();
    });

    it('should preserve transform order and ignoreNormalTransform behavior', () => {
      const el = createTransformElement({
        translate: 'calc(50% - 10px) calc(25% + 3px)',
        rotate: '30deg',
        scale: '1.5 0.75',
        transform: 'matrix(1, 0.2, -0.1, 1, 5, 7)',
      });
      const individual = new DOMMatrix()
        .translateSelf(90.25, 33.0625)
        .rotateSelf(30)
        .scaleSelf(1.5, 0.75);
      const full = new DOMMatrix()
        .multiplySelf(individual)
        .multiplySelf(new DOMMatrix('matrix(1, 0.2, -0.1, 1, 5, 7)'));

      expectMatrixClose(getTransformMatrix(el, true), individual, 'individual composition');
      expectMatrixClose(getTransformMatrix(el), full, 'full composition');

      el.remove();
    });

    it('should resolve calc inside the normal transform property', () => {
      const transform =
        'translateX(calc(8px + 12px)) rotate(calc(5deg + 10deg)) skewY(calc(-2deg + 1deg))';
      if (!CSS.supports('transform', transform)) return;

      const el = createTransformElement({ transform });
      const expected = new DOMMatrix().translateSelf(20, 0).rotateSelf(15).skewYSelf(-1);

      expectMatrixClose(getTransformMatrix(el), expected, 'normal transform calc');
      expectMatrixClose(
        getTransformMatrix(el, true),
        new DOMMatrix(),
        'ignored normal transform calc',
      );

      el.remove();
    });

    it('should compose complex individual and normal transforms together', () => {
      const translate = 'calc(50% - 10px) calc(25% + 3px)';
      const rotate = 'calc(20deg + 25deg)';
      const scale = 'calc(1 + 0.1) calc(1 - 0.05)';
      const transform = 'translateX(calc(8px + 12px)) rotate(calc(5deg + 10deg))';
      if (
        !CSS.supports('translate', translate) ||
        !CSS.supports('rotate', rotate) ||
        !CSS.supports('scale', scale) ||
        !CSS.supports('transform', transform)
      ) {
        return;
      }

      const el = createTransformElement({ translate, rotate, scale, transform });
      const individual = new DOMMatrix()
        .translateSelf(90.25, 33.0625)
        .rotateSelf(45)
        .scaleSelf(1.1, 0.95);
      const full = new DOMMatrix().multiplySelf(individual).translateSelf(20, 0).rotateSelf(15);

      expectMatrixClose(getTransformMatrix(el, true), individual, 'complex individual transform');
      expectMatrixClose(getTransformMatrix(el), full, 'complex full transform');

      el.remove();
    });

    it('should tokenize all CSS whitespace without splitting nested functions', () => {
      const el = document.createElement('div');
      const style = createComputedStyle({
        translate: 'calc(50% - 10px)\tcalc(25% + 3px)',
        rotate: '1\t2\n3 20deg',
        scale: '1.5\n0.75\t2',
      });
      const getComputedStyle = mockComputedStyle(el, style);

      try {
        expectMatrixClose(
          getTransformMatrix(el),
          new DOMMatrix('translate(90.25px,33.0625px) rotate3d(1,2,3,20deg) scale3d(1.5,0.75,2)'),
          'CSS whitespace tokenization',
        );
      } finally {
        getComputedStyle.mockRestore();
      }
    });

    it('should read transform reference-box dimensions only for percentage axes', () => {
      const xElement = document.createElement('div');
      const xStyle = createComputedStyle({ translate: '50% 10px' });
      Object.defineProperty(xStyle, 'height', {
        get() {
          throw new Error('Unexpected reference-box height read.');
        },
      });
      const xGetComputedStyle = mockComputedStyle(xElement, xStyle);

      try {
        expectMatrixClose(
          getTransformMatrix(xElement),
          new DOMMatrix().translateSelf(100.25, 10),
          'X-only percentage',
        );
      } finally {
        xGetComputedStyle.mockRestore();
      }

      const yElement = document.createElement('div');
      const yStyle = createComputedStyle({ translate: '10px 50%' });
      Object.defineProperty(yStyle, 'width', {
        get() {
          throw new Error('Unexpected reference-box width read.');
        },
      });
      const yGetComputedStyle = mockComputedStyle(yElement, yStyle);

      try {
        expectMatrixClose(
          getTransformMatrix(yElement),
          new DOMMatrix().translateSelf(10, 60.125),
          'Y-only percentage',
        );
      } finally {
        yGetComputedStyle.mockRestore();
      }
    });

    it('should reject malformed computed individual transforms', () => {
      const el = document.createElement('div');
      const style = createComputedStyle();
      const getComputedStyle = mockComputedStyle(el, style);
      const cases: Array<[string, Partial<CSSStyleDeclaration>]> = [
        ['unbalanced translate math', { translate: 'calc(10px + 2px' }],
        ['too many translate components', { translate: '1px 2px 3px 4px' }],
        ['percentage Z translation', { translate: '1px 2px 3%' }],
        ['invalid rotate axis', { rotate: 'w 45deg' }],
        ['invalid numeric rotate axis', { rotate: '1 nope 3 45deg' }],
        ['too many scale components', { scale: '1 2 3 4' }],
      ];

      try {
        for (const [label, overrides] of cases) {
          Object.assign(style, createComputedStyle(), overrides);
          expect(() => getElementTransformString(el), `${label} should throw`).toThrow(SyntaxError);
        }
      } finally {
        getComputedStyle.mockRestore();
      }
    });

    it('should use CSS Typed OM when DOMMatrix rejects a valid value', () => {
      const iframe = document.createElement('iframe');
      document.body.appendChild(iframe);
      const ownerWindow = iframe.contentWindow as Window & typeof globalThis;
      const ownerDocument = iframe.contentDocument!;
      const el = ownerDocument.createElement('div');
      ownerDocument.body.appendChild(el);
      const style = createComputedStyle({ rotate: 'calc(20deg + 25deg)' });
      const parse = vi.fn(() => ({
        toMatrix: () => new DOMMatrix().rotateSelf(45),
      }));
      Object.defineProperty(ownerWindow, 'CSSStyleValue', {
        configurable: true,
        value: { parse },
      });
      const getComputedStyle = mockComputedStyle(el, style);
      const setMatrixValue = rejectDOMMatrixValue('calc(');

      try {
        expectMatrixClose(
          getTransformMatrix(el),
          new DOMMatrix().rotateSelf(45),
          'CSS Typed OM fallback',
        );
        expectWithContext(parse.mock.calls.length, 'CSS Typed OM parse count').toBe(1);
        expectWithContext(
          ownerDocument.querySelector('.dragdoll-transform-resolver'),
          'measurement resolver should not be used',
        ).toBe(null);
      } finally {
        setMatrixValue.mockRestore();
        getComputedStyle.mockRestore();
        iframe.remove();
      }
    });

    it('should use and remove the measurement resolver after native failures', () => {
      const iframe = document.createElement('iframe');
      document.body.appendChild(iframe);
      const ownerWindow = iframe.contentWindow as Window & typeof globalThis;
      const ownerDocument = iframe.contentDocument!;
      const el = ownerDocument.createElement('div');
      ownerDocument.body.appendChild(el);
      const style = createComputedStyle({ translate: 'calc(10px + 2.5px) 0px' });
      const parse = vi.fn(() => {
        throw new SyntaxError('Forced CSS Typed OM rejection.');
      });
      Object.defineProperty(ownerWindow, 'CSSStyleValue', {
        configurable: true,
        value: { parse },
      });
      const ownerGetComputedStyle = ownerWindow.getComputedStyle;
      const getComputedStyle = mockComputedStyle(el, style);
      const setMatrixValue = rejectDOMMatrixValue('calc(');
      const supports = vi.spyOn(ownerWindow.CSS, 'supports').mockReturnValue(true);
      getComputedStyle.mockImplementation((target, pseudoElement) => {
        return target === el
          ? style
          : target.classList.contains('dragdoll-transform-resolver')
            ? ({ transform: 'matrix(1, 0, 0, 1, 12.5, 0)' } as CSSStyleDeclaration)
            : ownerGetComputedStyle.call(ownerWindow, target, pseudoElement);
      });
      const observer = new ownerWindow.MutationObserver(() => {});
      observer.observe(ownerDocument.documentElement, { childList: true });

      try {
        expectMatrixClose(
          getTransformMatrix(el),
          new DOMMatrix().translateSelf(12.5, 0),
          'measurement fallback',
        );
        expectWithContext(parse.mock.calls.length, 'CSS Typed OM rejection count').toBe(1);
        expectWithContext(
          observer.takeRecords().length >= 2,
          'measurement resolver should be attached and removed',
        ).toBe(true);
        expectWithContext(
          ownerDocument.querySelector('.dragdoll-transform-resolver'),
          'measurement resolver should be detached',
        ).toBe(null);
      } finally {
        observer.disconnect();
        supports.mockRestore();
        setMatrixValue.mockRestore();
        getComputedStyle.mockRestore();
        iframe.remove();
      }
    });

    it('should not measure transform syntax rejected by CSS', () => {
      const iframe = document.createElement('iframe');
      document.body.appendChild(iframe);
      const ownerWindow = iframe.contentWindow as Window & typeof globalThis;
      const ownerDocument = iframe.contentDocument!;
      const el = ownerDocument.createElement('div');
      ownerDocument.body.appendChild(el);
      const style = createComputedStyle({ rotate: 'calc(20deg + 25deg)' });
      const parse = vi.fn(() => {
        throw new SyntaxError('Forced CSS Typed OM rejection.');
      });
      Object.defineProperty(ownerWindow, 'CSSStyleValue', {
        configurable: true,
        value: { parse },
      });
      const getComputedStyle = mockComputedStyle(el, style);
      const setMatrixValue = rejectDOMMatrixValue('calc(');
      const supports = vi.spyOn(ownerWindow.CSS, 'supports').mockReturnValue(false);

      try {
        expect(() => getElementTransformString(el), 'CSS-rejected transform should throw').toThrow(
          SyntaxError,
        );
        expectWithContext(
          ownerDocument.querySelector('.dragdoll-transform-resolver'),
          'measurement resolver should not be created',
        ).toBe(null);
      } finally {
        supports.mockRestore();
        setMatrixValue.mockRestore();
        getComputedStyle.mockRestore();
        iframe.remove();
      }
    });

    it('should return empty string when element has no transforms', () => {
      const el = document.createElement('div');
      el.style.position = 'absolute';
      el.style.width = '100px';
      el.style.height = '100px';
      document.body.appendChild(el);

      const result = getElementTransformString(el);

      expectWithContext(result, 'should be empty string').toBe('');

      el.remove();
    });
  });
};
