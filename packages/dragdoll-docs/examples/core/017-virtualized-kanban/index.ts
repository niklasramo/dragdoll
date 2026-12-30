import {
  AdvancedCollisionData,
  AdvancedCollisionDetector,
  AutoScrollItemTarget,
  autoScrollPlugin,
  createDefaultStartPredicate,
  DndObserver,
  DndObserverEventType,
  Draggable,
  Droppable,
  PointerSensor,
  SensorEventType,
} from 'dragdoll';

const COLUMN_IDS = ['todo', 'doing', 'done'] as const;
const INITIAL_CARD_COUNT = 1000;
const CARD_HEIGHT = 40;
const CARD_GAP = 8;
const CARD_STRIDE = CARD_HEIGHT + CARD_GAP;
const COLUMN_HEIGHT = 500;
const COLUMN_WIDTH = 200;
const COLUMN_PADDING = 16;
const OVERSCAN = 5;
const SWAP_OVERLAP_THRESHOLD = 51;
const MOUSE_START_DISTANCE = 5;
const TOUCH_START_DELAY = 250;
const PREVIEW_EXIT_FALLBACK_TIMEOUT = 1000;
const PREVIEW_EXIT_TIMEOUT_PADDING = 50;
const DND_GROUP = 'kanban-card';
const DND_GROUPS = new Set([DND_GROUP]);
const PREVENT_NATIVE_DRAG = (event: DragEvent) => event.preventDefault();
const autoScrollTargets: AutoScrollItemTarget[] = [];
const CLIENT_RECT = { x: 0, y: 0, width: 0, height: 0 };
const EMPTY_CLIENT_RECT = { x: 0, y: 0, width: 0, height: 0 };

type ColumnId = (typeof COLUMN_IDS)[number];

type Card = {
  id: string;
  title: string;
};

type Column = {
  id: ColumnId;
  title: string;
  cards: Card[];
};

type CardLocation = {
  columnId: ColumnId;
  index: number;
};

const COLLISION_TARGET: CardLocation = { columnId: 'todo', index: 0 };

type ColumnLayout = {
  columnId: ColumnId;
  scrollElement: HTMLElement;
  listElement: HTMLElement;
  countElement: HTMLElement;
  containerDroppable: Droppable;
  itemDroppables: Map<string, Droppable>;
  droppablesToAdd: Droppable[];
  droppablesToRemove: Droppable[];
  mountedShells: Map<string, HTMLElement>;
  scrollTop: number;
  cardCount: number;
  viewportWidth: number;
  viewportHeight: number;
  clientRect: DOMRect | null;
  firstVisibleIndex: number;
  lastVisibleIndex: number;
  renderStart: number;
  renderEnd: number;
  frameId: number;
  layoutFrames: Map<Element, number>;
  enteringFrames: Map<Element, number>;
  exitTimers: Map<Element, number>;
  exitingShells: Map<string, HTMLElement>;
  previousY: Map<string, number>;
};

type KanbanDroppableData =
  { type: 'card'; cardId: string; columnId: ColumnId } | { type: 'column'; columnId: ColumnId };

type PendingStart = {
  cardId: string;
  shell: HTMLElement;
};

type DragState = {
  cardId: string;
  preview: HTMLElement;
  originalLocation: CardLocation;
  originalRect: DOMRect;
};

type PingPongSlot = {
  columnId: ColumnId;
  index: number;
};

const board = document.querySelector('[data-kanban-board]') as HTMLElement;
const columnById = new Map<ColumnId, Column>();
const layoutById = new Map<ColumnId, ColumnLayout>();
const cardLocation = new Map<string, CardLocation>();
const defaultStartPredicate = createDefaultStartPredicate<PointerSensor>({
  touchStartDelay: TOUCH_START_DELAY,
  distanceThreshold: MOUSE_START_DISTANCE,
});
const dndObserver = new DndObserver<AdvancedCollisionData>({
  collisionDetector: (ctx) => new AdvancedCollisionDetector(ctx),
});

let pendingStart: PendingStart | null = null;
let activeDrag: DragState | null = null;
const pingPongSlot: PingPongSlot = { columnId: 'todo', index: 0 };
let hasPingPongSlot = false;
let addedCardCount = 0;
let resizeFrameId = 0;
const enteringCardIds = new Set<string>();
const exitingCardIds = new Set<string>();

function createCards(columnId: ColumnId, count: number): Card[] {
  const cards: Card[] = [];
  for (let i = 0; i < count; i++) {
    cards.push({ id: `${columnId}-${i}`, title: `${columnId.toUpperCase()} card ${i + 1}` });
  }
  return cards;
}

