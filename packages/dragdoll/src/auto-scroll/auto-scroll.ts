import { ticker, tickerPhases } from '../singletons/ticker.js';
import type { Point, Rect } from '../types.js';
import { getDistance } from '../utils/get-distance.js';
import { getIntersectionScore } from '../utils/get-intersection-score.js';
import { getClientPaddingRect } from '../utils/get-rect.js';
import { getScrollElement } from '../utils/get-scroll-element.js';
import { getScrollLeft } from '../utils/get-scroll-left.js';
import { getScrollLeftMax } from '../utils/get-scroll-left-max.js';
import { getScrollTop } from '../utils/get-scroll-top.js';
import { getScrollTopMax } from '../utils/get-scroll-top-max.js';
import { getStyle } from '../utils/get-style.js';
import { isIntersecting } from '../utils/is-intersecting.js';
import { isWindow } from '../utils/is-window.js';

// ---------
// Constants
// ---------

const TEMP_RECT: Rect = {
  width: 0,
  height: 0,
  x: 0,
  y: 0,
};

const TARGET_RECT: Rect = {
  width: 0,
  height: 0,
  x: 0,
  y: 0,
};

const DEFAULT_THRESHOLD = 50;
const MAX_CACHED_REQUESTS = 200;
const MAX_CACHED_ACTIONS = 20;
const SCROLL_OPTIONS: ScrollToOptions = { behavior: 'instant' };

const SPEED_DATA: AutoScrollSpeedData = {
  direction: 'none',
  threshold: 0,
  distance: 0,
  value: 0,
  maxValue: 0,
  duration: 0,
  speed: 0,
  deltaTime: 0,
  isEnding: false,
};

export const AUTO_SCROLL_AXIS = {
  x: 1,
  y: 2,
} as const;

export const AUTO_SCROLL_AXIS_DIRECTION = {
  forward: 4,
  reverse: 8,
} as const;

const AUTO_SCROLL_DIRECTION_X = {
  none: 0,
  left: (AUTO_SCROLL_AXIS.x | AUTO_SCROLL_AXIS_DIRECTION.reverse) as 9,
  right: (AUTO_SCROLL_AXIS.x | AUTO_SCROLL_AXIS_DIRECTION.forward) as 5,
} as const;

const AUTO_SCROLL_DIRECTION_Y = {
  none: 0,
  up: (AUTO_SCROLL_AXIS.y | AUTO_SCROLL_AXIS_DIRECTION.reverse) as 10,
  down: (AUTO_SCROLL_AXIS.y | AUTO_SCROLL_AXIS_DIRECTION.forward) as 6,
} as const;

export const AUTO_SCROLL_DIRECTION = {
  ...AUTO_SCROLL_DIRECTION_X,
  ...AUTO_SCROLL_DIRECTION_Y,
} as const;

function getDirectionAsString(direction: number) {
  switch (direction) {
    case AUTO_SCROLL_DIRECTION_X.none:
    case AUTO_SCROLL_DIRECTION_Y.none:
      return 'none';
    case AUTO_SCROLL_DIRECTION_X.left:
      return 'left';
    case AUTO_SCROLL_DIRECTION_X.right:
      return 'right';
    case AUTO_SCROLL_DIRECTION_Y.up:
      return 'up';
    case AUTO_SCROLL_DIRECTION_Y.down:
      return 'down';
    default:
      throw new Error(`Unknown direction value: ${direction}`);
  }
}

function getPaddedRect(rect: Rect, padding: AutoScrollTargetPadding, result: Rect) {
  // Don't allow negative padding.
  const left = Math.max(padding.left || 0, 0);
  const right = Math.max(padding.right || 0, 0);
  const top = Math.max(padding.top || 0, 0);
  const bottom = Math.max(padding.bottom || 0, 0);

  result.width = rect.width + left + right;
  result.height = rect.height + top + bottom;
  result.x = rect.x - left;
  result.y = rect.y - top;

  return result;
}

function reachedScrollEnd(value: number, max: number, forward: boolean, isRtl = false) {
  // The endpoint away from the native origin can be fractional even when
  // scrollWidth and clientWidth are integers. In RTL that endpoint is left.
  if (isRtl) {
    value = max - value;
    forward = !forward;
  }
  return forward ? Math.ceil(value) >= Math.floor(max) : value <= 0;
}

// -------------
// Private types
// -------------

