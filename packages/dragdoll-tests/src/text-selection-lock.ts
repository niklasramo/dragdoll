import { lockTextSelection, resetTextSelectionLock } from 'dragdoll';
import { createTestElement } from './utils/create-test-element.js';
import { expectWithContext } from './utils/expect-with-context.js';

const LOCK_CLASS = 'dragdoll-no-select';

function hasLockClass() {
  return document.documentElement.classList.contains(LOCK_CLASS);
}

export default () => {
  describe('lockTextSelection', () => {
    // Start and end each test from a clean slate so these assertions are
    // independent of any lock state another suite might leave behind.
    beforeEach(() => {
      resetTextSelectionLock();
    });
    afterEach(() => {
      resetTextSelectionLock();
    });

    it('should suppress native selection document-wide while locked', () => {
      const el = createTestElement();
      el.textContent = 'Selectable text';

      expectWithContext(hasLockClass(), 'no lock class before locking').toBe(false);

      const release = lockTextSelection();
      expectWithContext(hasLockClass(), 'lock class added on lock').toBe(true);
      expectWithContext(getComputedStyle(el).userSelect, 'user-select none while locked').toBe(
        'none',
      );

      release();
      expectWithContext(hasLockClass(), 'lock class removed on release').toBe(false);
      expectWithContext(
        getComputedStyle(el).userSelect,
        'user-select restored on release',
      ).not.toBe('none');

      el.remove();
    });

    it('should ref-count: the class persists until every lock is released', () => {
      const releaseA = lockTextSelection();
      const releaseB = lockTextSelection();
      expectWithContext(hasLockClass(), 'class on with two locks').toBe(true);

      releaseA();
      expectWithContext(hasLockClass(), 'class stays while one lock remains').toBe(true);

      releaseB();
      expectWithContext(hasLockClass(), 'class off when last lock released').toBe(false);
    });

    it('should make release idempotent (double release does not under-count)', () => {
      const releaseA = lockTextSelection();
      const releaseB = lockTextSelection();

      releaseA();
      releaseA(); // extra release must be a no-op, not drop B's lock
      expectWithContext(hasLockClass(), 'class still on after double-release of A').toBe(true);

      releaseB();
      expectWithContext(hasLockClass(), 'class off after B released').toBe(false);
    });

    it('should not inject more than one stylesheet across many locks', () => {
      const r1 = lockTextSelection();
      const r2 = lockTextSelection();
      r1();
      r2();
      const styles = document.querySelectorAll('style[data-dragdoll-text-selection-lock]');
      expectWithContext(styles.length, 'exactly one lock stylesheet').toBe(1);
    });

    describe('resetTextSelectionLock', () => {
      it('should force-release all locks and re-enable selection', () => {
        lockTextSelection();
        lockTextSelection();
        expectWithContext(hasLockClass(), 'class on with outstanding locks').toBe(true);

        resetTextSelectionLock();
        expectWithContext(hasLockClass(), 'class off after reset').toBe(false);
      });

      it('should make outstanding release callbacks inert (no-op) after a reset', () => {
        const staleRelease = lockTextSelection();
        resetTextSelectionLock();

        // A fresh lock after the reset.
        lockTextSelection();
        expectWithContext(hasLockClass(), 'class on for the new lock').toBe(true);

        // The stale release must NOT remove the class out from under the new lock.
        staleRelease();
        expectWithContext(hasLockClass(), 'stale release did not drop the new lock').toBe(true);
      });
    });
  });
};