function initColumns() {
  columnById.set('todo', {
    id: 'todo',
    title: 'Todo',
    cards: createCards('todo', INITIAL_CARD_COUNT),
  });
  columnById.set('doing', {
    id: 'doing',
    title: 'Doing',
    cards: createCards('doing', INITIAL_CARD_COUNT),
  });
  columnById.set('done', { id: 'done', title: 'Done', cards: [] });

  for (const columnId of COLUMN_IDS) {
    const column = columnById.get(columnId)!;
    updateLocationRange(column, 0);
  }
}

function updateLocationRange(column: Column, startIndex: number, endIndex = column.cards.length) {
  const cards = column.cards;
  const end = Math.min(cards.length, endIndex);
  for (let i = startIndex; i < end; i++) {
    const cardId = cards[i].id;
    const location = cardLocation.get(cardId);
    if (location) {
      location.columnId = column.id;
      location.index = i;
    } else {
      cardLocation.set(cardId, { columnId: column.id, index: i });
    }
  }
}

function createAddedCard(columnId: ColumnId): Card {
  const number = ++addedCardCount;
  return {
    id: `${columnId}-added-${number}`,
    title: `${columnId.toUpperCase()} new card ${number}`,
  };
}

function addCard(columnId: ColumnId) {
  const column = columnById.get(columnId);
  const layout = layoutById.get(columnId);
  if (!column || !layout) return;

  const previousY = captureColumnY(columnId);
  const card = createAddedCard(columnId);
  enteringCardIds.add(card.id);
  column.cards.unshift(card);
  updateLocationRange(column, 0);
  layout.scrollElement.scrollTop = 0;
  layout.scrollTop = 0;
  renderColumn(columnId, previousY);
  if (activeDrag) refreshAfterRender();
}

function removeCard(cardId: string) {
  if (activeDrag?.cardId === cardId) return;

  const location = cardLocation.get(cardId);
  if (!location) return;

  const layout = layoutById.get(location.columnId)!;
  const removedShell = layout.mountedShells.get(cardId);
  const activeElement = document.activeElement;
  const shouldRestoreFocus = !!removedShell?.contains(activeElement);
  if (shouldRestoreFocus && activeElement instanceof HTMLElement) activeElement.blur();

  const previousY = captureColumnY(location.columnId);
  const column = columnById.get(location.columnId)!;
  column.cards.splice(location.index, 1);
  cardLocation.delete(cardId);
  enteringCardIds.delete(cardId);
  exitingCardIds.add(cardId);
  updateLocationRange(column, location.index);

  renderColumn(location.columnId, previousY);
  if (shouldRestoreFocus) {
    const focusCard = column.cards[Math.min(location.index, column.cards.length - 1)];
    const focusTarget =
      (focusCard
        ? layout.mountedShells.get(focusCard.id)?.querySelector<HTMLButtonElement>('button')
        : null) ?? board.querySelector<HTMLButtonElement>(`[data-add-card="${location.columnId}"]`);
    focusTarget?.focus();
  }
  if (activeDrag) refreshAfterRender();
}

function getColumnRect(layout: ColumnLayout): DOMRect {
  return (layout.clientRect ??= layout.scrollElement.getBoundingClientRect());
}

function invalidateColumnRect(layout: ColumnLayout) {
  layout.clientRect = null;
}

function invalidateAllColumnRects() {
  for (const layout of layoutById.values()) invalidateColumnRect(layout);
}

function getCardClientRect(columnId: ColumnId, index: number) {
  const layout = layoutById.get(columnId)!;
  const rect = getColumnRect(layout);
  CLIENT_RECT.x = rect.left + COLUMN_PADDING;
  CLIENT_RECT.y = rect.top + COLUMN_PADDING + index * CARD_STRIDE - layout.scrollTop;
  CLIENT_RECT.width = layout.viewportWidth - COLUMN_PADDING * 2;
  CLIENT_RECT.height = CARD_HEIGHT;
  return CLIENT_RECT;
}

function getColumnClientRect(layout: ColumnLayout) {
  const rect = getColumnRect(layout);
  CLIENT_RECT.x = rect.left;
  CLIENT_RECT.y = rect.top;
  CLIENT_RECT.width = layout.viewportWidth;
  CLIENT_RECT.height = layout.viewportHeight;
  return CLIENT_RECT;
}

function getListHeight(cardCount: number) {
  return Math.max(
    cardCount > 0 ? cardCount * CARD_STRIDE - CARD_GAP + COLUMN_PADDING * 2 : 0,
    COLUMN_HEIGHT,
  );
}

