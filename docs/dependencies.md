# Dependencies

## Key Dependencies

- `eventti` (`^4.1.0`) - Handles events. Version 4.1.0 fixes listener ID reuse during `once()` cleanup and the broken TypeScript declarations in 4.0.4.
- `tikki` (`^4.0.0`) - Batches DOM reads and writes. Tikki 4 defers callbacks added during a tick until the next tick, so schedule both phases together for same-frame updates.

DragDoll computes rectangle distances and resolves offset containers internally. These helpers follow the rendered tree across shadow boundaries.

The React and Solid integrations here target DragDoll 2. React requires React and React DOM 18 or later. Solid uses `solid-js@^1.9.4` and the Solid 1 web runtime. Keep that range until a Solid 2 port is tested.

## Tooling Notes

- Use an up-to-date Node 24 release for development (24.22.1 or later in the 24.x line) and npm 11. CI also uses Node 24. Install with `npm ci`.
- TypeScript 6 is the latest major supported by the current `typescript-eslint` peer range. Match `@types/node` to the CI runtime.
- Browser tests use Vitest 5 and WebdriverIO 10. See [Testing](testing.md).
- VitePress powers the documentation site.
- The test runner uses Vite 8. The root overrides keep VitePress 1 on Vite 6 and use the root esbuild version throughout.
- The docs VitePress config sets Vite's build and dependency optimizer targets to `es2022`. This keeps the docs output focused on modern browsers and avoids an esbuild 0.28.x transform failure when Vite 6's default browser target includes Safari 14.
