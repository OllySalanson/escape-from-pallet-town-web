import Phaser from 'phaser';
import { LARGE_CURSOR_HEIGHT, LARGE_CURSOR_WIDTH, drawFramedWindow, drawPopupCursor } from './pixelWindow';
import { GAME_FONT } from './gameFont';
import { DIALOG_FONT_SIZE } from './screenType';
import { BIG_SPEECH, speechRow } from './speechBox';
import { FRAME_DEPTH, UI } from './uiPalette';
import { touchPlay } from '../input/touchPlay';
import { keepingNamesWhole, withNamesWhole, withoutWidow } from './dialogBoxes';
import { canvasDips, dipCanvas } from './canvasDip';

/**
 * A decision the player has to take before something irreversible happens.
 *
 * FireRed's way of asking: the question stands in the dialogue box's own frame
 * and geometry, and the answers stand in a window of their own on top of the
 * box's right end, one under another, with the cursor beside the one it is on.
 * They used to share the box, on its last line - so a question that wrapped to
 * a second line had YES printed over it ("Will you fetch the parcel from the
 * Old Mill for me?"), and a choice was white beside slate with a typed arrow.
 *
 * Nothing here decides anything: the caller passes the lines, the options and
 * what to do with the answer, so the wording stays in a pure module beside the
 * rule it explains.
 *
 * Asked with no lines and no picture, there is nothing for the box's paper to
 * hold, so none is drawn: the answer window stands alone at the box's right
 * end, as the one thing on the screen to press (the first look down into THE
 * RAID ARENA's pit, `BaseScene.lookDown`, where the pit itself is what is shown).
 */

export interface ChoicePicture {
  readonly draw: (room: { readonly x: number; readonly y: number; readonly width: number; readonly height: number }) => readonly Phaser.GameObjects.GameObject[];
  readonly says: string;
}

const isOnePicture = (picture: ChoicePicture | readonly ChoicePicture[]): picture is ChoicePicture => 'draw' in picture;

export interface ChoicePromptOptions {
  /** The question's box: where the dialogue box stands. The answers stand on top of its right end. */
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly padding?: number;
  /** Clear paper either side of the question, when it is not `padding`. */
  readonly paddingHorizontal?: number;
  /** What the question and its answers are set at: speech's own size on this stage (`speechBox.ts`). */
  readonly fontSize?: string;
  readonly lines: readonly string[];
  readonly options: readonly string[];
  /** Which option starts highlighted. Should be the one that costs nothing. */
  readonly selected?: number;
  /**
   * How many options stand in a row of the answer window; the rest go on rows
   * under them. One column - FireRed's YES/NO - unless it says.
   */
  readonly columns?: number;
  /**
   * How long the answers take no click after they appear. For a question whose
   * YES cannot be taken back: it is drawn under the pointer that clicked the last
   * line away, and the second half of a double-click would answer it.
   */
  readonly clickArmingMs?: number;
  /**
   * A picture asked in the box's paper, under the lines (or in their place when
   * there are none): `draw` is handed the room in the box's own space and
   * returns what it put there. `says` is the picture in words, for whatever
   * reads rather than looks - test mode's `describe()` and a driver's log.
   * A list of them is one for each answer, what that answer comes to, shown
   * while the cursor is on it.
   */
  readonly picture?: ChoicePicture | readonly ChoicePicture[];
  readonly onChoose: (index: number) => void;
}

const DEFAULT_PADDING = 10;
/** From one line of the question to the picture under it. */
const LINE_HEIGHT = 20;
/** One answer's row, as FireRed spaces its YES/NO. */
const ANSWER_ROW = 16;
/** One answer's row where speech is set big. */
const BIG_ANSWER_ROW = 32;
/**
 * One answer's row while the pad is up: a fingertip tall. At FireRed's 16 the
 * rows were 16 CSS pixels on a phone, touching, and a tap answers at once, so
 * a finger a few pixels off its aim answered the other way - Joy's YES that
 * takes a minute off the next raid, a trainer's challenge that starts a fight
 * (the phone hunt, 9 Dec 2026). The box and its words stay FireRed's.
 */
