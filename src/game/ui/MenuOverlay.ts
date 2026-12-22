import { MENU_DRAGGING } from './menuDrag';
import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { menuClickSound } from '../audio/menuSounds';
import { menuLayer } from '../display/menuStage';
import { columnTracks, isLeastRoom, isLowRoom, isShallowRoom, isShortRoom, planColumns, roomFor } from './columnLayout';
import { areaHopIndex, CURSOR_CONTROLS, firstMatching, focusKeyOf, READING_PANES } from './menuFocus';
import { followsAnother, movesAsScreen, playArrival, playLeaving } from './menuMotion';
import { claimOverlayKeyboard } from './overlayKeyboard';
import { POINTABLE, PointerPreview } from './pointerPreview';
import {
  detailStepIndex,
  focusDirectionForKey,
  leavingPaneIndex,
  nextFocusIndex,
  returningCursorIndex,
  type DetailRef,
} from './spatialFocus';

export class MenuOverlay {
  public readonly root: HTMLElement;
  private readonly releaseKeyboard: () => void;
  private readonly artworkErrorHandler: (event: Event) => void;
  private readonly clickSoundHandler: (event: Event) => void;
  private readonly focusHandler: (event: Event) => void;
  private readonly hoverHandler: (event: Event) => void;
  private readonly leaveHandler: () => void;
  private readonly pointer: PointerPreview<HTMLElement>;
  private readonly resizeHandler: () => void;
  /** Takes this screen's own handlers off its scene's events, which outlive it. */
  private readonly forgetScene: () => void;
  /**
   * Watches the screen's own box, which changes without the window resizing:
   * touch play hands the window's sides to the pad (`display/touchLayout.ts`)
   * and gives them back at a key press. Measured only at a window resize, THE
   * CHEST kept the layout it was opened in, and on a wide window going over to
   * touch its Pokémon card was squeezed to a third of its numbers.
   */
  private readonly boxWatch: ResizeObserver | undefined;
  /** The screen's size at its last measure, so the box watch acts only on a change. */
  private measuredBox = '';
  /** Which control the player was last on, so a re-render can put them back. */
  private lastFocusKey: string | null = null;
  /** The control the cursor was last on in each area of the screen, for Tab to land back on (`areaHopIndex`). */
  private readonly lastInArea = new Map<string, string>();
  /** Whether the key being handled was pressed with Shift: Shift+Tab hops back. */
  private shiftHeld = false;
  /** The frame the cursor is waiting on, while it is waiting on one. */
  private cursorFrame: number | undefined;
  /** The only controls the keys may move the cursor between, while a screen asks one question (`keepCursorIn`). */
  private cursorScope: string | null = null;
  /** Watches for the screen's first markup, to play its arrival on it (`menuMotion.ts`); gone once it has. */
  private arrival: MutationObserver | undefined;
  /** Whether the screen has been taken down: a scene shuts down and is destroyed, and says so twice. */
  private gone = false;
  /** Whether this screen arrives and leaves with the shared move (`menuMotion.ts`). */
  private readonly moves: boolean;
  /** Scrolls the panes of the last `redraw` back, once the screen is laid out. */
  private restoreScroll: (() => void) | undefined;
  /**
   * Whatever a screen has that can only be sized once it is laid out and must
   * be sized before its columns are counted - a map picture in a column as
   * wide as the picture is (`ui/mapPicture.ts`). Handed one game pixel, in
   * screen pixels.
   */
  public onMeasure: ((unit: number) => void) | undefined;

  /**
   * The screen has been laid out: its room, its columns and its boxes of words
   * all settled, so what a screen asks of its own boxes now is what is drawn.
   * THE CHEST asks whether its card still holds its buttons (`fitChestCard`).
   */
  public onLaidOut: (() => void) | undefined;

  /**
   * The pointer has come to rest on a control, or left it (`null`: the
   * cursor's control answers again). The pointer never moves the cursor
   * (`pointerPreview.ts`), so a screen whose card follows its cursor listens
   * here as well, to answer the pointed thing the same way. `false` says the
   * screen is not listening just now, so the thing was not looked at.
   */
  public onPointed: ((control: HTMLElement | null) => boolean | void) | undefined;

  /**
   * Whether what the pointer last rested on stays answered - the detail pane
   * and `onPointed`, though the help line goes back to the cursor's, which OK
   * presses - when it moves off onto nothing, and across a redraw that only
   * puts the cursor back where it was. Only another thing
   * pointed at, or the cursor moved by a key or a click, changes it
   * (`pointerPreview.ts`). THE CHEST's two tabs and YOUR TEAM keep it.
   */
  public stickyPreview = false;

  /** What the pointer last rested on, by its focus key and what it shows, while a sticky preview holds it. */
  private look: { readonly key: string | null; readonly shows: string | undefined } | null = null;
  /** Whether the cursor is being put back by the screen itself rather than moved by the player. */
  private placing = false;
  /** Whether the cursor is being stepped out of a pane the pointer is hiding, which answers nothing. */
  private stepping = false;

  /**
   * Keys this screen keeps as themselves rather than as what they stand for on
   * every other overlay (`asOverlayEvent`): the map maker keeps Backspace, which
   * takes the chosen thing off the map there rather than going back.
   */
  public ownKeys: ReadonlySet<string> = new Set();

