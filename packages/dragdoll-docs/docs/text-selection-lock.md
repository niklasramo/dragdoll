# lockTextSelection

A ref-counted utility for suppressing native text selection **document-wide** while a drag (or any other gesture) is in progress. This is the same mechanism the [`Draggable`](/draggable) and the [default start predicate](/draggable-helpers#createdefaultstartpredicate) use internally for the [`preventTextSelection`](/draggable#preventtextselection) behavior, exposed so you can drive it yourself from a custom start predicate or any other code.

While at least one lock is held on a document, native selection (and the iOS long-press callout) is disabled across the whole document via a lib-owned stylesheet plus a class toggled on the `<html>` element. It **never** writes inline `user-select` styles (so it can't clobber your own styles) and it **never clears an existing selection** — a selection the user made before the lock stays intact.

## Usage

```ts
import { lockTextSelection } from 'dragdoll';

// Acquire a lock on the ambient document. Returns an idempotent release function.
const release = lockTextSelection();

// …later, when your gesture ends / cancels:
release(); // safe to call any number of times
```

Selection stays suppressed until **every** acquired lock on a document has been released, so multiple overlapping locks (e.g. several simultaneous drags, or your lock plus DragDoll's own) compose correctly.

### In a custom start predicate

The natural place to release a predicate-owned lock is the reserved [`predicateData.onReset`](/draggable#startpredicate) callback, which the `Draggable` invokes on every gesture reset (end / cancel / reject / unbind):

```ts
import { Draggable, lockTextSelection, PointerSensor, SensorEventType } from 'dragdoll';

const element = document.querySelector<HTMLElement>('.draggable')!;
const draggable = new Draggable([new PointerSensor(element)], {
  preventTextSelection: false, // This predicate handles the lock itself.
  elements: () => [element],
  startPredicate: (data) => {
    // Acquire once, on the gesture start; the returned release is called on reset.
    if (data.event.type === SensorEventType.Start) {
      data.predicateData.onReset = lockTextSelection(element.ownerDocument);
    }
    // …your own start logic…
    return true;
  },
});
```

> [!NOTE]
> Only do this for a **fully custom** predicate. With `preventTextSelection` enabled (the default), the [default predicate](/draggable-helpers#createdefaultstartpredicate) locks selection from the initial pointer press. A custom predicate normally needs no extra lock once the drag starts.

## Signature

```ts
function lockTextSelection(doc?: Document): () => void;
```

## Parameters

### doc

The document to lock. Defaults to the ambient `document`. In a non-browser (SSR) environment where no `document` exists, a no-op release function is returned.

## Return Value

An **idempotent** release function. Calling it relinquishes this particular lock; calling it more than once is a harmless no-op. The class on `<html>` (and thus the selection suppression) is removed only once the last outstanding lock on the document is released.

## How It Works

Clearing an existing selection on drag start is hostile UX, and on touch the browser's long-press selection gesture is time-based — if it wins the race against a drag it steals the pointer and fires `pointercancel`, cancelling the drag. A preventive `user-select: none` set before the gesture is recognized avoids both the flash and the cancel; clearing afterwards cannot un-cancel a drag.

- Each `lockTextSelection()` call mints a unique token held in a `Set`. The returned release deletes that token; the `<html>` class is removed only when the set becomes empty.
- Per-document state is stored **on the document** under a `Symbol.for(...)` key, so two copies of the package on one page (e.g. duplicate installs or HMR) share a single ref-count instead of fighting over the class.
- A single `<style>` element (marked `data-dragdoll-text-selection-lock`) is injected per document the first time it's needed.

**Limitations.** This public utility locks only the selected document. Draggable's built-in behavior additionally locks the actual observable source and drag shadow roots. Both mechanisms are JS-managed CSS, so higher-priority styles, a restrictive style CSP, or cross-origin iframe boundaries can still win. See [Shadow DOM](/shadow-dom) for the complete contract.

## resetTextSelectionLock

Manually release **all** text-selection locks on a document, including the locks DragDoll holds inside its shadow roots. Use this if a lock is stranded after a development hot reload or a drag instance is dropped without [`destroy()`](/draggable#destroy). Outstanding release callbacks cannot affect locks acquired after the reset.

```ts
import { resetTextSelectionLock } from 'dragdoll';

resetTextSelectionLock(); // ambient document
const frameDocument = document.querySelector('iframe')?.contentDocument;
if (frameDocument) resetTextSelectionLock(frameDocument);
```

### Signature

```ts
function resetTextSelectionLock(doc?: Document): void;
```

### Parameters

#### doc

The document to reset. Defaults to the ambient `document`.

## Exports

```ts
// Main entry
import { lockTextSelection, resetTextSelectionLock } from 'dragdoll';
```

```ts
// Sub-path entry
import { lockTextSelection, resetTextSelectionLock } from 'dragdoll/utils/text-selection-lock';
```