type AutoScrollAxis = (typeof AUTO_SCROLL_AXIS)[keyof typeof AUTO_SCROLL_AXIS];

type AutoScrollDirectionX = (typeof AUTO_SCROLL_DIRECTION_X)[keyof typeof AUTO_SCROLL_DIRECTION_X];

type AutoScrollDirectionY = (typeof AUTO_SCROLL_DIRECTION_Y)[keyof typeof AUTO_SCROLL_DIRECTION_Y];

type AutoScrollDirection = (typeof AUTO_SCROLL_DIRECTION)[keyof typeof AUTO_SCROLL_DIRECTION];

interface AutoScrollSpeedData {
  direction: ReturnType<typeof getDirectionAsString>;
  threshold: number;
  distance: number;
  value: number;
  maxValue: number;
  duration: number;
  speed: number;
  deltaTime: number;
  isEnding: boolean;
}

type AutoScrollTargetPadding = {
  left?: number;
  right?: number;
  top?: number;
  bottom?: number;
};

// ------------
// Public types
// ------------

export interface AutoScrollItem {
  readonly targets: AutoScrollItemTarget[];
  readonly clientRect: Rect;
  readonly position: Point;
  readonly inertAreaSize: number;
  readonly smoothStop: boolean;
  readonly speed: number | AutoScrollItemSpeedCallback;
  readonly onStart?: AutoScrollItemEventCallback | null;
  readonly onStop?: AutoScrollItemEventCallback | null;
}

export interface AutoScrollSettings {
  overlapCheckInterval: number;
}

export interface AutoScrollOptions extends Partial<AutoScrollSettings> {}

export interface AutoScrollItemTarget {
  element: Window | Element;
  axis?: 'x' | 'y' | 'xy';
  priority?: number;
  threshold?: number;
  padding?: AutoScrollTargetPadding;
  scrollPadding?: AutoScrollTargetPadding;
}

export type AutoScrollItemEventCallback = (
  scrollElement: Window | Element,
  scrollDirection: ReturnType<typeof getDirectionAsString>,
) => void;

export type AutoScrollItemEffectCallback = () => void;

export type AutoScrollItemSpeedCallback = (
  scrollElement: Window | Element,
  scrollData: AutoScrollSpeedData,
) => number;

// -------------
// Private utils
// -------------

function computeThreshold(idealThreshold: number, targetSize: number) {
  return Math.min(targetSize / 2, idealThreshold);
}

function computeEdgeOffset(
  threshold: number,
  inertAreaSize: number,
  itemSize: number,
  targetSize: number,
) {
  return Math.max(0, itemSize + threshold * 2 + targetSize * inertAreaSize - targetSize) / 2;
}

class AutoScrollItemData {
  positionX: number;
  positionY: number;
  directionX: AutoScrollDirectionX;
  directionY: AutoScrollDirectionY;
  overlapCheckRequestTime: number;

  constructor() {
    this.positionX = 0;
    this.positionY = 0;
    this.directionX = AUTO_SCROLL_DIRECTION.none;
    this.directionY = AUTO_SCROLL_DIRECTION.none;
    this.overlapCheckRequestTime = 0;
  }
}

class AutoScrollAction {
  element: Element | Window | null;
  requestX: AutoScrollRequest | null;
  requestY: AutoScrollRequest | null;
  scrollLeft: number;
  scrollTop: number;

  constructor() {
    this.element = null;
    this.requestX = null;
    this.requestY = null;
    this.scrollLeft = 0;
    this.scrollTop = 0;
  }

  reset() {
    if (this.requestX) this.requestX.action = null;
    if (this.requestY) this.requestY.action = null;
    this.element = null;
    this.requestX = null;
    this.requestY = null;
    this.scrollLeft = 0;
    this.scrollTop = 0;
  }

  addRequest(request: AutoScrollRequest) {
    if (AUTO_SCROLL_AXIS.x & request.direction) {
      this.requestX && this.removeRequest(this.requestX);
      this.requestX = request;
    } else {
      this.requestY && this.removeRequest(this.requestY);
      this.requestY = request;
    }
    request.action = this;
  }

  removeRequest(request: AutoScrollRequest) {
    if (this.requestX === request) {
      this.requestX = null;
      request.action = null;
    } else if (this.requestY === request) {
      this.requestY = null;
      request.action = null;
    }
  }

