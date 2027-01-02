export function isShadowRoot(value: unknown): value is ShadowRoot {
  if (!value || typeof value !== 'object') return false;
  const root = value as ShadowRoot;
  return root.nodeType === 11 && !!root.host && root.host.ownerDocument === root.ownerDocument;
}

export function getFlatTreeParentElement(element: Element): HTMLElement | null {
  if (element.assignedSlot) return element.assignedSlot;
  if (element.parentElement) return element.parentElement;
  const parent = element.parentNode;
  return isShadowRoot(parent) ? (parent.host as HTMLElement) : null;
}

export function getActiveElement(node: Node): Element | null {
  const root = node.getRootNode() as Document | ShadowRoot;
  return 'activeElement' in root ? root.activeElement : null;
}

export function addShadowRoots(
  element: Element | ShadowRoot,
  roots: Set<ShadowRoot>,
  visited: Set<Element>,
  onAdd?: (root: ShadowRoot) => void,
): void {
  // A slot can be on any ancestor. Visit shared branches once per batch.
  let node: Node | null = element;
  while (node) {
    if (isShadowRoot(node)) {
      if (roots.has(node)) return;
      roots.add(node);
      onAdd?.(node);
      node = node.host;
    } else if (node.nodeType === 1) {
      const current = node as Element;
      if (visited.has(current)) return;
      visited.add(current);
      node = current.assignedSlot || current.parentNode;
    } else {
      return;
    }
  }
}
