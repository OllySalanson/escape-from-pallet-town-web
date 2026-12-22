import type Phaser from 'phaser';
import { WINDOW_PAPER, WINDOW_INK_VALUE, drawPixelWindow, toCssColor, type PixelWindowRect } from './pixelWindow';
import { GAME_FONT } from './gameFont';
import { CHIP_FONT_SIZE } from './screenType';
import { iconTextureKey, itemIconName } from './icons';
import type { SearchRow } from '../world/cacheSearch';
import { prefersReducedMotion } from './reducedMotion';
import { addKeyedLine, type KeyedLine } from './keyedLine';
import { overlaps, type Rect } from './labelPlacement';
import { touchPlay } from '../input/touchPlay';

/**
 * One line of the panel that names a key, each key a keycap as every keys
 * line in the game is drawn: typed as "[1] REPEL" and "[1-2] TAKE [SPACE] ALL"
 * it read as nothing else on screen did (the visual hunt, 6 Dec 2026). The
 * panel is drawn again every frame it slides and fills, so the line is built
 * again only when its words or ink change, and otherwise only moved.
 */
class KeyedSlot {
  private said = '';
  private ink = -1;
  private line: KeyedLine | null = null;

  private readonly scene: Phaser.Scene;
  private readonly ownTaps: boolean;

  /** `ownTaps` for a row, which a mouse drags to the pack and a finger takes by its whole width (`SearchPanel.rowAt`). */
  constructor(scene: Phaser.Scene, ownTaps = false) {
    this.scene = scene;
    this.ownTaps = ownTaps;
  }

  set(said: string, ink: number): this {
    if (said !== this.said || ink !== this.ink || !this.line) {
      this.line?.container.destroy();
      this.said = said;
      this.ink = ink;
      this.line = addKeyedLine(this.scene, 0, 0, said, { fontFamily: GAME_FONT, fontSize: CHIP_FONT_SIZE, color: toCssColor(ink), capFill: ink, capInk: toCssColor(WINDOW_PAPER), ownTaps: this.ownTaps });
      this.line.container.setScrollFactor(0, 0, true).setDepth(SEARCH_PANEL_DEPTH + 1).setVisible(false);
    }
    return this;
  }

  get width(): number {
    return this.line?.width ?? 0;
  }

  get height(): number {
    return this.line?.height ?? 0;
  }

  /** Its top on the screen, as a text's: `stackedFinds.mjs` taps a row there on a phone. */
  get y(): number {
    return this.line?.container.y ?? 0;
  }

  place(x: number, y: number): void {
    this.line?.container.setPosition(x, y).setVisible(true);
  }

  hide(): void {
    this.line?.container.setVisible(false);
  }

  destroy(): void {
    this.line?.container.destroy();
    this.line = null;
  }
}

/**
 * The search of a cache, drawn: a window down the right of the screen with
 * the cache's name, one row a piece, and the keys that take them
 * (`world/cacheSearch.ts` decides every word). It is screen furniture like the
 * raid HUD's chips - fixed to the camera, never over the player in the middle
 * of the screen - and it is not a dialogue box: nothing about it stops the
 * world, which is the point of it.
 */
export const SEARCH_PANEL_DEPTH = 98;

const EDGE_MARGIN = 4;
const PADDING_X = 5;
const PADDING_Y = 4;
const ROW_HEIGHT = 16;
const ICON_SIZE = 16;
const ICON_GAP = 3;
const HEADER_GAP = 2;
const FOOTER_GAP = 3;
const MIN_WIDTH = 112;
/** Between two lines of the footer: the text's own `lineSpacing`, as they were set as one text. */
const FOOTER_LINE_GAP = 1;
/** Ink for a piece already in the pack, or one not yet come to light. */
const QUIET_INK = 0x7a7562;
/**
 * Ink for a bag's rare find and its treasure: FireRed's own blue and red text
 * shades, dark enough on the cream to read at the panel's size.
 */
const PRIZE_INK: Readonly<Record<'rare' | 'treasure', number>> = { rare: 0x2850b8, treasure: 0xc03018 };

/**
 * How long the panel takes to slide in from the right edge, and in how many
 * steps: a fifth of a second less a little, stepped as every move in the game
 * is (`ui/menuMotion.ts`). A panel that cuts in at the edge of the screen is
 * missed by a player looking at their figure in the middle of it; one that
 * moves in is seen arriving.
 */
export const SEARCH_ARRIVAL_MS = 120;
const ARRIVAL_STEPS = 4;

/**
 * How far right of its place the panel stands `elapsedMs` after it opened, in
 * game pixels: wholly off the screen at first, home once the arrival is over,
 * and home at once under reduced motion.
 */
