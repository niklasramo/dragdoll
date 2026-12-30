import cancelOnEscape from './cancel-on-escape.js';
import cancelOnResize from './cancel-on-resize.js';
import preventContextMenu from './prevent-context-menu.js';
import preventNativeDrag from './prevent-native-drag.js';
import sourceEvents from './source-events.js';
import startPredicate from './start-predicate.js';

export default () => {
  describe('options', () => {
    cancelOnEscape();
    cancelOnResize();
    preventContextMenu();
    preventNativeDrag();
    sourceEvents();
    startPredicate();
  });
};