  public constructor(
    scene: Phaser.Scene,
    className: string,
    onKeyDown: (event: KeyboardEvent) => void,
  ) {
    this.root = document.createElement('section');
    this.root.className = `menu-overlay ${className}`;
    this.root.setAttribute('aria-label', 'Game menu');
    // A screen in the game's own look arrives and leaves with a short move, and
    // one that comes straight after another - one still leaving, or one still
    // up under it - only steps its cards in (`menuMotion.ts`).
    this.moves = movesAsScreen(className);
    const following = this.moves && followsAnother(menuLayer());
    // The menu layer, not the canvas box: a screen is laid out against the
    // browser window so that room on a big display becomes rows a player can
    // see rather than the same list magnified. See `display/menuStage.ts`.
    menuLayer().append(this.root);
    // Its arrival is played once, on what its first markup holds: a screen is
    // redrawn by replacing its markup, and must not arrive again each time.
    if (this.moves && typeof MutationObserver !== 'undefined') {
      this.arrival = new MutationObserver(() => {
        if (this.root.querySelector('.px-screen')) {
          this.arrival?.disconnect();
          this.arrival = undefined;
          playArrival(this.root, following);
        }
      });
      this.arrival.observe(this.root, { childList: true });
    }
    // An overlay owns the keyboard for as long as it is on screen; see
    // `overlayKeyboard.ts` for why that ownership cannot live in the scenes.
    this.releaseKeyboard = claimOverlayKeyboard((event) => {
      // Every screen moves its cursor by moving focus, so focus having moved is
      // the one definition of "the cursor moved" that holds for all of them.
      const focused = document.activeElement;
      this.shiftHeld = event.shiftKey === true;
      // A key acts on the cursor's thing, so it is the one answered from now on.
      if (!MODIFIER_KEYS.has(event.key)) {
        this.look = null;
      }
      onKeyDown(event);
      if (document.activeElement !== focused && event.key.startsWith('Arrow')) {
        audioManager.play('select');
      }
    }, window, () => this.ownKeys);
    // Capture, so the baseline sounds before the button's own handler runs and
    // that handler's more specific effect is the one left standing.
    this.clickSoundHandler = (event) => {
      const button = (event.target as Element | null)?.closest?.('button');
      if (!button || button.disabled) {
        return;
      }
      const sound = menuClickSound(button.dataset);
      if (sound) {
        audioManager.play(sound);
      }
    };
    this.root.addEventListener('click', this.clickSoundHandler, true);
    this.artworkErrorHandler = (event) => {
      const image = event.target;
      if (!(image instanceof HTMLImageElement) || !image.matches('.pokemon-avatar img')) {
        return;
      }
      image.remove();
      image.parentElement?.classList.add('artwork-unavailable');
    };
    this.root.addEventListener('error', this.artworkErrorHandler, true);
    // Both listeners sit on the root rather than on the controls, because every
    // screen re-renders by replacing its markup and the controls do not survive.
    this.focusHandler = (event) => {
      const control = event.target instanceof HTMLElement ? event.target : null;
      this.lastFocusKey = control ? focusKeyOf(control) : null;
      // A key or a click moved the cursor, so the look follows it from now on.
      if (!this.placing) {
        this.look = null;
      }
      if (control && this.lastFocusKey !== null) {
        this.lastInArea.set(areaOf(control, this.root), this.lastFocusKey);
      }
      if (this.stepping) {
        return;
      }
      this.pointer.cursorMoved();
      this.showHelpFor(control);
    };
    // A pixel-ui screen has one cursor, as the games it is dressed as do, and
    // the pointer never moves it: it lights what it is over and reads its help
    // (`ui/pointerPreview.ts`).
    this.pointer = new PointerPreview<HTMLElement>({
      // The pane a row shows and the help bar both answer what is pointed at,
      // and the cursor's again once the pointer leaves: pointing is a question.
      help: (control) => this.showHelpFor(control),
      pointed: (control) => this.lookAt(control),
      sticky: () => this.stickyPreview,
      line: (control) => this.writeHelp(control),
      cursor: () => {
        const active = document.activeElement;
        return active instanceof HTMLElement && this.root.contains(active) ? active : null;
      },
    });
    this.hoverHandler = (event) => {
      // While a thing is dragged (`ui/menuDrag.ts`) the look stays on it: the
      // Day-Care's pen kept showing whoever the pointer crossed on its way.
      if (!this.root.classList.contains('pixel-ui') || this.root.classList.contains(MENU_DRAGGING)) {
        return;
      }
      this.pointer.moved(event.target instanceof HTMLElement ? event.target : null);
    };
    this.leaveHandler = () => {
      if (!this.root.classList.contains(MENU_DRAGGING)) {
        this.pointer.left();
      }
    };
    this.resizeHandler = () => {
      this.relayout();
      this.markScrollCues();
    };
    // `scroll` does not bubble, so it is caught on the way down.
    this.root.addEventListener('scroll', () => this.markScrollCues(), true);
    window.addEventListener('resize', this.resizeHandler);
    this.boxWatch = typeof ResizeObserver === 'undefined'
      ? undefined
      : new ResizeObserver(() => {
        if (`${this.root.clientWidth}x${this.root.clientHeight}` !== this.measuredBox) {
          this.resizeHandler();
        }
      });
    this.boxWatch?.observe(this.root);
    // A box is as wide as its words in the face they were measured in. Boot
    // waits for Orange Kid but not for ever (`GAME_FONT_TIMEOUT_MS`), and a
    // screen snapped in the monospace fallback kept those widths when the real
    // face arrived: the starter picker's GRASS and POISON tags, a third too
    // wide, no longer fitted side by side and Bulbasaur's card stood a row
    // taller than the other two.
    document.fonts?.addEventListener?.('loadingdone', this.resizeHandler);
    this.root.addEventListener('focusin', this.focusHandler);
    this.root.addEventListener('mouseover', this.hoverHandler);
    this.root.addEventListener('mouseleave', this.leaveHandler);
    // Phaser keeps one scene for a key for the whole session, so whichever of
    // the two never comes must be taken off again: a DESTROY handler left on the
    // scene held every screen it had ever shown, markup and all, for good.
    const takeDown = () => this.destroy();
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, takeDown);
    scene.events.once(Phaser.Scenes.Events.DESTROY, takeDown);
    this.forgetScene = () => {
      scene.events.off(Phaser.Scenes.Events.SHUTDOWN, takeDown);
      scene.events.off(Phaser.Scenes.Events.DESTROY, takeDown);
    };
  }

  public destroy(): void {
    if (this.gone) {
      return;
    }
    this.gone = true;
    this.forgetScene();
    this.arrival?.disconnect();
    this.boxWatch?.disconnect();
    if (this.cursorFrame !== undefined) {
      cancelAnimationFrame(this.cursorFrame);
    }
    this.releaseKeyboard();
    this.root.removeEventListener('error', this.artworkErrorHandler, true);
    this.root.removeEventListener('click', this.clickSoundHandler, true);
    this.root.removeEventListener('focusin', this.focusHandler);
    this.root.removeEventListener('mouseover', this.hoverHandler);
    this.root.removeEventListener('mouseleave', this.leaveHandler);
    window.removeEventListener('resize', this.resizeHandler);
    document.fonts?.removeEventListener?.('loadingdone', this.resizeHandler);
    // Out of the menu layer at once, and a tenth of a second leaving (`menuMotion.ts`).
    if (this.moves) {
      playLeaving(this.root, menuLayer());
    } else {
      this.root.remove();
    }
  }

  /**
   * Measures a screen that has just been drawn - its columns, its boxes of
   * words and the MORE strip over every pane with more below - without moving
   * the cursor. Placing the cursor does all of this too, so a screen that
   * focuses as it opens needs nothing else; this is for one that holds its
   * cursor back. The raid result locks its way out for most of a second, and
   * until then its ledger was drawn unmeasured: the last row sliced through its
   * letters at the pane's foot with no strip over it.
   */
  public layout(): void {
    this.relayout();
    this.markScrollCues();
  }

  /**
   * Draws new markup for the same screen, keeping every pane scrolled where it
   * was. Setting `innerHTML` puts each new pane back at its top, and the cursor
   * is only put back a frame later - by which time a pointer resting on the
   * list had moved it onto whatever row now sat under it, so packing a supply
   * halfway down the loadout jumped the list to its top and the cursor with it
   * (the captain, 2026-10-29). A pane is matched by its classes and its place
   * among panes with the same classes, which is stable across redraws of one
   * screen; a different screen should be drawn with plain `innerHTML`.
   */
  public redraw(markup: string): void {
    this.restoreScroll = redrawKeepingScroll(this.root, markup);
  }

  /**
   * Asks for the measured pass again after a pane has been written in place -
   * which is how a screen answers the cursor without redrawing itself.
   */
  public remeasure(): void {
    this.relayout();
  }

  /** Starts the cursor on the first of these selectors the screen has. */
  public focus(...selectors: string[]): void {
    this.placeCursorNextFrame(() => {
      // Chosen once laid out, because which control is drawn can hang on the
      // measure: a screen folded to fit may hide the first of them, and
      // picked before the fold the cursor went to it and so nowhere.
      this.relayout();
      this.moveCursorTo(this.firstMatch(selectors));
    });
  }

  /**
   * Only the newest request is honoured. Each one was asked for by the screen as
   * it then stood, so an older one left waiting moves the cursor back to where
   * the screen has since moved on from - which on a screen that answers the
   * cursor by asking for it again is two requests taking turns for ever.
   */
  private placeCursorNextFrame(place: () => void): void {
    if (this.cursorFrame !== undefined) {
      cancelAnimationFrame(this.cursorFrame);
    }
    this.cursorFrame = requestAnimationFrame(() => {
      this.cursorFrame = undefined;
      place();
    });
  }

  /**
   * Puts the cursor back after a re-render: on the control the player was on, if
   * the new markup still has it, and otherwise where `focus` would start it.
   * Toggling a row used to throw the cursor to the top of the screen, onto the
   * way out.
   */
  public refocus(...selectors: string[]): void {
    this.placeCursorNextFrame(() => {
      this.showPaneHolding(this.lastFocusKey);
      // Laid out before choosing, as `focus` is.
      this.relayout();
      const controls = this.cursorControls();
      // Nothing to put back on a screen just opened: a control with no key of its
      // own would otherwise answer to having no memory at all.
      const remembered =
        this.lastFocusKey === null ? undefined : controls.find((control) => focusKeyOf(control) === this.lastFocusKey);
      // Put back where it was, the control is already as far in view as the
      // player had it, and a piece taken out of the pack is gone, so the cursor
      // starts again where it would: neither scrolls a list to find it, because
      // the player is still looking where they were. A redraw keeps every
      // pane's scroll (`redraw`), so only a new screen scrolls to its start.
      const pieceGone = remembered === undefined && (this.lastFocusKey?.includes('gridPiece=') ?? false);
      this.moveCursorTo(remembered ?? this.firstMatch(selectors), { keepScroll: remembered !== undefined || pieceGone });
    });
  }

  /**
   * A redraw shows each list's first detail pane, so a press in another row's
   * pane - GARDEN on MY PC's second Pokémon - came back to a control the
   * cursor could not reach, and nothing held the cursor at all (the harbour
   * re-critic). The pane the remembered control is in is shown again first.
   */
  private showPaneHolding(key: string | null): void {
    if (key === null) {
      return;
    }
    const held = [...this.root.querySelectorAll<HTMLElement>(CURSOR_CONTROLS)].find(
      (control) => control.offsetParent === null && focusKeyOf(control) === key,
    );
    const pane = held?.closest<HTMLElement>('[data-shown-by]')?.dataset.shownBy;
    if (pane === undefined) {
      return;
    }
    const owner = [...this.root.querySelectorAll<HTMLElement>('[data-shows]')].find((each) => each.dataset.shows === pane);
    this.showDetailFor(owner ?? null);
  }

  /**
   * Moves the cursor the way an arrow key points, by where the controls are on
   * screen. Returns whether the key was one of the cursor's, so the caller knows
   * to keep it from the browser.
   */
  public moveCursor(key: string): boolean {
    if (key === 'Tab') {
      // Out of a pane, Tab goes on to the next area and Shift+Tab back to the
      // row: crossing back and forth, Tab never left a list with a pane, and
      // MY PC's SUPPLIES were only the arrows' (the harbour re-critic).
      const inPane = (document.activeElement as HTMLElement | null)?.closest('[data-shown-by]') !== null;
      if (inPane && !this.shiftHeld && document.activeElement && this.root.contains(document.activeElement)) {
        return this.hopArea();
      }
      return this.stepAcrossPane() || this.hopArea();
    }
    const direction = focusDirectionForKey(key);
    if (!direction) {
      return false;
    }
    // A pane of words with no control in it is a cursor stop of its own, and
    // Up and Down read on through it until its end before the cursor leaves.
    const active = document.activeElement;
    if (
      (direction === 'up' || direction === 'down') &&
      active instanceof HTMLElement &&
      this.root.contains(active) &&
      active.matches(READING_PANES)
    ) {
      const unit = Number.parseFloat(getComputedStyle(this.root).getPropertyValue('--u')) || 1;
      const to = readOn(active, direction, unit);
      if (to !== null) {
        active.scrollTop = to;
        return true;
      }
    }
    const controls = this.cursorControls();
    const current = controls.indexOf(document.activeElement as HTMLElement);
    // A click on nothing leaves no control focused; the arrow brings the
    // cursor back to where it was (`returningCursorIndex`).
    const returning = returningCursorIndex(controls.map(focusKeyOf), current, this.lastFocusKey);
    if (returning !== undefined) {
      controls[returning].focus();
      this.scrollPastTopCut(controls[returning]);
      return true;
    }
    const panes: HTMLElement[] = [];
    const rects = controls.map((control) => {
      // The squares of a pack and its TIDY are one place: beside a list, Down from a
      // block went to the list's nearer row, and TIDY could be out of reach.
      const pane = scrollingAncestor(control, this.root) ?? control.closest<HTMLElement>('.pack-window');
      if (pane && !panes.includes(pane)) {
        panes.push(pane);
      }
      const { left, top, right, bottom } = control.getBoundingClientRect();
      return { left, top, right, bottom, ...(pane ? { group: `pane-${panes.indexOf(pane)}` } : {}) };
    });
    const next = nextFocusIndex(rects, current, direction);
    const target =
      controls[direction === 'up' && current >= 0 ? leavingPaneIndex(controls.map(detailRefOf), current, next) : next];
    target?.focus();
    this.scrollPastTopCut(target ?? null);
    return true;
  }

  /**
   * Tab: from a row into the pane it is showing, and from the pane back to its
   * row (`detailStepIndex`). False where there is no pane to cross, so the key
   * is left to the browser as before.
   */
  private stepAcrossPane(): boolean {
    const controls = this.cursorControls();
    const target = detailStepIndex(
      controls.map(detailRefOf),
      controls.indexOf(document.activeElement as HTMLElement),
    );
    if (target === undefined) {
      return false;
    }
    controls[target].focus();
    return true;
  }

  /**
   * Tab past any pane: on to the next area of the screen (Shift+Tab back),
   * landing where the cursor last was there (`areaHopIndex`). It always takes
   * the key, so Tab never walks out of the panel into the page behind it.
   */
  private hopArea(): boolean {
    const controls = this.cursorControls();
    if (controls.length === 0) {
      return false;
    }
    const areas = controls.map((control) => areaOf(control, this.root));
    const target = areaHopIndex(
      areas,
      controls.indexOf(document.activeElement as HTMLElement),
      this.shiftHeld,
      (area, indices) => {
        const key = this.lastInArea.get(area);
        const remembered = key === undefined ? undefined : indices.find((index) => focusKeyOf(controls[index]) === key);
        return remembered ?? indices.find((index) => controls[index].hasAttribute('data-cursor-start'));
      },
    );
    // A screen of one area - a field and its buttons - steps to the next control
    // round the panel instead, Shift+Tab the one before, and still never out.
    const current = controls.indexOf(document.activeElement as HTMLElement);
    const step = this.shiftHeld ? controls.length - 1 : 1;
    const next = target ?? (current < 0 ? 0 : (current + step) % controls.length);
    controls[next].focus();
    this.scrollPastTopCut(controls[next]);
    return true;
  }

  /**
   * Every control the cursor may rest on, *shown*.
   *
   * A screen that keeps a pane per row and hides all but one - the stash, the
   * raid party - has a hidden control for every row of every other pane, and a
   * hidden one refuses focus silently: the cursor reaches it, nothing happens,
   * and it stops dead on the row above. `offsetParent` is null for anything
   * inside `display: none`, which is what `[hidden]` resolves to here.
   */
  private cursorControls(): HTMLElement[] {
    return [...this.root.querySelectorAll<HTMLElement>(CURSOR_CONTROLS)].filter(
      (control) => control.offsetParent !== null && (this.cursorScope === null || control.matches(this.cursorScope)),
    );
  }

  /**
   * Keeps the keys' cursor among the controls `selector` matches, or lets it go
   * everywhere again with null. A screen asking one question - who gets the
   * Potion - has other things drawn beside it that answer something else, and
   * Down from the cards went into the pack's squares, where ENTER picked up a
   * Poké Ball instead of giving the Potion (the usability test, 12 Dec 2026).
   * The pointer still reaches everything: only the keys are kept.
   */
  public keepCursorIn(selector: string | null): void {
    this.cursorScope = selector;
  }

  /** Tried one selector at a time - see `menuFocus.ts` for why a list cannot be. */
  private firstMatch(selectors: readonly string[]): HTMLElement | null {
    return firstMatching((selector) => this.root.querySelector<HTMLElement>(selector), selectors);
  }

  /**
   * Everything about a screen that can only be decided once it has been
   * measured, in the one order that works: how big each picture is, how many
   * columns each collection takes, and then - inside the columns that answer
   * settled - how wide each box of words is.
   */
  private relayout(): void {
    this.measuredBox = `${this.root.clientWidth}x${this.root.clientHeight}`;
    const unit = Number.parseFloat(getComputedStyle(this.root).getPropertyValue('--u')) || 0;
    // The room first: it chooses the layout that a screen's own measure
    // (THE CHEST's places, `chestPlacesThatFit`) and the columns are read in.
    this.measureRoom(unit);
    if (unit > 0) {
      this.onMeasure?.(unit);
    }
    this.layoutColumns();
    this.clearStickyHeads();
    this.snapTextBoxes();
    this.onLaidOut?.();
  }

  /**
   * Keeps a pane from scrolling a row under its own sticky head.
   *
   * The strip that leads a list of Pokemon sticks to the top of its pane, and
   * the browser's own "bring the focused control into view" knows nothing about
   * it: at the smallest stage the strip is three lines, the cursor started on
   * the first row, the pane scrolled 24 pixels and drew that row's name behind
   * the strip. `scroll-padding-top` is what says how much of a pane is spoken
   * for, and it has to be written before the cursor is placed - which is why
   * this is in the relayout rather than beside the MORE strips, which are
   * marked after.
   */
  private clearStickyHeads(): void {
    this.root.querySelectorAll<HTMLElement>('.px-scroll').forEach((pane) => {
      const head = [...pane.children].find(
        (child): child is HTMLElement =>
          child instanceof HTMLElement && getComputedStyle(child).position === 'sticky',
      );
      pane.style.scrollPaddingTop = head ? `${head.offsetHeight}px` : '';
    });
  }

  /**
   * Lays every collection on the screen out across the width it has.
   *
   * A pane opts in with `data-columns`, the narrowest a column of it may be in
   * game pixels; `data-columns-max` caps the count and `data-columns-widest`
   * caps a column's width, for a row of cards rather than a list of rows. The
   * tracks are counted out in `columnLayout.ts` and written here, because how
   * much room a pane has is a question only the browser can answer - and they
   * are written as whole game pixels rather than left to `1fr`, which divides
   * the room into thirds of a pixel and draws every frame in the list soft.
   */
  /**
   * How much room the screen has, as a word the stylesheet can key off. It is
   * for the one thing columns cannot say - whether a layout fits at all - and
   * exactly one rule uses it; see `roomFor`.
   */
  private measureRoom(unit: number): void {
    if (unit > 0) {
      this.root.dataset.room = roomFor(this.root.clientWidth / unit, this.root.clientHeight / unit);
      this.root.toggleAttribute('data-short', isShortRoom(this.root.clientHeight / unit));
      this.root.toggleAttribute('data-low', isLowRoom(this.root.clientHeight / unit));
      this.root.toggleAttribute('data-shallow', isShallowRoom(this.root.clientHeight / unit));
      this.root.toggleAttribute('data-least', isLeastRoom(this.root.clientHeight / unit));
    }
  }

  private layoutColumns(): void {
    const unit = Number.parseFloat(getComputedStyle(this.root).getPropertyValue('--u')) || 0;
    this.root.querySelectorAll<HTMLElement>('[data-columns]').forEach((pane) => {
      // Cleared first, so the room measured is the room the pane would have
      // with no columns in it - otherwise last render's tracks decide this one's.
      pane.style.removeProperty('grid-template-columns');
      const measure = Number(pane.dataset.columns) || 0;
      if (unit <= 0 || measure <= 0) {
        return;
      }
      const room = pane.clientWidth / unit;
      const plan = planColumns(room, {
        measure,
        gap: COLUMN_GAP_UNITS,
        maximum: pane.dataset.columnsMax === undefined ? undefined : Number(pane.dataset.columnsMax),
        widest: pane.dataset.columnsWidest === undefined ? undefined : Number(pane.dataset.columnsWidest),
      });
      // One column is the layout the stylesheet already draws, and saying so in
      // an inline style would stop a row stretching to the pane the way it does
      // on the narrow screen every list is still authored against.
      if (plan.columns > 1) {
        pane.style.gridTemplateColumns = columnTracks(plan, unit);
      }
    });
  }

  /**
   * Widens every box that is as wide as its words to a whole number of game
   * pixels. Text is the one thing on a pixel-ui screen whose size is not a
   * multiple of the unit, and whatever is laid out after it - a health bar
   * beside a name, the frame of a button - would otherwise start between two
   * pixels and draw its one-pixel edges soft.
   */
  private snapTextBoxes(): void {
    if (!this.root.classList.contains('pixel-ui')) {
      return;
    }
    const unit = Number.parseFloat(getComputedStyle(this.root).getPropertyValue('--u')) || 0;
    if (unit <= 0) {
      return;
    }
    const boxes = [...this.root.querySelectorAll<HTMLElement>(TEXT_SIZED_BOXES)];
    boxes.forEach((box) => { box.style.width = ''; });
    // Measured together and then written together, so this is one layout, not one a box.
    const widths = boxes.map((box) => box.getBoundingClientRect().width);
    boxes.forEach((box, index) => {
      // A box in a hidden pane measures nothing, and snapping nothing to a whole
      // pixel gave the stash's second portrait a zero-width type badge with its
      // word spilling out of it. It is snapped when its pane is shown.
      if (widths[index] > 0) {
        box.style.width = `${Math.ceil(widths[index] / unit - 0.001) * unit}px`;
      }
    });
  }

  /** On a screen just laid out (`relayout`), as `focus` and `refocus` leave it. */
  private moveCursorTo(control: HTMLElement | null, { keepScroll = false } = {}): void {
    if (this.restoreScroll) {
      this.restoreScroll();
      this.restoreScroll = undefined;
      // Restoring a scroll the pane already had fires no scroll event, and the
      // cues were measured while it was too short to scroll that far.
      this.markScrollCues();
    }
    this.placing = true;
    try {
      control?.focus({ preventScroll: keepScroll });
    } finally {
      this.placing = false;
    }
    if (!keepScroll) {
      this.scrollPastTopCut(control);
    }
    // Focus that did not move fires no event, and the help bar was just rebuilt.
    this.showHelpFor(control);
    this.answerLook();
  }

  /**
   * The pointer came to rest on a control, or left it. What the screen answered
   * for is what a sticky preview keeps, and nothing else is: with a thing in
   * hand THE CHEST answers for nothing it is carried across, and a card that
   * remembered the last of those turned to it the moment the thing was put down
   * (a finger's tap beside a packed Potion, 22 Dec 2026).
   */
  private lookAt(control: HTMLElement | null): void {
    const answered = this.onPointed?.(control) !== false;
    if (control && answered && this.stickyPreview) {
      this.look = { key: focusKeyOf(control), shows: control.closest<HTMLElement>('[data-shows]')?.dataset.shows };
    }
  }

  /**
   * Forgets what the pointer last rested on, so the next redraw answers for the
   * cursor: a screen calls it when a key has just done something to the
   * cursor's own thing, or when it asks a question about one.
   */
  public forgetLook(): void {
    this.look = null;
  }

  /**
   * A sticky preview answers again for what the pointer last rested on once a
   * redraw has put the cursor back, so the card does not snap to the cursor's
   * thing after a drag. Found again by its focus key, or failing that by what
   * it shows (a Pokémon dragged from the box onto the stage is the same
   * Pokémon in a new row); gone, the cursor's answer stands.
   */
  private answerLook(): void {
    const look = this.look;
    if (!this.stickyPreview || !look) {
      return;
    }
    const pointable = [...this.root.querySelectorAll<HTMLElement>(POINTABLE)];
    const found =
      (look.key === null ? undefined : pointable.find((control) => focusKeyOf(control) === look.key)) ??
      (look.shows === undefined ? undefined : pointable.find((control) => control.dataset.shows === look.shows));
    if (!found) {
      this.look = null;
      return;
    }
    // The card answers for it; the help line stays the cursor's, which OK presses.
    this.showDetailFor(found);
    this.markScrollCues();
    this.onPointed?.(found);
  }

  /**
   * A control can own a detail pane: `data-shows="x"` on the control, and
   * `data-shown-by="x"` on the pane. Focusing the control swaps the pane in, so
   * a list can stay one line a row and still show the Pokemon it is naming.
   *
   * The swap is scoped to the control's own window, because a screen may hold
   * two lists that each answer for themselves - Bill's shelf and his
   * barter table are one screen and two counters. Swept across the whole
   * screen, pointing at a Potion on the shelf blanked the pane under the barter
   * table, and the table's answer only came back by pointing at the table.
   */
  private showDetailFor(control: HTMLElement | null): void {
    const shows = control?.closest<HTMLElement>('[data-shows]')?.dataset.shows;
    if (shows === undefined) {
      return;
    }
    const group = detailGroupOf(control, this.root);
    let changed = false;
    group.querySelectorAll<HTMLElement>('[data-shown-by]').forEach((pane) => {
      const hidden = pane.dataset.shownBy !== shows;
      if (hidden && !pane.hidden) {
        this.stepOutOf(pane, group);
      }
      changed ||= pane.hidden !== hidden;
      pane.hidden = hidden;
    });
    if (changed) {
      this.relayout();
    }
  }

  /**
   * The cursor is on a control inside a pane the pointer is about to hide - a
   * card's own key, reached with Tab - so it steps back to the row that shows
   * that pane, as Up out of a pane does, answering nothing. Hidden with the
   * cursor in it, the focus fell to the page and the keys had no cursor at all.
   */
  private stepOutOf(pane: HTMLElement, group: HTMLElement): void {
    const active = document.activeElement;
    if (!(active instanceof HTMLElement) || !pane.contains(active)) {
      return;
    }
    const owner = [...group.querySelectorAll<HTMLElement>('[data-shows]')].find(
      (row) => row.dataset.shows === pane.dataset.shownBy && !pane.contains(row) && row.offsetParent !== null,
    );
    if (!owner) {
      return;
    }
    this.placing = true;
    this.stepping = true;
    try {
      owner.focus({ preventScroll: true });
    } finally {
      this.placing = false;
      this.stepping = false;
    }
  }

  private showHelpFor(control: HTMLElement | null): void {
    this.showDetailFor(control);
    this.markScrollCues();
    this.writeHelp(control);
  }

  /** The help bar, saying what this control does - or what the keys do, for none. */
  private writeHelp(control: HTMLElement | null): void {
    const line = this.root.querySelector<HTMLElement>('[data-help-text]');
    if (!line) {
      return;
    }
    line.textContent =
      control?.closest<HTMLElement>('[data-help]')?.dataset.help ?? line.dataset.helpDefault ?? '';
  }

  /**
   * Marks every scrolling pane that has more below the fold, which is what the
   * stylesheet draws its MORE strip on. Asked whenever the cursor or the pointer
   * lands on a control - the focus can scroll a row into view and a detail pane
   * can change height - and whenever a pane scrolls or the screen is resized.
   */
  private markScrollCues(): void {
    const unit = Number.parseFloat(getComputedStyle(this.root).getPropertyValue('--u')) || 0;
    this.root.querySelectorAll<HTMLElement>('.px-scroll').forEach((pane) => {
      // First, because it is what every number below is read off: a pane whose
      // overflow is a line of text's rounding draws no scrollbar (`data-flush`).
      const style = getComputedStyle(pane);
      pane.toggleAttribute(
        'data-flush',
        unit > 0 &&
          fitsItsBox(
            {
              scrollHeight: pane.scrollHeight,
              scrollWidth: pane.scrollWidth,
              boxHeight:
                pane.offsetHeight - Number.parseFloat(style.borderTopWidth) - Number.parseFloat(style.borderBottomWidth),
              boxWidth:
                pane.offsetWidth - Number.parseFloat(style.borderLeftWidth) - Number.parseFloat(style.borderRightWidth),
            },
            unit,
          ),
      );
      if (unit > 0 && settledScrollTop(pane, unit) !== pane.scrollTop) {
        pane.scrollTop = settledScrollTop(pane, unit);
      }
      if (pane.hasAttribute('data-squares')) {
        markSquaresPane(pane, unit);
        return;
      }
      const scrolled = unit > 0 && pane.scrollTop > 0.5;
      const more = unit > 0 && hasMoreBelow(pane, unit);
      if (pane.hasAttribute('data-reads')) {
        markReadingPane(pane, scrolled || more);
      }
      const box = pane.getBoundingClientRect();
      const rows = scrolled || more ? scrollRowsOf(pane) : [];
      this.markTopCut(pane, box, rows, scrolled ? unit : 0);
      pane.querySelectorAll<HTMLElement>('[data-folded]').forEach((element) => {
        element.removeAttribute('data-folded');
        element.style.removeProperty('clip-path');
      });
      if (!more) {
        pane.removeAttribute('data-more');
        pane.style.removeProperty('--more-cover');
        return;
      }
      const cover = scrollCoverHeight(box, rows, unit);
      pane.style.setProperty('--more-cover', `${cover}px`);
      // The row the cursor is on is never folded under the strip: on MY PC a
      // lone Pokémon crossed the strip's line, went under it whole, and the
      // cursor stood on nothing anybody could see (the harbour re-critic). The
      // pane scrolls it clear, and the scroll asks all this again.
      const focused = document.activeElement;
      if (focused instanceof HTMLElement && standsOnARowOf(pane, focused)) {
        const by = scrollClearOfStripBy(
          focused.getBoundingClientRect(),
          box.top + (Number.parseFloat(pane.style.scrollPaddingTop) || 0),
          box.bottom - cover,
        );
        if (by > 0 && pane.scrollTop + pane.clientHeight < pane.scrollHeight - 0.5) {
          pane.scrollTop += by;
        }
      }
      // The strip is as tall as the row it was raised to cover, which is not
      // always far enough for the row beside it: a pane in two columns whose
      // lines do not share a rhythm (Bill's, a price beside a note) was folded
      // through the middle of the other column's line. That line is clipped off
      // from its own top, so the fold leaves it whole or leaves it out.
      const folded = foldedRows(box, rows, box.bottom - cover);
      for (const { element, top } of folded) {
        element.setAttribute('data-folded', '');
        element.style.clipPath = `inset(0 0 ${element.getBoundingClientRect().bottom - top}px 0)`;
      }
      // A label over a column whose rows are all below the strip heads nothing
      // there, even with the next column's rows still drawn beside it: the
      // loadout's dossier ended on STATS beside the last move, with none of
      // the stats under it. The strip stays where the other column needs it,
      // and the label is left out of its own column. A row the fold has just
      // clipped away is gone as surely: Brock's pane at 800x600 kept PRICE
      // over an empty column once its first line was folded out.
      for (const { element } of headingsOrphanedInColumn(box, rows, box.bottom - cover, folded)) {
        element.setAttribute('data-folded', '');
        element.style.clipPath = 'inset(0 0 100% 0)';
      }
      // The strip says how much is down there, because "there is more" is not
      // the same answer as "there are nine more": the first leaves a player
      // guessing whether the thing they want is one row down or off the end of
      // a list they cannot see the size of.
      const entries = scrollEntries<Element>(
        [...pane.querySelectorAll(SCROLL_ENTRIES)],
        pane,
        (entry, selector) => entry.closest(selector),
        (outer, inner) => outer.contains(inner),
      ).map((row) => ({ bottom: entryBottom(row) }));
      pane.setAttribute('data-more', moreLabel(entries, box.bottom - cover));
    });
  }

  /**
   * The browser scrolls the cursor's row into view by just enough to show it,
   * which walking down a list of rows of different heights leaves the row
   * above cut by a few pixels - and a cut row is hidden whole (`markTopCut`),
   * so walking down Bill's barter table left a blank band nearly a row deep
   * over its stones. The pane scrolls on past the cut row instead, whenever
   * that keeps the cursor's row whole.
   */
  private scrollPastTopCut(control: HTMLElement | null): void {
    const pane = control ? scrollingAncestor(control, this.root) : null;
    const unit = Number.parseFloat(getComputedStyle(this.root).getPropertyValue('--u')) || 0;
    if (!control || !pane || unit <= 0 || pane.scrollTop <= 0.5) {
      return;
    }
    const head = Number.parseFloat(pane.style.scrollPaddingTop) || 0;
    const further = scrollPastTopCutBy(pane.getBoundingClientRect(), head, scrollRowsOf(pane), unit, {
      top: control.getBoundingClientRect().top,
    });
    if (further > 0) {
      pane.scrollTop += further;
    }
  }

  /**
   * The pane's top edge, given the same care as its foot. The cursor scrolls a
   * row into view by just enough to show it, so walking down Brock's ladder
   * left the row above it sliced through its name at the top of the pane - a
   * row with no top half, which reads as a fault rather than as "more above".
   * Nothing is drawn there, because the pane's heading already sits above it:
   * the sliver is simply not shown (`.px-scroll[data-above]`), down to the
   * first whole row. Measured below a sticky head, which is where rows are cut.
   */
  private markTopCut(
    pane: HTMLElement,
    box: DOMRect,
    rows: readonly { readonly top: number; readonly bottom: number; readonly ink?: number }[],
    unit: number,
  ): void {
    const head = Number.parseFloat(pane.style.scrollPaddingTop) || 0;
    const cover = unit > 0 ? scrollTopCoverHeight(box, head, rows, unit) : 0;
    if (cover <= 0) {
      pane.removeAttribute('data-above');
      return;
    }
    pane.setAttribute('data-above', '');
    pane.style.setProperty('--above-head', `${head}px`);
    pane.style.setProperty('--above-cover', `${cover}px`);
    // A mask would take the top of the scrollbar's track with the rows, so
    // the stylesheet leaves the bar's own width drawn.
    pane.style.setProperty('--above-bar', `${Math.max(0, pane.offsetWidth - pane.clientWidth)}px`);
  }
}

