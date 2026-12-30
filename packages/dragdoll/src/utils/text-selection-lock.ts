import { resetShadowRootSelection } from './shadow-root-selection-lock.js';

// Public, ref-counted, document-wide text-selection lock.
//
// While at least one lock is held on a document, native text selection (and the
// iOS long-press callout) is suppressed across the whole document via a
// lib-owned stylesheet + a class toggled on `<html>`. We deliberately use a
// class (not inline styles) so we never read, clobber, or have to restore the
// app's own `user-select` styles — locking adds a class, releasing removes it.
//
// Why document-wide and preventive (vs clearing the selection on drag start):
// clearing an existing selection is hostile UX, and on touch the browser's
// long-press selection gesture is time-based — if it wins the race against a
// drag it steals the pointer and fires `pointercancel`, cancelling the drag. A
// preventive `user-select: none` set before the gesture is recognized avoids
// both the flash and the cancel; clearing afterwards cannot un-cancel a drag.
//
// Robustness notes:
// - Per-document state is stored ON the document under a `Symbol.for(...)` key
//   (not a module-private map), so two copies of the package on one page (HMR,
//   duplicate installs) share a single ref-count and can't fight over the class.
// - Each lock mints a unique token held in a `Set`; the returned release deletes
//   it and is idempotent (safe to call any number of times, in any teardown
//   path). The class is removed only when the last token is released.
// - `resetTextSelectionLock` is a manual escape hatch: it clears the shared set
//   IN PLACE and removes the class, so any still-pending `release()` closures
//   become harmless no-ops rather than removing the class out from under a
//   newer lock.
// - SSR-safe: with no `document` available, `lockTextSelection` returns a noop
//   release and `resetTextSelectionLock` does nothing.
//
// Limitations (honest): this is JS-managed CSS, not undefeatable prevention. It
// beats ordinary author styles, but an app's own `user-select: text !important`
// (or higher-specificity important rules, user-origin styles, closed shadow
// DOM, or cross-origin iframes) can still win. That trade-off is accepted.

const STATE_KEY = Symbol.for('dragdoll.textSelectionLock');

const STYLE_MARKER = 'data-dragdoll-text-selection-lock';

const LOCK_CLASS = 'dragdoll-no-select';

const STYLE_TEXT =
  `.${LOCK_CLASS},.${LOCK_CLASS} *{` +
  'user-select:none !important;' +
  '-webkit-user-select:none !important;' +
  '-webkit-touch-callout:none !important;}';

interface LockState {
  holders: Set<object>;
}

type StatefulDocument = Document & { [STATE_KEY]?: LockState };

const noop = () => {};

function resolveDocument(doc?: Document): Document | null {
  if (doc) return doc;
  return typeof document !== 'undefined' ? document : null;
}

function getState(doc: Document): LockState {
  const d = doc as StatefulDocument;
  let state = d[STATE_KEY];
  if (!state) {
    state = { holders: new Set() };
    // Non-enumerable, shared across package copies via the global symbol.
    Object.defineProperty(d, STATE_KEY, { value: state, configurable: true });
  }
  return state;
}

function ensureStyle(doc: Document) {
  if (doc.querySelector(`style[${STYLE_MARKER}]`)) return;
  const style = doc.createElement('style');
  style.setAttribute(STYLE_MARKER, '');
  style.textContent = STYLE_TEXT;
  (doc.head ?? doc.documentElement).appendChild(style);
}

/**
 * Acquire a document-wide text-selection lock. Returns an idempotent release
 * function — call it to relinquish this lock. Native text selection stays
 * suppressed until every acquired lock on the document has been released.
 *
 * @param doc - The document to lock. Defaults to the ambient `document`. In a
 *   non-browser (SSR) environment with no document, a noop release is returned.
 */
export function lockTextSelection(doc?: Document): () => void {
  const d = resolveDocument(doc);
  if (!d) return noop;

  ensureStyle(d);

  const state = getState(d);
  const token = {};
  state.holders.add(token);
  d.documentElement.classList.add(LOCK_CLASS);

  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (state.holders.delete(token) && state.holders.size === 0) {
      d.documentElement.classList.remove(LOCK_CLASS);
    }
  };
}

/**
 * Manually release all text-selection locks on a document and re-enable native
 * selection. A safety valve for the rare case where a lock is somehow stranded
 * (e.g. an instance dropped mid-drag without `destroy()`, or a dev hot-reload).
 * Any outstanding `release()` callbacks from {@link lockTextSelection} become
 * harmless no-ops afterwards.
 *
 * @param doc - The document to reset. Defaults to the ambient `document`.
 */
export function resetTextSelectionLock(doc?: Document): void {
  const d = resolveDocument(doc);
  if (!d) return;
  // Clear the shared set IN PLACE so stale release closures see an empty set.
  (d as StatefulDocument)[STATE_KEY]?.holders.clear();
  d.documentElement.classList.remove(LOCK_CLASS);
  resetShadowRootSelection(d);
}
