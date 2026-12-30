# Testing

## Running Tests

- Run tests from the repository root.
- Always run `npm run build` at the root before running tests to make sure the library and tests are built.
- Run `npm run test:local`, `npm run test:react:local` and `npm run test:solid:local` for local coverage in headless Chrome and Firefox. Only use BrowserStack when explicitly requested.
- Run `npm run lint` to type-check the source, examples, browser tests and runner configurations, then check formatting and ESLint.

## Test Infrastructure

All three suites use **Vitest browser mode** with `@vitest/browser-webdriverio`. The provider switches frames with `switchFrame`, so the test configurations select WebDriver Classic. WebdriverIO 10 removed that method from BiDi sessions. Failure screenshots are written under `.vitest/attachments/` in the test workspace.

- **Core tests** (`dragdoll-tests`): Vitest + webdriverio provider, Chrome and Firefox locally, Chrome/Firefox/Safari + Android on BrowserStack.
- **React tests** (`dragdoll-react-tests`): Same stack, plus `vitest-browser-react` for React component/hook testing.
- **Solid tests** (`dragdoll-solid-tests`) use Solid 1, `vite-plugin-solid` and Solid's `createRoot` with explicit disposal.

### Framework settings

Solid sensor hooks apply new options to the existing instance and restore defaults for omitted or undefined options. Test both initial attachment and later signal updates. React and Solid preview tests should change a real setting while previews are enabled, in addition to switching previews on. When testing failed starts, exercise both immediate pointer release and a sampled start sharing the frame with a valid drag.

Test observer destruction with real disposal or unmount. Emitting a synthetic destroy event misses listener cleanup ordering. Cover both same-owner destruction and disposal of a subscriber to an external instance. For Solid callback hooks, assert that a zero-argument handler stays silent through setup and runs on the event. With `trackMove`, read a coordinate inside an effect to catch mutations on the same drag object. For both integrations, start another drag during preview exit and verify that the previous `done()` cannot clear the new preview. Verify that the render function receives a live item during the drag and `null` on exit. A hidden preview target should leave no proxies after a rejected start.

### BrowserStack

BrowserStack tests require credentials. Create an `.env` file in the project root with `BROWSERSTACK_USERNAME` and `BROWSERSTACK_ACCESS_KEY` variables.

The BrowserStack config (`vitest.bs.config.ts`) uses:
- `global-setup.bs.ts` to start/stop the BrowserStack Local tunnel with `forceLocal: true` (routes all traffic through tunnel).
- `server.allowedHosts: ['localhost', 'bs-local.com']` — **required for Safari**, which redirects `localhost` to `bs-local.com` on BrowserStack.
- Per-instance browser capabilities via the webdriverio provider — no `@wdio/browserstack-service` involved.

### Known Issues

**"error during close" after BrowserStack runs.** After all tests pass, vitest may log a `WebDriverRequestError` when trying to close browser sessions that BrowserStack already terminated. This is cosmetic noise from `@vitest/browser-webdriverio` not gracefully handling already-closed sessions. It does **not** affect the exit code or test results.

**Orphaned BrowserStack Local processes.** If a test run is interrupted, a `BrowserStackLocal` process may remain on port 45691, causing the next run to fail. The `global-setup.bs.ts` automatically kills orphans before starting, but if needed: `lsof -ti :45691 | xargs kill -9`.

## Git

- Do NOT add `Co-Authored-By` lines in commit messages if the co-author is not a human.