export function searchArrivalOffset(elapsedMs: number, width: number, reducedMotion: boolean): number {
  if (reducedMotion || elapsedMs >= SEARCH_ARRIVAL_MS) {
    return 0;
  }
  const stepsDone = Math.floor((Math.max(0, elapsedMs) / SEARCH_ARRIVAL_MS) * ARRIVAL_STEPS);
  return Math.round(((width + EDGE_MARGIN) * (ARRIVAL_STEPS - stepsDone)) / ARRIVAL_STEPS);
}

/** Whether a box drawn over the screen - one, several, or none - covers any of the panel's seat. */
export function isUnderABox(seat: Rect, under: Rect | readonly Rect[] | null): boolean {
  const boxes: readonly Rect[] = under === null ? [] : Array.isArray(under) ? under : [under as Rect];
  return boxes.some((box) => overlaps(seat, box));
}

/**
 * A row's words: its number key as a keycap, then the thing - or, played by
 * touch, the thing alone. A finger takes a row by tapping it where it is drawn
 * (`rowAt`), and the pad's wording made "[1] POTION x2" into "[POTION x2]",
 * which is how the pad names a button on its tray: on a phone VILLAGE PUMP's
 * Potions read as a button that was not there (the phone hunt, 6 Dec 2026).
 */
export function searchRowWords(row: Pick<SearchRow, 'key' | 'text'>, touch: boolean): string {
  return row.key && !touch ? `[${row.key}] ${row.text}` : row.text;
}

export interface SearchPanelView {
  readonly title: string;
  readonly rows: readonly SearchRow[];
  /** Under the rows: the keys, or why a key was just refused. */
  readonly footer: readonly string[];
}

