import type Phaser from 'phaser';
import { WINDOW_PAPER, WINDOW_INK_VALUE, drawPixelWindow, toCssColor, type PixelWindowRect } from './pixelWindow';
import { GAME_FONT } from './gameFont';
import { CHIP_FONT_SIZE } from './screenType';
import { iconTextureKey, itemIconName } from './icons';
import type { SearchRow } from '../world/cacheSearch';
import { prefersReducedMotion } from './reducedMotion';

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

export interface SearchPanelView {
  readonly title: string;
  readonly rows: readonly SearchRow[];
  /** Under the rows: the keys, or why a key was just refused. */
  readonly footer: readonly string[];
}

export class SearchPanel {
  private readonly frame: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly footer: Phaser.GameObjects.Text;
  private readonly rowTexts: Phaser.GameObjects.Text[] = [];
  private readonly rowIcons: Phaser.GameObjects.Image[] = [];
  private shown: PixelWindowRect | null = null;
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
    this.footer = this.text();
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

  render(view: SearchPanelView): void {
    const stageWidth = this.scene.scale.width;
    const stageHeight = this.scene.scale.height;
    this.title.setText(view.title).setColor(toCssColor(WINDOW_INK_VALUE));
    this.footer.setText([...view.footer]).setColor(toCssColor(WINDOW_INK_VALUE));
    while (this.rowTexts.length < view.rows.length) {
      this.rowTexts.push(this.text());
      this.rowIcons.push(this.scene.add.image(0, 0, iconTextureKey(itemIconName('potion'))).setOrigin(0, 0).setScrollFactor(0).setDepth(SEARCH_PANEL_DEPTH + 1));
    }
    const rowWords = view.rows.map((row) => (row.key ? `[${row.key}] ${row.text}` : row.text));
    this.rowTexts.forEach((text, index) => {
      const row = view.rows[index];
      text.setVisible(row !== undefined).setText(rowWords[index] ?? '');
      text.setColor(
        toCssColor(
          row && (row.status === 'taken' || row.status === 'hidden')
            ? QUIET_INK
            : row?.prize
              ? PRIZE_INK[row.prize]
              : WINDOW_INK_VALUE,
        ),
      );
    });

    const rowsWidth = Math.max(0, ...this.rowTexts.slice(0, view.rows.length).map((text) => Math.ceil(text.width))) + ICON_SIZE + ICON_GAP;
    const width = Math.max(
      MIN_WIDTH,
      Math.ceil(this.title.width),
      Math.ceil(this.footer.width),
      rowsWidth,
    ) + PADDING_X * 2;
    const height =
      PADDING_Y * 2 + Math.ceil(this.title.height) + HEADER_GAP + view.rows.length * ROW_HEIGHT + FOOTER_GAP + Math.ceil(this.footer.height);
    const nowMs = this.scene.time.now;
    this.arrivedAtMs ??= nowMs;
    const rect = {
      x: stageWidth - EDGE_MARGIN - width + searchArrivalOffset(nowMs - this.arrivedAtMs, width, this.reducedMotion),
      y: stageHeight - EDGE_MARGIN - height,
      width,
      height,
    };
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
      this.rowTexts[index].setPosition(rect.x + PADDING_X + ICON_SIZE + ICON_GAP, y + Math.round((ROW_HEIGHT - this.rowTexts[index].height) / 2));
      y += ROW_HEIGHT;
    });
    this.rowIcons.slice(view.rows.length).forEach((icon) => icon.setVisible(false));
    this.footer.setVisible(true).setPosition(rect.x + PADDING_X, y + FOOTER_GAP);
  }

  hide(): void {
    this.shown = null;
    this.arrivedAtMs = null;
    this.rows = [];
    this.frame.clear().setVisible(false);
    this.title.setVisible(false);
    this.footer.setVisible(false);
    this.rowTexts.forEach((text) => text.setVisible(false));
    this.rowIcons.forEach((icon) => icon.setVisible(false));
  }

  destroy(): void {
    this.frame.destroy();
    this.title.destroy();
    this.footer.destroy();
    this.rowTexts.forEach((text) => text.destroy());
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