export const TOUCH_ANSWER_ROW = 24;
/** Paper either side of the answers, inside the frame. */
const ANSWER_INSET = 4;
/** The cursor's column, left of the words: the cursor, its shadow and two pixels of paper. */
const CURSOR_COLUMN = LARGE_CURSOR_WIDTH + 3;
/** And a little more paper after it where speech is set big, or its tip touches the first letter. */
const BIG_CURSOR_GAP = 3;
const ANSWER_COLUMN_GAP = 8;

/**
 * The last answer a prompt in a scene was given, numbered from 1 across the
 * page's life, for test mode's `describe()` (`dev/testEvents.ts`).
 */
export interface PromptAnswer {
  readonly n: number;
  readonly label: string;
  readonly options: readonly string[];
}

const answers = new WeakMap<Phaser.Scene, PromptAnswer>();

/**
 * What a scene's last question was answered with, as it was confirmed. The log
 * read the answer off the cursor it last saw instead, and a tap moves the
 * cursor and confirms in one frame: a tap on NOT NOW was written down as YES,
 * where the cursor had stood the frame before (the phone hunt, 9 Dec 2026).
 */
export function lastPromptAnswer(scene: Phaser.Scene): PromptAnswer | null {
  return answers.get(scene) ?? null;
}

export class ChoicePrompt extends Phaser.GameObjects.Container {
  private readonly optionTexts: Phaser.GameObjects.Text[];
  private readonly onChoose: (index: number) => void;
  private readonly questionLines: readonly string[];
  /** What is asked as a picture: one for every answer, each held together to be shown and hidden, or the one for them all. */
  private readonly pictures: { readonly says: string; readonly held?: Phaser.GameObjects.Container }[] = [];
  private readonly marks: Phaser.GameObjects.Graphics;
  /** Each answer's row in the container's space, so the lit row and the cursor are drawn where it is. */
  private readonly rows: { x: number; y: number; width: number }[];
  private selectedIndex: number;
  /** The scene asking, whose last answer this is (`lastPromptAnswer`). */
  private readonly askedIn: Phaser.Scene;
  private readonly answerBounds: { x: number; y: number; width: number; height: number };
  /** The question's paper, or null when nothing is asked on it and the answers stand alone. */
  private readonly boxBounds: { width: number; height: number } | null;
  /** How tall each answer's row is: FireRed's, or a fingertip while the pad is up. */
  private readonly answerRow: number;
  /** The cursor's own pixel: two beside answers set big. */
  private readonly cursorUnit: number;
  /** The answers' window: what is left standing for a beat, dipped, once one is given. */
  private readonly answerFrame: Phaser.GameObjects.Graphics;
  /** True while an answer is being given, when the caller takes the question down. */
  private answering = false;