  computeScrollValues() {
    if (!this.element) return;
    const x = this.requestX;
    this.scrollLeft = x ? x.value - (x.isRtl ? x.maxValue : 0) : getScrollLeft(this.element);
    this.scrollTop = this.requestY ? this.requestY.value : getScrollTop(this.element);
  }

  scroll() {
    if (!this.element) return;

    // The ticker already interpolates each step, even with smooth CSS.
    SCROLL_OPTIONS.left = this.scrollLeft;
    SCROLL_OPTIONS.top = this.scrollTop;
    this.element.scrollTo(SCROLL_OPTIONS);
  }
}

class AutoScrollRequest {
  item: AutoScrollItem | null;
  element: Element | Window | null;
  isActive: boolean;
  isEnding: boolean;
  isRtl: boolean;
  direction: AutoScrollDirection;
  value: number;
  maxValue: number;
  threshold: number;
  distance: number;
  deltaTime: number;
  speed: number;
  duration: number;
  action: AutoScrollAction | null;

  constructor() {
    this.item = null;
    this.element = null;
    this.isActive = false;
    this.isEnding = false;
    this.direction = 0;
    this.isRtl = false;
    this.value = NaN;
    this.maxValue = 0;
    this.threshold = 0;
    this.distance = 0;
    this.deltaTime = 0;
    this.speed = 0;
    this.duration = 0;
    this.action = null;
  }

  reset() {
    if (this.isActive) this.onStop();
    this.item = null;
    this.element = null;
    this.isActive = false;
    this.isEnding = false;
    this.direction = 0;
    this.isRtl = false;
    this.value = NaN;
    this.maxValue = 0;
    this.threshold = 0;
    this.distance = 0;
    this.deltaTime = 0;
    this.speed = 0;
    this.duration = 0;
    this.action = null;
  }

  hasReachedEnd() {
    return reachedScrollEnd(
      this.value,
      this.maxValue,
      !!(AUTO_SCROLL_AXIS_DIRECTION.forward & this.direction),
      this.isRtl,
    );
  }

  computeCurrentScrollValue() {
    if (!this.element) return 0;

    if (this.value !== this.value) {
      return AUTO_SCROLL_AXIS.x & this.direction
        ? getScrollLeft(this.element)
        : getScrollTop(this.element);
    }

    return Math.max(0, Math.min(this.value, this.maxValue));
  }

  computeNextScrollValue() {
    const delta = this.speed * (this.deltaTime / 1000);
    const nextValue =
      AUTO_SCROLL_AXIS_DIRECTION.forward & this.direction ? this.value + delta : this.value - delta;
    return Math.max(0, Math.min(nextValue, this.maxValue));
  }

  computeSpeed() {
    if (!this.item || !this.element) return 0;
    const { speed } = this.item;
    if (typeof speed === 'function') {
      SPEED_DATA.direction = getDirectionAsString(this.direction);
      SPEED_DATA.threshold = this.threshold;
      SPEED_DATA.distance = this.distance;
      SPEED_DATA.value = this.value;
      SPEED_DATA.maxValue = this.maxValue;
      SPEED_DATA.duration = this.duration;
      SPEED_DATA.speed = this.speed;
      SPEED_DATA.deltaTime = this.deltaTime;
      SPEED_DATA.isEnding = this.isEnding;
      return speed(this.element, SPEED_DATA);
    } else {
      return speed;
    }
  }

  tick(deltaTime: number) {
    if (!this.isActive) {
      this.isActive = true;
      this.onStart();
    }
    this.deltaTime = deltaTime;
    this.value = this.computeCurrentScrollValue();
    this.speed = this.computeSpeed();
    this.value = this.computeNextScrollValue();
    this.duration += deltaTime;
    return this.value;
  }

  onStart() {
    if (!this.element) return;
    const onStart = this.item?.onStart;
    onStart?.(this.element, getDirectionAsString(this.direction));
  }

  onStop() {
    if (!this.element) return;
    const onStop = this.item?.onStop;
    onStop?.(this.element, getDirectionAsString(this.direction));
  }
}

// ------------
// Public utils
// ------------

