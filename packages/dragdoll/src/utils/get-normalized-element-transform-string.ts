import { getStyle } from './get-style.js';
import { getTransformReferenceBoxSize } from './get-transform-reference-box-size.js';

const TOKENS: string[] = [];
const TRANSFORM_REFERENCE_BOX_SIZE = { x: 0, y: 0 };

function isWhitespace(charCode: number) {
  return charCode === 32 || (charCode >= 9 && charCode <= 13);
}

function isDigit(charCode: number) {
  return charCode >= 48 && charCode <= 57;
}

function tokenize(value: string, maxTokens: number, property: string) {
  TOKENS.length = 0;
  let tokenStart = -1;
  let depth = 0;

  for (let i = 0; i < value.length; i++) {
    const charCode = value.charCodeAt(i);

    if (isWhitespace(charCode) && depth === 0) {
      if (tokenStart !== -1) {
        TOKENS.push(value.slice(tokenStart, i));
        tokenStart = -1;
      }
      continue;
    }

    if (tokenStart === -1) {
      tokenStart = i;
    }

    if (charCode === 40) {
      depth++;
    } else if (charCode === 41 && --depth < 0) {
      throw new SyntaxError(`Invalid ${property} value: "${value}".`);
    }
  }

  if (depth !== 0) {
    throw new SyntaxError(`Invalid ${property} value: "${value}".`);
  }

  if (tokenStart !== -1) {
    TOKENS.push(value.slice(tokenStart));
  }

  if (TOKENS.length === 0 || TOKENS.length > maxTokens) {
    throw new SyntaxError(`Invalid ${property} value: "${value}".`);
  }

  return TOKENS;
}

function replacePercentages(value: string, basis: number, property: string) {
  let result = '';
  let copiedUntil = 0;
  let i = 0;

  while (i < value.length) {
    const start = i;
    let charCode = value.charCodeAt(i);

    if (charCode === 43 || charCode === 45) {
      charCode = value.charCodeAt(++i);
    }

    let digitCount = 0;
    while (isDigit(charCode)) {
      digitCount++;
      charCode = value.charCodeAt(++i);
    }

    if (charCode === 46) {
      charCode = value.charCodeAt(++i);
      while (isDigit(charCode)) {
        digitCount++;
        charCode = value.charCodeAt(++i);
      }
    }

    if (digitCount === 0) {
      i = start + 1;
      continue;
    }

    if (charCode === 69 || charCode === 101) {
      const exponentStart = i;
      charCode = value.charCodeAt(++i);
      if (charCode === 43 || charCode === 45) {
        charCode = value.charCodeAt(++i);
      }
      const exponentDigitsStart = i;
      while (isDigit(charCode)) {
        charCode = value.charCodeAt(++i);
      }
      if (i === exponentDigitsStart) {
        i = exponentStart;
      }
    }

    if (value.charCodeAt(i) === 37) {
      const percentage = Number(value.slice(start, i));
      if (!Number.isFinite(percentage)) {
        throw new SyntaxError(`Invalid ${property} value: "${value}".`);
      }
      result += value.slice(copiedUntil, start) + `${(percentage / 100) * basis}px`;
      copiedUntil = ++i;
    }
  }

  if (copiedUntil === 0) {
    throw new SyntaxError(`Invalid ${property} value: "${value}".`);
  }

  result += value.slice(copiedUntil);
  if (result.includes('%')) {
    throw new SyntaxError(`Invalid ${property} value: "${value}".`);
  }

  return result;
}

function appendTransform(current: string, next: string) {
  return current ? `${current} ${next}` : next;
}

export function getNormalizedElementTransformString(
  element: HTMLElement | SVGSVGElement,
  ignoreNormalTransform = false,
  style = getStyle(element),
) {
  const translate = style.translate;
  const rotate = style.rotate;
  const scale = style.scale;
  let transformString = '';

  if (translate && translate !== 'none') {
    const values = tokenize(translate, 3, 'translate');
    let x = values[0];
    let y = values[1] || '0px';
    const z = values[2];
    const resolveXAxis = x.includes('%');
    const resolveYAxis = y.includes('%');

    if (resolveXAxis || resolveYAxis) {
      getTransformReferenceBoxSize(
        element,
        style,
        resolveXAxis,
        resolveYAxis,
        TRANSFORM_REFERENCE_BOX_SIZE,
      );
      if (resolveXAxis) {
        x = replacePercentages(x, TRANSFORM_REFERENCE_BOX_SIZE.x, 'translate');
      }
      if (resolveYAxis) {
        y = replacePercentages(y, TRANSFORM_REFERENCE_BOX_SIZE.y, 'translate');
      }
    }
    if (z?.includes('%')) {
      throw new SyntaxError(`Invalid translate value: "${translate}".`);
    }

    transformString = z ? `translate3d(${x},${y},${z})` : `translate(${x},${y})`;
  }

  if (rotate && rotate !== 'none') {
    const values = tokenize(rotate, 4, 'rotate');
    let normalizedRotate = '';

    if (values.length === 1) {
      normalizedRotate = `rotate(${values[0]})`;
    } else if (values.length === 2) {
      const axis = values[0].toLowerCase();
      if (axis !== 'x' && axis !== 'y' && axis !== 'z') {
        throw new SyntaxError(`Invalid rotate value: "${rotate}".`);
      }
      normalizedRotate = axis === 'z' ? `rotate(${values[1]})` : `rotate${axis}(${values[1]})`;
    } else if (values.length === 4) {
      for (let i = 0; i < 3; i++) {
        if (!Number.isFinite(Number(values[i]))) {
          throw new SyntaxError(`Invalid rotate value: "${rotate}".`);
        }
      }
      normalizedRotate = `rotate3d(${values.join(',')})`;
    } else {
      throw new SyntaxError(`Invalid rotate value: "${rotate}".`);
    }

    transformString = appendTransform(transformString, normalizedRotate);
  }

  if (scale && scale !== 'none') {
    const values = tokenize(scale, 3, 'scale');
    const normalizedScale =
      values.length === 3 ? `scale3d(${values.join(',')})` : `scale(${values.join(',')})`;
    transformString = appendTransform(transformString, normalizedScale);
  }

  if (!ignoreNormalTransform) {
    const transform = style.transform;
    if (transform && transform !== 'none') {
      transformString = appendTransform(transformString, transform);
    }
  }

  return transformString;
}
