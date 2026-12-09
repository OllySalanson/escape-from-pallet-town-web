import { PACK_TURN_KEY } from '../input/keyBindings';
import { playRefusal } from './menuMotion';
import {
  canSeat,
  parsePieceRef,
  pieceAt,
  pieceRefKey,
  placementOf,
  canRotate,
  seatPiece,
  shapeOf,
  turnPiece,
  type GridArrangement,
  type GridPacking,
  type GridPieceRef,
} from '../items';

/**
 * Picking a piece up, carrying it and putting it down - for a pointer and for
 * the arrow keys alike.
 *
 * The rules of *where* a piece may go are `items/gridArrange.ts` and are asked
 * here rather than restated; what this owns is the other half, which is a
 * cursor: what is being carried, where it is hovering, and whether the square
 * under it would take it. Both are needed because the answer the player wants -
 * "will this go here" - has to be on screen before they let go, and a refusal
 * they only meet afterwards is the class of thing this whole change exists to
 * stop.
 *
 * Everything is operable with no mouse. A block is a button, so the cursor
 * reaches it the way it reaches every other control; ENTER takes it and puts it
 * down, the arrow keys carry it a square at a time, R turns it and ESC puts it
 * back. The pointer does the same thing by dragging, and the wheel turns a piece
 * while it is carried, a notch a quarter turn, as R does, and a drag and a click are
 * the same gesture with a threshold between them, so click-carry-click works as
 * well as press-drag-release.
 */

/** What the player is carrying, and where over the container they are holding it. */
export interface HeldPiece {
  readonly ref: GridPieceRef;
  readonly x: number;
  readonly y: number;
  readonly rotated: boolean;
  /** Which container it came out of, so two grids on one screen never mix. */
  readonly owner: string;
}

/** What a key means while a container is being arranged. */
export type ArrangeIntent =
  | { readonly kind: 'move'; readonly dx: number; readonly dy: number }
  | { readonly kind: 'turn' }
  | { readonly kind: 'drop' }
  | { readonly kind: 'cancel' }
  | { readonly kind: 'remove' };

const STEPS: Readonly<Record<string, { readonly dx: number; readonly dy: number }>> = {
  ArrowLeft: { dx: -1, dy: 0 },
  ArrowRight: { dx: 1, dy: 0 },
  ArrowUp: { dx: 0, dy: -1 },
  ArrowDown: { dx: 0, dy: 1 },
};

/**
 * What one key press means.
 *
 * R turns a piece whether it is being carried or merely pointed at, because
 * turning something where it stands is the commonest single move there is and
 * making it a two-step gesture would be the screen charging for its own
 * cleverness. A key with a modifier belongs to the browser and is never read.
 */
export function arrangeIntentFor(
  event: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey'>,
  holding: boolean,
): ArrangeIntent | null {
  if (event.ctrlKey || event.metaKey || event.altKey) {
    return null;
  }
  if (event.key.toLowerCase() === PACK_TURN_KEY.toLowerCase()) {
    return { kind: 'turn' };
  }
  if (!holding) {
    // The keyboard's twin of a right-click, on the piece the cursor is on.
    return event.key === 'Delete' || event.key === 'Backspace' ? { kind: 'remove' } : null;
  }
  const step = STEPS[event.key];
  if (step) {
    return { kind: 'move', ...step };
  }
  if (event.key === 'Enter' || event.key === ' ') {
    return { kind: 'drop' };
  }
  if (event.key === 'Escape') {
    return { kind: 'cancel' };
  }
  return null;
}