function computeVisibleRange(layout: ColumnLayout) {
  const column = columnById.get(layout.columnId)!;
  const count = column.cards.length;
  if (count < layout.cardCount) {
    const maxScrollTop = Math.max(0, getListHeight(count) - layout.viewportHeight);
    if (layout.scrollTop > maxScrollTop) layout.scrollTop = maxScrollTop;
  }
  layout.cardCount = count;

  if (count === 0) {
    layout.firstVisibleIndex = 0;
    layout.lastVisibleIndex = -1;
    layout.renderStart = 0;
    layout.renderEnd = -1;
    return;
  }

  const firstVisibleIndex = Math.floor(layout.scrollTop / CARD_STRIDE);
  const visibleCount = Math.ceil(layout.viewportHeight / CARD_STRIDE);
  layout.firstVisibleIndex = firstVisibleIndex;
  layout.lastVisibleIndex = Math.min(count - 1, firstVisibleIndex + visibleCount);
  layout.renderStart = Math.max(0, firstVisibleIndex - OVERSCAN);
  layout.renderEnd = Math.min(count - 1, firstVisibleIndex + visibleCount + OVERSCAN);
}

function createCardShell(card: Card): HTMLElement {
  const shell = document.createElement('div');
  shell.className = 'kanban-card-shell';
  shell.dataset.sgKey = card.id;
  shell.draggable = false;
  shell.setAttribute('role', 'listitem');

  const cardElement = document.createElement('div');
  cardElement.className = 'kanban-card';
  cardElement.draggable = false;

  const title = document.createElement('span');
  title.className = 'kanban-card-title';
  title.textContent = card.title;

  const removeButton = document.createElement('button');
  removeButton.className = 'kanban-card-remove';
  removeButton.type = 'button';
  removeButton.dataset.removeCard = card.id;
  removeButton.setAttribute('aria-label', `Remove ${card.title}`);
  removeButton.textContent = 'x';
  removeButton.draggable = false;

  cardElement.append(title, removeButton);
  shell.appendChild(cardElement);

  shell.addEventListener('dragstart', PREVENT_NATIVE_DRAG);
  return shell;
}

function setShellY(shell: HTMLElement, y: number) {
  const nextY = `${y}px`;
  if (shell.style.getPropertyValue('--kanban-card-y') === nextY) return false;
  shell.style.setProperty('--kanban-card-y', nextY);
  return true;
}

function getShellY(shell: HTMLElement) {
  const y = Number.parseFloat(shell.style.getPropertyValue('--kanban-card-y'));
  return Number.isFinite(y) ? y : 0;
}

function captureColumnY(columnId: ColumnId) {
  const layout = layoutById.get(columnId)!;
  const positions = layout.previousY;
  positions.clear();

  for (const [cardId, shell] of layout.mountedShells) {
    positions.set(cardId, getShellY(shell));
  }

  return positions;
}

function cancelShellLayoutFrame(layout: ColumnLayout, shell: HTMLElement) {
  const frameId = layout.layoutFrames.get(shell);
  if (frameId !== undefined) {
    cancelAnimationFrame(frameId);
    layout.layoutFrames.delete(shell);
  }
}

function scheduleShellLayoutTransition(layout: ColumnLayout, shell: HTMLElement, offsetY: number) {
  cancelShellLayoutFrame(layout, shell);
  shell.classList.add('kanban-card-no-layout-transition');
  shell.style.setProperty('--kanban-card-offset-y', `${offsetY}px`);

  const frameId = requestAnimationFrame(() => {
    layout.layoutFrames.delete(shell);
    shell.classList.remove('kanban-card-no-layout-transition');
    shell.style.setProperty('--kanban-card-offset-y', '0px');
  });
  layout.layoutFrames.set(shell, frameId);
}

function removeExitingShell(layout: ColumnLayout, cardId: string) {
  const shell = layout.exitingShells.get(cardId);
  if (!shell) return;

  exitingCardIds.delete(cardId);
  const timerId = layout.exitTimers.get(shell);
  if (timerId !== undefined) {
    window.clearTimeout(timerId);
    layout.exitTimers.delete(shell);
  }
  layout.exitingShells.delete(cardId);
  shell.remove();
}

function scheduleShellExit(layout: ColumnLayout, cardId: string, shell: HTMLElement) {
  exitingCardIds.delete(cardId);
  cancelShellLayoutFrame(layout, shell);
  shell.style.setProperty('--kanban-card-offset-y', '0px');
  shell.classList.add('kanban-card-exiting');
  shell.setAttribute('aria-hidden', 'true');
  layout.exitingShells.set(cardId, shell);

  const timerId = window.setTimeout(() => {
    layout.exitTimers.delete(shell);
    layout.exitingShells.delete(cardId);
    shell.remove();
  }, 350);
  layout.exitTimers.set(shell, timerId);
}