/**
 * A pane of squares - THE CHEST's - says it has more below on a strip under
 * it, never on one over it. A list's strip is raised to cover a row it would
 * cut, and its top edge hides a row it cuts; over squares that hid a whole row
 * of the very squares a thing is put down on, and scrolled it back again: a
 * thing let go on the chest's bottom row grew it a row, the strip went up over
 * that row, and scrolling down one brought it back and scrolling up took it
 * away (the captain, 12 Dec 2026). So every square of the pane is drawn
 * whatever it is scrolled to, cut by the pane's edge as a square in a box is,
 * and the strip is drawn by the pane's own window (`[data-squares-more]`),
 * which keeps its room under the pane whether or not there is more below - a
 * strip that came only once the chest outgrew its pane shrank the pane as a
 * thing landed on its last row, and cut that very thing in half on a phone.
 */
export function markSquaresPane(pane: HTMLElement, unit: number): void {
  pane.removeAttribute('data-above');
  pane.removeAttribute('data-more');
  pane.style.removeProperty('--more-cover');
  const window = pane.parentElement;
  if (!window) {
    return;
  }
  if (unit <= 0 || pane.hasAttribute('data-flush') || !hasMoreBelow(pane, unit)) {
    window.setAttribute('data-squares-more', '');
    return;
  }
  const fold = pane.getBoundingClientRect().bottom;
  const entries = [...pane.querySelectorAll<HTMLElement>(SCROLL_ENTRIES)].map((entry) => ({
    bottom: entry.getBoundingClientRect().bottom,
  }));
  window.setAttribute('data-squares-more', moreLabel(entries, fold));
}

