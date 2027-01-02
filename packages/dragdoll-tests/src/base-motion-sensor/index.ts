import { BaseMotionSensor } from 'dragdoll/sensors/base-motion';
import { ticker, tickerPhases } from 'dragdoll/singletons/ticker';
import { defaultSetup } from '../utils/default-setup.js';
import { expectWithContext } from '../utils/expect-with-context.js';

class TestBaseMotionSensor extends BaseMotionSensor {
  start() {
    this._start({ type: 'start', x: 0, y: 0 });
  }
}

export default () => {
  describe('BaseMotionSensor', () => {
    defaultSetup();

    it('should not register a ticker callback after synchronous start cancellation', () => {
      const sensor = new TestBaseMotionSensor();
      const listenerCount = ticker.count(tickerPhases.read);

      sensor.on('start', () => sensor.cancel());
      sensor.start();

      expectWithContext(sensor.drag, 'drag after start').toBe(null);
      expectWithContext(ticker.count(tickerPhases.read), 'ticker listeners after start').toBe(
        listenerCount,
      );

      sensor.destroy();

      expectWithContext(ticker.count(tickerPhases.read), 'ticker listeners after destroy').toBe(
        listenerCount,
      );
    });
  });
};
