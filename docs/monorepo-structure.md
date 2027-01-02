# Monorepo Structure

## Packages

- `packages/dragdoll/` - Core library.
  - `src/` - Source code.
    - `sensors/` - Input event handlers
    - `draggable/` - Draggable implementation
      - `modifiers/` - Position modifier functions
      - `plugins/` - Draggable plugins, currently auto-scroll. Snapping is a position modifier.
      - `helpers/` - Drag activation helpers, including the public `createDefaultStartPredicate` factory.
    - `droppable/` - Droppable implementation
    - `dnd-observer/` - DndObserver implementation
    - `auto-scroll/` - Auto-scroll functionality during drag
    - `singletons/` - Shared singleton instances
    - `utils/` - Utility functions
    - `types.ts` - Common type definitions
    - `constants.ts` - Shared constants
  - `dist/` - Built library files.
- `packages/dragdoll-react/` - React integration package.
  - `src/` - Source code.
    - `hooks/` - React hooks wrapping core library
    - `contexts/` - React context providers
    - `components/` - React components (e.g., `DragPreview`)
    - `utils/` - React-specific utility functions
  - `dist/` - Built library files.
- `packages/dragdoll-solid/` - Solid integration package.
  - `src/` - Source code.
    - `hooks/` - Solid hooks wrapping core library
    - `contexts/` - Solid context providers
    - `components/` - Solid components (e.g., `DragPreview`)
    - `utils/` - Solid-specific utility functions
  - `dist/` - Built library files.
- `packages/dragdoll-docs/` - VitePress documentation site and examples.
  - `docs/` - VitePress docs content.
  - `docs/react/` - VitePress docs React integration content.
  - `docs/solid/` - VitePress docs Solid integration content.
  - `docs/public/` - VitePress docs public assets.
  - `examples/core/` - Core library examples used in the docs.
  - `examples/react/` - React integration examples used in the docs.
  - `examples/solid/` - Solid integration examples. The bundler resolves the built `dragdoll-solid` workspace package.
  - `scripts/build-examples.mjs` - Bundles the numbered example directories for all three packages. It rebuilds `docs/public/examples/<framework>/` and generates the three `examples.md` pages from the same sources. Edit the source directories, since each build replaces the generated files.
- `packages/dragdoll-tests/` - Internal tests (Vitest browser mode with WebdriverIO provider).
  - `src/` - Test sources.
- `packages/dragdoll-react-tests/` - React integration tests (Vitest browser mode with WebdriverIO provider).
  - `src/` - Test sources.
- `packages/dragdoll-solid-tests/` - Solid integration tests (Vitest browser mode with WebdriverIO provider).
  - `src/` - Test sources.

## Versioning

Each package (`dragdoll`, `dragdoll-react`, `dragdoll-solid`) is versioned independently. Wrappers depend on both the core library and their respective framework (React/Solid), so breaking changes in one wrapper (e.g., React 19 compatibility) should not force version bumps in unrelated packages. Peer dependency ranges in wrapper packages express which core versions are compatible.

## Dependency Management

All `devDependencies` must be declared in the root `package.json` only, never in individual workspace packages. This prevents version drift where different sub-packages end up with different versions of the same dependency.

## Root Commands

- `npm run build` - Runs format, builds `dragdoll`, `dragdoll-react`, and `dragdoll-solid` libraries, builds `dragdoll-docs` examples, then formats again.
- `npm run test:local` - Runs tests (from `dragdoll-tests`) locally in Chrome and Firefox.
- `npm run test:bs` - Runs tests (from `dragdoll-tests`) in BrowserStack.
- `npm run test:react:local` - Runs React integration tests (from `dragdoll-react-tests`) locally.
- `npm run test:react:bs` - Runs React integration tests (from `dragdoll-react-tests`) in BrowserStack.
- `npm run test:solid:local` - Runs Solid integration tests (from `dragdoll-solid-tests`) locally.
- `npm run test:solid:bs` - Runs Solid integration tests (from `dragdoll-solid-tests`) in BrowserStack.
- `npm run dev` and `npm run docs:dev` - Start VitePress in development mode. Run `npm run build` first to generate the examples.
- `npm run docs:build` - Builds VitePress docs site.
- `npm run docs:serve` - Serves VitePress docs site.
- `npm run ts:check` - Checks TypeScript types across all workspaces, including the three browser test suites.
- `npm run prettier:check` - Checks Prettier formatting across workspaces.
- `npm run prettier:write` - Formats files across workspaces with Prettier.
- `npm run eslint:check` - Checks ESLint errors across workspaces.
- `npm run eslint:write` - Fixes ESLint errors across workspaces.
- `npm run lint` - Runs TypeScript checks, Prettier checks, and ESLint checks across workspaces.
- `npm run format` - Fixes ESLint errors and formats with Prettier across workspaces.