/**
 * How much of a scrolled pane's top to leave undrawn so that no row is shown
 * cut through its waist: from the line the rows scroll under (the pane's top,
 * below any sticky head) down to the foot of the lowest row that line runs
 * through, in whole game pixels. Zero when the line falls between rows, and
 * zero for a row so tall that hiding its sliver would hide most of the pane.
 */
export function scrollTopCoverHeight(
  pane: { readonly top: number; readonly bottom: number },
  head: number,
  rows: readonly { readonly top: number; readonly bottom: number; readonly ink?: number }[],
  unit: number,
): number {
  const line = pane.top + head;
  // Less than half a game pixel off a row's top is not a cut anybody can see.
  // A list shrunk to make room for its dossier can be a screen pixel shorter
  // than what is in it, so the cursor arriving on its first row scrolls it by
  // that one pixel - and read as a cut, the box strip at the top of the
  // Pokémon Center's list was hidden whole, Sort and Find and all.
  const slack = Math.max(0.5, unit / 2);
  // A row reaches as far down as its text is drawn, which in Orange Kid is
  // past its line box: masked to the box, the top of the map maker's side
  // column showed the foot of a cut line's `g` over the next line.
  const reach = (row: { readonly bottom: number; readonly ink?: number }) => Math.max(row.bottom, row.ink ?? row.bottom);
  const cut = rows.filter((row) => row.top < line - slack && reach(row) > line + 0.5);
  if (cut.length === 0) {
    return 0;
  }
  const cover = Math.max(...cut.map(reach)) - line;
  if (cover > ((pane.bottom - line) * 3) / 4) {
    return 0;
  }
  return Math.ceil(cover / unit - 0.001) * unit;
}

