import type Phaser from 'phaser';
import { canvasDips, dipCanvas } from './canvasDip';
import { GAME_FONT } from './gameFont';
import { LARGE_CURSOR_HEIGHT, drawFramedWindow, drawPopupCursor } from './pixelWindow';
import { FRAME_DEPTH, UI } from './uiPalette';
import { DIALOG_FONT_SIZE } from './screenType';
import { CHIP_FONT_SIZE } from './screenType';
import { addKeyedLine, type KeyedLine } from './keyedLine';

/**
 * The harbour's quick-phrase list (`harbour/harbourPhrases.ts`), opened with
 * the key a raid room's phrase list is on: FireRed's start menu - a framed
 * window in the top right corner with a cursor - in two columns, so a dozen
 * phrases fit the smallest screen, or in three or four where two would stand
 * on the player (`phraseLayout`). The arrows walk it, SPACE or ENTER says
 * the phrase under the cursor, and the key that opened it or ESC shuts it; a
 * pointer points and clicks. It decides nothing: `BaseScene` says the phrase.
 *
 * The cursor is remembered for the page's life, so the phrase said last is
 * the one under it next time - saying hello twice is two presses.
 */

/** Paper between the frame and the phrases. */
const PAD = FRAME_DEPTH + 2;
/** A row at the dialogue's size, which the phrases are set in: at the chips' 12px "MAYBE LATER!" ran together. */
const ROW_HEIGHT = 15;
const GUTTER = 9;
const COLUMN_GAP = 6;
const MARGIN = 4;
/**
 * How many phrases a column holds, most first: six to a column is FireRed's
 * tall start menu, and fewer make the window wider and shorter, which is what
 * keeps it off the player's head (`phraseLayout`).
 */
const ROWS_TO_TRY = [6, 4, 3] as const;
/** The keys line's room at the window's foot, under a rule. */
const FOOT_GAP = 4;

let remembered = 0;

type Rect = { readonly x: number; readonly y: number; readonly width: number; readonly height: number };

/** What the window is laid out from, all in game pixels. */
export interface PhraseMeasures {
  /** How wide each phrase is drawn, in order. */
  readonly widths: readonly number[];
  /** The keys line along the foot, if it has one. */
  readonly keys?: { readonly width: number; readonly height: number };
  readonly screenWidth: number;
  /** The player, their head mark included, where the screen shows them. */
  readonly avoid?: Rect;
}

/**
 * Where the window stands and how many phrases go down a column: FireRed's
 * start menu in the top right corner, six to a column, unless that covers the
 * player, when it takes the first shorter, wider layout that fits the screen
 * and clears them. Six to a column was 185 pixels tall in a game 384 tall,
 * and stood on the player's head at every desktop window, hiding the one who
 * was about to speak (the visual hunt, 6 Dec 2026). With none that clears
 * them, six to a column.
 */
export function phraseLayout(measures: PhraseMeasures): { readonly rows: number; readonly rect: Rect; readonly columns: readonly number[] } {
  const foot = measures.keys ? FOOT_GAP + measures.keys.height : 0;
  const count = measures.widths.length;
  const layouts = ROWS_TO_TRY.map((rows) => {
    // Each column as wide as its own longest phrase and its cursor's gutter,
    // so three fit a 4:3 window's 330 pixels where three of the longest did not.
    const columnWidths = Array.from({ length: Math.ceil(count / rows) }, (_, column) =>
      GUTTER + Math.max(...measures.widths.slice(column * rows, (column + 1) * rows).map((width) => Math.ceil(width))),
    );
    const columns = columnWidths.map((_, column) => columnWidths.slice(0, column).reduce((sum, width) => sum + width + COLUMN_GAP, 0));
    const across = columns[columns.length - 1] + columnWidths[columnWidths.length - 1];
    // Four more on the right, so the longest phrase has the paper the cursor has on the left.
    const width = Math.max(PAD * 2 + across + 4, PAD * 2 + (measures.keys?.width ?? 0));
    const height = PAD * 2 + Math.min(rows, count) * ROW_HEIGHT + foot;
    return { rows, columns, rect: { x: measures.screenWidth - width - MARGIN, y: MARGIN, width, height } };
  });
  const avoid = measures.avoid;
  const clear = layouts.find(
    ({ rect }) =>
      rect.x >= MARGIN &&
      (!avoid || rect.x >= avoid.x + avoid.width || rect.x + rect.width <= avoid.x || rect.y >= avoid.y + avoid.height || rect.y + rect.height <= avoid.y),
  );
  return clear ?? layouts[0];
}

/**
 * The phrase window's depth: over every world band and marker and the yard's
 * chevron (`YARD_WAY_MARK_DEPTH`), under dialogue. At 4 the chevron over the
 * RAID ARENA's door, at 4.1, stood on NICE OUTFIT! (the non-gamer pass, 6 Dec 2026).
 */
export const PHRASE_PICKER_DEPTH = 5;