export function autoScrollSmoothSpeed(
  // Pixels per second.
  maxSpeed = 500,
  // Time in seconds, how long it will take to accelerate from 0 to maxSpeed.
  accelerationFactor = 0.5,
  // Time in seconds, how long it will take to decelerate maxSpeed to 0.
  decelerationFactor = 0.25,
): AutoScrollItemSpeedCallback {
  const acceleration = maxSpeed * (accelerationFactor > 0 ? 1 / accelerationFactor : Infinity);
  const deceleration = maxSpeed * (decelerationFactor > 0 ? 1 / decelerationFactor : Infinity);
  return (_element, data) => {
    let targetSpeed = 0;
    if (!data.isEnding) {
      if (data.threshold > 0) {
        const factor = data.threshold - Math.max(0, data.distance);
        targetSpeed = (maxSpeed / data.threshold) * factor;
      } else {
        targetSpeed = maxSpeed;
      }
    }

    const currentSpeed = data.speed;
    if (currentSpeed === targetSpeed) return targetSpeed;

    if (currentSpeed < targetSpeed) {
      const nextSpeed = currentSpeed + acceleration * (data.deltaTime / 1000);
      return Math.min(targetSpeed, nextSpeed);
    } else {
      const nextSpeed = currentSpeed - deceleration * (data.deltaTime / 1000);
      return Math.max(targetSpeed, nextSpeed);
    }
  };
}

// ---------------------
// AutoScroll main class
// ---------------------

export class AutoScroll {
  readonly settings: AutoScrollSettings;
  protected _isDestroyed: boolean;
  protected _isTicking: boolean;
  protected _tickTime: number;
  protected _tickDeltaTime: number;
  protected _items: Map<AutoScrollItem, AutoScrollItemData>;
  protected _actions: AutoScrollAction[];
  protected _requests: {
    [AUTO_SCROLL_AXIS.x]: Map<AutoScrollItem, AutoScrollRequest>;
    [AUTO_SCROLL_AXIS.y]: Map<AutoScrollItem, AutoScrollRequest>;
  };
  protected _requestPool: AutoScrollRequest[] = [];
  protected _actionPool: AutoScrollAction[] = [];

  constructor(options: AutoScrollOptions = {}) {
    const { overlapCheckInterval = 150 } = options;

    this.settings = {
      overlapCheckInterval,
    };

    this._items = new Map();
    this._actions = [];
    this._isDestroyed = false;
    this._isTicking = false;
    this._tickTime = 0;
    this._tickDeltaTime = 0;
    this._requests = {
      [AUTO_SCROLL_AXIS.x]: new Map(),
      [AUTO_SCROLL_AXIS.y]: new Map(),
    };

    this._frameRead = this._frameRead.bind(this);
    this._frameWrite = this._frameWrite.bind(this);
  }

  protected _frameRead(time: number) {
    if (this._isDestroyed) return;
    if (time && this._tickTime) {
      this._tickDeltaTime = time - this._tickTime;
      this._tickTime = time;
      this._updateItems();
      this._updateRequests();
      this._updateActions();
    } else {
      this._tickTime = time;
      this._tickDeltaTime = 0;
    }
  }

  protected _frameWrite() {
    if (this._isDestroyed) return;
    this._applyActions();
  }

  protected _startTicking() {
    if (this._isTicking) return;
    this._isTicking = true;
    ticker.on(tickerPhases.read, this._frameRead, this._frameRead);
    ticker.on(tickerPhases.write, this._frameWrite, this._frameWrite);
  }

  protected _stopTicking() {
    if (!this._isTicking) return;
    this._isTicking = false;
    this._tickTime = 0;
    this._tickDeltaTime = 0;
    ticker.off(tickerPhases.read, this._frameRead);
    ticker.off(tickerPhases.write, this._frameWrite);
  }

  protected _requestItemScroll(
    item: AutoScrollItem,
    axis: AutoScrollAxis,
    element: Window | Element,
    direction: AutoScrollDirection,
    threshold: number,
    distance: number,
    maxValue: number,
    isRtl = false,
    value = NaN,
  ) {
    const reqMap = this._requests[axis];
    let request = reqMap.get(item);

    if (request) {
      if (request.element !== element || request.direction !== direction) {
        request.reset();
      }
    } else {
      request = this._requestPool.pop() || new AutoScrollRequest();
      reqMap.set(item, request);
    }

    request.item = item;
    request.element = element;
    request.direction = direction;
    request.threshold = threshold;
    request.distance = distance;
    request.maxValue = maxValue;
    request.isRtl = isRtl;
    request.value = value;
  }

  protected _cancelItemScroll(item: AutoScrollItem, axis: AutoScrollAxis) {
    const reqMap = this._requests[axis];
    const request = reqMap.get(item);
    if (!request) return;

    if (request.action) request.action.removeRequest(request);
    reqMap.delete(item);
    // Reset also fires onStop, even when the pool is full.
    request.reset();
    if (this._requestPool.length < MAX_CACHED_REQUESTS) this._requestPool.push(request);
  }