/**
 * How far to scroll a pane so that the cursor's row comes out from under the
 * MORE strip at its foot (`strip`, the strip's top edge) - but never so far
 * that the row's own top goes up past the line rows scroll under (`line`). A
 * row taller than the room between them stands with its top whole and its
 * foot under the strip: scrolled all the way clear, TEACH A MOVE's first card
 * had its name cut through by the heading at 1920x1080, a row with no top half
 * (the visual hunt, 6 Dec 2026).
 */
export function scrollClearOfStripBy(
  cursor: { readonly top: number; readonly bottom: number },
  line: number,
  strip: number,
): number {
  const under = cursor.bottom - strip;
  if (under <= 0.5) {
    return 0;
  }
  return Math.max(0, Math.min(Math.ceil(under), Math.floor(cursor.top - line)));
}

/**
 * How much further to scroll a pane so that its top edge cuts no row, when
 * that leaves the cursor's row whole below the edge: the depth the cut would
 * be covered to (`scrollTopCoverHeight`), or zero when there is no cut or the
 * cursor's row would go under the edge with it.
 */
export function scrollPastTopCutBy(
  pane: { readonly top: number; readonly bottom: number },
  head: number,
  rows: readonly { readonly top: number; readonly bottom: number; readonly ink?: number }[],
  unit: number,
  cursor: { readonly top: number },
): number {
  const cover = scrollTopCoverHeight(pane, head, rows, unit);
  if (cover <= 0) {
    return 0;
  }
  const slack = Math.max(0.5, unit / 2);
  return cursor.top - cover >= pane.top + head - slack ? cover : 0;
}

