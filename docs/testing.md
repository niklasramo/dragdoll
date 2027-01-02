# Testing

## Running Tests

- Run tests from the repository root.
- Always run `npm run build` at the root before running tests to build the libraries and examples. Vitest compiles the test files when the suites run.
- Run `npm run test:local`, `npm run test:react:local` and `npm run test:solid:local` for local coverage in headless Chrome and Firefox. Only use BrowserStack when explicitly requested.
- Run `npm run lint` to type-check the source, examples, browser tests and runner configurations, then check formatting and ESLint.

The `src/public-types.ts` files in the three test workspaces are compile-only tests. Run `npm run ts:check` after building to verify sensor inference, modifier composition and invalid settings against the package declarations.

## Test Infrastructure

All three suites use **Vitest browser mode** with `@vitest/browser-webdriverio`. The provider switches frames with `switchFrame`, so the test configurations select WebDriver Classic. WebdriverIO 10 removed that method from BiDi sessions. Failure screenshots are written under `.vitest/attachments/` in the test workspace.

- **Core tests** (`dragdoll-tests`): Vitest + webdriverio provider, Chrome and Firefox locally, Chrome/Firefox/Safari + Android on BrowserStack.
- **React tests** (`dragdoll-react-tests`): Same stack, plus `vitest-browser-react` for React component/hook testing.
- **Solid tests** (`dragdoll-solid-tests`) use Solid 1, `vite-plugin-solid` and Solid's `createRoot` with explicit disposal. Exercise sensor and droppable refs with a template clone before insertion as well as an element already in the document. Template clones must bind listeners and measure bounds after adoption by the page.

### Performance regressions

Exercise AutoScroll with CSS smooth scrolling on a window and an element. Test callback results from native geometry objects and plain objects. Cross both pool retention limits, verify reuse after warm-up, and check that all stop callbacks run on removal and destroy.

Mount two preview subscriptions on different draggables, retarget one during a drag and verify that unrelated updates stay local. For React, count settings updates and geometry reads at mount. Include callback-only renders and reset omitted sensor options to their defaults.

### Framework settings

Check that preview proxies in both wrappers remain inert, including focusable descendants. Keep the original item interactive. For delayed starts, compose `startOffsetModifier` before axis, snap or containment modifiers unless a custom starting position is intentional.

Exercise RTL element and window scrolling in both physical directions, including at the limits. For multi-touch tests, give the pointer event and its corresponding touch different IDs. Try a second contact both on the same target and on a sibling, before and after the long press. Include a batch of contacts in a different order than their pointer events, a text node touch target, and a late touchstart. Synthetic events cover the predicate logic. Native scrolling, zooming and cancellation also need device or simulator checks.

On iPhone Safari, open each standalone multi-item preview example from another page. Long-press a card on the first attempt, move it and release. All three previews should track the gesture and disappear together. Repeat after a fresh navigation. Extra controls or listeners added by a test harness can mask missed presses on a page that listens only on `window`.

### Demo checks

Run `npm run build` and `npm run docs:build` before checking the production site. Open the Core, React and Solid example pages. Each numbered source directory should have one titled iframe, a working standalone link and matching source tabs. Check the homepage puzzle too. Only an adjacent tile can move, a second press cannot take over the gap, and cancelling a move must leave the board unchanged.

Try both axes, grid snapping, viewport containment, edge scrolling and the dedicated handle. Check that the link still opens on a click and that dragging suppresses the click. Test the one-second touch delay with a shorter press as well. Keyboard pickup should work on the grid, containment and touch-delay cards.

In the grouped examples, press a gap before trying a card. Only a card should start the drag. Hold two cards and move in opposite directions. The whole group should follow the first drag. Repeat the transformed preview drag to check that offsets accumulate correctly.

In the two scrollable lists, move a card into an empty slot and pick it up again with Enter. Try moving with the arrow keys, cancelling with Escape and committing with Enter. The card should retain focus and the slots should stay mounted. In the virtualized Kanban board, test reordering, empty-column drops, adding and removing cards, and scrolling beyond the initial rows.