function scheduleShellEnter(layout: ColumnLayout, shell: HTMLElement, cardId: string) {
  enteringCardIds.delete(cardId);
  shell.classList.add('kanban-card-entering');

  const firstFrame = requestAnimationFrame(() => {
    const secondFrame = requestAnimationFrame(() => {
      layout.enteringFrames.delete(shell);
      shell.classList.remove('kanban-card-entering');
    });
    layout.enteringFrames.set(shell, secondFrame);
  });
  layout.enteringFrames.set(shell, firstFrame);
}

function createCardDroppable(cardId: string, shell: HTMLElement): Droppable {
  const location = cardLocation.get(cardId)!;
  return new Droppable(shell, {
    accept: DND_GROUPS,
    data: { type: 'card', cardId, columnId: location.columnId } satisfies KanbanDroppableData,
    computeClientRect: (droppable) => {
      const data = droppable.data as KanbanDroppableData;
      if (data.type !== 'card') return EMPTY_CLIENT_RECT;
      const current = cardLocation.get(data.cardId);
      if (!current) return EMPTY_CLIENT_RECT;
      data.columnId = current.columnId;
      return getCardClientRect(current.columnId, current.index);
    },
  });
}

function syncColumnWindow(columnId: ColumnId, previousY?: Map<string, number>) {
  const column = columnById.get(columnId)!;
  const layout = layoutById.get(columnId)!;
  const mounted = layout.mountedShells;
  const cards = column.cards;
  const droppablesToAdd = layout.droppablesToAdd;
  const droppablesToRemove = layout.droppablesToRemove;
  droppablesToAdd.length = 0;
  droppablesToRemove.length = 0;

  const listHeight = `${getListHeight(cards.length)}px`;
  const cardCount = `${cards.length}`;
  if (layout.listElement.style.height !== listHeight) layout.listElement.style.height = listHeight;
  const countChanged = layout.countElement.textContent !== cardCount;
  if (countChanged) layout.countElement.textContent = cardCount;

  let previousShell: HTMLElement | null = null;
  for (let i = layout.renderStart; i <= layout.renderEnd; i++) {
    const card = cards[i];
    if (!card) continue;

    let shell = mounted.get(card.id);
    const isNewShell = !shell;
    const isPlaceholder = activeDrag?.cardId === card.id;
    const y = i * CARD_STRIDE;
    if (!shell) {
      removeExitingShell(layout, card.id);
      shell = createCardShell(card);
      mounted.set(card.id, shell);
      shell.classList.toggle('kanban-card-placeholder', isPlaceholder);
      if (enteringCardIds.has(card.id)) {
        scheduleShellEnter(layout, shell, card.id);
      }

      const droppable = createCardDroppable(card.id, shell);
      layout.itemDroppables.set(card.id, droppable);
      droppablesToAdd.push(droppable);
    }

    const positionChanged = setShellY(shell, y);
    shell.classList.toggle('kanban-card-placeholder', isPlaceholder);
    if (isNewShell || positionChanged) shell.setAttribute('aria-posinset', `${i + 1}`);
    if (isNewShell || countChanged) shell.setAttribute('aria-setsize', cardCount);
    const oldY = previousY?.get(card.id);
    if (oldY !== undefined && oldY !== y && !enteringCardIds.has(card.id)) {
      scheduleShellLayoutTransition(layout, shell, oldY - y);
    }

    const referenceNode: ChildNode | null = previousShell
      ? previousShell.nextSibling
      : layout.listElement.firstChild;
    if (shell !== referenceNode) {
      layout.listElement.insertBefore(shell, referenceNode);
    }
    previousShell = shell;
  }

  for (const [cardId, shell] of mounted) {
    const location = cardLocation.get(cardId);
    if (
      location?.columnId === columnId &&
      location.index >= layout.renderStart &&
      location.index <= layout.renderEnd
    ) {
      continue;
    }

    const droppable = layout.itemDroppables.get(cardId);
    if (droppable) {
      droppablesToRemove.push(droppable);
      layout.itemDroppables.delete(cardId);
    }

    const enteringFrame = layout.enteringFrames.get(shell);
    if (enteringFrame !== undefined) {
      cancelAnimationFrame(enteringFrame);
      layout.enteringFrames.delete(shell);
    }
    mounted.delete(cardId);
    if (exitingCardIds.has(cardId)) {
      scheduleShellExit(layout, cardId, shell);
    } else {
      cancelShellLayoutFrame(layout, shell);
      shell.remove();
    }
  }

  if (droppablesToRemove.length) {
    dndObserver.removeDroppables(droppablesToRemove);
    for (const droppable of droppablesToRemove) droppable.destroy();
  }
  if (droppablesToAdd.length) dndObserver.addDroppables(droppablesToAdd);
}