/** A scrolling pane's rows as the fold and the top cut measure them. */
function scrollRowsOf(pane: HTMLElement) {
  return [...pane.querySelectorAll<HTMLElement>(SCROLL_ROWS)]
    .flatMap((element) => rowPieces<HTMLElement>(element, DOM_ROW_TREE))
    .flatMap((element) =>
      (element.classList.contains('px-wrap') ? lineBoxes(element) : [elementBox(element)]).map(
        ({ top, bottom, ink, left, right }) => ({
          top,
          bottom,
          ink,
          left,
          right,
          element,
          heading: headsWhatFollows(element.classList),
        }),
      ),
    );
}

/**
 * What the MORE strip says: how many of a pane's entries are not wholly above
 * it. An entry is a row a player could put the cursor on - a heading in a list
 * is not one of them, because nobody is looking for a heading.
 */
export function moreLabel(entries: readonly { readonly bottom: number }[], fold: number): string {
  const hidden = entries.filter((entry) => entry.bottom > fold + 0.5).length;
  return hidden > 0 ? `${hidden} MORE` : 'MORE';
}

/**
 * What a scrolling pane's rows are: the things a cut must never go through the
 * middle of. A line of a dossier is one of them - the pane under a list of
 * Pokemon is made of single lines rather than of rows, and at the smallest
 * stage the fold ran through `Level 5 · 17/17 HP` and left its top half drawn
 * with no bottom edge. A shop's detail pane is the same kind of pane - its
 * label, its sentences and each line of its price - and the fold ran through
 * Bill's refusal the same way. A dossier's portrait and its types are one
 * block, because a dossier now grows into the room a list leaves and the fold
 * came to rest across the figure's middle. The map maker's side column is a
 * window of checks over the chosen thing's panel, and the fold went through
 * a check's last line and through the panel's heading (playtest 45). A stat
 * is a `dt` and a `dd` rather than a `small`, so the fold went through the
 * middle of a dossier's `Attack 7 Defense 16` line until each was named here.
 * The drop-in's facts (Wild, Fights, Doors...) are the same `dt` and `dd`, and
 * at the smallest stage the fold went through `Doors 5 held`. HELP's key
 * lines are list items (`.cs-key`), and at 1920x1080 the fold went through
 * the last of two cards' lines, their top halves drawn over the strip.
 */
export const SCROLL_ROWS =
  'button, .px-row, .px-item-tile, .px-subheading, .px-empty, p, .cs-key, .px-dossier-body :is(small, .px-stats > .px-stat), .dropin-facts > div, .px-dossier-figure, .shop-detail-body :is(.px-label, .px-wrap, .shop-price-list > div), .maker-side :is(.px-heading, .maker-check .px-wrap, .maker-check .px-note, .maker-field > span, .px-field)';

/**
 * The lines a run of wrapped copy is set in, top to bottom. A `.px-wrap`
 * sentence is one element however many lines it wraps onto, and taken whole
 * the strip either covered all of it - at the smallest stage a shop's pane
 * was its two labels and nothing else - or, taller than the rule allows, cut
 * through the middle of one of its lines. The fold may fall between any two
 * of them; it is a line's waist it must not go through.
 */
function lineBoxes(element: HTMLElement): RowBox[] {
  const range = document.createRange();
  range.selectNodeContents(element);
  // A text fragment's rectangle is the face's content area, which in Orange
  // Kid is taller than the line it sits on and overlaps the lines either side
  // of it: measured that way, the fold went three pixels into the line above.
  // The line box is the line height, centred where the content area is. The
  // content area's foot is kept as the line's `ink`: a descender is drawn down
  // to it, past the line box, so it is how far a line shows below its box.
  const height = Number.parseFloat(getComputedStyle(element).lineHeight);
  const { left, right } = element.getBoundingClientRect();
  const lines: RowBox[] = [];
  for (const rect of [...range.getClientRects()].sort((a, b) => a.top - b.top)) {
    if (rect.height <= 0) {
      continue;
    }
    const middle = (rect.top + rect.bottom) / 2;
    const half = Number.isFinite(height) ? height / 2 : rect.height / 2;
    const line = lines.at(-1);
    // Fragments of one line share its middle; the next line's is below it.
    if (line && middle < line.bottom) {
      line.bottom = Math.max(line.bottom, middle + half);
      line.ink = Math.max(line.ink, rect.bottom);
    } else {
      lines.push({ top: middle - half, bottom: middle + half, ink: Math.max(middle + half, rect.bottom), left, right });
    }
  }
  return lines.length > 0 ? lines : [elementBox(element)];
}

/** A row's box, and how far its own text is drawn below it (`lineBoxes`). */
interface RowBox {
  top: number;
  bottom: number;
  ink: number;
  left: number;
  right: number;
}

/**
 * Where an element's content ends: its box less the padding and border under
 * it. A row is cut only where what is in it is, and a row whose text ends above
 * the strip's line had only its padding in the strip's band - yet measured to
 * the edge of its box it was counted as cut and the strip was raised over it
 * whole. Bill's shelf at 960x600 showed POKé BALL, then a blank band a row deep
 * over the POTION it hid, then 4 MORE (break-it test, 23 Nov 2026).
 */
export function contentBottom(element: Element, box: { readonly bottom: number } = element.getBoundingClientRect()): number {
  const style = getComputedStyle(element);
  const under = (Number.parseFloat(style.paddingBottom) || 0) + (Number.parseFloat(style.borderBottomWidth) || 0);
  return box.bottom - under;
}

/**
 * Where an entry's content ends, for the strip's count: a row of Bill's shelf
 * is a pair - the row's button and its counter - in a wrapper with no padding
 * of its own, so it is measured by the buttons in it.
 */
function entryBottom(entry: Element): number {
  const buttons = entry.matches('button') ? [entry] : [...entry.querySelectorAll('button')];
  return buttons.length > 0 ? Math.max(...buttons.map((button) => contentBottom(button))) : contentBottom(entry);
}

/** An element measured whole as one row - to where its content ends - its text's reach included. */
function elementBox(element: HTMLElement): RowBox {
  const box = element.getBoundingClientRect();
  const { top, left, right } = box;
  const bottom = contentBottom(element, box);
  // Only text that is drawn: an icon's name for a screen reader is clipped to
  // nothing, but its line box still hangs below the icon, and counted as ink
  // it made every row with an icon reach half a row lower than it does - so a
  // pocket heading scrolled to the top of YOUR THINGS was masked as cut.
  const text: number[] = [];
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.parentElement?.closest('.visually-hidden')) {
      continue;
    }
    const range = document.createRange();
    range.selectNodeContents(node);
    for (const rect of range.getClientRects()) {
      if (rect.height > 0) {
        text.push(rect.bottom);
      }
    }
  }
  return { top, bottom, ink: Math.max(bottom, ...text), left, right };
}

/** How `rowPieces` sees a tree of elements: what is in one, and what kind of thing each is. */
export interface RowTree<Node> {
  readonly children: (node: Node) => readonly Node[];
  /** A run of wrapped copy, which the fold may fall between the lines of. */
  readonly wraps: (node: Node) => boolean;
  /** Holds a run of wrapped copy somewhere inside it. */
  readonly holdsWrap: (node: Node) => boolean;
  /** A row that is wrapped copy beside its icon and tag rather than a control. */
  readonly isTextRow: (node: Node) => boolean;
}

/**
 * What a fold has to keep whole in one of a pane's rows: the row itself, unless
 * it is a row of wrapped copy, which is its own lines beside its icon and tag.
 * The result screen's contract is one row of four or five lines, and taken
 * whole a pane that overflowed by one line of it covered the row and its
 * heading with a blank strip - the contract, the thing the raid was for, gone
 * from the screen the moment the MORE cue arrived. A control stays whole: a
 * button with no lower edge is the fault this rule exists to prevent.
 */
