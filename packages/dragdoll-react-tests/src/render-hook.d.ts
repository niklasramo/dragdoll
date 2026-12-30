import type { RenderHookOptions, RenderHookResult } from 'vitest-browser-react';

// With initialProps the callback always receives props, including on the first render.
declare module 'vitest-browser-react' {
  function renderHook<Props, Result>(
    renderCallback: (props: Props) => Result,
    options: RenderHookOptions<Props> & { initialProps: Props },
  ): Promise<RenderHookResult<Result, Props>>;
}