function renderColumn(columnId: ColumnId, previousY?: Map<string, number>) {
  const layout = layoutById.get(columnId)!;
  computeVisibleRange(layout);
  syncColumnWindow(columnId, previousY);
}

function refreshAfterRender(clearTargets = false) {
  if (clearTargets) dndObserver.clearTargets();
  dndObserver.updateDroppableClientRects();
  if (activeDrag) dndObserver.detectCollisions();
}

function scheduleColumnRefresh(columnId: ColumnId) {
  const layout = layoutById.get(columnId)!;
  if (layout.frameId) return;

  layout.frameId = requestAnimationFrame(() => {
    layout.frameId = 0;
    renderColumn(columnId);
    if (activeDrag) refreshAfterRender();
  });
}

function bindPositioningTransitions(listElement: HTMLElement) {
  const pendingFrames = new Map<Element, number>();

  const onTransitionStart = (e: TransitionEvent) => {
    const target = e.target as HTMLElement;
    if (e.propertyName !== 'transform' || target.parentElement !== listElement) return;

    const pendingFrame = pendingFrames.get(target);
    if (pendingFrame !== undefined) cancelAnimationFrame(pendingFrame);
    pendingFrames.delete(target);
    target.classList.add('kanban-card-positioning');
  };

  const onTransitionEnd = (e: TransitionEvent) => {
    const target = e.target as HTMLElement;
    if (e.propertyName !== 'transform' || target.parentElement !== listElement) return;

    const pendingFrame = requestAnimationFrame(() => {
      pendingFrames.delete(target);
      target.classList.remove('kanban-card-positioning');
    });
    pendingFrames.set(target, pendingFrame);
  };

  listElement.addEventListener('transitionstart', onTransitionStart);
  listElement.addEventListener('transitionend', onTransitionEnd);
  listElement.addEventListener('transitioncancel', onTransitionEnd);
}

function createColumnLayout(columnId: ColumnId): ColumnLayout {
  const columnRoot = board.querySelector(`[data-column-id="${columnId}"]`) as HTMLElement;
  const scrollElement = columnRoot.querySelector('[data-column-scroll]') as HTMLElement;
  const listElement = columnRoot.querySelector('[data-column-list]') as HTMLElement;
  const countElement = board.querySelector(`[data-column-count="${columnId}"]`) as HTMLElement;

  const layout = {
    columnId,
    scrollElement,
    listElement,
    countElement,
    containerDroppable: null as unknown as Droppable,
    itemDroppables: new Map<string, Droppable>(),
    droppablesToAdd: [],
    droppablesToRemove: [],
    mountedShells: new Map<string, HTMLElement>(),
    scrollTop: scrollElement.scrollTop,
    cardCount: columnById.get(columnId)!.cards.length,
    viewportWidth: scrollElement.clientWidth || COLUMN_WIDTH,
    viewportHeight: scrollElement.clientHeight || COLUMN_HEIGHT,
    clientRect: null,
    firstVisibleIndex: 0,
    lastVisibleIndex: -1,
    renderStart: 0,
    renderEnd: -1,
    frameId: 0,
    layoutFrames: new Map<Element, number>(),
    enteringFrames: new Map<Element, number>(),
    exitTimers: new Map<Element, number>(),
    exitingShells: new Map<string, HTMLElement>(),
    previousY: new Map<string, number>(),
  } satisfies ColumnLayout;

  layout.containerDroppable = new Droppable(scrollElement, {
    accept: DND_GROUPS,
    data: { type: 'column', columnId } satisfies KanbanDroppableData,
    computeClientRect: () => getColumnClientRect(layout),
  });

  scrollElement.addEventListener(
    'scroll',
    () => {
      layout.scrollTop = scrollElement.scrollTop;
      scheduleColumnRefresh(columnId);
    },
    { passive: true },
  );
  bindPositioningTransitions(listElement);

  return layout;
}

function renderBoard() {
  board.style.setProperty('--column-width', `${COLUMN_WIDTH}px`);
  board.style.setProperty('--column-height', `${COLUMN_HEIGHT}px`);
  autoScrollTargets.length = 0;

  for (const columnId of COLUMN_IDS) {
    const layout = createColumnLayout(columnId);
    layoutById.set(columnId, layout);
    dndObserver.addDroppables([layout.containerDroppable]);
    autoScrollTargets.push({
      element: layout.scrollElement,
      axis: 'y',
      priority: 2,
      scrollPadding: { top: Infinity, bottom: Infinity },
    });
  }

  for (const columnId of COLUMN_IDS) renderColumn(columnId);

  autoScrollTargets.push({
    element: window,
    axis: 'y',
    priority: 0,
    padding: { top: Infinity, bottom: Infinity },
  });
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  const element = target instanceof Element ? target : null;
  return !!element?.closest(
    'button,a,input,textarea,select,[contenteditable]:not([contenteditable="false"])',
  );
}