export class PhrasePicker {
  private readonly frame: Phaser.GameObjects.Graphics;
  private readonly rows: Phaser.GameObjects.Text[];
  /** The drawn cursor. */
  private readonly cursor: Phaser.GameObjects.Graphics;
  /**
   * What the keys do, along the window's own foot: drawn on the screen's foot,
   * the line stood over the player saying it (the cynic's menu teardown, row 11).
   */
  private readonly keys?: KeyedLine;
  private readonly onSay: (index: number) => void;
  private selected: number;
  private readonly scene: Phaser.Scene;
  /** True while a phrase is being said, when the caller puts the list away. */
  private saying = false;
  /** How many phrases go down a column (`phraseLayout`). */
  private readonly perColumn: number;
  /** Where the list is drawn, on the screen: ground no caption may take (`BaseScene.containWorldLabels`). */
  public readonly rect: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };

  /** `avoid` is the player on the screen, head mark and all, which the window keeps off if it can. */
  public constructor(scene: Phaser.Scene, phrases: readonly string[], onSay: (index: number) => void, keys?: string, avoid?: Rect) {
    this.scene = scene;
    this.onSay = onSay;
    this.selected = Math.min(remembered, phrases.length - 1);
    // Over the whole world, the player's head mark and every marker included
    // (figures sort at 2, markers at 3, `characterPresentation.ts`): at the
    // canopy's band the teal mark over the player stood on its words, "[D-P▼D]
    // CHOOSE" (the fresh-phone hunt, 2 Dec 2026, finding 9). Under a line of
    // dialogue, which is 1000.
    const depth = PHRASE_PICKER_DEPTH;
    const style = { fontFamily: GAME_FONT, fontSize: DIALOG_FONT_SIZE, color: UI.ink.css };
    this.frame = scene.add.graphics().setScrollFactor(0).setDepth(depth);
    this.rows = phrases.map((words, index) =>
      scene.add
        .text(0, 0, words, style)
        .setScrollFactor(0)
        .setDepth(depth + 0.0001)
        .setInteractive({ useHandCursor: true })
        .on('pointerover', () => this.select(index))
        .on(
          'pointerdown',
          (_pointer: Phaser.Input.Pointer, _x: number, _y: number, event: { stopPropagation(): void }) => {
            // The press is the list's: in the great hall a press on the floor walks.
            event.stopPropagation();
            this.select(index);
            this.say();
          },
        ),
    );
    this.cursor = scene.add.graphics().setScrollFactor(0).setDepth(depth + 0.00005);
    this.keys = keys
      ? addKeyedLine(scene, 0, 0, keys, { fontFamily: GAME_FONT, fontSize: CHIP_FONT_SIZE, color: UI.ink.css, capFill: UI.ink.value, capInk: '#ffffff' })
      : undefined;
    this.keys?.container.setScrollFactor(0, 0, true).setDepth(depth + 0.0001);
    const layout = phraseLayout({ widths: this.rows.map((row) => row.width), keys: this.keys, screenWidth: scene.scale.width, avoid });
    this.perColumn = layout.rows;
    this.rect = layout.rect;
    const { x, y, width, height } = this.rect;
    drawFramedWindow(this.frame, this.rect);
    if (this.keys) {
      const ruleY = y + height - PAD - this.keys.height - Math.ceil(FOOT_GAP / 2);
      this.frame.fillStyle(UI.ink.value, 0.25).fillRect(x + PAD, ruleY, width - PAD * 2, 1);
      this.keys.container.setPosition(x + PAD, y + height - PAD - this.keys.height);
    }
    this.rows.forEach((row, index) =>
      row.setPosition(
        x + PAD + GUTTER + layout.columns[Math.floor(index / this.perColumn)],
        y + PAD + (index % this.perColumn) * ROW_HEIGHT,
      ),
    );
    this.select(this.selected);
  }

  /** Walks the cursor: up and down a column, left and right across them. Stops at the edges, as FireRed's menus do. */
  public move(direction: 'up' | 'down' | 'left' | 'right'): boolean {
    const last = this.rows.length - 1;
    const rows = this.perColumn;
    const row = this.selected % rows;
    const next =
      direction === 'up'
        ? row > 0 ? this.selected - 1 : this.selected
        : direction === 'down'
          ? row < rows - 1 && this.selected < last ? this.selected + 1 : this.selected
          : direction === 'left'
            ? this.selected - rows
            : Math.min(this.selected + rows, last);
    if (next < 0 || next === this.selected) {
      return false;
    }
    this.select(next);
    return true;
  }

  public say(): void {
    this.saying = true;
    this.onSay(this.selected);
    this.saying = false;
  }

  public get index(): number {
    return this.selected;
  }

  /** Put away by a phrase said, the list stands one beat more, pressed in (`canvasDip.ts`). */
  public destroy(): void {
    const things = [this.frame, this.cursor, ...this.rows, ...(this.keys ? [this.keys.container] : [])];
    const away = (): void => things.forEach((thing) => thing.destroy());
    if (!this.saying || !canvasDips()) {
      away();
      return;
    }
    this.saying = false;
    this.rows.forEach((row) => row.disableInteractive());
    this.select(this.selected, true);
    dipCanvas(this.scene.time, things, away);
  }

  /** `said` lights the phrase as it is said. */
  private select(index: number, said = false): void {
    this.selected = index;
    remembered = index;
    const row = this.rows[index];
    this.cursor.clear();
    if (said) {
      this.cursor.fillStyle(UI.paperLit.value, 1).fillRect(row.x - GUTTER, row.y, GUTTER + Math.ceil(row.width) + 2, ROW_HEIGHT);
    }
    drawPopupCursor(this.cursor, row.x - GUTTER + 2, row.y + Math.floor((ROW_HEIGHT - LARGE_CURSOR_HEIGHT) / 2));
  }
}
