import autoScroll from './auto-scroll/index.js';
import baseMotionSensor from './base-motion-sensor/index.js';
import baseSensor from './base-sensor/index.js';
import dndObserver from './dnd-observer/index.js';
import draggable from './draggable/index.js';
import keyboardSensor from './keyboard-sensor/index.js';
import pointerSensor from './pointer-sensor/index.js';
import getElementTransformString from './get-element-transform-string.js';
import getLocalOffset from './get-local-offset.js';
import shadowDom from './shadow-dom.js';
import textSelectionLock from './text-selection-lock.js';

describe('dragdoll', () => {
  autoScroll();
  baseMotionSensor();
  baseSensor();
  dndObserver();
  draggable();
  getElementTransformString();
  getLocalOffset();
  keyboardSensor();
  pointerSensor();
  shadowDom();
  textSelectionLock();
});