function onBoardClick(event: MouseEvent) {
  const target = event.target instanceof Element ? event.target : null;
  const addButton = target?.closest('[data-add-card]') as HTMLButtonElement | null;
  const columnId = addButton?.dataset.addCard as ColumnId | undefined;
  if (addButton && columnId && board.contains(addButton) && columnById.has(columnId)) {
    addCard(columnId);
    return;
  }

  const removeButton = target?.closest('[data-remove-card]') as HTMLButtonElement | null;
  const cardId = removeButton?.dataset.removeCard;
  if (removeButton && cardId && board.contains(removeButton)) {
    removeCard(cardId);
  }
}

function getStartShell(target: EventTarget | null): HTMLElement | null {
  const element = target instanceof Element ? target : null;
  const shell = element?.closest('[data-sg-key]') as HTMLElement | null;
  return shell && board.contains(shell) ? shell : null;
}

function createPreview(shell: HTMLElement, sourceRect: DOMRect): HTMLElement {
  const preview = shell.cloneNode(true) as HTMLElement;
  const boardStyle = getComputedStyle(board);
  const style = preview.style;

  preview.classList.add('kanban-drag-preview');
  preview.classList.remove('kanban-card-placeholder');
  preview.classList.remove(
    'kanban-card-entering',
    'kanban-card-exiting',
    'kanban-card-no-layout-transition',
    'kanban-card-positioning',
  );
  preview.setAttribute('aria-hidden', 'true');
  style.left = `${sourceRect.left}px`;
  style.top = `${sourceRect.top}px`;
  style.width = `${sourceRect.width}px`;
  style.height = `${sourceRect.height}px`;
  style.transform = 'none';
  style.setProperty('--kanban-card-y', '0px');
  style.setProperty('--kanban-card-offset-y', '0px');
  style.setProperty(
    '--kanban-layout-duration',
    boardStyle.getPropertyValue('--kanban-layout-duration'),
  );
  style.setProperty(
    '--kanban-layout-easing',
    boardStyle.getPropertyValue('--kanban-layout-easing'),
  );
  document.body.appendChild(preview);
  return preview;
}

function durationToMilliseconds(value: string): number | null {
  const duration = value.trim();
  if (!duration) return null;

  if (duration.endsWith('ms')) {
    const milliseconds = Number.parseFloat(duration);
    return Number.isFinite(milliseconds) ? milliseconds : null;
  }

  if (duration.endsWith('s')) {
    const seconds = Number.parseFloat(duration);
    return Number.isFinite(seconds) ? seconds * 1000 : null;
  }

  return null;
}

function getPreviewExitTimeout(preview: HTMLElement) {
  const duration = durationToMilliseconds(
    getComputedStyle(preview).getPropertyValue('--kanban-layout-duration'),
  );
  return (duration ?? PREVIEW_EXIT_FALLBACK_TIMEOUT) + PREVIEW_EXIT_TIMEOUT_PADDING;
}

function getTargetRect(cardId: string, fallbackRect: DOMRect): DOMRect {
  const location = cardLocation.get(cardId);
  if (!location) return fallbackRect;

  const layout = layoutById.get(location.columnId)!;
  const droppable = layout.itemDroppables.get(cardId);
  const rect = droppable?.getClientRect() ?? getCardClientRect(location.columnId, location.index);
  return new DOMRect(rect.x, rect.y, rect.width, rect.height);
}

function animatePreviewToRect(preview: HTMLElement, targetRect: DOMRect, onDone: () => void) {
  const currentRect = preview.getBoundingClientRect();
  const dx = targetRect.left - currentRect.left;
  const dy = targetRect.top - currentRect.top;
  const currentTransform = preview.style.transform;
  const hasMovement = Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5;
  let cleaned = false;

  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    window.clearTimeout(timeoutId);
    preview.removeEventListener('transitionend', onTransitionEnd);
    preview.removeEventListener('transitioncancel', onTransitionEnd);
    onDone();
  };
  const onTransitionEnd = (e: TransitionEvent) => {
    if (e.target === preview && e.propertyName === (hasMovement ? 'transform' : 'opacity')) {
      cleanup();
    }
  };
  const timeoutId = window.setTimeout(cleanup, getPreviewExitTimeout(preview));

  preview.addEventListener('transitionend', onTransitionEnd);
  preview.addEventListener('transitioncancel', onTransitionEnd);
  preview.classList.add('is-exiting');
  void preview.offsetHeight;
  if (hasMovement) {
    preview.style.transform = `translate(${dx}px, ${dy}px) ${currentTransform}`;
  }
}