/** What the screen has to do for the player to see the answer. */
export interface GridArrangingHost {
  /** The container as it stands. Asked again every time, never cached. */
  packing(name: string): GridPacking | null;
  /** Take this arrangement and draw the container again. */
  commit(name: string, arrangement: GridArrangement): void;
  /** Draw the container again with nothing changed: the ghost has moved. */
  redraw(): void;
  /** A sound for a deed that landed, and one for a deed that did not. */
  sound(name: 'take' | 'place' | 'refused'): void;
  /**
   * Takes one of a piece out of the container and back to the vault: a
   * right-click on it, or Delete or Backspace with the cursor on it (the
   * captain, 2026-10-29: "just be a quick way of removing things"). Answers
   * whether that container takes things out this way at all; a screen without
   * it - the raid's own pack, where taking out is dropping loot - leaves the
   * gesture to the browser.
   */
  remove?(name: string, ref: GridPieceRef): boolean;
  /**
   * A piece carried out of one container and let go over another: YOUR
   * THINGS's stash and the raid pack (`scenes/ThingsScene.ts`), where moving a
   * thing across packs it or puts it back. `x` and `y` are the square its
   * top-left would stand on. Answers whether the move was taken; a screen
   * without it keeps every piece in the container it came from.
   */
  transfer?(from: string, to: string, ref: GridPieceRef, x: number, y: number, rotated: boolean): boolean;
  /**
   * THE CHEST's rule for a mouse (the captain, 28 Nov 2026): hovering is the
   * look and press, drag, release is the only move. A mouse press neither takes
   * the cursor nor picks anything up, a mouse click or right-click does
   * nothing, and a drag let go anywhere - over a square nothing fits on, or
   * off every container - is finished, the piece back where it was, so nothing
   * is ever left carried. Touch and the keyboard keep their own gestures.
   */
  readonly mouseDragOnly?: boolean;
}

/** Whether a pointer or click event came from a mouse, rather than touch, a pen or a key. */
export function fromMouse(event: Event): boolean {
  return (event as PointerEvent).pointerType === 'mouse';
}

/** How far a pointer must travel before a press counts as a drag. */
const DRAG_SLOP_PX = 4;

export class GridArranging {
  private readonly host: GridArrangingHost;
  private heldPiece: HeldPiece | undefined;
  /** Which square of the piece the pointer took hold of, so it does not jump. */
  private grabX = 0;
  private grabY = 0;
  private pressedAt: { readonly x: number; readonly y: number } | undefined;
  /**
   * The square the press landed on, and its container, so a drag takes the
   * piece that was under it - even when its first move is already over another.
   */
  private pressedCell: { readonly grid: HTMLElement; readonly x: number; readonly y: number } | undefined;
  private dragging = false;
  /** Set when a drag put a piece down, so the click that follows is not a second deed. */
  private swallowClick = false;
  /** The other container the carried piece is over, and the square it would stand on there. */
  private foreign: { readonly grid: HTMLElement; readonly x: number; readonly y: number } | undefined;
  /** The press under way is a mouse's, on a screen where a mouse only drags. */
  private mousePress = false;
  /** Screens whose release anywhere has been wired, so a re-render wires none twice. */
  private readonly wiredRoots = new WeakSet<object>();
  /** Screens whose wheel has been wired, so a re-render wires none twice. */
  private readonly wheelRoots = new WeakSet<object>();
  /** The containers this has wired, the only ones a pointer can carry a piece over. */
  private readonly wiredGrids = new WeakSet<object>();
  /** Each container as last drawn, by name: where a refused piece's ghost is shaken. */
  private readonly gridsByName = new Map<string, HTMLElement>();

  public constructor(host: GridArrangingHost) {
    this.host = host;
  }

  public get held(): HeldPiece | undefined {
    return this.heldPiece;
  }

  /** Nothing is being carried: called when a screen changes out from under one. */
  public release(): void {
    this.overForeign(undefined);
    this.heldPiece = undefined;
    this.pressedAt = undefined;
    this.dragging = false;
  }

  /** What the container should draw as the ghost, if this is the one being used. */
  public ghostFor(name: string): {
    readonly key: string;
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
    readonly valid: boolean;
  } | undefined {
    const held = this.heldPiece;
    if (!held || held.owner !== name) {
      return undefined;
    }
    const packing = this.host.packing(name);
    const shape = packing ? shapeOf(packing, held.ref, held.rotated) : null;
    if (!packing || !shape) {
      return undefined;
    }
    return {
      key: pieceRefKey(held.ref),
      x: held.x,
      y: held.y,
      width: shape.width,
      height: shape.height,
      valid: canSeat(packing, held.ref, held.x, held.y, held.rotated),
    };
  }