  public constructor(scene: Phaser.Scene, options: ChoicePromptOptions) {
    super(scene, options.x, options.y);
    this.askedIn = scene;
    const padding = options.padding ?? DEFAULT_PADDING;
    const paddingHorizontal = options.paddingHorizontal ?? padding;
    const fontSize = options.fontSize ?? DIALOG_FONT_SIZE;
    const big = fontSize === BIG_SPEECH;
    const answerRow = big ? BIG_ANSWER_ROW : touchPlay() ? TOUCH_ANSWER_ROW : ANSWER_ROW;
    this.answerRow = answerRow;
    this.cursorUnit = big ? 2 : 1;
    const cursorColumn = CURSOR_COLUMN * this.cursorUnit + (big ? BIG_CURSOR_GAP : 0);
    this.onChoose = options.onChoose;
    this.questionLines = options.lines;
    this.selectedIndex = options.selected ?? 0;
    const paper = options.lines.length > 0 || options.picture !== undefined;
    const clicksFrom = options.clickArmingMs ? scene.time.now + options.clickArmingMs : 0;
    const armed = (): boolean => clicksFrom === 0 || scene.time.now >= clicksFrom;

    let boxHeight = options.height;
    let questionFoot = padding;
    if (paper) {
      const frame = scene.add.graphics();
      this.add(frame);

      // One text, its lines broken where they were written and wrapped by the
      // box: drawn a line apiece at a pitch of their own, a question of two lines
      // stood further apart than the dialogue box's two rows did.
      const question = scene.add.text(paddingHorizontal, padding, '', {
        fontFamily: GAME_FONT,
        fontSize,
        color: UI.ink.css,
        wordWrap: { width: options.width - paddingHorizontal * 2 },
      });
      // Each line set as the dialogue box sets its own (`dialogBoxes.ts`): never
      // ending on a word alone, and never broken inside a name. Joy's "Shall I
      // heal CHARMANDER? It takes 0:35 off your next / raid." left its last word
      // under a full row (the first session's look, 9 Dec 2026).
      const wrap = (words: string): readonly string[] => question.getWrappedText(words);
      const kept = keepingNamesWhole(wrap);
      const asked = options.lines.map((line) => withNamesWhole(withoutWidow(line, kept), wrap)).join('\n');
      question.setText(asked);
      this.add(question);
      if (big) {
        // Set big, a trainer's challenge and what they say of it can take a row
        // more than the box's two. A question is read whole, so its box grows for
        // it, away from the edge it stands on, where a line would take a press.
        const rows = options.lines.length === 0 ? 0 : wrap(asked).length;
        questionFoot = padding + rows * speechRow(fontSize);
        const more = Math.max(0, questionFoot + padding - boxHeight);
        boxHeight += more;
        if (options.y + options.height / 2 > scene.scale.height / 2) {
          this.y -= more;
        }
      } else {
        questionFoot = padding + options.lines.length * LINE_HEIGHT;
      }
      drawFramedWindow(frame, { x: 0, y: 0, width: options.width, height: boxHeight });
    }
    this.boxBounds = paper ? { width: options.width, height: boxHeight } : null;

    if (options.picture) {
      const top = options.lines.length === 0 ? FRAME_DEPTH : questionFoot;
      const room = { x: paddingHorizontal, y: top, width: options.width - paddingHorizontal * 2, height: boxHeight - FRAME_DEPTH - top };
      if (isOnePicture(options.picture)) {
        options.picture.draw(room).forEach((thing) => this.add(thing));
        this.pictures.push({ says: options.picture.says });
      } else {
        for (const { draw, says } of options.picture) {
          // Hidden as one: what is in it may be coming up a thing at a time (`kitPlates.ts`).
          const held = scene.add.container(0, 0, [...draw(room)]);
          this.add(held);
          this.pictures.push({ says, held });
        }
      }
    }

    this.optionTexts = options.options.map((label) =>
      scene.add.text(0, 0, label, { fontFamily: GAME_FONT, fontSize, color: UI.ink.css }),
    );
    // The answer window is as wide as its longest answer, in as many columns as asked.
    const columns = Math.max(1, Math.min(options.columns ?? 1, options.options.length));
    const answerRows = Math.ceil(options.options.length / columns);
    const columnWidth = cursorColumn + Math.max(0, ...this.optionTexts.map((text) => Math.ceil(text.width ?? 0))) + 2;
    const innerWidth = columns * columnWidth + (columns - 1) * ANSWER_COLUMN_GAP;
    const windowWidth = Math.min(options.width, innerWidth + (FRAME_DEPTH + ANSWER_INSET) * 2);
    const windowHeight = answerRows * answerRow + (FRAME_DEPTH + ANSWER_INSET / 2) * 2;
    const windowX = options.width - windowWidth;
    // One pixel down, so the two windows share one frame line rather than
    // stacking two lines and two rims between their papers. A question seated at
    // the top of the screen - clear of whoever is asking, who stands below - has
    // no room above it, so its answers hang under it instead, sharing the line
    // the same way, rather than off the top of the screen.
    const above = 1 - windowHeight;
    // With no paper the answers stand in the box's own corner, where its right end was.
    const windowY = !paper ? options.height - windowHeight : this.y + above < 0 ? boxHeight - 1 : above;
    this.answerBounds = { x: windowX, y: windowY, width: windowWidth, height: windowHeight };
    const answerFrame = scene.add.graphics();
    drawFramedWindow(answerFrame, { x: windowX, y: windowY, width: windowWidth, height: windowHeight });
    this.add(answerFrame);
    this.answerFrame = answerFrame;
    this.marks = scene.add.graphics();
    this.add(this.marks);

    const left = windowX + FRAME_DEPTH + ANSWER_INSET / 2;
    const top = windowY + FRAME_DEPTH + ANSWER_INSET / 2;
    const rowWidth = columns === 1 ? windowWidth - (FRAME_DEPTH + ANSWER_INSET / 2) * 2 : columnWidth + ANSWER_INSET;
    this.rows = this.optionTexts.map((_, index) => ({
      x: left + (index % columns) * (columnWidth + ANSWER_COLUMN_GAP),
      y: top + Math.floor(index / columns) * answerRow,
      width: rowWidth,
    }));
    this.optionTexts.forEach((text, index) => {
      const row = this.rows[index];
      text.setPosition(row.x + ANSWER_INSET / 2 + cursorColumn, row.y + Math.floor((answerRow - speechRow(fontSize)) / 2));
      // The whole row answers a press, not just the letters: a finger is wider
      // than a word. On the answer itself, because a pointer is tested against
      // an object's own scroll factor, and an answer left at the default was only
      // where it is drawn on a screen whose camera had not scrolled.
      const hit = new Phaser.Geom.Rectangle(row.x - text.x, row.y - text.y, row.width, answerRow);
      text
        .setScrollFactor(0)
        .setInteractive({ hitArea: hit, hitAreaCallback: (area: Phaser.Geom.Rectangle, x: number, y: number) => Phaser.Geom.Rectangle.Contains(area, x, y), useHandCursor: true })
        .on('pointerover', () => {
          if (armed()) {
            this.select(index);
          }
        })
        .on('pointerdown', () => {
          if (!armed()) {
            return;
          }
          this.select(index);
          this.confirm();
        });
      this.add(text);
    });

    this.setDepth(1000);
    this.setScrollFactor(0, 0, true);
    scene.add.existing(this);
    this.render();
  }