function restoreOriginalLocation(drag: DragState) {
  const current = cardLocation.get(drag.cardId);
  if (!current) return;

  moveCard(drag.cardId, drag.originalLocation.columnId, drag.originalLocation.index, false);
}

function finishDrag(cancelled: boolean) {
  const drag = activeDrag;
  if (!drag) return;

  activeDrag = null;
  hasPingPongSlot = false;

  if (cancelled) restoreOriginalLocation(drag);
  enteringCardIds.delete(drag.cardId);
  exitingCardIds.delete(drag.cardId);

  for (const columnId of COLUMN_IDS) renderColumn(columnId);
  dndObserver.updateDroppableClientRects();

  const targetRect = cancelled ? drag.originalRect : getTargetRect(drag.cardId, drag.originalRect);
  animatePreviewToRect(drag.preview, targetRect, () => {
    drag.preview.remove();
  });
}

function moveCard(cardId: string, toColumnId: ColumnId, toIndex: number, updateGuard: boolean) {
  const from = cardLocation.get(cardId);
  if (!from) return false;

  const fromColumnId = from.columnId;
  const fromIndex = from.index;
  const fromColumn = columnById.get(fromColumnId)!;
  const toColumn = columnById.get(toColumnId)!;
  const fromCards = fromColumn.cards;
  const toCards = toColumn.cards;
  const maxIndex = toCards.length;
  const nextIndex = Math.max(0, Math.min(toIndex, maxIndex));

  if (fromColumnId === toColumnId && fromIndex === nextIndex) return false;
  if (updateGuard) {
    pingPongSlot.columnId = fromColumnId;
    pingPongSlot.index = fromIndex;
    hasPingPongSlot = true;
  }

  const fromPreviousY = captureColumnY(fromColumnId);
  const toPreviousY = fromColumnId === toColumnId ? fromPreviousY : captureColumnY(toColumnId);
  const card = fromCards[fromIndex];
  fromCards.splice(fromIndex, 1);
  if (fromColumnId !== toColumnId) {
    enteringCardIds.add(cardId);
    exitingCardIds.add(cardId);
  }

  const insertIndex = nextIndex;
  toCards.splice(insertIndex, 0, card);

  if (fromColumnId === toColumnId) {
    updateLocationRange(
      fromColumn,
      Math.min(fromIndex, insertIndex),
      Math.max(fromIndex, insertIndex) + 1,
    );
  } else {
    updateLocationRange(fromColumn, fromIndex);
    updateLocationRange(toColumn, insertIndex);
  }

  renderColumn(fromColumnId, fromPreviousY);
  if (fromColumnId !== toColumnId) renderColumn(toColumnId, toPreviousY);
  refreshAfterRender(fromColumnId !== toColumnId);
  return true;
}

function collisionTarget(collisions: readonly AdvancedCollisionData[]) {
  let closestColumn: ColumnId | null = null;
  let closestCardId: string | null = null;
  let closestCardScore = 0;
  let activeCardHasTopScore = false;
  const activeCardId = activeDrag?.cardId;
  if (!activeCardId) return null;

  for (let i = 0; i < collisions.length; i++) {
    const collision = collisions[i]!;
    const droppable = dndObserver.droppables.get(collision.droppableId);
    const data = droppable?.data as KanbanDroppableData | undefined;
    if (!data) continue;

    if (i === 0 && data.type === 'column' && collision.intersectionScore > 50) {
      closestColumn = data.columnId;
      continue;
    }

    if (data.type === 'card') {
      if (collision.intersectionScore < SWAP_OVERLAP_THRESHOLD) {
        closestColumn = null;
        break;
      }

      if (!closestCardScore) {
        closestCardScore = collision.intersectionScore;
        closestColumn = null;
      } else if (collision.intersectionScore < closestCardScore) {
        break;
      }

      if (data.cardId === activeCardId) {
        activeCardHasTopScore = true;
      } else if (!closestCardId) {
        closestCardId = data.cardId;
      }
      continue;
    }
  }

  if (closestCardId && !activeCardHasTopScore) {
    const location = cardLocation.get(closestCardId);
    if (location) {
      COLLISION_TARGET.columnId = location.columnId;
      COLLISION_TARGET.index = location.index;
      return COLLISION_TARGET;
    }
  }

  if (!closestColumn) return null;
  const cards = columnById.get(closestColumn)!.cards;
  COLLISION_TARGET.columnId = closestColumn;
  COLLISION_TARGET.index = cards.length;
  return COLLISION_TARGET;
}