export class SearchPanel {
  private readonly frame: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly footer: KeyedSlot[] = [];
  private readonly rowTexts: KeyedSlot[] = [];
  private readonly rowIcons: Phaser.GameObjects.Image[] = [];
  private shown: PixelWindowRect | null = null;
  /** How wide each row's words are drawn, by the words: `SearchRow.room` is measured once a wording. */
  private readonly measured = new Map<string, number>();
  /** When the panel last came up from hidden, on the scene's clock: its arrival runs from here. */
  private arrivedAtMs: number | null = null;
  private readonly reducedMotion = prefersReducedMotion();
  /** Where each row stands on screen, in game pixels, and which row a drag or a tap would take from. */
  private rows: { readonly y: number; readonly index: number; readonly itemId: string; readonly takeable: boolean }[] = [];
  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.frame = scene.add.graphics().setScrollFactor(0).setDepth(SEARCH_PANEL_DEPTH);
    this.title = this.text();
  }

  /**
   * The row under a point of the screen, in game pixels, that a mouse may drag
   * out to the pack or a finger take with a tap: one come to light and still
   * in the cache (it has a key). The whole width of the panel answers, not
   * only the words, because a finger is wider than a word.
   */
  rowAt(x: number, y: number): { readonly index: number; readonly itemId: string } | undefined {
    const rect = this.shown;
    if (!rect || x < rect.x || x >= rect.x + rect.width) {
      return undefined;
    }
    const row = this.rows.find((each) => y >= each.y && y < each.y + ROW_HEIGHT);
    return row?.takeable ? { index: row.index, itemId: row.itemId } : undefined;
  }

  /** Where the panel is on screen, for captions to keep clear of; null while it is not up. */
  get occupied(): PixelWindowRect | null {
    return this.shown;
  }

  /**
   * @param under What is drawn over the screen just now - the dialogue box, a
   * trainer's question, THE MAP. A panel it would cover any of is not drawn
   * at all until it goes, rather than drawn with an edge sticking out past
   * it, and then it is back in its own seat without sliding in again.
   */
  render(view: SearchPanelView, under: Rect | readonly Rect[] | null = null): void {
    const stageWidth = this.scene.scale.width;
    const stageHeight = this.scene.scale.height;
    this.title.setText(view.title).setColor(toCssColor(WINDOW_INK_VALUE));
    while (this.footer.length < view.footer.length) {
      this.footer.push(new KeyedSlot(this.scene));
    }
    view.footer.forEach((line, index) => this.footer[index].set(line, WINDOW_INK_VALUE));
    this.footer.slice(view.footer.length).forEach((slot) => slot.hide());
    const footer = this.footer.slice(0, view.footer.length);
    const footerHeight = footer.reduce((sum, slot) => sum + slot.height + FOOTER_LINE_GAP, 0) - (footer.length > 0 ? FOOTER_LINE_GAP : 0);
    while (this.rowTexts.length < view.rows.length) {
      this.rowTexts.push(new KeyedSlot(this.scene, true));
      this.rowIcons.push(this.scene.add.image(0, 0, iconTextureKey(itemIconName('potion'))).setOrigin(0, 0).setScrollFactor(0).setDepth(SEARCH_PANEL_DEPTH + 1));
    }
    const touch = touchPlay();
    const rowWords = view.rows.map((row) => searchRowWords(row, touch));
    view.rows.forEach((row, index) => {
      this.rowTexts[index].set(
        rowWords[index],
        row.status === 'taken' || row.status === 'hidden' ? QUIET_INK : row.prize ? PRIZE_INK[row.prize] : WINDOW_INK_VALUE,
      );
    });
    this.rowTexts.slice(view.rows.length).forEach((slot) => slot.hide());

    // As wide as any row will read before the panel goes, not only as it reads now (`SearchRow.room`).
    const roomWidths = view.rows.flatMap((row) => row.room.map((words) => this.measure(searchRowWords(words, touch))));
    const rowsWidth = Math.max(0, ...this.rowTexts.slice(0, view.rows.length).map((slot) => slot.width), ...roomWidths) + ICON_SIZE + ICON_GAP;
    const width = Math.max(
      MIN_WIDTH,
      Math.ceil(this.title.width),
      ...footer.map((slot) => slot.width),
      rowsWidth,
    ) + PADDING_X * 2;
    const height =
      PADDING_Y * 2 + Math.ceil(this.title.height) + HEADER_GAP + view.rows.length * ROW_HEIGHT + FOOTER_GAP + footerHeight;
    const nowMs = this.scene.time.now;
    this.arrivedAtMs ??= nowMs;
    const rect = {
      x: stageWidth - EDGE_MARGIN - width + searchArrivalOffset(nowMs - this.arrivedAtMs, width, this.reducedMotion),
      y: stageHeight - EDGE_MARGIN - height,
      width,
      height,
    };
    // Judged where the panel will stand, so one still sliding in is not drawn
    // past a box it is about to go under.
    const seat = { ...rect, x: stageWidth - EDGE_MARGIN - width };
    if (isUnderABox(seat, under)) {
      this.standAside();
      return;
    }
    this.shown = rect;
    this.frame.clear().setVisible(true);
    drawPixelWindow(this.frame, rect, { fill: WINDOW_PAPER });
    // A rule under the title, so the cache's name reads as the heading it is.
    const titleBottom = rect.y + PADDING_Y + Math.ceil(this.title.height);
    this.frame.fillStyle(QUIET_INK, 1).fillRect(rect.x + PADDING_X, titleBottom + 1, rect.width - PADDING_X * 2, 1);
    this.title.setVisible(true).setPosition(rect.x + PADDING_X, rect.y + PADDING_Y);
    let y = titleBottom + HEADER_GAP;
    this.rows = [];
    view.rows.forEach((row, index) => {
      if (row.itemId !== null) {
        this.rows.push({ y, index, itemId: row.itemId, takeable: row.key !== null });
      }
      const icon = this.rowIcons[index];
      icon.setVisible(row.itemId !== null);
      if (row.itemId !== null) {
        icon.setTexture(iconTextureKey(itemIconName(row.itemId))).setPosition(rect.x + PADDING_X, y).setAlpha(row.status === 'taken' ? 0.4 : 1);
      }
      this.rowTexts[index].place(rect.x + PADDING_X + ICON_SIZE + ICON_GAP, y + Math.round((ROW_HEIGHT - this.rowTexts[index].height) / 2));
      y += ROW_HEIGHT;
    });
    this.rowIcons.slice(view.rows.length).forEach((icon) => icon.setVisible(false));
    let footerY = y + FOOTER_GAP;
    for (const slot of footer) {
      slot.place(rect.x + PADDING_X, footerY);
      footerY += slot.height + FOOTER_LINE_GAP;
    }
  }

  /** How wide a row's words are drawn, keycaps and all; measured once a wording. */
  private measure(words: string): number {
    let width = this.measured.get(words);
    if (width === undefined) {
      const slot = new KeyedSlot(this.scene).set(words, WINDOW_INK_VALUE);
      width = slot.width;
      slot.destroy();
      this.measured.set(words, width);
    }
    return width;
  }

  hide(): void {
    this.standAside();
    this.arrivedAtMs = null;
  }

  /** Nothing drawn and nothing to tap, while keeping when it arrived: a box over it is going soon. */
  private standAside(): void {
    this.shown = null;
    this.rows = [];
    this.frame.clear().setVisible(false);
    this.title.setVisible(false);
    this.footer.forEach((slot) => slot.hide());
    this.rowTexts.forEach((slot) => slot.hide());
    this.rowIcons.forEach((icon) => icon.setVisible(false));
  }

  destroy(): void {
    this.frame.destroy();
    this.title.destroy();
    this.footer.forEach((slot) => slot.destroy());
    this.rowTexts.forEach((slot) => slot.destroy());
    this.rowIcons.forEach((icon) => icon.destroy());
  }

  private text(): Phaser.GameObjects.Text {
    return this.scene.add
      .text(0, 0, '', { fontFamily: GAME_FONT, fontSize: CHIP_FONT_SIZE, color: toCssColor(WINDOW_INK_VALUE), lineSpacing: 1 })
      .setScrollFactor(0)
      .setDepth(SEARCH_PANEL_DEPTH + 1)
      .setVisible(false);
  }
}