### Independent drags

In the Core, React and Solid DndObserver Basic examples, move two cards with separate fingers. Each should highlight its own target. Lift either finger and continue moving the other card. Try both cards over the same target and verify that releasing one preserves the other card’s highlight. Check that selection stays locked until the last drag ends. These dedicated cards start immediately. Also exercise the default long press on two separate draggables.

### Sortable lists

In each sortable list example, try the move buttons, keyboard reorder and pointer drag on the same row. Check the first and last button states, link focus and the live announcement after each button move. Verify that cancelling a drag preserves the last committed order. Start a pointer drag before the keyboard cancellation animation finishes and drop on the third row. The list must measure row spacing from layout, independent of animated transforms.

Hold two different links at once, then drag them in opposite directions. Repeat with the second press after the first drag starts. Only the first item should show a preview or change position. Release in both orders and try cancelling the first drag. Once the animation ends, check for 100 rows, no previews, placeholders or selection lock, and a working next drag. Also pinch immediately to zoom. Verify that each pinch preserves the current order, allowing deliberate reorders between pinches.

### Framework lifecycle

Solid sensor hooks apply new options to the existing instance and restore defaults for omitted or undefined options. Test both initial attachment and later signal updates. React and Solid preview tests should change a real setting while previews are enabled, in addition to switching previews on. When testing failed starts, exercise both immediate pointer release and a sampled start sharing the frame with a valid drag.

Test observer destruction with real disposal or unmount. Emitting a synthetic destroy event misses listener cleanup ordering. Cover both same-owner destruction and disposal of a subscriber to an external instance. For Solid callback hooks, assert that a zero-argument handler stays silent through setup and runs on the event. With `trackMove`, read a coordinate inside an effect to catch mutations on the same drag object. For both integrations, start another drag during preview exit and verify that the previous `done()` cannot clear the new preview. Verify that the render function receives a live item during the drag and `null` on exit. For Solid, toggle a `<Show>` directly inside the preview. Change a signal read by the render function and verify its text updates without replacing the element. Destroy the draggable both mid-drag and during exit. The preview state should clear immediately and the proxies should disappear on the next task. A hidden preview target should leave no proxies after a rejected start.

### BrowserStack

BrowserStack tests require credentials. Create an `.env` file in the project root with `BROWSERSTACK_USERNAME` and `BROWSERSTACK_ACCESS_KEY` variables.

Each suite runs Chrome and Firefox (including Android) first, then Safari in a separate Vitest process. The BrowserStack account has five parallel sessions. Vitest keeps sessions open until the run ends, so starting all six together can leave Safari waiting for a slot until it times out.

The BrowserStack config (`vitest.bs.config.ts`) uses:

- `global-setup.bs.ts` to start/stop the BrowserStack Local tunnel with `forceLocal: true` (routes all traffic through tunnel).
- `server.allowedHosts: ['localhost', 'bs-local.com']` — **required for Safari**, which redirects `localhost` to `bs-local.com` on BrowserStack.
- Per-instance browser capabilities via the webdriverio provider — no `@wdio/browserstack-service` involved.

### Known Issues

**"error during close" after BrowserStack runs.** After all tests pass, vitest may log a `WebDriverRequestError` when trying to close browser sessions that BrowserStack already terminated. This is cosmetic noise from `@vitest/browser-webdriverio` not gracefully handling already-closed sessions. It does **not** affect the exit code or test results.

**Orphaned BrowserStack Local processes.** If a test run is interrupted, a `BrowserStackLocal` process may remain on port 45691, causing the next run to fail. The `global-setup.bs.ts` automatically kills orphans before starting, but if needed: `lsof -ti :45691 | xargs kill -9`.

## Git

- Do NOT add `Co-Authored-By` lines in commit messages if the co-author is not a human.