export function rowPieces<Node>(row: Node, tree: RowTree<Node>): Node[] {
  if (!tree.isTextRow(row) || !tree.holdsWrap(row)) {
    return [row];
  }
  const pieces = (node: Node): Node[] =>
    tree.wraps(node) ? [node] : tree.holdsWrap(node) ? tree.children(node).flatMap(pieces) : [node];
  return tree.children(row).flatMap(pieces);
}

const DOM_ROW_TREE: RowTree<HTMLElement> = {
  children: (node) => [...node.children].filter((child): child is HTMLElement => child instanceof HTMLElement),
  wraps: (node) => node.classList.contains('px-wrap'),
  holdsWrap: (node) => node.querySelector('.px-wrap') !== null,
  isTextRow: (node) => node.matches('.px-row:not(button)') && node.querySelector('button') === null,
};

/** What the strip counts: the entries a player is looking for, not the bands between them. */
const SCROLL_ENTRIES = 'button, .px-empty';

/**
 * A row of a list, which is one entry however many buttons are in it - a pair
 * first, because the row button in one is itself a `.px-row`.
 */
const SCROLL_ENTRY_ROWS = ['.px-pair', '.px-row'];

/**
 * The entries a pane's MORE strip counts, one per row: a supply in the loadout
 * is a row with a count selector in it, and Bill's shelf a row beside one, so
 * counted by button a list of seven supplies said `14 MORE` (playtest 6 B6).
 * A control in no row of the pane is an entry of its own.
 */
export function scrollEntries<Entry>(
  controls: readonly Entry[],
  pane: Entry,
  closest: (entry: Entry, selector: string) => Entry | null,
  contains: (outer: Entry, inner: Entry) => boolean,
): Entry[] {
  return [
    ...new Set(
      controls.map((control) => {
        const row = SCROLL_ENTRY_ROWS.map((selector) => closest(control, selector)).find(
          (found) => found !== null && found !== pane && contains(pane, found),
        );
        return row ?? control;
      }),
    ),
  ];
}

/**
 * How tall the MORE strip on a pane's foot must be so that no row is left half
 * drawn above it: from the top of the first row the pane's bottom edge (less the
 * strip's own minimum) runs through, down to the edge, in whole game pixels. A
 * row cut through its waist - a price with its top half missing, a button with
 * no lower edge - reads as a fault rather than as "more below", and the strip is
 * already the cue, so it takes the whole row rather than the bottom of it. A row
 * taller than half the pane is left to be cut: covering it would hide the pane.
 */
/**
 * The window a control's detail pane lives in - the nearest `.px-window` that
 * actually holds one, not simply the nearest one.
 *
 * `.px-window` is the frame, and a button or a chip wears it too (a window that
 * is also a button keeps its frame). So `closest('.px-window')` from a chip or
 * from the NOT NOW button on Bill's armed deal returns *that control*,
 * whose own subtree holds no panes at all - and the pane under the list stopped
 * answering for the thing being asked about. Walking up until a window with a
 * pane in it is found skips the control-shaped ones; a screen with no panes at
 * all falls back to the root, where there is nothing to swap either way.
 */
/** What a control is to the detail panes around it; see `DetailRef`. */
function detailRefOf(control: HTMLElement): DetailRef {
  const shows = control.closest<HTMLElement>('[data-shows]')?.dataset.shows;
  const inPane = control.closest<HTMLElement>('[data-shown-by]')?.dataset.shownBy;
  return {
    ...(shows === undefined ? {} : { shows }),
    ...(inPane === undefined ? {} : { inPane }),
    actionable: control.getAttribute('aria-disabled') !== 'true',
  };
}

function detailGroupOf(control: HTMLElement | null, root: HTMLElement): HTMLElement {
  for (
    let node = control?.closest<HTMLElement>('.px-window') ?? null;
    node !== null;
    node = node.parentElement?.closest<HTMLElement>('.px-window') ?? null
  ) {
    if (node.querySelector('[data-shown-by]')) {
      return node;
    }
  }
  return root;
}

/**
 * The rows a pane's fold still goes through once its MORE strip is drawn, each
 * with the top of the line it is cut through at, so that line and everything
 * below it in the row can be left out. Only within the reach the strip itself
 * has (three quarters of the pane): a row cut higher than that is the one the
 * strip leaves cut rather than hide the pane, and clipping it would do the same.
 */
export function foldedRows<Row extends { readonly top: number; readonly bottom: number }>(
  pane: { readonly top: number; readonly bottom: number },
  rows: readonly Row[],
  fold: number,
): Row[] {
  const reach = pane.bottom - ((pane.bottom - pane.top) * 3) / 4;
  return rows.filter((row) => row.top < fold - 0.5 && row.bottom > fold + 0.5 && row.top >= reach);
}

export function scrollCoverHeight(
  pane: { readonly top: number; readonly bottom: number },
  rows: readonly { readonly top: number; readonly bottom: number; readonly heading?: boolean }[],
  unit: number,
): number {
  const minimum = MORE_STRIP_UNITS * unit;
  const line = pane.bottom - minimum;
  const cut = rows.filter((row) => row.top < line - 0.5 && row.bottom > line + 0.5 && row.top >= pane.top);
  let top = Math.min(line, ...cut.map((row) => row.top));
  // A heading is never the last thing above the strip: with every row of its
  // part below the fold it heads nothing, and the drop-in screen's pane ended
  // on ERRANDS over a strip, which reads as a list of no errands. It goes under
  // the strip with its rows, and the strip counts them.
  for (let heading = orphanedHeading(rows, pane.top, top); heading; heading = orphanedHeading(rows, pane.top, top)) {
    top = heading.top;
  }
  const cover = pane.bottom - top;
  if (cover > ((pane.bottom - pane.top) * 3) / 4) {
    return minimum;
  }
  return Math.ceil(cover / unit - 0.001) * unit;
}

/**
 * Whether a row is a heading over the rows under it, and so never the last
 * line above a MORE strip: a list's `.px-subheading` band, and the small
 * `.px-label` a pane names its parts with. Only the band counted, and the raid
 * party's pane at the smallest stage ended on STATS over its strip, which
 * reads as a Pokemon with no stats.
 */
export function headsWhatFollows(classes: { contains(name: string): boolean }): boolean {
  return classes.contains('px-subheading') || classes.contains('px-label');
}

/**
 * The heading standing last above a fold with nothing of its own beside or
 * under it still drawn, if there is one.
 */
function orphanedHeading<Row extends { readonly top: number; readonly bottom: number; readonly heading?: boolean }>(
  rows: readonly Row[],
  paneTop: number,
  fold: number,
): Row | undefined {
  const above = rows.filter((row) => row.top >= paneTop && row.bottom <= fold + 0.5);
  const heading = above
    .filter((row) => row.heading)
    .reduce<Row | undefined>((lowest, row) => (!lowest || row.bottom > lowest.bottom ? row : lowest), undefined);
  if (!heading || heading.top <= paneTop + 0.5) {
    return undefined;
  }
  return above.some((row) => !row.heading && row.bottom > heading.top + 0.5) ? undefined : heading;
}

/**
 * The headings above a fold whose own column - the rows under them that share
 * some of their width - has rows and none of them drawn: each one below the
 * fold, or among the `folded` rows the fold has clipped out of view. A list's
 * band spans the pane, so for it this is `orphanedHeading`'s question; a
 * pane's `.px-label` heads one column of two, and the other column's rows
 * beside it are not its own.
 */
export function headingsOrphanedInColumn<
  Row extends {
    readonly top: number;
    readonly bottom: number;
    readonly left: number;
    readonly right: number;
    readonly heading?: boolean;
  },
>(pane: { readonly top: number }, rows: readonly Row[], fold: number, folded: readonly Row[] = []): Row[] {
  return rows.filter((heading) => {
    if (!heading.heading || heading.top <= pane.top + 0.5 || heading.bottom > fold + 0.5) {
      return false;
    }
    const own = rows.filter(
      (row) =>
        !row.heading &&
        row.top >= heading.bottom - 0.5 &&
        row.left < heading.right - 0.5 &&
        row.right > heading.left + 0.5,
    );
    // Its rows run until the next heading in the same column.
    const next = rows
      .filter(
        (row) =>
          row !== heading &&
          row.heading &&
          row.top >= heading.bottom - 0.5 &&
          row.left < heading.right - 0.5 &&
          row.right > heading.left + 0.5,
      )
      .reduce((nearest, row) => Math.min(nearest, row.top), Number.POSITIVE_INFINITY);
    const part = own.filter((row) => row.top < next - 0.5);
    return part.length > 0 && part.every((row) => row.top >= fold - 0.5 || folded.includes(row));
  });
}