  protected _checkItemOverlap(item: AutoScrollItem, checkX: boolean, checkY: boolean) {
    const { inertAreaSize, targets, clientRect } = item;
    if (!targets.length) {
      checkX && this._cancelItemScroll(item, AUTO_SCROLL_AXIS.x);
      checkY && this._cancelItemScroll(item, AUTO_SCROLL_AXIS.y);
      return;
    }

    const itemData = this._items.get(item);
    const moveDirectionX = itemData?.directionX;
    const moveDirectionY = itemData?.directionY;
    if (!moveDirectionX && !moveDirectionY) {
      checkX && this._cancelItemScroll(item, AUTO_SCROLL_AXIS.x);
      checkY && this._cancelItemScroll(item, AUTO_SCROLL_AXIS.y);
      return;
    }

    let xElement: Window | Element | null = null;
    let xPriority = -Infinity;
    let xThreshold = 0;
    let xScore = -Infinity;
    let xDirection: AutoScrollDirectionX = AUTO_SCROLL_DIRECTION.none;
    let xDistance = 0;
    let xMaxScroll = 0;
    let xIsRtl = false;
    let xValue = 0;

    let yElement: Window | Element | null = null;
    let yPriority = -Infinity;
    let yThreshold = 0;
    let yScore = -Infinity;
    let yDirection: AutoScrollDirectionY = AUTO_SCROLL_DIRECTION.none;
    let yDistance = 0;
    let yMaxScroll = 0;

    let i = 0;
    for (; i < targets.length; i++) {
      const target = targets[i];
      const targetThreshold =
        typeof target.threshold === 'number' ? target.threshold : DEFAULT_THRESHOLD;
      const testAxisX = !!(checkX && moveDirectionX && target.axis !== 'y');
      const testAxisY = !!(checkY && moveDirectionY && target.axis !== 'x');
      const testPriority = target.priority || 0;

      // Ignore this item if it's x-axis and y-axis priority is lower than
      // the currently matching item's.
      if ((!testAxisX || testPriority < xPriority) && (!testAxisY || testPriority < yPriority)) {
        continue;
      }

      const testElement = getScrollElement(target.element || target);
      const testMaxScrollX = testAxisX ? getScrollLeftMax(testElement) : -1;
      const testMaxScrollY = testAxisY ? getScrollTopMax(testElement) : -1;

      // Ignore this item if there is no possibility to scroll.
      if (testMaxScrollX <= 0 && testMaxScrollY <= 0) continue;

      const testRect = getClientPaddingRect(testElement, TARGET_RECT);
      let testScore = getIntersectionScore(clientRect, testRect) || -Infinity;

      // If the item has no overlap with the target.
      if (testScore === -Infinity) {
        // If the target has virtual extra padding defined and it's padded
        // version overlaps with item then let's compute the shortest distance
        // between item and target and use that value (negated) as testScore.
        if (
          target.padding &&
          isIntersecting(clientRect, getPaddedRect(testRect, target.padding, TEMP_RECT))
        ) {
          testScore = -(getDistance(clientRect, testRect) || 0);
        }
        // Otherwise let's ignore this target.
        else {
          continue;
        }
      }

      // Test x-axis.
      if (
        testAxisX &&
        testPriority >= xPriority &&
        testMaxScrollX > 0 &&
        (testPriority > xPriority || testScore > xScore)
      ) {
        const testThreshold = computeThreshold(targetThreshold, testRect.width);
        const testEdgeOffset = computeEdgeOffset(
          testThreshold,
          inertAreaSize,
          clientRect.width,
          testRect.width,
        );

        const right = moveDirectionX === AUTO_SCROLL_DIRECTION.right;
        const testDistance = right
          ? testRect.x + testRect.width + testEdgeOffset - (clientRect.x + clientRect.width)
          : clientRect.x - (testRect.x - testEdgeOffset);
        if (testDistance <= testThreshold) {
          // RTL scrollLeft ranges from -max to 0. Keep requests in physical
          // coordinates from the left edge and convert back only when writing.
          const element = isWindow(testElement)
            ? testElement.document.documentElement
            : testElement;
          const isRtl = getStyle(element).direction === 'rtl';
          const value = getScrollLeft(testElement) + (isRtl ? testMaxScrollX : 0);
          if (!reachedScrollEnd(value, testMaxScrollX, right, isRtl)) {
            xElement = testElement;
            xPriority = testPriority;
            xThreshold = testThreshold;
            xScore = testScore;
            xDirection = right ? AUTO_SCROLL_DIRECTION.right : AUTO_SCROLL_DIRECTION.left;
            xDistance = testDistance;
            xMaxScroll = testMaxScrollX;
            xIsRtl = isRtl;
            xValue = value;
          }
        }
      }

      // Test y-axis.
      if (
        testAxisY &&
        testPriority >= yPriority &&
        testMaxScrollY > 0 &&
        (testPriority > yPriority || testScore > yScore)
      ) {
        let testDistance = 0;
        let testDirection: AutoScrollDirectionY = AUTO_SCROLL_DIRECTION_Y.none;
        const testThreshold = computeThreshold(targetThreshold, testRect.height);
        const testEdgeOffset = computeEdgeOffset(
          testThreshold,
          inertAreaSize,
          clientRect.height,
          testRect.height,
        );

        if (moveDirectionY === AUTO_SCROLL_DIRECTION.down) {
          testDistance =
            testRect.y + testRect.height + testEdgeOffset - (clientRect.y + clientRect.height);
          if (
            testDistance <= testThreshold &&
            !reachedScrollEnd(getScrollTop(testElement), testMaxScrollY, true)
          ) {
            testDirection = AUTO_SCROLL_DIRECTION.down;
          }
        } else if (moveDirectionY === AUTO_SCROLL_DIRECTION.up) {
          testDistance = clientRect.y - (testRect.y - testEdgeOffset);
          if (testDistance <= testThreshold && getScrollTop(testElement) > 0) {
            testDirection = AUTO_SCROLL_DIRECTION.up;
          }
        }

        if (testDirection) {
          yElement = testElement;
          yPriority = testPriority;
          yThreshold = testThreshold;
          yScore = testScore;
          yDirection = testDirection;
          yDistance = testDistance;
          yMaxScroll = testMaxScrollY;
        }
      }
    }

    // Request or cancel x-axis scroll.
    if (checkX) {
      if (xElement && xDirection) {
        this._requestItemScroll(
          item,
          AUTO_SCROLL_AXIS.x,
          xElement,
          xDirection,
          xThreshold,
          xDistance,
          xMaxScroll,
          xIsRtl,
          xValue,
        );
      } else {
        this._cancelItemScroll(item, AUTO_SCROLL_AXIS.x);
      }
    }

    // Request or cancel y-axis scroll.
    if (checkY) {
      if (yElement && yDirection) {
        this._requestItemScroll(
          item,
          AUTO_SCROLL_AXIS.y,
          yElement,
          yDirection,
          yThreshold,
          yDistance,
          yMaxScroll,
        );
      } else {
        this._cancelItemScroll(item, AUTO_SCROLL_AXIS.y);
      }
    }
  }