function onCollide(collisions: readonly AdvancedCollisionData[]) {
  if (!activeDrag) return;

  const target = collisionTarget(collisions);
  if (!target) return;

  const current = cardLocation.get(activeDrag.cardId);
  if (!current) return;

  const targetCards = columnById.get(target.columnId)!.cards;
  const isContainerEnd = target.index >= targetCards.length;
  const isAlreadyAtEnd = current.index === targetCards.length - 1;
  if (
    current.columnId === target.columnId &&
    (current.index === target.index || (isContainerEnd && isAlreadyAtEnd))
  ) {
    return;
  }

  if (
    hasPingPongSlot &&
    pingPongSlot.columnId === target.columnId &&
    pingPongSlot.index === target.index
  ) {
    return;
  }

  moveCard(activeDrag.cardId, target.columnId, target.index, true);
}

function onDragStart() {
  hasPingPongSlot = false;
  if (!activeDrag) return;

  const location = cardLocation.get(activeDrag.cardId);
  if (location) renderColumn(location.columnId);
}

function onDragMove() {
  hasPingPongSlot = false;
}

function onResize() {
  if (resizeFrameId) return;
  resizeFrameId = requestAnimationFrame(() => {
    resizeFrameId = 0;
    for (const columnId of COLUMN_IDS) {
      const layout = layoutById.get(columnId)!;
      layout.scrollTop = layout.scrollElement.scrollTop;
      layout.viewportWidth = layout.scrollElement.clientWidth || COLUMN_WIDTH;
      layout.viewportHeight = layout.scrollElement.clientHeight || COLUMN_HEIGHT;
      layout.clientRect = layout.scrollElement.getBoundingClientRect();
    }
    for (const columnId of COLUMN_IDS) renderColumn(columnId);
    if (activeDrag) refreshAfterRender();
  });
}

function onViewportScroll() {
  invalidateAllColumnRects();
}

initColumns();
renderBoard();
board.addEventListener('click', onBoardClick);
board.addEventListener('scroll', onViewportScroll, { passive: true });

const pointerSensor = new PointerSensor(board);
pointerSensor.on(SensorEventType.Cancel, () => {
  pendingStart = null;
});
pointerSensor.on(SensorEventType.End, () => {
  pendingStart = null;
});
const draggable = new Draggable<PointerSensor>([pointerSensor], {
  elements: () => {
    const pending = pendingStart;
    pendingStart = null;
    if (!pending?.shell.isConnected) return null;

    const sourceRect = pending.shell.getBoundingClientRect();
    const originalLocation = cardLocation.get(pending.cardId);
    if (!originalLocation) return null;

    const preview = createPreview(pending.shell, sourceRect);
    activeDrag = {
      cardId: pending.cardId,
      preview,
      originalLocation: { ...originalLocation },
      originalRect: new DOMRect(sourceRect.x, sourceRect.y, sourceRect.width, sourceRect.height),
    };

    return [preview];
  },
  startPredicate: (data) => {
    if (activeDrag) {
      pendingStart = null;
      return false;
    }

    if (data.event.type === 'start') {
      if (isInteractiveTarget(data.event.target)) {
        pendingStart = null;
        return false;
      }

      const shell = getStartShell(data.event.target);
      const cardId = shell?.dataset.sgKey || '';
      if (!shell || !cardLocation.has(cardId)) {
        pendingStart = null;
        return false;
      }
      pendingStart = { cardId, shell };
    } else if (!pendingStart) {
      return false;
    }

    const result = defaultStartPredicate(data);
    if (result === false) pendingStart = null;
    return result;
  },
  container: () => document.body,
  dndGroups: DND_GROUPS,
  frozenStyles: () => ['width', 'height'],
  capturePointer: ({ drag }) => drag.items[0]?.element || null,
  onEnd: ({ endEvent }) => {
    const cancelled = endEvent?.type === 'cancel';
    finishDrag(cancelled);
    pendingStart = null;
  },
}).use(
  autoScrollPlugin({
    smoothStop: true,
    targets: autoScrollTargets,
  }),
);

dndObserver.addDraggables([draggable]);
dndObserver.on(DndObserverEventType.Start, onDragStart);
dndObserver.on(DndObserverEventType.Move, onDragMove);
dndObserver.on(DndObserverEventType.Collide, ({ collisions }) => onCollide(collisions));

window.addEventListener('scroll', onViewportScroll, { passive: true });
window.addEventListener('resize', onResize, { passive: true });