  /** Wires every arrangeable container in a freshly rendered screen. */
  public attach(root: ParentNode): void {
    if (!this.wheelRoots.has(root)) {
      // On the screen rather than each container: a carried piece is often
      // over the gap between two, and the wheel must turn it there too.
      this.wheelRoots.add(root);
      root.addEventListener('wheel', (event) => this.onWheel(event as WheelEvent), { passive: false });
    }
    if (this.host.mouseDragOnly && !this.wiredRoots.has(root)) {
      // A drag let go off every container lands on nothing: it is finished
      // there too. The containers' own `pointerup` runs first and clears it.
      this.wiredRoots.add(root);
      root.addEventListener('pointerup', (event) => this.onReleasedElsewhere(event as PointerEvent));
    }
    root.querySelectorAll<HTMLElement>('[data-grid]').forEach((grid) => {
      this.wiredGrids.add(grid);
      this.gridsByName.set(gridName(grid), grid);
      grid.addEventListener('pointerdown', (event) => this.onPointerDown(grid, event));
      grid.addEventListener('pointermove', (event) => this.onPointerMove(this.gridUnder(event) ?? grid, event));
      grid.addEventListener('pointerup', () => this.onPointerUp());
      grid.addEventListener('click', (event) => this.onClick(grid, event));
      grid.addEventListener('contextmenu', (event) => this.onContextMenu(grid, event));
    });
  }

  /** @returns Whether the key was this controller's to read. */
  public handleKey(event: KeyboardEvent, focused: Element | null): boolean {
    const held = this.heldPiece;
    const intent = arrangeIntentFor(event, held !== undefined);
    if (!intent) {
      return false;
    }
    if (intent.kind === 'turn' && !held) {
      return this.turnFocused(focused);
    }
    if (intent.kind === 'remove') {
      const button = focused instanceof HTMLElement ? focused.closest<HTMLElement>('[data-grid-piece]') : null;
      const ref = parsePieceRef(button?.dataset.gridPiece);
      const owner = button?.dataset.gridOwner;
      return ref && owner ? this.host.remove?.(owner, ref) === true : false;
    }
    if (!held) {
      return false;
    }
    if (intent.kind === 'cancel') {
      this.heldPiece = undefined;
      this.host.sound('refused');
      this.host.redraw();
      return true;
    }
    if (intent.kind === 'move') {
      this.moveTo(held.x + intent.dx, held.y + intent.dy);
      return true;
    }
    if (intent.kind === 'turn') {
      this.heldPiece = { ...held, rotated: !held.rotated };
      this.host.redraw();
      return true;
    }
    this.putDown();
    return true;
  }

  /**
   * The wheel turns the piece in hand, one notch a quarter turn, exactly as R
   * does; with nothing carried it is the page's to scroll, as it always was.
   */
  private onWheel(event: WheelEvent): void {
    const held = this.heldPiece;
    if (!held) {
      return;
    }
    event.preventDefault();
    if (event.deltaY === 0) {
      return;
    }
    this.heldPiece = { ...held, rotated: !held.rotated };
    this.host.redraw();
  }

  /** Turning a piece the cursor is merely resting on, with nothing carried. */
  private turnFocused(focused: Element | null): boolean {
    const button = focused instanceof HTMLElement ? focused.closest<HTMLElement>('[data-grid-piece]') : null;
    const ref = parsePieceRef(button?.dataset.gridPiece);
    const owner = button?.dataset.gridOwner;
    if (!ref || !owner) {
      return false;
    }
    const packing = this.host.packing(owner);
    if (!packing) {
      return false;
    }
    // A piece as wide as it is tall is the same either way round: it shakes
    // where it stands, as any refusal does, and is never told "no room".
    const placement = placementOf(packing, ref);
    if (placement && !canRotate(placement)) {
      this.host.sound('refused');
      playRefusal(button);
      return true;
    }
    const turned = turnPiece(packing, ref);
    if (!turned) {
      this.host.sound('refused');
      playRefusal(button);
      return true;
    }
    this.host.sound('place');
    this.host.commit(owner, turned.arrangement);
    return true;
  }