  protected _updateScrollRequest(scrollRequest: AutoScrollRequest) {
    const item = scrollRequest.item!;
    const { inertAreaSize, smoothStop, targets, clientRect } = item;
    let hasReachedEnd = null;

    let i = 0;
    for (; i < targets.length; i++) {
      const target = targets[i];

      // Make sure we have a matching element.
      const testElement = getScrollElement(target.element || target);
      if (testElement !== scrollRequest.element) continue;

      // Make sure we have a matching axis.
      const testIsAxisX = !!(AUTO_SCROLL_AXIS.x & scrollRequest.direction);
      if (testIsAxisX) {
        if (target.axis === 'y') continue;
      } else {
        if (target.axis === 'x') continue;
      }

      // Make sure the element is still scrollable.
      const testMaxScroll = testIsAxisX
        ? getScrollLeftMax(testElement)
        : getScrollTopMax(testElement);
      if (testMaxScroll <= 0) {
        break;
      }

      const testRect = getClientPaddingRect(testElement, TARGET_RECT);
      const testScore = getIntersectionScore(clientRect, testRect) || -Infinity;

      // If the item has no overlap with the target nor the padded target rect
      // let's stop scrolling.
      if (testScore === -Infinity) {
        const padding = target.scrollPadding || target.padding;
        if (!(padding && isIntersecting(clientRect, getPaddedRect(testRect, padding, TEMP_RECT)))) {
          break;
        }
      }

      // Compute threshold.
      const targetThreshold =
        typeof target.threshold === 'number' ? target.threshold : DEFAULT_THRESHOLD;
      const testThreshold = computeThreshold(
        targetThreshold,
        testIsAxisX ? testRect.width : testRect.height,
      );

      // Compute edge offset.
      const testEdgeOffset = computeEdgeOffset(
        testThreshold,
        inertAreaSize,
        testIsAxisX ? clientRect.width : clientRect.height,
        testIsAxisX ? testRect.width : testRect.height,
      );

      // Compute distance (based on current direction).
      let testDistance = 0;
      if (scrollRequest.direction === AUTO_SCROLL_DIRECTION.left) {
        testDistance = clientRect.x - (testRect.x - testEdgeOffset);
      } else if (scrollRequest.direction === AUTO_SCROLL_DIRECTION.right) {
        testDistance =
          testRect.x + testRect.width + testEdgeOffset - (clientRect.x + clientRect.width);
      } else if (scrollRequest.direction === AUTO_SCROLL_DIRECTION.up) {
        testDistance = clientRect.y - (testRect.y - testEdgeOffset);
      } else {
        testDistance =
          testRect.y + testRect.height + testEdgeOffset - (clientRect.y + clientRect.height);
      }

      // Stop scrolling if threshold is not exceeded.
      if (testDistance > testThreshold) {
        break;
      }

      // Stop scrolling if we have reached max scroll value.
      const testScroll = testIsAxisX
        ? getScrollLeft(testElement) + (scrollRequest.isRtl ? testMaxScroll : 0)
        : getScrollTop(testElement);
      hasReachedEnd = reachedScrollEnd(
        testScroll,
        testMaxScroll,
        !!(AUTO_SCROLL_AXIS_DIRECTION.forward & scrollRequest.direction),
        scrollRequest.isRtl,
      );
      if (hasReachedEnd) break;

      // Scrolling can continue, let's update the values.
      if (scrollRequest.isRtl) scrollRequest.value += testMaxScroll - scrollRequest.maxValue;
      scrollRequest.maxValue = testMaxScroll;
      scrollRequest.threshold = testThreshold;
      scrollRequest.distance = testDistance;
      scrollRequest.isEnding = false;
      return true;
    }

    // Before we end the request, let's see if we need to stop the scrolling
    // smoothly or immediately.
    if (smoothStop === true && scrollRequest.speed > 0) {
      if (hasReachedEnd === null) hasReachedEnd = scrollRequest.hasReachedEnd();
      scrollRequest.isEnding = hasReachedEnd ? false : true;
    } else {
      scrollRequest.isEnding = false;
    }

    return scrollRequest.isEnding;
  }

