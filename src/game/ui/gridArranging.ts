import { PACK_TURN_KEY } from '../input/keyBindings';
import { playRefusal } from './menuMotion';
import { ghostClass } from './pixelUi';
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

/**
 * Where a piece carried over another container would land, as that container
 * answers it (`GridArrangingHost.dropAt`): the squares it would stand on there,
 * drawn as the ghost is in its own container - so the gold squares under the
 * pointer carry on from the pack into the chest and back, and the player puts a
 * thing on a square, never into a container (the captain, 12 Dec 2026).
 */
export interface ForeignDrop {
  /** The container the ghost is drawn in, when it is not the one under the pointer. */
  readonly on?: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  /** Whether letting go there is taken: gold if so, red if not. */
  readonly valid: boolean;
  /** What is drawn in the ghost: the thing, and how many the square will hold. */
  readonly body?: string;
  /** Classes the ghost wears to draw its thing as a block of that shape draws it (`is-big`, `is-turned`). */
  readonly className?: string;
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
   * Where the piece would land if let go over that other container with its
   * top-left on `x,y` - asked on every square the pointer crosses, so it must
   * not change anything. Null when the container takes it as a whole rather
   * than on a square (a pack, put on the player's back), which lights the
   * whole container instead. A screen without it lights the whole container.
   */
  dropAt?(from: string, to: string, ref: GridPieceRef, x: number, y: number, rotated: boolean): ForeignDrop | null;
  /** A piece let go on a square of another container that would not take it: the screen may say why. */
  refused?(from: string, to: string, ref: GridPieceRef): void;
  /**
   * The piece in hand is over something that is no container - one of the
   * player's Pokémon, or the ground - or over nothing (null): the screen lights
   * what would take it.
   */
  overElsewhere?(ref: GridPieceRef, over: Element | null): void;
  /**
   * It is let go there. Answers whether the screen took it, and draws the
   * screen again itself if it did; a piece it does not take is put back.
   */
  letGoElsewhere?(ref: GridPieceRef, over: Element): boolean;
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

/** How many squares a second a pane scrolls under a drag held right at its edge. */
const EDGE_SQUARES_PER_SECOND = 6;

/** A piece stood so that it covers a square that was tapped, whichever of its own squares that has to be; null where it goes nowhere over it. */
export function seatCovering(packing: GridPacking, ref: GridPieceRef, cell: { readonly x: number; readonly y: number }): GridArrangement | null {
  const standing = placementOf(packing, ref);
  if (!standing) {
    return null;
  }
  for (let up = 0; up < standing.height; up += 1) {
    for (let left = 0; left < standing.width; left += 1) {
      const at = { x: cell.x - left, y: cell.y - up };
      const moved = at.x >= 0 && at.y >= 0 ? seatPiece(packing, ref, at.x, at.y, standing.rotated) : null;
      if (moved) {
        return moved;
      }
    }
  }
  return null;
}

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
  /**
   * Where a finger really came down, for the click it ends in. The browser moves
   * a tap on to the nearest button a fingertip could have meant, and in a
   * container only the pieces are buttons: with a thing in hand, a tap on the
   * empty square beside a packed one was heard on the packed one, and nothing
   * happened (the new-phone testers' leftovers, 22 Dec 2026).
   */
  private fingerPress: { readonly grid: string; readonly clientX: number; readonly clientY: number } | undefined;
  private dragging = false;
  /** Set when a drag put a piece down, so the click that follows is not a second deed. */
  private swallowClick = false;
  /** The other container the carried piece is over, the square it would stand on there, and the answer drawn. */
  private foreign:
    | { readonly grid: HTMLElement; readonly x: number; readonly y: number; readonly drop: ForeignDrop | null }
    | undefined;
  /** What `overForeign` drew to answer it, taken down when the answer changes. */
  private foreignMarks: { readonly ghost?: HTMLElement; readonly lit?: HTMLElement; readonly away?: HTMLElement } = {};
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
  /** Screens whose pointer moves have been wired for the edge scroll, so a re-render wires none twice. */
  private readonly edgeRoots = new WeakSet<object>();
  /**
   * The pane a drag is held at the edge of, scrolling: where the pointer is,
   * how fast the pane goes (pixels a second, less to scroll up), and where it
   * has got to, kept in fractions so a slow scroll still moves.
   */
  private edge: { readonly pane: HTMLElement; readonly x: number; readonly y: number; readonly speed: number; at: number } | undefined;
  private edgeFrame = 0;
  private edgeLast = 0;
  /** Where the pointer carrying a piece last was, over which container: where a piece turned in hand goes. */
  private pointer: { readonly grid: HTMLElement; readonly x: number; readonly y: number } | undefined;

  public constructor(host: GridArrangingHost) {
    this.host = host;
  }

  public get held(): HeldPiece | undefined {
    return this.heldPiece;
  }

  /**
   * A pointer is down on a container: the piece under it is the one a drag
   * will take, so what it crosses before the take is not what it is about.
   */
  public get pressing(): boolean {
    return this.pressedCell !== undefined;
  }

  /** Nothing is being carried: called when a screen changes out from under one. */
  public release(): void {
    this.stopEdge();
    this.pointer = undefined;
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
    readonly rotated: boolean;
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
      rotated: held.rotated,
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
    if (!this.edgeRoots.has(root)) {
      // On the screen rather than each container, because a drag nearing a
      // pane's foot is as often just past it - over the strip under it - as
      // on its last row, and the pane must scroll there too.
      this.edgeRoots.add(root);
      root.addEventListener('pointermove', (event) => {
        if (this.dragging && this.heldPiece) {
          this.followEdge((event as PointerEvent).clientX, (event as PointerEvent).clientY);
          this.host.overElsewhere?.(this.heldPiece.ref, this.elsewhereUnder(event as PointerEvent));
        }
      });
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
      grid.addEventListener('pointerup', (event) => this.onPointerUp(event));
      // A touch the browser takes back (a scroll, a second finger) is no press any more.
      grid.addEventListener('pointercancel', () => {
        this.pressedAt = undefined;
        this.pressedCell = undefined;
      });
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
      this.overForeign(undefined);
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
      this.turnHeld();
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
    this.turnHeld();
  }

  /**
   * Turns the piece in hand a quarter where it is held: its ghost turns there
   * with the thing drawn in it, kept inside the container's edges as a carried
   * piece always is, and over the other container the ghost there turns too.
   * Drawn into the screen already up, as a move is, rather than by rebuilding
   * it: a rebuild took down the ghost over the other container and stood the
   * piece back over its home, and under a finger it would drop the drag.
   */
  private turnHeld(): void {
    const held = this.heldPiece;
    if (!held) {
      return;
    }
    const rotated = !held.rotated;
    const packing = this.host.packing(held.owner);
    const shape = packing ? shapeOf(packing, held.ref, rotated) : null;
    const x = packing && shape ? clamp(held.x, 0, packing.size.width - shape.width) : held.x;
    const y = packing && shape ? clamp(held.y, 0, packing.size.height - shape.height) : held.y;
    this.heldPiece = { ...held, rotated, x, y };
    const foreign = this.foreign;
    const grid = this.gridsByName.get(held.owner);
    const ghost = grid?.isConnected ? this.ownGhost(grid) : undefined;
    if (!packing || !shape || !ghost) {
      this.foreign = undefined;
      this.foreignMarks = {};
      this.host.redraw();
      if (foreign) {
        const again = this.gridsByName.get(gridName(foreign.grid));
        if (again?.isConnected) {
          this.overForeign(again, foreign.x, foreign.y);
        }
      }
      return;
    }
    ghost.style.gridColumn = `${x + 1}/span ${shape.width}`;
    ghost.style.gridRow = `${y + 1}/span ${shape.height}`;
    ghost.classList.toggle('is-turned', rotated);
    ghost.classList.toggle('is-bad', !canSeat(packing, held.ref, x, y, rotated));
    // Under a pointer, the piece turns about the square it is held by and its
    // ghost goes back under the pointer: kept where it stood, a Pickaxe held
    // over the pack's last row - drawn a row up, two squares tall not fitting
    // there - lay down on the row above the one the pointer was on.
    const pointer = this.dragging ? this.pointer : undefined;
    if (pointer?.grid.isConnected) {
      // A quarter turn takes the square it is held by across its diagonal.
      const [grabX, grabY] = [this.grabY, this.grabX];
      this.grabX = clamp(grabX, 0, shape.width - 1);
      this.grabY = clamp(grabY, 0, shape.height - 1);
      this.carryOver(pointer.grid, pointer.x, pointer.y);
      return;
    }
    if (foreign) {
      this.overForeign(foreign.grid, foreign.x, foreign.y);
    }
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
    // With a thing already in hand the cursor is its: a press puts it down, and
    // the piece the browser gave the tap to is not what the card should turn to.
    if (!this.mousePress && !this.heldPiece) {
      (event.target as HTMLElement | null)?.closest<HTMLElement>('[data-grid-piece]')?.focus();
    }
    this.pressedAt = { x: event.clientX, y: event.clientY };
    this.fingerPress = fromMouse(event) ? undefined : { grid: gridName(grid), clientX: event.clientX, clientY: event.clientY };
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

  /** What a pointer is over where that is no container of this screen's; null over one, and on a screen that asks nothing of it. */
  private elsewhereUnder(event: PointerEvent): Element | null {
    if (!this.host.letGoElsewhere) {
      return null;
    }
    const over = (event.target as Node | null)?.ownerDocument?.elementFromPoint(event.clientX, event.clientY) ?? null;
    return over?.closest('[data-grid]') ? null : over;
  }

  /** Lets the piece in hand go on something that is no container; false where nothing there took it. */
  private letGoElsewhere(event: PointerEvent): boolean {
    const held = this.heldPiece;
    const over = held ? this.elsewhereUnder(event) : null;
    if (!held || !over) {
      return false;
    }
    this.release();
    if (!this.host.letGoElsewhere?.(held.ref, over)) {
      this.host.sound('refused');
      this.host.redraw();
    }
    return true;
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
    this.carryOver(grid, event.clientX, event.clientY);
  }

  /** The piece in hand, under a pointer at this point over a container: its ghost goes where it would land. */
  private carryOver(grid: HTMLElement, clientX: number, clientY: number): void {
    const held = this.heldPiece;
    if (!held) {
      return;
    }
    this.pointer = { grid, x: clientX, y: clientY };
    const cell = cellAt(grid, clientX, clientY);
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

  /**
   * A drag held near the top or the foot of a pane that scrolls - THE CHEST's
   * squares - scrolls it, faster the nearer the edge, and the ghost keeps to
   * the square under the pointer as the squares go by: nothing else could
   * reach a row below the fold with a thing in hand, because the wheel turns
   * what is carried and a finger on the squares is a drag rather than a scroll.
   */
  private followEdge(x: number, y: number): void {
    const found = this.edgeAt(x, y);
    if (!found) {
      this.stopEdge();
      return;
    }
    const same = this.edge?.pane === found.pane;
    this.edge = { pane: found.pane, x, y, speed: found.speed, at: same && this.edge ? this.edge.at : found.pane.scrollTop };
    const view = found.pane.ownerDocument.defaultView;
    if (this.edgeFrame === 0 && view?.requestAnimationFrame) {
      this.edgeLast = 0;
      this.edgeFrame = view.requestAnimationFrame((now) => this.edgeTick(now));
    }
  }

  /** The scrolling pane a point is at the edge of, if any, and how fast it should go. */
  private edgeAt(x: number, y: number): { readonly pane: HTMLElement; readonly speed: number } | undefined {
    const panes = new Set<HTMLElement>();
    for (const grid of this.gridsByName.values()) {
      const pane = grid.isConnected ? scrollingPaneOf(grid) : undefined;
      if (pane) {
        panes.add(pane);
      }
    }
    const over = [...panes][0]?.ownerDocument.elementFromPoint(x, y)?.closest<HTMLElement>('[data-grid]');
    for (const pane of panes) {
      const box = pane.getBoundingClientRect();
      if (x < box.left || x > box.right) {
        continue;
      }
      // Over another container, the drag is going there, not down this pane.
      if (over && !pane.contains(over)) {
        continue;
      }
      const square = pane.querySelector<HTMLElement>('.px-grid-cells > i, .raid-grid-cells > i')?.getBoundingClientRect().height ?? 0;
      const band = Math.max(8, Math.min(box.height / 4, square > 0 ? square : 24));
      const fastest = Math.max(1, square) * EDGE_SQUARES_PER_SECOND;
      if (y < box.top + band && y > box.top - band && pane.scrollTop > 0) {
        return { pane, speed: -fastest * Math.min(1, (box.top + band - y) / band) };
      }
      if (y > box.bottom - band && y < box.bottom + band * 2 && pane.scrollTop < pane.scrollHeight - pane.clientHeight) {
        return { pane, speed: fastest * Math.min(1, (y - (box.bottom - band)) / band) };
      }
    }
    return undefined;
  }

  private edgeTick(now: number): void {
    this.edgeFrame = 0;
    const edge = this.edge;
    if (!edge || !this.heldPiece || !edge.pane.isConnected) {
      this.stopEdge();
      return;
    }
    const elapsed = this.edgeLast === 0 ? 1000 / 60 : Math.min(50, now - this.edgeLast);
    this.edgeLast = now;
    const bottom = edge.pane.scrollHeight - edge.pane.clientHeight;
    edge.at = clamp(edge.at + (edge.speed * elapsed) / 1000, 0, bottom);
    const before = edge.pane.scrollTop;
    edge.pane.scrollTop = edge.at;
    if (edge.pane.scrollTop !== before) {
      const grid =
        this.gridUnderPoint(edge.pane, edge.x, edge.y) ?? edge.pane.querySelector<HTMLElement>('[data-grid]') ?? undefined;
      if (grid && this.wiredGrids.has(grid)) {
        this.carryOver(grid, edge.x, edge.y);
      }
    }
    if (edge.at <= 0 || edge.at >= bottom) {
      this.stopEdge();
      return;
    }
    this.edgeFrame = edge.pane.ownerDocument.defaultView?.requestAnimationFrame((time) => this.edgeTick(time)) ?? 0;
  }

  private stopEdge(): void {
    if (this.edgeFrame !== 0) {
      this.edge?.pane.ownerDocument.defaultView?.cancelAnimationFrame(this.edgeFrame);
    }
    this.edgeFrame = 0;
    this.edge = undefined;
  }

  /** The container under a point, among those this has wired. */
  private gridUnderPoint(within: HTMLElement, x: number, y: number): HTMLElement | undefined {
    const over = within.ownerDocument.elementFromPoint(x, y)?.closest<HTMLElement>('[data-grid]');
    return over && this.wiredGrids.has(over) ? over : undefined;
  }

  /**
   * Draws where the carried piece would land in the other container it is
   * over: a ghost on the squares that container answers with, gold or red, the
   * thing itself in it, and the piece's own ghost hidden at home meanwhile -
   * or, for a container that takes it whole, the container lit. None when it
   * is over its own again.
   */
  private overForeign(grid: HTMLElement | undefined, x = 0, y = 0): void {
    if (!this.host.transfer) {
      return;
    }
    const held = this.heldPiece;
    const drop = grid && held && this.host.dropAt ? this.host.dropAt(held.owner, gridName(grid), held.ref, x, y, held.rotated) : null;
    const was = this.foreign;
    if (grid && was && was.grid === grid && sameDrop(was.drop, drop) && this.foreignMarks.ghost?.isConnected !== false) {
      this.foreign = { grid, x, y, drop };
      return;
    }
    this.clearForeignMarks();
    this.foreign = grid ? { grid, x, y, drop } : undefined;
    if (!grid || !held) {
      return;
    }
    if (!drop) {
      grid.classList.add('is-drop-target');
      this.foreignMarks = { lit: grid };
      return;
    }
    const target = drop.on ? this.gridsByName.get(drop.on) : grid;
    const layer = target?.querySelector<HTMLElement>('.px-grid-blocks, .raid-grid-blocks');
    if (!target || !layer) {
      return;
    }
    const ghost = target.ownerDocument.createElement('span');
    ghost.className = `${target.classList.contains('px-grid') ? 'px-grid-ghost' : 'raid-grid-ghost'} is-foreign${drop.valid ? '' : ' is-bad'}${drop.className ? ` ${drop.className}` : ''}`;
    ghost.setAttribute('aria-hidden', 'true');
    ghost.style.gridColumn = `${drop.x + 1}/span ${drop.width}`;
    ghost.style.gridRow = `${drop.y + 1}/span ${drop.height}`;
    if (drop.body) {
      ghost.innerHTML = drop.body;
    }
    layer.append(ghost);
    const away = this.ownGhost(this.gridsByName.get(held.owner));
    away?.classList.add('is-away');
    this.foreignMarks = { ghost, away };
  }

  private clearForeignMarks(): void {
    const marks = this.foreignMarks;
    marks.lit?.classList.remove('is-drop-target');
    marks.ghost?.remove();
    marks.away?.classList.remove('is-away');
    this.foreignMarks = {};
  }

  /** The carried piece's ghost in its own container, never one drawn in it for another's piece. */
  private ownGhost(grid: HTMLElement | undefined): HTMLElement | undefined {
    return grid?.querySelector<HTMLElement>('.px-grid-ghost:not(.is-foreign), .raid-grid-ghost:not(.is-foreign)') ?? undefined;
  }

  /**
   * Lets the carried piece go over the other container: the screen decides
   * what that means. A square that would not take it refuses it as a square in
   * its own container does - the red ghost shakes, and the piece stays in hand.
   */
  private transferTo(grid: HTMLElement, x: number, y: number): 'taken' | 'refused' {
    const held = this.heldPiece;
    if (!held || !this.host.transfer) {
      return 'refused';
    }
    if (this.foreign?.grid !== grid || this.foreign.x !== x || this.foreign.y !== y) {
      this.overForeign(grid, x, y);
    }
    const drop = this.foreign?.drop;
    if (drop && !drop.valid) {
      this.host.sound('refused');
      playRefusal(this.foreignMarks.ghost);
      this.host.refused?.(held.owner, gridName(grid), held.ref);
      return 'refused';
    }
    const at = drop && !drop.on ? { x: drop.x, y: drop.y } : { x: Math.max(0, x), y: Math.max(0, y) };
    this.overForeign(undefined);
    this.heldPiece = undefined;
    const taken = this.host.transfer(held.owner, gridName(grid), held.ref, at.x, at.y, held.rotated);
    if (!taken) {
      this.host.redraw();
    }
    return 'taken';
  }

  private onPointerUp(event: PointerEvent): void {
    this.stopEdge();
    const dragged = this.dragging;
    const mouse = this.mousePress;
    this.pressedAt = undefined;
    this.pressedCell = undefined;
    this.dragging = false;
    this.mousePress = false;
    if (dragged && this.heldPiece) {
      // A mouse's click is nothing on a drag-only screen, so there is none to swallow.
      this.swallowClick = !mouse;
      // A finger's release is heard on the square it pressed, wherever it is let go.
      if (this.letGoElsewhere(event)) {
        return;
      }
      const foreign = this.foreign;
      if (foreign) {
        if (this.transferTo(foreign.grid, foreign.x, foreign.y) === 'refused' && mouse) {
          // Nothing fits there: the drag is over all the same, the piece back where it was.
          this.release();
          this.host.redraw();
        }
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
    if (carried && this.letGoElsewhere(event)) {
      this.mousePress = false;
      this.pressedCell = undefined;
      return;
    }
    this.release();
    this.mousePress = false;
    this.pressedCell = undefined;
    if (carried) {
      this.host.sound('refused');
      this.host.redraw();
    }
  }

  private onClick(grid: HTMLElement, event: MouseEvent): void {
    const { fingerPress } = this;
    this.fingerPress = undefined;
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
      // The square under the finger, not under the button the browser gave the tap to.
      const at = fingerPress?.grid === name ? fingerPress : event;
      if (held.owner !== name) {
        // Click, carry, click on the other container: the same move as a drag,
        // the square of the piece it was held by landing on the square tapped.
        const cell = cellAt(grid, at.clientX, at.clientY);
        if (cell) {
          this.transferTo(grid, cell.x - this.grabX, cell.y - this.grabY);
        }
        return;
      }
      this.overForeign(undefined);
      // A tap says where: a finger has no hover to have brought the ghost under
      // it first, so a tap on another square put the piece down where it had
      // been picked up (the phone hunt, 9 Dec 2026). The square of the piece it
      // was held by lands on the square tapped, as a drag's does. ENTER's click
      // (`detail` 0) puts it down where the arrows carried it.
      const cell = event.detail === 0 ? null : cellAt(grid, at.clientX, at.clientY);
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
    this.pointer = undefined;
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
    const block = grid.querySelector<HTMLElement>(`[data-grid-piece="${cssEscape(pieceRefKey(held.ref))}"]`);
    block?.classList.add('is-carried');
    const ghost = grid.ownerDocument.createElement('span');
    // The thing goes with its ghost, drawn as its block draws it, as the
    // ghost a rebuilt screen draws does (`pixelGrid`).
    ghost.className = pixel
      ? ghostClass({
          valid: canSeat(packing, held.ref, held.x, held.y, held.rotated),
          rotated: held.rotated,
          big: block?.classList.contains('is-big') === true,
        })
      : 'raid-grid-ghost';
    if (pixel && block) {
      ghost.innerHTML = block.innerHTML;
    }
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
    const ghost = this.ownGhost(grid);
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
      playRefusal(this.ownGhost(this.gridsByName.get(held.owner)));
      return;
    }
    const was = placementOf(packing, held.ref);
    const moved = !was || was.x !== held.x || was.y !== held.y || was.rotated !== held.rotated;
    this.heldPiece = undefined;
    this.host.sound(moved ? 'place' : 'take');
    this.host.commit(held.owner, arrangement);
  }
}

/** Whether two answers would draw the same thing, so a move within one square redraws nothing. */
function sameDrop(a: ForeignDrop | null, b: ForeignDrop | null): boolean {
  if (a === null || b === null) {
    return a === b;
  }
  return (
    a.on === b.on &&
    a.x === b.x &&
    a.y === b.y &&
    a.width === b.width &&
    a.height === b.height &&
    a.valid === b.valid &&
    a.body === b.body &&
    a.className === b.className
  );
}

function gridName(grid: HTMLElement): string {
  return grid.dataset.grid ?? '';
}

/** A piece key inside an attribute selector. Written out rather than relying on
 * `CSS.escape`, which the suite's DOM does not have. */
function cssEscape(value: string): string {
  return value.replace(/["\\]/g, '\\$&');
}

/** The nearest box around a container that scrolls up and down and has somewhere to scroll to. */
function scrollingPaneOf(grid: HTMLElement): HTMLElement | undefined {
  const view = grid.ownerDocument.defaultView;
  for (let node = grid.parentElement; node; node = node.parentElement) {
    const overflow = view?.getComputedStyle(node).overflowY;
    if ((overflow === 'auto' || overflow === 'scroll') && node.scrollHeight > node.clientHeight + 1) {
      return node;
    }
  }
  return undefined;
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