  /**
   * A right-click takes the piece under the pointer out, and the browser's own
   * menu is kept off the container where it does, and on every container a
   * mouse only drags, where a right-click is nothing at all; carrying a piece,
   * it puts the piece back first, as ESC does, so nothing is half-done.
   */
  private onContextMenu(grid: HTMLElement, event: MouseEvent): void {
    if (!this.host.remove && !this.host.mouseDragOnly) {
      return;
    }
    event.preventDefault();
    if (this.host.mouseDragOnly) {
      return;
    }
    if (this.heldPiece) {
      this.release();
      this.host.redraw();
      return;
    }
    const name = gridName(grid);
    const button = (event.target as HTMLElement | null)?.closest<HTMLElement>('[data-grid-piece]');
    let ref = parsePieceRef(button?.dataset.gridPiece);
    if (!ref) {
      const cell = cellAt(grid, event.clientX, event.clientY);
      const packing = cell ? this.host.packing(name) : null;
      ref = cell && packing ? pieceAt(packing, cell.x, cell.y) : null;
    }
    if (ref) {
      this.host.remove?.(name, ref);
    }
  }

  private onPointerDown(grid: HTMLElement, event: PointerEvent): void {
    if (event.button !== 0) {
      return;
    }
    // A block's icon is an `<img>`, and pressing on one starts the browser's own
    // image drag, which swallows every mouse event until it ends - the piece
    // was picked up and then never heard of again. Preventing the default stops
    // that; the focus it would also have moved is taken by hand, because the
    // cursor has to end up on the block the player is holding.
    event.preventDefault();
    // A click owed to the drag before is never owed past the next press: when
    // the drop redrew the grid the browser sent no click at all, and the flag
    // ate the player's next real one instead (the menu audit's B1).
    this.swallowClick = false;
    this.mousePress = this.host.mouseDragOnly === true && fromMouse(event);
    if (!this.mousePress) {
      (event.target as HTMLElement | null)?.closest<HTMLElement>('[data-grid-piece]')?.focus();
    }
    this.pressedAt = { x: event.clientX, y: event.clientY };
    this.dragging = false;
    const held = this.heldPiece;
    if (held) {
      return;
    }
    const cell = cellAt(grid, event.clientX, event.clientY);
    if (!cell) {
      return;
    }
    // The take waits for the pointer to move: a press that does not is a click,
    // and a click is the keyboard's gesture too, so both go through `onClick`.
    this.pressedCell = { grid, x: cell.x, y: cell.y };
  }

  /**
   * The container a pointer is over, which for a finger is not the one its
   * moves are sent to: the browser holds a touch to the square it pressed
   * (implicit pointer capture), so every move of a drag from the chest to the
   * pack came to the chest, read there as its edge square, and the pack never
   * lit nor took the thing (the phone hunt, 7 Dec 2026). A mouse is held by
   * nothing, so for it this is the container the move came to anyway.
   */
  private gridUnder(event: PointerEvent): HTMLElement | undefined {
    const over = (event.target as Node | null)?.ownerDocument
      ?.elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLElement>('[data-grid]');
    return over && this.wiredGrids.has(over) ? over : undefined;
  }

