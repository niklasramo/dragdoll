import applyPosition from './apply-position.js';
import callbacks from './callbacks.js';
import capturePointer from './capture-pointer.js';
import container from './container.js';
import dragData from './drag-data.js';
import elements from './elements.js';
import frozenStyles from './frozen-styles.js';
import positionModifiers from './position-modifiers.js';
import preventClickOnEnd from './prevent-click-on-end.js';
import preventTextSelection from './prevent-text-selection.js';
import sensorProcessingMode from './sensor-processing-mode.js';
import startPredicate from './start-predicate.js';

export default () => {
  describe('options', () => {
    applyPosition();
    callbacks();
    capturePointer();
    container();
    dragData();
    elements();
    frozenStyles();
    positionModifiers();
    preventClickOnEnd();
    preventTextSelection();
    sensorProcessingMode();
    startPredicate();
  });
};