  protected _updateItems() {
    for (const [item, itemData] of this._items) {
      const { x, y } = item.position;
      const prevX = itemData.positionX;
      const prevY = itemData.positionY;

      // If there is no change in position -> skip.
      if (x === prevX && y === prevY) {
        continue;
      }

      // Update direction x.
      itemData.directionX =
        x > prevX
          ? AUTO_SCROLL_DIRECTION.right
          : x < prevX
            ? AUTO_SCROLL_DIRECTION.left
            : itemData.directionX;

      // Update direction y.
      itemData.directionY =
        y > prevY
          ? AUTO_SCROLL_DIRECTION.down
          : y < prevY
            ? AUTO_SCROLL_DIRECTION.up
            : itemData.directionY;

      // Update positions.
      itemData.positionX = x;
      itemData.positionY = y;

      // Request overlap check (if not already requested).
      if (itemData.overlapCheckRequestTime === 0) {
        itemData.overlapCheckRequestTime = this._tickTime;
      }
    }
  }

  protected _updateRequests() {
    const requestsX = this._requests[AUTO_SCROLL_AXIS.x];
    const requestsY = this._requests[AUTO_SCROLL_AXIS.y];

    for (const [item, itemData] of this._items) {
      const checkTime = itemData.overlapCheckRequestTime;
      let needsCheck =
        checkTime > 0 && this._tickTime - checkTime > this.settings.overlapCheckInterval;

      let checkX = true;
      const reqX = requestsX.get(item);
      if (reqX && reqX.isActive) {
        checkX = !this._updateScrollRequest(reqX);
        if (checkX) {
          needsCheck = true;
          this._cancelItemScroll(item, AUTO_SCROLL_AXIS.x);
        }
      }

      let checkY = true;
      const reqY = requestsY.get(item);
      if (reqY && reqY.isActive) {
        checkY = !this._updateScrollRequest(reqY);
        if (checkY) {
          needsCheck = true;
          this._cancelItemScroll(item, AUTO_SCROLL_AXIS.y);
        }
      }

      if (needsCheck) {
        itemData.overlapCheckRequestTime = 0;
        this._checkItemOverlap(item, checkX, checkY);
      }
    }
  }

