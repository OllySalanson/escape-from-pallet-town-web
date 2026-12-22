/**
 * What resting the pointer on a control does to a pixel-ui screen.
 *
 * Every pixel-ui screen has one cursor, the thing OK will press, and the
 * pointer never moves it. It lights what it is over (CSS `:hover`, drawn
 * fainter than the cursor) and the help bar reads that control's own line
 * while it rests there - pointing is a question, and the answer is free - and
 * a screen whose card follows its cursor answers the pointed thing too
 * (`pointed`). The cursor moves only for a click, which a button takes focus
 * for on its own, or for the arrow keys. When the pointer leaves, the help bar
 * goes back to the control the cursor is on, because that is the one OK would
 * press. On a screen whose preview is sticky (`sticky`) only the help line
 * does: the card for what was last pointed at stays on show until the pointer
 * rests on another thing or the cursor moves - THE CHEST, where the card
 * snapping back to the cursor's Pokémon every time the mouse slid off one took
 * the look away just as it was being read (the captain, 29 Nov 2026).
 *
 * It began on the screen where a move is taught: the captain (2026-09-27) put
 * the cursor on one Pokemon, moved the mouse towards the button he meant to
 * press, and the cursor jumped to whichever Pokemon the pointer crossed. Every
 * other screen still let the pointer move the cursor until the navigation
 * audit (25 Nov 2026) found a pointer left resting on JUMP IN deciding what the
 * next Enter did, and Olly ruled that pointing only lights a thing, everywhere.
 *
 * And only a pointer that has moved takes the answer back from the keys. A
 * browser says the pointer is over whatever a redraw has drawn under it, moved
 * or not, so with the mouse left lying on the bag an ENTER on a Poke Ball in the
 * chest drew the bag again, the Super Potion under the mouse was the thing in
 * hand, and the next ENTER took it out (BAG, 22 Dec 2026). A finger is never
 * resting on anything: the browser makes up a mouse where one has been, and on a
 * phone the finger that opened BAG had its foot answering for the pack it lifted
 * off over.
 *
 * DOM-light rather than Phaser-bound, so the rule is held in
 * `pointerPreview.test.ts` against plain objects rather than eyeballed.
 */

/**
 * What the pointer may rest on: any control, including one that only explains
 * itself, and anything a mouse can pick up (`ui/menuDrag.ts`), which is not
 * always a control - the raid party's GEAR strip is for dragging only, so the
 * cursor has no stop there, but pointing at a piece still says what it is.
 */
export const POINTABLE = 'button:not([disabled]), [data-drag-source]';

/**
 * A run of controls the pointer crosses the gaps of. Crossing the pixel of
 * frame between two rows lands on the list itself, and reading that as "on
 * nothing" would flick the help bar back to the cursor's line and out again on
 * every row the pointer passed over.
 */
export const POINTER_GROUP = '.px-list, [data-describe-group]';

/** The slice of an element this rule asks about - enough to test without a browser. */
export interface PointerTarget {
  closest(selector: string): PointerTarget | null;
}

export interface PointerPreviewHooks<T extends PointerTarget> {
  /** Writes the help bar for this control, or for nothing. */
  readonly help: (control: T | null) => void;
  /**
   * The pointer has come to rest on `control`, or has left it (`null`: the
   * cursor's control answers again). For a screen whose card follows its
   * cursor, to answer the pointed thing the same way.
   */
  readonly pointed?: (control: T | null) => void;
  /** The control the cursor is on now. */
  readonly cursor: () => T | null;
  /**
   * Whether the last thing pointed at stays answered once the pointer leaves
   * it: the card is left on it, and only another thing pointed at or the
   * cursor moving changes it.
   */
  readonly sticky?: () => boolean;
  /**
   * Writes the help line alone, for a sticky preview the pointer has left: the
   * line says what OK would do, and OK presses the cursor's control, so it is
   * the cursor's again even while the card stays on what was pointed at.
   */
  readonly line?: (control: T | null) => void;
}

/** Where the pointer was last seen, on any screen: one that opens under a pointer lying still has not been pointed at. */
let seenAt: { readonly x: number; readonly y: number } | undefined;

/** The last press or move was a finger's, so the mouse the browser reports is one it has made up. */
let finger = false;

/** Told of every press and move there is, by what made it. */
export function pointerIs({ pointerType }: { readonly pointerType: string }): void {
  finger = pointerType === 'touch';
}

/** Whether a mouse is somewhere other than where it was last seen, which is remembered. True the first time it is seen at all. */
export function pointerHasMoved({ clientX: x, clientY: y }: { readonly clientX: number; readonly clientY: number }): boolean {
  const moved = seenAt === undefined || seenAt.x !== x || seenAt.y !== y;
  seenAt = { x, y };
  return moved && !finger;
}

let watched = false;
/** Follows the pointer from the first screen drawn, so where it came to rest is known to the next. */
export function followPointer(): void {
  if (!watched && typeof window !== 'undefined') {
    watched = true;
    const quietly = { capture: true, passive: true } as const;
    window.addEventListener('mousemove', (event) => void pointerHasMoved(event), quietly);
    for (const type of ['pointerdown', 'pointermove', 'pointerup'] as const) {
      window.addEventListener(type, pointerIs, quietly);
    }
  }
}

export class PointerPreview<T extends PointerTarget> {
  /** The control the pointer is resting on, if it is resting on one. */
  private pointedAt: T | null = null;
  /** The keys, or the screen opening, had the cursor last: a pointer lying still does not take it back. */
  private keysLead = true;
  private readonly hooks: PointerPreviewHooks<T>;

  public constructor(hooks: PointerPreviewHooks<T>) {
    this.hooks = hooks;
  }

  public get pointed(): T | null {
    return this.pointedAt;
  }

  /** The pointer came to rest over `target` - a control, a gap, or nothing; `lyingStill` where only the screen under it changed. */
  public moved(target: T | null, lyingStill = false): void {
    if (lyingStill && this.keysLead) {
      return;
    }
    this.keysLead = false;
    const control = (target?.closest(POINTABLE) ?? null) as T | null;
    if (control) {
      if (control !== this.pointedAt) {
        this.pointedAt = control;
        this.hooks.help(control);
        this.hooks.pointed?.(control);
      }
      return;
    }
    if (this.pointedAt && target?.closest(POINTER_GROUP)) {
      return;
    }
    this.left();
  }

  /** The pointer left the screen, or went somewhere nothing answers for. */
  public left(): void {
    if (this.pointedAt === null) {
      return;
    }
    this.pointedAt = null;
    if (this.hooks.sticky?.()) {
      this.hooks.line?.(this.hooks.cursor());
      return;
    }
    this.hooks.help(this.hooks.cursor());
    this.hooks.pointed?.(null);
  }

  /**
   * The cursor moved - an arrow key or a click. The help bar follows it rather
   * than the pointer, because the most recent thing the player did is the one
   * they are reading about; the pointer takes it back the next time it moves
   * onto a control.
   */
  public cursorMoved(): void {
    this.pointedAt = null;
    this.keysLead = true;
  }
}