  /**
   * Moves the highlight towards the end the key points at, and stops there:
   * FireRed's YES/NO box does not wrap (`Menu_ProcessInputNoWrap`). Wrapping
   * made a key a toggle, so Right on BACK AWAY - the safe answer, and the side
   * the key points at - flipped the cursor onto the fight it was guarding.
   * Says whether the highlight moved, so a key at the end makes no sound.
   */
  public moveSelection(step: number): boolean {
    const last = this.optionTexts.length - 1;
    const index = Math.max(0, Math.min(last, this.selectedIndex + Math.sign(step)));
    if (last < 0 || index === this.selectedIndex) {
      return false;
    }
    this.select(index);
    return true;
  }

  /** Gives this answer, wherever the cursor stands: a key that means it outright. */
  public answer(index: number): void {
    this.select(index);
    this.confirm();
  }

  public confirm(): void {
    const options = this.optionLabels;
    answers.set(this.askedIn, { n: (answers.get(this.askedIn)?.n ?? 0) + 1, label: options[this.selectedIndex] ?? '', options });
    this.answering = true;
    this.onChoose(this.selectedIndex);
    this.answering = false;
  }

  /**
   * Taken down by its own answer, the question goes at once and the answers'
   * window stays one beat, pressed in with the answer given lit
   * (`canvasDip.ts`), under whatever is said next and dead to a press. Backed
   * out of, or gone with its scene, all of it goes at once.
   */
  public override destroy(fromScene?: boolean): void {
    if (fromScene || !this.answering || !this.scene || !canvasDips()) {
      super.destroy(fromScene);
      return;
    }
    this.answering = false;
    const kept: readonly unknown[] = [this.answerFrame, this.marks, ...this.optionTexts];
    for (const child of this.list) {
      (child as unknown as Phaser.GameObjects.Components.Visible).setVisible?.(kept.includes(child));
    }
    this.optionTexts.forEach((text) => text.disableInteractive());
    this.render(true);
    this.setDepth(this.depth - 1);
    dipCanvas(this.scene.time, [this], () => super.destroy());
  }

