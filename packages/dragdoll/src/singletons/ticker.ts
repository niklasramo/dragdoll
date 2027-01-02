import type { FrameCallback, Phase } from 'tikki';
import { AutoTicker, createRequestFrame } from 'tikki';

export const tickerPhases = {
  read: Symbol(),
  write: Symbol(),
};

export let ticker = new AutoTicker<Phase>({
  phases: [tickerPhases.read, tickerPhases.write],
  // Let's do a no-op request frame for non-browser environments.
  requestFrame: typeof window !== 'undefined' ? createRequestFrame() : () => () => {},
});

export function setTicker<P extends Phase>(
  newTicker: AutoTicker<P, FrameCallback>,
  phases: { read: P & symbol; write: P & symbol },
) {
  // The shared binding cannot retain the phase type of a particular caller.
  ticker = newTicker as AutoTicker<any, FrameCallback>;
  Object.assign(tickerPhases, phases);
}
