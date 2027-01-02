import { onMount } from 'solid-js';

// Solid can invoke a ref while a clone still belongs to the inert template
// document. Wait for insertion before binding listeners or measuring it.
export function createElementRef<T extends Element>(apply: (node: T | null) => void) {
  let pending: T | null = null;
  return (node: T | null) => {
    pending = node;
    if (node && !node.ownerDocument.defaultView) {
      onMount(() => {
        if (pending === node && node.ownerDocument.defaultView) apply(node);
      });
    } else {
      apply(node);
    }
  };
}