  private onPointerMove(grid: HTMLElement, event: PointerEvent): void {
    const start = this.pressedAt;
    if (start && !this.dragging) {
      const far =
        Math.abs(event.clientX - start.x) > DRAG_SLOP_PX ||
        Math.abs(event.clientY - start.y) > DRAG_SLOP_PX;
      if (!far) {
        return;
      }
      this.dragging = true;
      const pressed = this.pressedCell;
      if (!this.heldPiece && pressed) {
        this.take(pressed.grid, pressed.x, pressed.y, pressed.grid);
      }
    }
    const held = this.heldPiece;
    if (!held) {
      return;
    }
    const cell = cellAt(grid, event.clientX, event.clientY);
    if (!cell) {
      return;
    }
    if (held.owner !== gridName(grid)) {
      this.overForeign(grid, cell.x - this.grabX, cell.y - this.grabY);
      return;
    }
    this.overForeign(undefined);
    this.hoverTo(grid, cell.x - this.grabX, cell.y - this.grabY);
  }

  /** Marks the other container a carried piece is over as where it would go, or none. */
  private overForeign(grid: HTMLElement | undefined, x = 0, y = 0): void {
    if (!this.host.transfer) {
      return;
    }
    if (this.foreign && this.foreign.grid !== grid) {
      this.foreign.grid.classList.remove('is-drop-target');
    }
    this.foreign = grid ? { grid, x: Math.max(0, x), y: Math.max(0, y) } : undefined;
    grid?.classList.add('is-drop-target');
  }

  /** Lets the carried piece go over the other container: the screen decides what that means. */
  private transferTo(grid: HTMLElement, x: number, y: number): boolean {
    const held = this.heldPiece;
    if (!held || !this.host.transfer) {
      return false;
    }
    this.overForeign(undefined);
    this.heldPiece = undefined;
    const taken = this.host.transfer(held.owner, gridName(grid), held.ref, Math.max(0, x), Math.max(0, y), held.rotated);
    if (!taken) {
      this.host.redraw();
    }
    return true;
  }

  private onPointerUp(): void {
    const dragged = this.dragging;
    const mouse = this.mousePress;
    this.pressedAt = undefined;
    this.pressedCell = undefined;
    this.dragging = false;
    this.mousePress = false;
    if (dragged && this.heldPiece) {
      // A mouse's click is nothing on a drag-only screen, so there is none to swallow.
      this.swallowClick = !mouse;
      const foreign = this.foreign;
      if (foreign && this.transferTo(foreign.grid, foreign.x, foreign.y)) {
        return;
      }
      this.putDown();
      if (mouse && this.heldPiece) {
        // Nothing fits there: the drag is over all the same, the piece back where it was.
        this.release();
        this.host.redraw();
      }
    }
  }

  /** A mouse drag let go outside every container: put back, never left carried. */
  private onReleasedElsewhere(event: PointerEvent): void {
    if (!this.mousePress && !(this.dragging && fromMouse(event))) {
      return;
    }
    const carried = this.dragging && this.heldPiece !== undefined;
    this.release();
    this.mousePress = false;
    this.pressedCell = undefined;
    if (carried) {
      this.host.sound('refused');
      this.host.redraw();
    }
  }

  private onClick(grid: HTMLElement, event: MouseEvent): void {
    if (this.swallowClick) {
      this.swallowClick = false;
      return;
    }
    if (this.host.mouseDragOnly && fromMouse(event)) {
      return;
    }
    const name = gridName(grid);
    const held = this.heldPiece;
    if (held) {
      if (held.owner !== name) {
        // Click, carry, click on the other container: the same move as a drag.
        const cell = cellAt(grid, event.clientX, event.clientY);
        if (cell) {
          this.transferTo(grid, cell.x, cell.y);
        }
        return;
      }
      // A tap says where: a finger has no hover to have brought the ghost under
      // it first, so a tap on another square put the piece down where it had
      // been picked up (the phone hunt, 9 Dec 2026). The square of the piece it
      // was held by lands on the square tapped, as a drag's does. ENTER's click
      // (`detail` 0) puts it down where the arrows carried it.
      const cell = event.detail === 0 ? null : cellAt(grid, event.clientX, event.clientY);
      const packing = cell ? this.host.packing(name) : null;
      const shape = packing ? shapeOf(packing, held.ref, held.rotated) : null;
      if (cell && shape) {
        this.hoverTo(grid, cell.x - Math.min(this.grabX, shape.width - 1), cell.y - Math.min(this.grabY, shape.height - 1));
      }
      this.putDown();
      return;
    }
    // `detail` is zero when the key that activated the button did it, so the
    // piece is the one the cursor was on rather than one under a pointer.
    const button =
      event.detail === 0
        ? (event.target as HTMLElement | null)?.closest<HTMLElement>('[data-grid-piece]')
        : null;
    if (button) {
      const ref = parsePieceRef(button.dataset.gridPiece);
      const packing = ref ? this.host.packing(name) : null;
      const placement = ref && packing ? placementOf(packing, ref) : null;
      if (ref && placement) {
        this.takeRef(name, ref, placement.x, placement.y, placement.rotated, 0, 0);
      }
      return;
    }
    const cell = cellAt(grid, event.clientX, event.clientY);
    if (cell) {
      this.take(grid, cell.x, cell.y);
    }
  }

