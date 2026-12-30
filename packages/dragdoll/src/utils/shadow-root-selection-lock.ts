import { isShadowRoot } from './shadow-dom.js';

const STATE_KEY = Symbol.for('dragdoll.shadowRootSelectionLock');

type LockDocument = Document & {
  [STATE_KEY]?: { sheet: CSSStyleSheet; roots: Map<ShadowRoot, number> };
};

function removeSheet(root: ShadowRoot, sheet: CSSStyleSheet) {
  root.adoptedStyleSheets = root.adoptedStyleSheets.filter((current) => current !== sheet);
}

export function lockShadowRootSelection(root: Node): (() => void) | null {
  if (!isShadowRoot(root)) return null;

  // All roots in one document can adopt the same stylesheet.
  const doc = root.ownerDocument as LockDocument;
  let state = doc[STATE_KEY];
  if (!state) {
    const sheet = new doc.defaultView!.CSSStyleSheet();
    sheet.replaceSync(
      '*{user-select:none!important;-webkit-user-select:none!important;' +
        '-webkit-touch-callout:none!important;}',
    );
    state = doc[STATE_KEY] = { sheet, roots: new Map() };
  }

  const { roots, sheet } = state;
  const count = roots.get(root) ?? 0;
  if (!count) root.adoptedStyleSheets.push(sheet);
  roots.set(root, count + 1);

  let released = false;
  return () => {
    if (released) return;
    released = true;
    const count = roots.get(root);
    if (!count) return;
    if (count > 1) {
      roots.set(root, count - 1);
    } else {
      roots.delete(root);
      removeSheet(root, sheet);
    }
  };
}

export function resetShadowRootSelection(doc: LockDocument) {
  const state = doc[STATE_KEY];
  if (!state) return;
  state.roots.forEach((_, root) => removeSheet(root, state.sheet));
  // Old release callbacks retain the emptied map, so new locks stay intact.
  state.roots.clear();
  delete doc[STATE_KEY];
}