  public get selected(): number {
    return this.selectedIndex;
  }

  /** What is being asked, as the lines above the answers read: for test mode's `describe()`. */
  public get question(): readonly string[] {
    const picture = this.pictures[this.pictureShown];
    return this.questionLines.length === 0 && picture ? [picture.says] : this.questionLines;
  }

  /** Which picture the cursor's answer has: its own, or the one for them all. */
  private get pictureShown(): number {
    return Math.min(this.selectedIndex, this.pictures.length - 1);
  }

  /** The answers as the player reads them: for test mode's `describe()`. */
  public get optionLabels(): readonly string[] {
    return this.optionTexts.map((text) => text.text);
  }

  /**
   * Everything the question covers on the screen - its box and the answer
   * window on top of it - for whatever must keep clear of it (a caption).
   */
  public get bounds(): { x: number; y: number; width: number; height: number } {
    const box = this.boxBounds;
    if (!box) {
      return { x: this.x + this.answerBounds.x, y: this.y + this.answerBounds.y, width: this.answerBounds.width, height: this.answerBounds.height };
    }
    const top = this.y + Math.min(0, this.answerBounds.y);
    const bottom = this.y + Math.max(box.height, this.answerBounds.y + this.answerBounds.height);
    return { x: this.x, y: top, width: box.width, height: bottom - top };
  }

  /** The question's box and its answers' window, apart: what the raid's chips stand aside for. */
  public get rects(): readonly { x: number; y: number; width: number; height: number }[] {
    const answers = { x: this.x + this.answerBounds.x, y: this.y + this.answerBounds.y, width: this.answerBounds.width, height: this.answerBounds.height };
    return this.boxBounds ? [{ x: this.x, y: this.y, width: this.boxBounds.width, height: this.boxBounds.height }, answers] : [answers];
  }

  /** The answer the cursor is on, as it reads. */
  public get highlighted(): string {
    return this.optionTexts[this.selectedIndex]?.text ?? '';
  }

  private select(index: number): void {
    this.selectedIndex = index;
    this.render();
  }

  /**
   * The cursor stands in its column beside the answer it is on, and that is
   * the whole of the mark: FireRed's YES/NO lights no row and greys no answer,
   * and an answer in soft ink read as one that could not be chosen. The one
   * moment a row is lit is as it is `given`.
   */
  private render(given = false): void {
    if (!given) {
      this.pictures.forEach(({ held }, index) => held?.setVisible(index === this.pictureShown));
    }
    this.marks.clear();
    const row = this.rows[this.selectedIndex];
    if (row) {
      if (given) {
        this.marks.fillStyle(UI.paperLit.value, 1).fillRect(row.x, row.y, row.width, this.answerRow);
      }
      drawPopupCursor(this.marks, row.x + ANSWER_INSET / 2, row.y + Math.floor((this.answerRow - LARGE_CURSOR_HEIGHT * this.cursorUnit) / 2) + this.cursorUnit, this.cursorUnit);
    }
  }
}