  protected _requestAction(request: AutoScrollRequest, axis: AutoScrollAxis) {
    const isAxisX = axis === AUTO_SCROLL_AXIS.x;
    let action: AutoScrollAction | null = null;

    let i = 0;
    for (; i < this._actions.length; i++) {
      action = this._actions[i];

      // If the action's element does not match the request's element -> skip.
      if (request.element !== action.element) {
        action = null;
        continue;
      }

      // If the request and action share the same element, but the request slot
      // for the requested axis is already reserved let's ignore and cancel this
      // request.
      if (isAxisX ? action.requestX : action.requestY) {
        this._cancelItemScroll(request.item!, axis);
        return;
      }

      // Seems like we have found our action, let's break the loop.
      break;
    }

    // If no action was found, let's get one from pool and add it to actions
    // list.
    if (!action) {
      action = this._actionPool.pop() || new AutoScrollAction();
      this._actions.push(action);
    }

    // Update the action data.
    action.element = request.element;
    action.addRequest(request);

    // Tick the request.
    request.tick(this._tickDeltaTime);
  }

  protected _updateActions() {
    // Generate actions.
    for (const item of this._items.keys()) {
      const reqX = this._requests[AUTO_SCROLL_AXIS.x].get(item);
      const reqY = this._requests[AUTO_SCROLL_AXIS.y].get(item);
      if (reqX) this._requestAction(reqX, AUTO_SCROLL_AXIS.x);
      if (reqY) this._requestAction(reqY, AUTO_SCROLL_AXIS.y);
    }

    // Compute scroll values.
    let i = 0;
    for (; i < this._actions.length; i++) {
      this._actions[i].computeScrollValues();
    }
  }

  protected _applyActions() {
    const actions = this._actions;
    const pool = this._actionPool;
    for (let i = 0; i < actions.length; i++) {
      const action = actions[i];
      action.scroll();
      action.reset();
      if (pool.length < MAX_CACHED_ACTIONS) pool.push(action);
    }
    actions.length = 0;
  }

  addItem(item: AutoScrollItem) {
    if (this._isDestroyed || this._items.has(item)) return;

    const { x, y } = item.position;
    const itemData = new AutoScrollItemData();

    itemData.positionX = x;
    itemData.positionY = y;
    itemData.directionX = AUTO_SCROLL_DIRECTION.none;
    itemData.directionY = AUTO_SCROLL_DIRECTION.none;
    itemData.overlapCheckRequestTime = this._tickTime;

    this._items.set(item, itemData);
    if (!this._isTicking) this._startTicking();
  }

  removeItem(item: AutoScrollItem) {
    if (!this._items.delete(item)) return;

    this._cancelItemScroll(item, AUTO_SCROLL_AXIS.x);
    this._cancelItemScroll(item, AUTO_SCROLL_AXIS.y);

    if (this._isTicking && !this._items.size) {
      this._stopTicking();
    }
  }

  isDestroyed() {
    return this._isDestroyed;
  }

  isItemScrollingX(item: AutoScrollItem) {
    return !!this._requests[AUTO_SCROLL_AXIS.x].get(item)?.isActive;
  }

  isItemScrollingY(item: AutoScrollItem) {
    return !!this._requests[AUTO_SCROLL_AXIS.y].get(item)?.isActive;
  }

  isItemScrolling(item: AutoScrollItem) {
    return this.isItemScrollingX(item) || this.isItemScrollingY(item);
  }

  updateSettings(options: AutoScrollOptions = {}) {
    const { overlapCheckInterval = this.settings.overlapCheckInterval } = options;
    this.settings.overlapCheckInterval = overlapCheckInterval;
  }

  destroy() {
    if (this._isDestroyed) return;
    this._isDestroyed = true;

    for (const item of this._items.keys()) {
      this.removeItem(item);
    }

    this._requestPool.length = 0;
    this._actionPool.length = 0;
    this._actions.length = 0;
  }
}