/**
 * Height of the MORE strip in game pixels when nothing is cut: one line of the
 * one type size, plus the rule above it. It carries a count now, so it is a line
 * of writing rather than an arrow in the margin - see `.px-scroll[data-more]::after`.
 */
const MORE_STRIP_UNITS = 13;

/**
 * Whether a scrolling pane still has content under its bottom edge.
 *
 * Measured in *game* pixels, because that is the size of the smallest thing
 * that can be down there: rows are laid out from text, so a pane routinely
 * overflows itself by a fraction of a game pixel, and asking whether that is
 * more than one *screen* pixel gave a different answer at every scale - the
 * Bill's shelf fitted its five rows at 2x and grew a MORE strip over the
 * fifth at 4x, off half a game pixel of rounding.
 */
export function hasMoreBelow(
  pane: {
    readonly scrollHeight: number;
    readonly clientHeight: number;
    readonly scrollTop: number;
  },
  unit = 1,
): boolean {
  return pane.scrollHeight - pane.clientHeight - pane.scrollTop > Math.max(1, unit);
}

/**
 * Whether everything in a pane fits the box it stands in, scrollbars or none.
 *
 * Orange Kid's content area is deeper than the 12-pixel line every row is set
 * on, so the last line of a pane overflows it by a screen pixel or so with
 * nothing drawn there - the rounding `hasMoreBelow` already reads as nothing.
 * A browser that draws its scrollbars (Windows) draws one for it all the same,
 * and that scrollbar took the width a list's columns or a pack's grid had been
 * laid out in, a second one took the height, and the MORE strip covered the
 * rest: the final check showed three entries cut through their middles over an
 * empty screen (the owner's playtest, 2026-10-13). Measured against the box
 * the pane stands in rather than the room inside its scrollbars, so the answer
 * is the same whether the browser has drawn them yet or not; a pane it answers
 * yes for is `data-flush` and clips instead of scrolling.
 */
export function fitsItsBox(
  pane: {
    readonly scrollHeight: number;
    readonly scrollWidth: number;
    readonly boxHeight: number;
    readonly boxWidth: number;
  },
  unit = 1,
): boolean {
  const rounding = Math.max(1, unit);
  return pane.scrollHeight - pane.boxHeight <= rounding && pane.scrollWidth - pane.boxWidth <= rounding;
}

/**
 * Where a scrolling pane belongs once the browser has moved it: where it is,
 * unless it holds nothing out of sight even from the top - an overflow of
 * under a game pixel is a line of text's rounding, as `hasMoreBelow` says -
 * in which case at the top. Such a pane can still be scrolled by its rounding,
 * and the cursor's `scroll-padding-bottom` does it: in a 1280x800 window the
 * Pokemon Center's list scrolled one pixel as it opened, which cut the strip
 * over its rows, and the cover over a cut row hid all of that strip but its
 * rules - Sort, Find and the box with no words on them.
 */
export function settledScrollTop(
  pane: {
    readonly scrollHeight: number;
    readonly clientHeight: number;
    readonly scrollTop: number;
  },
  unit = 1,
): number {
  const fromTheTop = { scrollHeight: pane.scrollHeight, clientHeight: pane.clientHeight, scrollTop: 0 };
  return hasMoreBelow(fromTheTop, unit) ? pane.scrollTop : 0;
}

/** Everything on a pixel-ui screen that takes its width from the words inside it. */
/**
 * Makes a `data-reads` pane a cursor stop while it overflows, and takes the
 * stop away once everything in it fits. A pane with a control inside is never
 * one: its rows are the stops, and the focus scrolls them into view.
 */
function markReadingPane(pane: HTMLElement, overflows: boolean): void {
  const reads = overflows && !pane.querySelector('button:not([disabled]), input:not([disabled])');
  if (reads) {
    pane.tabIndex = -1;
  } else {
    pane.removeAttribute('tabindex');
  }
}

/**
 * Whether the cursor stands on a row inside a pane, which the pane then keeps
 * clear of its MORE strip - and not on the pane itself. A pane of words that
 * is read on through (`data-reads`) holds the focus itself, `contains` counts
 * a node as inside itself, and its own foot is always "under" its own strip:
 * so every scroll that left more below pushed it on by the strip's height
 * again, and a pane read down to its foot could never be read back up (HELP
 * and the raid's ledger, 27 Nov 2026).
 */
export function standsOnARowOf<T extends { contains(other: T): boolean }>(pane: T, focused: T): boolean {
  return focused !== pane && pane.contains(focused);
}

/** How far one press of Up or Down reads on through a pane: one row's height. */
export const READ_STEP_UNITS = 16;

/**
 * Where a press of Up or Down leaves a reading pane's scroll, or null where the
 * pane has nothing further that way and the cursor should move on instead.
 *
 * Without it the result screen's ledger had no control in it to walk to, so
 * the arrow keys never reached it and the end of a long contract could only be
 * read with the mouse wheel.
 */
export function readOn(
  pane: { readonly scrollTop: number; readonly scrollHeight: number; readonly clientHeight: number },
  direction: 'up' | 'down',
  unit = 1,
): number | null {
  const bottom = Math.max(0, pane.scrollHeight - pane.clientHeight);
  const step = READ_STEP_UNITS * unit;
  if (direction === 'down') {
    return hasMoreBelow(pane, unit) ? Math.min(bottom, pane.scrollTop + step) : null;
  }
  return pane.scrollTop > 0.5 ? Math.max(0, pane.scrollTop - step) : null;
}

const TEXT_SIZED_BOXES = '.px-name, .px-tag, .px-button, .px-chip, .px-back, .px-type, .px-place, .px-rail li';

/**
 * Game pixels between two columns of a list. Four, as every gap on these
 * screens is: it is the stylesheet's own `--u * 4` and the width of the space
 * a window leaves round what is in it.
 */
export const COLUMN_GAP_UNITS = 4;

/** A control is the same control across renders if it carries the same wiring. */
/** What `redrawKeepingScroll` needs of a screen: its markup and its elements. */
export interface RedrawnRoot {
  innerHTML: string;
  querySelectorAll(selector: '[class]'): Iterable<{ getAttribute(name: 'class'): string | null; scrollTop: number }>;
}

/**
 * Puts new markup into a screen and scrolls each new element as far as the
 * old element in its place was. An element's place is its classes and how
 * many elements with the same classes came before it, which is stable across
 * two drawings of one screen.
 */
export function redrawKeepingScroll(root: RedrawnRoot, markup: string): () => void {
  const kept = new Map<string, number>();
  for (const [key, element] of keyedByClasses(root)) {
    if (element.scrollTop > 0) {
      kept.set(key, element.scrollTop);
    }
  }
  root.innerHTML = markup;
  const restore = (): void => {
    for (const [key, element] of keyedByClasses(root)) {
      const top = kept.get(key);
      if (top !== undefined) {
        element.scrollTop = top;
      }
    }
  };
  restore();
  // A pane is laid out into columns only in the next frame (`layoutColumns`),
  // and until then it may be too short to scroll as far: the caller restores
  // again once it is laid out.
  return restore;
}

function keyedByClasses(root: RedrawnRoot): Map<string, { scrollTop: number }> {
  const seen = new Map<string, number>();
  const keyed = new Map<string, { scrollTop: number }>();
  for (const element of root.querySelectorAll('[class]')) {
    const classes = element.getAttribute('class') ?? '';
    const nth = seen.get(classes) ?? 0;
    seen.set(classes, nth + 1);
    keyed.set(`${classes}#${nth}`, element);
  }
  return keyed;
}

/**
 * The area of the screen a control is in, for Tab: its outermost framed window
 * that is not itself a control - the supplies, the pack, the bar under them -
 * named by its class and its place among the screen's windows, which survive a
 * redraw. A control in no window is in the screen's own area.
 */
function areaOf(control: HTMLElement, root: HTMLElement): string {
  let area: HTMLElement | null = null;
  for (let node = control.parentElement; node && node !== root; node = node.parentElement) {
    if (node.classList.contains('px-window') && !node.matches(CURSOR_CONTROLS)) {
      area = node;
    }
  }
  if (!area) {
    return 'screen';
  }
  const windows = [...root.querySelectorAll('.px-window')];
  return `${area.className}#${windows.indexOf(area)}`;
}

/** Keys held with another rather than pressed for themselves. */
const MODIFIER_KEYS: ReadonlySet<string> = new Set(['Shift', 'Control', 'Alt', 'Meta']);

/**
 * The nearest ancestor that scrolls its own contents, or null. A control inside
 * one reports a position the pane may not be showing, which is why a vertical
 * move is kept inside it - see `FocusRect.group` in `spatialFocus.ts`.
 */
function scrollingAncestor(control: HTMLElement, root: HTMLElement): HTMLElement | null {
  for (let node = control.parentElement; node && node !== root; node = node.parentElement) {
    const overflow = getComputedStyle(node).overflowY;
    if ((overflow === 'auto' || overflow === 'scroll') && node.scrollHeight > node.clientHeight) {
      return node;
    }
  }
  return null;
}
