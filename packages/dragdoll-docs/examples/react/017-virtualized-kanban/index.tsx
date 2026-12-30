import {
  AdvancedCollisionData,
  AdvancedCollisionDetector,
  AutoScrollItemTarget,
  createDefaultStartPredicate,
  DndObserver,
  DraggableOptions,
  Droppable,
  PointerSensor,
} from 'dragdoll';
import {
  useDndObserver,
  useDraggable,
  useDraggableAutoScroll,
  usePointerSensor,
} from 'dragdoll-react';
import { StrictMode, useCallback, useLayoutEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';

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
const FROZEN_STYLES: NonNullable<DraggableOptions<PointerSensor>['frozenStyles']> = () => [
  'width',
  'height',
];
const CAPTURE_POINTER: NonNullable<DraggableOptions<PointerSensor>['capturePointer']> = ({
  drag,
}) => drag.items[0]?.element || null;
const PREVENT_NATIVE_DRAG = (event: DragEvent) => event.preventDefault();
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
  scrollHandler: () => void;
  transitionStartHandler: (event: TransitionEvent) => void;
  transitionEndHandler: (event: TransitionEvent) => void;
  positioningFrames: Map<Element, number>;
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

function createCards(columnId: ColumnId, count: number): Card[] {
  const cards: Card[] = [];
  for (let i = 0; i < count; i++) {
    cards.push({ id: `${columnId}-${i}`, title: `${columnId.toUpperCase()} card ${i + 1}` });
  }
  return cards;
}

class VirtualKanbanController {
  private readonly columnById = new Map<ColumnId, Column>();
  private readonly layoutById = new Map<ColumnId, ColumnLayout>();
  private readonly cardLocation = new Map<string, CardLocation>();
  private readonly defaultStartPredicate = createDefaultStartPredicate<PointerSensor>({
    touchStartDelay: TOUCH_START_DELAY,
    distanceThreshold: MOUSE_START_DISTANCE,
  });

  private pendingStart: PendingStart | null = null;
  private activeDrag: DragState | null = null;
  private readonly pingPongSlot: PingPongSlot = { columnId: 'todo', index: 0 };
  private hasPingPongSlot = false;
  private addedCardCount = 0;
  private resizeFrameId = 0;
  private enteringCardIds = new Set<string>();
  private exitingCardIds = new Set<string>();
  private exitingPreviews = new Map<HTMLElement, () => void>();
  private autoScrollTargetList: AutoScrollItemTarget[] = [];

  constructor(
    private readonly board: HTMLElement,
    private readonly dndObserver: DndObserver<AdvancedCollisionData>,
  ) {}

  init() {
    this.initColumns();
    this.renderBoard();
    this.board.addEventListener('click', this.onBoardClick);
    this.board.addEventListener('scroll', this.onViewportScroll, { passive: true });
    window.addEventListener('scroll', this.onViewportScroll, { passive: true });
    window.addEventListener('resize', this.onResize, { passive: true });
  }

  destroy() {
    this.board.removeEventListener('click', this.onBoardClick);
    this.board.removeEventListener('scroll', this.onViewportScroll);
    window.removeEventListener('scroll', this.onViewportScroll);
    window.removeEventListener('resize', this.onResize);
    if (this.resizeFrameId) cancelAnimationFrame(this.resizeFrameId);
    this.resizeFrameId = 0;

    for (const columnId of COLUMN_IDS) {
      const layout = this.layoutById.get(columnId);
      if (!layout) continue;

      layout.scrollElement.removeEventListener('scroll', layout.scrollHandler);
      layout.listElement.removeEventListener('transitionstart', layout.transitionStartHandler);
      layout.listElement.removeEventListener('transitionend', layout.transitionEndHandler);
      layout.listElement.removeEventListener('transitioncancel', layout.transitionEndHandler);
      if (layout.frameId) cancelAnimationFrame(layout.frameId);
      for (const frameId of layout.positioningFrames.values()) cancelAnimationFrame(frameId);
      layout.positioningFrames.clear();
      for (const frameId of layout.layoutFrames.values()) cancelAnimationFrame(frameId);
      layout.layoutFrames.clear();
      for (const frameId of layout.enteringFrames.values()) cancelAnimationFrame(frameId);
      layout.enteringFrames.clear();
      for (const timerId of layout.exitTimers.values()) window.clearTimeout(timerId);
      layout.exitTimers.clear();
      layout.exitingShells.clear();

      for (const droppable of layout.itemDroppables.values()) {
        this.dndObserver.removeDroppables([droppable]);
        droppable.destroy();
      }
      this.dndObserver.removeDroppables([layout.containerDroppable]);
      layout.containerDroppable.destroy();
      layout.listElement.textContent = '';
    }

    this.activeDrag?.preview.remove();
    for (const cleanup of this.exitingPreviews.values()) cleanup();
    this.exitingPreviews.clear();
    this.layoutById.clear();
    this.columnById.clear();
    this.cardLocation.clear();
    this.pendingStart = null;
    this.activeDrag = null;
    this.hasPingPongSlot = false;
    this.enteringCardIds.clear();
    this.exitingCardIds.clear();
    this.autoScrollTargetList.length = 0;
  }

  elements(): HTMLElement[] | null {
    const pending = this.pendingStart;
    this.pendingStart = null;
    if (!pending?.shell.isConnected) return null;

    const sourceRect = pending.shell.getBoundingClientRect();
    const originalLocation = this.cardLocation.get(pending.cardId);
    if (!originalLocation) return null;

    const preview = this.createPreview(pending.shell, sourceRect);
    this.activeDrag = {
      cardId: pending.cardId,
      preview,
      originalLocation: { ...originalLocation },
      originalRect: new DOMRect(sourceRect.x, sourceRect.y, sourceRect.width, sourceRect.height),
    };

    return [preview];
  }

  startPredicate: NonNullable<DraggableOptions<PointerSensor>['startPredicate']> = (data) => {
    if (this.activeDrag) {
      this.pendingStart = null;
      return false;
    }

    if (data.event.type === 'start') {
      if (this.isInteractiveTarget(data.event.target)) {
        this.pendingStart = null;
        return false;
      }

      const shell = this.getStartShell(data.event.target);
      const cardId = shell?.dataset.sgKey || '';
      if (!shell || !this.cardLocation.has(cardId)) {
        this.pendingStart = null;
        return false;
      }
      this.pendingStart = { cardId, shell };
    } else if (!this.pendingStart) {
      return false;
    }

    const result = this.defaultStartPredicate(data);
    if (result === false) this.pendingStart = null;
    return result;
  };

  onStart() {
    this.hasPingPongSlot = false;
    if (!this.activeDrag) return;

    const location = this.cardLocation.get(this.activeDrag.cardId);
    if (location) this.renderColumn(location.columnId);
  }

  onMove() {
    this.hasPingPongSlot = false;
  }

  onEnd(endEventType: string | undefined) {
    this.finishDrag(endEventType === 'cancel');
    this.pendingStart = null;
  }

  clearPendingStart() {
    this.pendingStart = null;
  }

  onCollide(collisions: readonly AdvancedCollisionData[]) {
    if (!this.activeDrag) return;

    const target = this.collisionTarget(collisions);
    if (!target) return;

    const current = this.cardLocation.get(this.activeDrag.cardId);
    if (!current) return;

    const targetCards = this.columnById.get(target.columnId)!.cards;
    const isContainerEnd = target.index >= targetCards.length;
    const isAlreadyAtEnd = current.index === targetCards.length - 1;
    if (
      current.columnId === target.columnId &&
      (current.index === target.index || (isContainerEnd && isAlreadyAtEnd))
    ) {
      return;
    }

    if (
      this.hasPingPongSlot &&
      this.pingPongSlot.columnId === target.columnId &&
      this.pingPongSlot.index === target.index
    ) {
      return;
    }

    this.moveCard(this.activeDrag.cardId, target.columnId, target.index, true);
  }

  autoScrollTargets() {
    return this.autoScrollTargetList;
  }

  private initColumns() {
    this.columnById.set('todo', {
      id: 'todo',
      title: 'Todo',
      cards: createCards('todo', INITIAL_CARD_COUNT),
    });
    this.columnById.set('doing', {
      id: 'doing',
      title: 'Doing',
      cards: createCards('doing', INITIAL_CARD_COUNT),
    });
    this.columnById.set('done', { id: 'done', title: 'Done', cards: [] });

    for (const columnId of COLUMN_IDS) {
      const column = this.columnById.get(columnId)!;
      this.updateLocationRange(column, 0);
    }
  }

  private updateLocationRange(column: Column, startIndex: number, endIndex = column.cards.length) {
    const cards = column.cards;
    const end = Math.min(cards.length, endIndex);
    for (let i = startIndex; i < end; i++) {
      const cardId = cards[i].id;
      const location = this.cardLocation.get(cardId);
      if (location) {
        location.columnId = column.id;
        location.index = i;
      } else {
        this.cardLocation.set(cardId, { columnId: column.id, index: i });
      }
    }
  }

  private createAddedCard(columnId: ColumnId): Card {
    const number = ++this.addedCardCount;
    return {
      id: `${columnId}-added-${number}`,
      title: `${columnId.toUpperCase()} new card ${number}`,
    };
  }

  addCard(columnId: ColumnId) {
    const column = this.columnById.get(columnId);
    const layout = this.layoutById.get(columnId);
    if (!column || !layout) return;

    const previousY = this.captureColumnY(columnId);
    const card = this.createAddedCard(columnId);
    this.enteringCardIds.add(card.id);
    column.cards.unshift(card);
    this.updateLocationRange(column, 0);
    layout.scrollElement.scrollTop = 0;
    layout.scrollTop = 0;
    this.renderColumn(columnId, previousY);
    if (this.activeDrag) this.refreshAfterRender();
  }

  removeCard(cardId: string) {
    if (this.activeDrag?.cardId === cardId) return;

    const location = this.cardLocation.get(cardId);
    if (!location) return;

    const layout = this.layoutById.get(location.columnId)!;
    const removedShell = layout.mountedShells.get(cardId);
    const activeElement = document.activeElement;
    const shouldRestoreFocus = !!removedShell?.contains(activeElement);
    if (shouldRestoreFocus && activeElement instanceof HTMLElement) activeElement.blur();

    const previousY = this.captureColumnY(location.columnId);
    const column = this.columnById.get(location.columnId)!;
    column.cards.splice(location.index, 1);
    this.cardLocation.delete(cardId);
    this.enteringCardIds.delete(cardId);
    this.exitingCardIds.add(cardId);
    this.updateLocationRange(column, location.index);

    this.renderColumn(location.columnId, previousY);
    if (shouldRestoreFocus) {
      const focusCard = column.cards[Math.min(location.index, column.cards.length - 1)];
      const focusTarget =
        (focusCard
          ? layout.mountedShells.get(focusCard.id)?.querySelector<HTMLButtonElement>('button')
          : null) ??
        this.board.querySelector<HTMLButtonElement>(`[data-add-card="${location.columnId}"]`);
      focusTarget?.focus();
    }
    if (this.activeDrag) this.refreshAfterRender();
  }

  private getColumnRect(layout: ColumnLayout): DOMRect {
    return (layout.clientRect ??= layout.scrollElement.getBoundingClientRect());
  }

  private invalidateColumnRect(layout: ColumnLayout) {
    layout.clientRect = null;
  }

  private invalidateAllColumnRects() {
    for (const layout of this.layoutById.values()) this.invalidateColumnRect(layout);
  }

  private getCardClientRect(columnId: ColumnId, index: number) {
    const layout = this.layoutById.get(columnId)!;
    const rect = this.getColumnRect(layout);
    CLIENT_RECT.x = rect.left + COLUMN_PADDING;
    CLIENT_RECT.y = rect.top + COLUMN_PADDING + index * CARD_STRIDE - layout.scrollTop;
    CLIENT_RECT.width = layout.viewportWidth - COLUMN_PADDING * 2;
    CLIENT_RECT.height = CARD_HEIGHT;
    return CLIENT_RECT;
  }

  private getColumnClientRect(layout: ColumnLayout) {
    const rect = this.getColumnRect(layout);
    CLIENT_RECT.x = rect.left;
    CLIENT_RECT.y = rect.top;
    CLIENT_RECT.width = layout.viewportWidth;
    CLIENT_RECT.height = layout.viewportHeight;
    return CLIENT_RECT;
  }

  private getListHeight(cardCount: number) {
    return Math.max(
      cardCount > 0 ? cardCount * CARD_STRIDE - CARD_GAP + COLUMN_PADDING * 2 : 0,
      COLUMN_HEIGHT,
    );
  }

  private computeVisibleRange(layout: ColumnLayout) {
    const column = this.columnById.get(layout.columnId)!;
    const count = column.cards.length;
    if (count < layout.cardCount) {
      const maxScrollTop = Math.max(0, this.getListHeight(count) - layout.viewportHeight);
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

  private createCardShell(card: Card): HTMLElement {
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

  private setShellY(shell: HTMLElement, y: number) {
    const nextY = `${y}px`;
    if (shell.style.getPropertyValue('--kanban-card-y') === nextY) return false;
    shell.style.setProperty('--kanban-card-y', nextY);
    return true;
  }

  private getShellY(shell: HTMLElement) {
    const y = Number.parseFloat(shell.style.getPropertyValue('--kanban-card-y'));
    return Number.isFinite(y) ? y : 0;
  }

  private captureColumnY(columnId: ColumnId) {
    const layout = this.layoutById.get(columnId)!;
    const positions = layout.previousY;
    positions.clear();

    for (const [cardId, shell] of layout.mountedShells) {
      positions.set(cardId, this.getShellY(shell));
    }

    return positions;
  }

  private cancelShellLayoutFrame(layout: ColumnLayout, shell: HTMLElement) {
    const frameId = layout.layoutFrames.get(shell);
    if (frameId !== undefined) {
      cancelAnimationFrame(frameId);
      layout.layoutFrames.delete(shell);
    }
  }

  private scheduleShellLayoutTransition(layout: ColumnLayout, shell: HTMLElement, offsetY: number) {
    this.cancelShellLayoutFrame(layout, shell);
    shell.classList.add('kanban-card-no-layout-transition');
    shell.style.setProperty('--kanban-card-offset-y', `${offsetY}px`);

    const frameId = requestAnimationFrame(() => {
      layout.layoutFrames.delete(shell);
      shell.classList.remove('kanban-card-no-layout-transition');
      shell.style.setProperty('--kanban-card-offset-y', '0px');
    });
    layout.layoutFrames.set(shell, frameId);
  }

  private removeExitingShell(layout: ColumnLayout, cardId: string) {
    const shell = layout.exitingShells.get(cardId);
    if (!shell) return;

    this.exitingCardIds.delete(cardId);
    const timerId = layout.exitTimers.get(shell);
    if (timerId !== undefined) {
      window.clearTimeout(timerId);
      layout.exitTimers.delete(shell);
    }
    layout.exitingShells.delete(cardId);
    shell.remove();
  }

  private scheduleShellExit(layout: ColumnLayout, cardId: string, shell: HTMLElement) {
    this.exitingCardIds.delete(cardId);
    this.cancelShellLayoutFrame(layout, shell);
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

  private scheduleShellEnter(layout: ColumnLayout, shell: HTMLElement, cardId: string) {
    this.enteringCardIds.delete(cardId);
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

  private createCardDroppable(cardId: string, shell: HTMLElement): Droppable {
    const location = this.cardLocation.get(cardId)!;
    return new Droppable(shell, {
      accept: DND_GROUPS,
      data: { type: 'card', cardId, columnId: location.columnId } satisfies KanbanDroppableData,
      computeClientRect: (droppable) => {
        const data = droppable.data as KanbanDroppableData;
        if (data.type !== 'card') return EMPTY_CLIENT_RECT;
        const current = this.cardLocation.get(data.cardId);
        if (!current) return EMPTY_CLIENT_RECT;
        data.columnId = current.columnId;
        return this.getCardClientRect(current.columnId, current.index);
      },
    });
  }

  private syncColumnWindow(columnId: ColumnId, previousY?: Map<string, number>) {
    const column = this.columnById.get(columnId)!;
    const layout = this.layoutById.get(columnId)!;
    const mounted = layout.mountedShells;
    const cards = column.cards;
    const droppablesToAdd = layout.droppablesToAdd;
    const droppablesToRemove = layout.droppablesToRemove;
    droppablesToAdd.length = 0;
    droppablesToRemove.length = 0;

    const listHeight = `${this.getListHeight(cards.length)}px`;
    const cardCount = `${cards.length}`;
    if (layout.listElement.style.height !== listHeight) {
      layout.listElement.style.height = listHeight;
    }
    const countChanged = layout.countElement.textContent !== cardCount;
    if (countChanged) layout.countElement.textContent = cardCount;

    let previousShell: HTMLElement | null = null;
    for (let i = layout.renderStart; i <= layout.renderEnd; i++) {
      const card = cards[i];
      if (!card) continue;

      let shell = mounted.get(card.id);
      const isNewShell = !shell;
      const isPlaceholder = this.activeDrag?.cardId === card.id;
      const y = i * CARD_STRIDE;
      if (!shell) {
        this.removeExitingShell(layout, card.id);
        shell = this.createCardShell(card);
        mounted.set(card.id, shell);
        shell.classList.toggle('kanban-card-placeholder', isPlaceholder);
        if (this.enteringCardIds.has(card.id)) {
          this.scheduleShellEnter(layout, shell, card.id);
        }

        const droppable = this.createCardDroppable(card.id, shell);
        layout.itemDroppables.set(card.id, droppable);
        droppablesToAdd.push(droppable);
      }

      const positionChanged = this.setShellY(shell, y);
      shell.classList.toggle('kanban-card-placeholder', isPlaceholder);
      if (isNewShell || positionChanged) shell.setAttribute('aria-posinset', `${i + 1}`);
      if (isNewShell || countChanged) shell.setAttribute('aria-setsize', cardCount);
      const oldY = previousY?.get(card.id);
      if (oldY !== undefined && oldY !== y && !this.enteringCardIds.has(card.id)) {
        this.scheduleShellLayoutTransition(layout, shell, oldY - y);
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
      const location = this.cardLocation.get(cardId);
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
      if (this.exitingCardIds.has(cardId)) {
        this.scheduleShellExit(layout, cardId, shell);
      } else {
        this.cancelShellLayoutFrame(layout, shell);
        shell.remove();
      }
    }

    if (droppablesToRemove.length) {
      this.dndObserver.removeDroppables(droppablesToRemove);
      for (const droppable of droppablesToRemove) droppable.destroy();
    }
    if (droppablesToAdd.length) this.dndObserver.addDroppables(droppablesToAdd);
  }

  private renderColumn(columnId: ColumnId, previousY?: Map<string, number>) {
    const layout = this.layoutById.get(columnId)!;
    this.computeVisibleRange(layout);
    this.syncColumnWindow(columnId, previousY);
  }

  private refreshAfterRender(clearTargets = false) {
    if (clearTargets) this.dndObserver.clearTargets();
    this.dndObserver.updateDroppableClientRects();
    if (this.activeDrag) this.dndObserver.detectCollisions();
  }

  private scheduleColumnRefresh(columnId: ColumnId) {
    const layout = this.layoutById.get(columnId)!;
    if (layout.frameId) return;

    layout.frameId = requestAnimationFrame(() => {
      layout.frameId = 0;
      this.renderColumn(columnId);
      if (this.activeDrag) this.refreshAfterRender();
    });
  }

  private createPositioningTransitionHandlers(listElement: HTMLElement) {
    const positioningFrames = new Map<Element, number>();

    const transitionStartHandler = (event: TransitionEvent) => {
      const target = event.target as HTMLElement;
      if (event.propertyName !== 'transform' || target.parentElement !== listElement) return;

      const pendingFrame = positioningFrames.get(target);
      if (pendingFrame !== undefined) cancelAnimationFrame(pendingFrame);
      positioningFrames.delete(target);
      target.classList.add('kanban-card-positioning');
    };

    const transitionEndHandler = (event: TransitionEvent) => {
      const target = event.target as HTMLElement;
      if (event.propertyName !== 'transform' || target.parentElement !== listElement) return;

      const pendingFrame = requestAnimationFrame(() => {
        positioningFrames.delete(target);
        target.classList.remove('kanban-card-positioning');
      });
      positioningFrames.set(target, pendingFrame);
    };

    return { transitionStartHandler, transitionEndHandler, positioningFrames };
  }

  private createColumnLayout(columnId: ColumnId): ColumnLayout {
    const columnRoot = this.board.querySelector(`[data-column-id="${columnId}"]`) as HTMLElement;
    const scrollElement = columnRoot.querySelector('[data-column-scroll]') as HTMLElement;
    const listElement = columnRoot.querySelector('[data-column-list]') as HTMLElement;
    const countElement = this.board.querySelector(
      `[data-column-count="${columnId}"]`,
    ) as HTMLElement;

    const scrollHandler = () => {
      const layout = this.layoutById.get(columnId);
      if (!layout) return;
      layout.scrollTop = scrollElement.scrollTop;
      this.scheduleColumnRefresh(columnId);
    };
    const { transitionStartHandler, transitionEndHandler, positioningFrames } =
      this.createPositioningTransitionHandlers(listElement);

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
      cardCount: this.columnById.get(columnId)!.cards.length,
      viewportWidth: scrollElement.clientWidth || COLUMN_WIDTH,
      viewportHeight: scrollElement.clientHeight || COLUMN_HEIGHT,
      clientRect: null,
      firstVisibleIndex: 0,
      lastVisibleIndex: -1,
      renderStart: 0,
      renderEnd: -1,
      frameId: 0,
      scrollHandler,
      transitionStartHandler,
      transitionEndHandler,
      positioningFrames,
      layoutFrames: new Map<Element, number>(),
      enteringFrames: new Map<Element, number>(),
      exitTimers: new Map<Element, number>(),
      exitingShells: new Map<string, HTMLElement>(),
      previousY: new Map<string, number>(),
    } satisfies ColumnLayout;

    layout.containerDroppable = new Droppable(scrollElement, {
      accept: DND_GROUPS,
      data: { type: 'column', columnId } satisfies KanbanDroppableData,
      computeClientRect: () => this.getColumnClientRect(layout),
    });

    scrollElement.addEventListener('scroll', scrollHandler, { passive: true });
    listElement.addEventListener('transitionstart', transitionStartHandler);
    listElement.addEventListener('transitionend', transitionEndHandler);
    listElement.addEventListener('transitioncancel', transitionEndHandler);
    return layout;
  }

  private renderBoard() {
    this.board.style.setProperty('--column-width', `${COLUMN_WIDTH}px`);
    this.board.style.setProperty('--column-height', `${COLUMN_HEIGHT}px`);
    this.autoScrollTargetList.length = 0;

    for (const columnId of COLUMN_IDS) {
      const layout = this.createColumnLayout(columnId);
      this.layoutById.set(columnId, layout);
      this.dndObserver.addDroppables([layout.containerDroppable]);
      this.autoScrollTargetList.push({
        element: layout.scrollElement,
        axis: 'y',
        priority: 2,
        scrollPadding: { top: Infinity, bottom: Infinity },
      });
    }

    for (const columnId of COLUMN_IDS) this.renderColumn(columnId);

    this.autoScrollTargetList.push({
      element: window,
      axis: 'y',
      priority: 0,
      padding: { top: Infinity, bottom: Infinity },
    });
  }

  private isInteractiveTarget(target: EventTarget | null): boolean {
    const element = target instanceof Element ? target : null;
    return !!element?.closest(
      'button,a,input,textarea,select,[contenteditable]:not([contenteditable="false"])',
    );
  }

  private onBoardClick = (event: MouseEvent) => {
    const target = event.target instanceof Element ? event.target : null;
    const addButton = target?.closest('[data-add-card]') as HTMLButtonElement | null;
    const columnId = addButton?.dataset.addCard as ColumnId | undefined;
    if (addButton && columnId && this.board.contains(addButton) && this.columnById.has(columnId)) {
      this.addCard(columnId);
      return;
    }

    const removeButton = target?.closest('[data-remove-card]') as HTMLButtonElement | null;
    const cardId = removeButton?.dataset.removeCard;
    if (removeButton && cardId && this.board.contains(removeButton)) {
      this.removeCard(cardId);
    }
  };

  private getStartShell(target: EventTarget | null): HTMLElement | null {
    const element = target instanceof Element ? target : null;
    const shell = element?.closest('[data-sg-key]') as HTMLElement | null;
    return shell && this.board.contains(shell) ? shell : null;
  }

  private createPreview(shell: HTMLElement, sourceRect: DOMRect): HTMLElement {
    const preview = shell.cloneNode(true) as HTMLElement;
    const boardStyle = getComputedStyle(this.board);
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

  private durationToMilliseconds(value: string): number | null {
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

  private getPreviewExitTimeout(preview: HTMLElement) {
    const duration = this.durationToMilliseconds(
      getComputedStyle(preview).getPropertyValue('--kanban-layout-duration'),
    );
    return (duration ?? PREVIEW_EXIT_FALLBACK_TIMEOUT) + PREVIEW_EXIT_TIMEOUT_PADDING;
  }

  private getTargetRect(cardId: string, fallbackRect: DOMRect): DOMRect {
    const location = this.cardLocation.get(cardId);
    if (!location) return fallbackRect;

    const layout = this.layoutById.get(location.columnId)!;
    const droppable = layout.itemDroppables.get(cardId);
    const rect =
      droppable?.getClientRect() ?? this.getCardClientRect(location.columnId, location.index);
    return new DOMRect(rect.x, rect.y, rect.width, rect.height);
  }

  private animatePreviewToRect(preview: HTMLElement, targetRect: DOMRect, onDone: () => void) {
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
    const timeoutId = window.setTimeout(cleanup, this.getPreviewExitTimeout(preview));

    preview.addEventListener('transitionend', onTransitionEnd);
    preview.addEventListener('transitioncancel', onTransitionEnd);
    preview.classList.add('is-exiting');
    void preview.offsetHeight;
    if (hasMovement) {
      preview.style.transform = `translate(${dx}px, ${dy}px) ${currentTransform}`;
    }
    return cleanup;
  }

  private restoreOriginalLocation(drag: DragState) {
    const current = this.cardLocation.get(drag.cardId);
    if (!current) return;

    this.moveCard(drag.cardId, drag.originalLocation.columnId, drag.originalLocation.index, false);
  }

  private finishDrag(cancelled: boolean) {
    const drag = this.activeDrag;
    if (!drag) return;

    this.activeDrag = null;
    this.hasPingPongSlot = false;

    if (cancelled) this.restoreOriginalLocation(drag);
    this.enteringCardIds.delete(drag.cardId);
    this.exitingCardIds.delete(drag.cardId);

    for (const columnId of COLUMN_IDS) this.renderColumn(columnId);
    this.dndObserver.updateDroppableClientRects();

    const targetRect = cancelled
      ? drag.originalRect
      : this.getTargetRect(drag.cardId, drag.originalRect);
    const cleanup = this.animatePreviewToRect(drag.preview, targetRect, () => {
      this.exitingPreviews.delete(drag.preview);
      drag.preview.remove();
    });
    this.exitingPreviews.set(drag.preview, cleanup);
  }

  private moveCard(cardId: string, toColumnId: ColumnId, toIndex: number, updateGuard: boolean) {
    const from = this.cardLocation.get(cardId);
    if (!from) return false;

    const fromColumnId = from.columnId;
    const fromIndex = from.index;
    const fromColumn = this.columnById.get(fromColumnId)!;
    const toColumn = this.columnById.get(toColumnId)!;
    const fromCards = fromColumn.cards;
    const toCards = toColumn.cards;
    const maxIndex = toCards.length;
    const nextIndex = Math.max(0, Math.min(toIndex, maxIndex));

    if (fromColumnId === toColumnId && fromIndex === nextIndex) return false;
    if (updateGuard) {
      this.pingPongSlot.columnId = fromColumnId;
      this.pingPongSlot.index = fromIndex;
      this.hasPingPongSlot = true;
    }

    const fromPreviousY = this.captureColumnY(fromColumnId);
    const toPreviousY =
      fromColumnId === toColumnId ? fromPreviousY : this.captureColumnY(toColumnId);
    const card = fromCards[fromIndex];
    fromCards.splice(fromIndex, 1);
    if (fromColumnId !== toColumnId) {
      this.enteringCardIds.add(cardId);
      this.exitingCardIds.add(cardId);
    }
    toCards.splice(nextIndex, 0, card);

    if (fromColumnId === toColumnId) {
      this.updateLocationRange(
        fromColumn,
        Math.min(fromIndex, nextIndex),
        Math.max(fromIndex, nextIndex) + 1,
      );
    } else {
      this.updateLocationRange(fromColumn, fromIndex);
      this.updateLocationRange(toColumn, nextIndex);
    }

    this.renderColumn(fromColumnId, fromPreviousY);
    if (fromColumnId !== toColumnId) this.renderColumn(toColumnId, toPreviousY);
    this.refreshAfterRender(fromColumnId !== toColumnId);
    return true;
  }

  private collisionTarget(collisions: readonly AdvancedCollisionData[]) {
    let closestColumn: ColumnId | null = null;
    let closestCardId: string | null = null;
    let closestCardScore = 0;
    let activeCardHasTopScore = false;
    const activeCardId = this.activeDrag?.cardId;
    if (!activeCardId) return null;

    for (let i = 0; i < collisions.length; i++) {
      const collision = collisions[i]!;
      const droppable = this.dndObserver.droppables.get(collision.droppableId);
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
      const location = this.cardLocation.get(closestCardId);
      if (location) {
        COLLISION_TARGET.columnId = location.columnId;
        COLLISION_TARGET.index = location.index;
        return COLLISION_TARGET;
      }
    }

    if (!closestColumn) return null;
    const cards = this.columnById.get(closestColumn)!.cards;
    COLLISION_TARGET.columnId = closestColumn;
    COLLISION_TARGET.index = cards.length;
    return COLLISION_TARGET;
  }

  private onResize = () => {
    if (this.resizeFrameId) return;
    this.resizeFrameId = requestAnimationFrame(() => {
      this.resizeFrameId = 0;
      for (const columnId of COLUMN_IDS) {
        const layout = this.layoutById.get(columnId)!;
        layout.scrollTop = layout.scrollElement.scrollTop;
        layout.viewportWidth = layout.scrollElement.clientWidth || COLUMN_WIDTH;
        layout.viewportHeight = layout.scrollElement.clientHeight || COLUMN_HEIGHT;
        layout.clientRect = layout.scrollElement.getBoundingClientRect();
      }
      for (const columnId of COLUMN_IDS) this.renderColumn(columnId);
      if (this.activeDrag) this.refreshAfterRender();
    });
  };

  private onViewportScroll = () => {
    this.invalidateAllColumnRects();
  };
}

function KanbanBoard() {
  const boardRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<VirtualKanbanController | null>(null);

  const collisionDetector = useCallback(
    (ctx: DndObserver<AdvancedCollisionData>) => new AdvancedCollisionDetector(ctx),
    [],
  );
  const handleCollide = useCallback(
    ({ collisions }: { collisions: readonly AdvancedCollisionData[] }) => {
      controllerRef.current?.onCollide(collisions);
    },
    [],
  );
  const handleObserverStart = useCallback(() => controllerRef.current?.onStart(), []);
  const handleObserverMove = useCallback(() => controllerRef.current?.onMove(), []);

  const dndObserver = useDndObserver<AdvancedCollisionData>({
    collisionDetector,
    onStart: handleObserverStart,
    onMove: handleObserverMove,
    onCollide: handleCollide,
  });
  const clearPendingStart = useCallback(() => controllerRef.current?.clearPendingStart(), []);
  const [pointerSensor, setPointerSensorRef] = usePointerSensor({
    sourceEvents: 'pointer',
    onCancel: clearPendingStart,
    onEnd: clearPendingStart,
  });
  const getDragElements = useCallback<NonNullable<DraggableOptions<PointerSensor>['elements']>>(
    () => controllerRef.current?.elements() ?? null,
    [],
  );
  const startPredicate = useCallback<
    NonNullable<DraggableOptions<PointerSensor>['startPredicate']>
  >((data) => {
    const controller = controllerRef.current;
    return controller ? controller.startPredicate(data) : false;
  }, []);
  const handleDragEnd = useCallback<NonNullable<DraggableOptions<PointerSensor>['onEnd']>>(
    ({ endEvent }) => controllerRef.current?.onEnd(endEvent?.type),
    [],
  );
  const draggable = useDraggable([pointerSensor], {
    elements: getDragElements,
    startPredicate,
    dndGroups: DND_GROUPS,
    frozenStyles: FROZEN_STYLES,
    capturePointer: CAPTURE_POINTER,
    onEnd: handleDragEnd,
    dndObserver,
  });
  const getAutoScrollTargets = useCallback(
    () => controllerRef.current?.autoScrollTargets() ?? [],
    [],
  );
  useDraggableAutoScroll(draggable, { smoothStop: true, targets: getAutoScrollTargets });
  const setBoardRef = useCallback(
    (node: HTMLDivElement | null) => {
      boardRef.current = node;
      setPointerSensorRef(node);
    },
    [setPointerSensorRef],
  );

  useLayoutEffect(() => {
    const board = boardRef.current;
    if (!board || !dndObserver) return;

    const controller = new VirtualKanbanController(board, dndObserver);
    controllerRef.current = controller;
    controller.init();

    return () => {
      controller.destroy();
      if (controllerRef.current === controller) controllerRef.current = null;
    };
  }, [dndObserver]);

  return (
    <main className="kanban-demo" aria-label="Virtualized Kanban board">
      <div ref={setBoardRef} className="kanban-board" data-kanban-board>
        <section
          className="kanban-column"
          data-column-id="todo"
          aria-labelledby="kanban-column-title-todo"
        >
          <header className="kanban-column-header">
            <h2 id="kanban-column-title-todo" className="kanban-column-title">
              Todo
            </h2>
            <span className="kanban-header-actions">
              <span className="kanban-count" data-column-count="todo">
                0
              </span>
              <button
                className="kanban-add-card"
                type="button"
                data-add-card="todo"
                aria-label="Add card to Todo"
              >
                +
              </button>
            </span>
          </header>
          <div className="kanban-scroll" data-column-scroll>
            <div
              className="kanban-list"
              data-column-list
              role="list"
              aria-labelledby="kanban-column-title-todo"
            />
          </div>
        </section>

        <section
          className="kanban-column"
          data-column-id="doing"
          aria-labelledby="kanban-column-title-doing"
        >
          <header className="kanban-column-header">
            <h2 id="kanban-column-title-doing" className="kanban-column-title">
              Doing
            </h2>
            <span className="kanban-header-actions">
              <span className="kanban-count" data-column-count="doing">
                0
              </span>
              <button
                className="kanban-add-card"
                type="button"
                data-add-card="doing"
                aria-label="Add card to Doing"
              >
                +
              </button>
            </span>
          </header>
          <div className="kanban-scroll" data-column-scroll>
            <div
              className="kanban-list"
              data-column-list
              role="list"
              aria-labelledby="kanban-column-title-doing"
            />
          </div>
        </section>

        <section
          className="kanban-column"
          data-column-id="done"
          aria-labelledby="kanban-column-title-done"
        >
          <header className="kanban-column-header">
            <h2 id="kanban-column-title-done" className="kanban-column-title">
              Done
            </h2>
            <span className="kanban-header-actions">
              <span className="kanban-count" data-column-count="done">
                0
              </span>
              <button
                className="kanban-add-card"
                type="button"
                data-add-card="done"
                aria-label="Add card to Done"
              >
                +
              </button>
            </span>
          </header>
          <div className="kanban-scroll" data-column-scroll>
            <div
              className="kanban-list"
              data-column-list
              role="list"
              aria-labelledby="kanban-column-title-done"
            />
          </div>
        </section>
      </div>
    </main>
  );
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Failed to find the root element');
}

const root = createRoot(rootElement);
root.render(
  <StrictMode>
    <KanbanBoard />
  </StrictMode>,
);