  private take(grid: HTMLElement, x: number, y: number, live?: HTMLElement): void {
    const name = gridName(grid);
    const packing = this.host.packing(name);
    if (!packing) {
      return;
    }
    const ref = pieceAt(packing, x, y);
    const placement = ref ? placementOf(packing, ref) : null;
    if (!ref || !placement) {
      return;
    }
    this.takeRef(name, ref, placement.x, placement.y, placement.rotated, x - placement.x, y - placement.y, live);
  }

  private takeRef(
    owner: string,
    ref: GridPieceRef,
    x: number,
    y: number,
    rotated: boolean,
    grabX: number,
    grabY: number,
    live?: HTMLElement,
  ): void {
    this.heldPiece = { ref, x, y, rotated, owner };
    this.grabX = grabX;
    this.grabY = grabY;
    this.host.sound('take');
    // A take that begins a drag may not rebuild the screen: the markup it would
    // replace is the element holding the pointer capture, so the rest of the
    // drag would arrive nowhere and the piece would be put down where it was
    // first grabbed. The ghost is therefore drawn into the live grid instead,
    // and the screen is rebuilt when the piece lands.
    if (live) {
      this.drawLiveGhost(live);
      return;
    }
    this.host.redraw();
  }

  /** Puts the carried piece's shadow into a grid that is already on screen. */
  private drawLiveGhost(grid: HTMLElement): void {
    const held = this.heldPiece;
    const packing = held ? this.host.packing(held.owner) : null;
    const shape = held && packing ? shapeOf(packing, held.ref, held.rotated) : null;
    const layer = grid.querySelector<HTMLElement>('.px-grid-blocks, .raid-grid-blocks');
    if (!held || !packing || !shape || !layer) {
      this.host.redraw();
      return;
    }
    const pixel = grid.classList.contains('px-grid');
    grid
      .querySelector(`[data-grid-piece="${cssEscape(pieceRefKey(held.ref))}"]`)
      ?.classList.add('is-carried');
    const ghost = grid.ownerDocument.createElement('span');
    ghost.className = pixel ? 'px-grid-ghost' : 'raid-grid-ghost';
    ghost.setAttribute('aria-hidden', 'true');
    ghost.style.gridColumn = `${held.x + 1}/span ${shape.width}`;
    ghost.style.gridRow = `${held.y + 1}/span ${shape.height}`;
    layer.append(ghost);
  }

  /** Moves the carried piece by a whole square, keeping it over the container. */
  private moveTo(x: number, y: number): void {
    const held = this.heldPiece;
    const packing = held ? this.host.packing(held.owner) : null;
    const shape = held && packing ? shapeOf(packing, held.ref, held.rotated) : null;
    if (!held || !packing || !shape) {
      return;
    }
    const clampedX = clamp(x, 0, packing.size.width - shape.width);
    const clampedY = clamp(y, 0, packing.size.height - shape.height);
    if (clampedX === held.x && clampedY === held.y) {
      return;
    }
    this.heldPiece = { ...held, x: clampedX, y: clampedY };
    this.host.redraw();
  }

  /** The same, from a pointer: the ghost follows without a screen rebuild. */
  private hoverTo(grid: HTMLElement, x: number, y: number): void {
    const held = this.heldPiece;
    const packing = held ? this.host.packing(held.owner) : null;
    const shape = held && packing ? shapeOf(packing, held.ref, held.rotated) : null;
    if (!held || !packing || !shape) {
      return;
    }
    const clampedX = clamp(x, 0, packing.size.width - shape.width);
    const clampedY = clamp(y, 0, packing.size.height - shape.height);
    if (clampedX === held.x && clampedY === held.y) {
      return;
    }
    this.heldPiece = { ...held, x: clampedX, y: clampedY };
    // A pointer move is a frame's worth of work, not a screen's: rebuilding the
    // markup under a held pointer would drop the drag and cost a re-layout of
    // the whole lobby for a square of movement.
    const ghost = grid.querySelector<HTMLElement>('.px-grid-ghost, .raid-grid-ghost');
    if (!ghost) {
      this.host.redraw();
      return;
    }
    ghost.style.gridColumn = `${clampedX + 1}/span ${shape.width}`;
    ghost.style.gridRow = `${clampedY + 1}/span ${shape.height}`;
    ghost.classList.toggle('is-bad', !canSeat(packing, held.ref, clampedX, clampedY, held.rotated));
  }

  private putDown(): void {
    const held = this.heldPiece;
    const packing = held ? this.host.packing(held.owner) : null;
    if (!held || !packing) {
      return;
    }
    const arrangement = seatPiece(packing, held.ref, held.x, held.y, held.rotated);
    if (!arrangement) {
      // The ghost is already red where it stands: it shakes, and stays in hand.
      this.host.sound('refused');
      playRefusal(this.gridsByName.get(held.owner)?.querySelector<HTMLElement>('.px-grid-ghost, .raid-grid-ghost'));
      return;
    }
    const was = placementOf(packing, held.ref);
    const moved = !was || was.x !== held.x || was.y !== held.y || was.rotated !== held.rotated;
    this.heldPiece = undefined;
    this.host.sound(moved ? 'place' : 'take');
    this.host.commit(held.owner, arrangement);
  }
}

function gridName(grid: HTMLElement): string {
  return grid.dataset.grid ?? '';
}

/** A piece key inside an attribute selector. Written out rather than relying on
 * `CSS.escape`, which the suite's DOM does not have. */
function cssEscape(value: string): string {
  return value.replace(/["\\]/g, '\\$&');
}

function clamp(value: number, low: number, high: number): number {
  return Math.max(low, Math.min(high, value));
}

/**
 * Which square of a container a point in the window is over.
 *
 * Measured off two of the drawn squares rather than computed from the stylesheet
 * so that a gap, a zoom step or a half-pixel of rounding cannot put the answer
 * one column out - the grid is drawn on whole game pixels and the browser is
 * the only thing that knows how big one is right now.
 */
export function cellAt(
  grid: HTMLElement,
  clientX: number,
  clientY: number,
): { readonly x: number; readonly y: number } | null {
  const cols = Number(grid.dataset.gridCols);
  const rows = Number(grid.dataset.gridRows);
  const squares = grid.querySelectorAll<HTMLElement>('.px-grid-cells > i, .raid-grid-cells > i');
  if (!cols || !rows || squares.length < cols * rows) {
    return null;
  }
  const first = squares[0].getBoundingClientRect();
  const pitchX = cols > 1 ? squares[1].getBoundingClientRect().left - first.left : first.width;
  const pitchY = rows > 1 ? squares[cols].getBoundingClientRect().top - first.top : first.height;
  if (pitchX <= 0 || pitchY <= 0) {
    return null;
  }
  return {
    x: clamp(Math.floor((clientX - first.left) / pitchX), 0, cols - 1),
    y: clamp(Math.floor((clientY - first.top) / pitchY), 0, rows - 1),
  };
}

