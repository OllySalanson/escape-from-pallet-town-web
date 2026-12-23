import Phaser from 'phaser';
import { TypewriterQueue } from './TypewriterQueue';
import { drawFramedWindow, drawPixelWindow } from './pixelWindow';
import { GAME_FONT } from './gameFont';
import { DIALOG_FONT_SIZE } from './screenType';
import { keepingNamesWhole, shareLine, withNamesWhole, withoutWidow } from './dialogBoxes';
import { onTouchPlayChange, touchPlay } from '../input/touchPlay';

export interface DialogBoxOptions {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  padding?: number;
  /**
   * Horizontal inset, when a textured frame is wider than the vertical inset.
   * Defaults to `padding`.
   */
  paddingHorizontal?: number;
  /** The words' size, when `textStyle` does not say: speech's (`speechBox.ts`). */
  fontSize?: string;
  /**
   * How far the prompt to read on stands from the box's right edge and its foot,
   * where the box keeps a strip for it under the words. Without one it stands in
   * the words' own padding, beside their last row.
   */
  promptInset?: number;
  /** Kept clear at the right of every row, where the prompt has no strip of its own. */
  promptRoom?: number;
  cornerRadius?: number;
  borderWidth?: number;
  borderColor?: number;
  backgroundColor?: number;
  charsPerSecond?: number;
  indicatorText?: string;
  indicatorBlinkMs?: number;
  backgroundTexture?: string;
  /**
   * Draws the game's own window frame - a one-pixel border with clear corners -
   * instead of a rounded stroke. Geometry and text are untouched.
   */
  pixelWindow?: boolean;
  /**
   * Draws the pop-up window instead - the paper in its blue-rimmed frame
   * (`drawFramedWindow`), filled with `backgroundColor`. Geometry and text are
   * untouched.
   */
  framedWindow?: boolean;
  /**
   * The framed window's own rectangle, in the box's coordinates, when it is
   * larger than the box the text is laid out in: a fight's panel spans the
   * screen while its words keep the composition's margins.
   */
  frame?: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
  textStyle?: Phaser.Types.GameObjects.Text.TextStyle;
  /** The continue indicator, when it should not be the default white glyph. */
  indicatorStyle?: Phaser.Types.GameObjects.Text.TextStyle;
  onComplete?: () => void;
}

/** Where a box stands and how its words are set: what a screen of another size changes (`fit`). */
export type DialogFit = Required<Pick<DialogBoxOptions, 'x' | 'y' | 'width' | 'height' | 'padding' | 'fontSize'>> &
  Pick<DialogBoxOptions, 'paddingHorizontal' | 'promptInset' | 'promptRoom' | 'frame'>;

const DEFAULT_WIDTH = 320;
const DEFAULT_HEIGHT = 96;
const DEFAULT_PADDING = 12;
const DEFAULT_CORNER_RADIUS = 10;
const DEFAULT_BORDER_WIDTH = 2;
const DEFAULT_BORDER_COLOR = 0xffffff;
const DEFAULT_BACKGROUND_COLOR = 0x1e1e1e;
const DEFAULT_CHARS_PER_SECOND = 40;
const DEFAULT_INDICATOR_TEXT = '▼';
/**
 * The same prompt on the touch pad, naming the button that moves the line on,
 * as a fight's box names its key ('SPACE ▼', said 'OK ▼' on the pad): a
 * newcomer's first raid opens on a line, and on a phone the bare arrow left
 * the thumb to guess which of the pad's keys it meant.
 */
const TOUCH_INDICATOR_TEXT = 'OK ▼';
/** The prompt once a key that does not read on has been pressed: the key that does, named. */
const NAMED_INDICATOR_TEXT = 'SPACE ▼';
/** Pixels each side of a prompt's key inside its cap, and clear between the cap and its arrow. */
const PROMPT_CAP_PAD = 2;
const PROMPT_CAP_GAP = 2;
/** How long that named prompt stands without blinking, so it is seen. */
const NUDGE_STEADY_MS = 1200;
const DEFAULT_INDICATOR_BLINK_MS = 300;

export class DialogBox extends Phaser.GameObjects.Container {
  private widthPx: number;
  private heightPx: number;
  private paddingPx: number;
  private paddingHorizontalPx: number;
  private readonly indicatorBlinkMs: number;
  private readonly charsPerSecond: number;
  private readonly onComplete?: () => void;

  private readonly textObject: Phaser.GameObjects.Text;
  private readonly indicatorObject: Phaser.GameObjects.Text;
  /**
   * The key a prompt names - 'SPACE ▼' - drawn as a keycap left of its arrow,
   * as every keys line draws a key (`ui/keyedLine.ts`): typed out, SPACE was
   * the one key a fight's box still spelled (the visual hunt, 6 Dec 2026). On
   * the touch pad the prompt is its words as they are ('OK ▼'), as a keyed line
   * is there.
   */
  private readonly capGraphics: Phaser.GameObjects.Graphics;
  private readonly capText: Phaser.GameObjects.Text;
  private readonly capFill: number;
  /** Whether the prompt up now has a key drawn as a cap. */
  private keyed = false;
  /** What the prompt says, its key and its arrow together: 'SPACE ▼', '▼', a note. */
  private promptSaid = '';
  private readonly backgroundGraphics: Phaser.GameObjects.Graphics;
  /** What the box's window is drawn from, for `setFrame` to draw it again. */
  private backgroundOptions: DialogBoxOptions;

  private typewriter: TypewriterQueue | null = null;
  private onLineShown: ((index: number) => void) | undefined;
  /** Which box of the queue is up, and which line handed to `showMessages` each box is part of. */
  private lineIndex = 0;
  private lineOfBox: readonly number[] = [];
  /** The lines handed to `showMessages`, as they were handed. */
  private lines: readonly string[] = [];
  /** How many wrapped rows fit inside the frame, measured once. See `rowsPerBox`. */
  private rowsFitting: number | null = null;
  private indicatorElapsedMs = 0;
  /** How much longer a nudged prompt stands steady before it blinks again (`nudge`). */
  private steadyMs = 0;
  private hasTriggeredCompletion = false;
  /** Whether a finished line blinks the prompt that asks for a key. */
  private prompting = true;
  /** What the prompt says when it is asking to go on. */
  private readonly givenPrompt: string | undefined;

  /** Stops listening for touch play starting or stopping; called as the box goes. */
  private readonly stopWatchingTouch: () => void;

  private get promptText(): string {
    return this.givenPrompt ?? (touchPlay() ? TOUCH_INDICATOR_TEXT : DEFAULT_INDICATOR_TEXT);
  }
  /** How much longer the line up now is held before a key may move it on. See `hold`. */
  private heldMs = 0;
  /** How much longer the box is up and not drawn. See `comeInAfter`. */
  private unseenMs = 0;
  /** With this much of that left, a key brings it in. */
  private askedForMs = 0;

  public constructor(scene: Phaser.Scene, options: DialogBoxOptions = {}) {
    const widthPx = options.width ?? DEFAULT_WIDTH;
    const heightPx = options.height ?? DEFAULT_HEIGHT;
    const x = options.x ?? 16;
    const y = options.y ?? scene.scale.height - heightPx - 16;

    super(scene, x, y);

    this.widthPx = widthPx;
    this.heightPx = heightPx;
    this.paddingPx = options.padding ?? DEFAULT_PADDING;
    this.paddingHorizontalPx = options.paddingHorizontal ?? this.paddingPx;
    this.indicatorBlinkMs = Math.max(1, options.indicatorBlinkMs ?? DEFAULT_INDICATOR_BLINK_MS);
    this.charsPerSecond = options.charsPerSecond ?? DEFAULT_CHARS_PER_SECOND;
    this.onComplete = options.onComplete;

    this.backgroundGraphics = scene.add.graphics();
    this.backgroundOptions = { ...options, width: widthPx, height: heightPx, padding: this.paddingPx, fontSize: options.fontSize ?? DIALOG_FONT_SIZE };
    this.drawBackground(options);
    if (options.backgroundTexture) {
      this.add(
        scene.add
          .image(widthPx / 2, heightPx / 2, options.backgroundTexture)
          .setDisplaySize(widthPx, heightPx),
      );
    }

    this.textObject = scene.add.text(this.paddingHorizontalPx, this.paddingPx, '', {
      fontFamily: GAME_FONT,
      fontSize: options.fontSize ?? DIALOG_FONT_SIZE,
      color: '#ffffff',
      wordWrap: { width: this.wrapWidth },
      ...(options.textStyle ?? {}),
    });

    this.givenPrompt = options.indicatorText;
    const indicatorStyle = {
      fontFamily: GAME_FONT,
      fontSize: '14px',
      color: '#ffffff',
      ...(options.indicatorStyle ?? {}),
    };
    this.indicatorObject = scene.add
      .text(this.promptSeat.x, this.promptSeat.y, '', indicatorStyle)
      .setOrigin(1, 1)
      .setVisible(false);
    // The cap is the prompt's own colour, lettered in the box's.
    this.capFill =
      typeof indicatorStyle.color === 'string' ? Phaser.Display.Color.HexStringToColor(indicatorStyle.color).color : 0xffffff;
    const boxColour = options.backgroundTexture ? 0x000000 : (options.backgroundColor ?? DEFAULT_BACKGROUND_COLOR);
    this.capGraphics = scene.add.graphics().setVisible(false);
    this.capText = scene.add
      .text(0, 0, '', { ...indicatorStyle, color: `#${boxColour.toString(16).padStart(6, '0')}` })
      .setVisible(false);
    this.setPrompt(this.promptText);
    // A prompt put up before touch play starts, or stops, is said again the
    // other way. Its key was drawn as a cap sized for SPACE, the pad's word
    // was written into it, and a red cap twice as wide as its OK stood under
    // every line on a phone that had been played by keys a moment before (the
    // phone hunt, 6 Dec 2026).
    this.stopWatchingTouch = onTouchPlayChange(() => this.sayPromptAgain());

    this.add([this.backgroundGraphics, this.textObject, this.capGraphics, this.capText, this.indicatorObject]);
    this.setDepth(1000);
    this.setVisible(false);
    scene.add.existing(this);
  }

  /** How wide a row of words may be. */
  private get wrapWidth(): number {
    return Math.max(0, this.widthPx - this.paddingHorizontalPx * 2 - (this.backgroundOptions.promptRoom ?? 0));
  }

  /**
   * Where the prompt's right foot stands: in the padding beside the text rather
   * than at the end of it, because a last row that fills the box ran into its
   * own continue arrow.
   */
  private get promptSeat(): { readonly x: number; readonly y: number } {
    const inset = this.backgroundOptions.promptInset;
    return inset === undefined
      ? { x: this.widthPx - Math.min(this.paddingHorizontalPx, 3), y: this.heightPx - this.paddingPx }
      : { x: this.widthPx - inset, y: this.heightPx - inset };
  }

  /**
   * Stands the box where a screen of another size puts it and sets its words as
   * that screen reads them. What is being said is shared out again for the new
   * box, from the start of the line that is up.
   */
  public fit(fit: DialogFit): this {
    const was = this.backgroundOptions;
    this.setPosition(fit.x, fit.y);
    this.backgroundOptions = { ...was, promptInset: undefined, promptRoom: undefined, frame: undefined, ...fit };
    this.widthPx = fit.width;
    this.heightPx = fit.height;
    this.paddingPx = fit.padding;
    this.paddingHorizontalPx = fit.paddingHorizontal ?? fit.padding;
    this.drawBackground(this.backgroundOptions);
    const same =
      was.width === fit.width && was.height === fit.height && was.padding === fit.padding && was.fontSize === fit.fontSize && was.promptRoom === fit.promptRoom;
    if (same) {
      return this;
    }
    this.textObject.setPosition(this.paddingHorizontalPx, this.paddingPx).setFontSize(fit.fontSize).setWordWrapWidth(this.wrapWidth);
    this.rowsFitting = null;
    this.indicatorObject.setPosition(this.promptSeat.x, this.promptSeat.y);
    this.setPrompt(this.promptSaid);
    this.showPrompt(this.indicatorObject.visible);
    this.shareAgain();
    return this;
  }

  /**
   * What is still to be read, shared out for the box as it is now. The words up
   * stay up, typed as far as they were, where the new box holds the same ones -
   * a fight on a small phone is given a taller screen as it opens - and the line
   * they are part of is read again from its start where it does not.
   */
  private shareAgain(): void {
    const before = this.typewriter;
    if (!before || before.isDone) {
      return;
    }
    const line = this.lineOfBox[this.lineIndex] ?? 0;
    const all = this.shareIntoBoxes(this.lines);
    const same = all.findIndex((box) => box.line === line && box.text === before.currentMessage);
    const boxes = all.slice(same >= 0 ? same : all.findIndex((box) => box.line === line));
    this.typewriter = new TypewriterQueue(
      boxes.map((box) => box.text),
      { charsPerSecond: this.charsPerSecond },
    );
    this.lineOfBox = boxes.map((box) => box.line);
    this.lineIndex = 0;
    if (before.isComplete) {
      this.typewriter.skip();
    } else if (same >= 0) {
      this.typewriter.update((before.visibleText.length * 1000) / this.charsPerSecond);
    }
    this.textObject.setText(this.typewriter.visibleText);
  }

  public showMessage(text: string): void {
    this.showMessages([text]);
  }

  /**
   * `onLineShown` is told each line's index as it is put up - the first at
   * once, each later one as the box advances to it - for a line that is also a
   * sound, so the sound is heard when the line is read rather than when the
   * queue was handed over.
   *
   * A line too long for the box is shared out over as many boxes as it takes,
   * whole rows at a time, and each is read before the next: drawn whole, the
   * rows past the box's own ran out through its frame and off the screen (the
   * telly in THE BOLTHOLE, four rows in a box that holds two). `onLineShown`
   * still hears of a line once, when its first box is put up.
   */
  public showMessages(texts: string[], onLineShown?: (index: number) => void): void {
    const boxes = this.shareIntoBoxes(texts);
    this.typewriter = new TypewriterQueue(
      boxes.map((box) => box.text),
      { charsPerSecond: this.charsPerSecond },
    );
    this.lineOfBox = boxes.map((box) => box.line);
    this.lines = texts;
    this.onLineShown = onLineShown;
    this.lineIndex = 0;
    this.heldMs = 0;
    this.beSeen();
    this.hasTriggeredCompletion = false;
    this.prompting = true;
    this.steadyMs = 0;
    this.setPrompt(this.promptText);
    this.indicatorElapsedMs = 0;
    // Render immediately so a newly entered battle never presents an empty
    // dialogue panel while it waits for the first animation frame.
    this.typewriter.update(1000 / this.charsPerSecond);
    this.textObject.setText(this.typewriter.visibleText);
    this.showPrompt(false);

    if (texts.length === 0) {
      this.setVisible(false);
      this.triggerCompletion();
      return;
    }

    this.setVisible(true);
    this.onLineShown?.(0);
  }

  /**
   * Puts up something to be watched rather than read - a fishing cast's dots -
   * all at once, with no prompt to continue, because nothing the player presses
   * moves it on. The next `showMessages` replaces it.
   */
  public showProgress(text: string): void {
    this.typewriter = null;
    this.beSeen();
    this.onLineShown = undefined;
    this.textObject.setText(text);
    this.indicatorElapsedMs = 0;
    this.showPrompt(false);
    this.setVisible(true);
  }

  /**
   * A line that asks nothing of the player: whole at once, with no prompt,
   * because whoever put it up moves it on. A press still moves it on sooner. A
   * line that takes more than one box is read like any other, and the answer is
   * no: moving it on would put up a second box nobody asked for a key over.
   */
  public showPassing(text: string): boolean {
    this.showMessages([text]);
    if (this.lineOfBox.length > 1) {
      return false;
    }
    this.skip();
    this.prompting = false;
    this.showPrompt(false);
    return true;
  }

  /**
   * Holds the line up now for `ms` before any key can move it on: the prompt
   * stays hidden and `isCurrentMessageComplete` answers no until it has passed.
   * It is FireRed's obtained-an-item beat - the text box waits out the jingle
   * (`WaitFanfare`) - so a player pressing through the lines before it cannot
   * press past the one that says what they were given. Called from a line's
   * `onLineShown`, it holds that line; the next line is never held unless asked.
   */
  public hold(ms: number): void {
    this.heldMs = Math.max(this.heldMs, ms);
  }

  /**
   * Lets the player see what is in front of them for `ms` before the box just put
   * up is drawn over it, and starts to type. It is up all the same: the world waits
   * for it as it does for any, and no key moves it on before anybody has seen it.
   * `asked` is when a key brings it in, for somebody who would sooner read than watch.
   */
  public comeInAfter(ms: number, asked = ms): void {
    this.unseenMs = ms;
    this.askedForMs = ms - asked;
    this.setAlpha(0);
  }

  /** Whether the box is up and not come in yet (`comeInAfter`). */
  public get unseen(): boolean {
    return this.visible && this.unseenMs > 0;
  }

  private beSeen(): void {
    if (this.unseenMs > 0) {
      this.unseenMs = 0;
      this.setAlpha(1);
    }
  }

  public update(deltaMs: number): void {
    if (!this.visible || !this.typewriter || this.typewriter.isDone) {
      return;
    }
    if (this.unseenMs > Math.max(0, deltaMs)) {
      this.unseenMs -= Math.max(0, deltaMs);
      return;
    }
    this.beSeen();
    this.heldMs = Math.max(0, this.heldMs - Math.max(0, deltaMs));

    this.typewriter.update(deltaMs);
    this.textObject.setText(this.typewriter.visibleText);

    if (this.typewriter.isComplete) {
      this.blinkIndicator(deltaMs);
      return;
    }

    this.indicatorElapsedMs = 0;
    this.showPrompt(!this.prompting);
  }

  public skip(): void {
    if (!this.typewriter || this.typewriter.isDone) {
      return;
    }
    if (this.unseenMs > 0) {
      if (this.unseenMs <= this.askedForMs) {
        this.beSeen();
      }
      return;
    }

    this.typewriter.skip();
    this.textObject.setText(this.typewriter.visibleText);
    this.indicatorElapsedMs = 0;
    this.showPrompt(this.heldMs <= 0);
  }

  public advance(): boolean {
    if (!this.typewriter || this.typewriter.isDone) {
      return false;
    }

    if (!this.typewriter.isComplete || this.heldMs > 0 || this.unseenMs > 0) {
      return false;
    }

    const hasNextMessage = this.typewriter.advance();
    this.textObject.setText(this.typewriter.visibleText);
    this.indicatorElapsedMs = 0;
    this.showPrompt(false);

    if (hasNextMessage) {
      this.lineIndex += 1;
      const line = this.lineOfBox[this.lineIndex] ?? this.lineIndex;
      if (line !== this.lineOfBox[this.lineIndex - 1]) {
        this.onLineShown?.(line);
      }
      return true;
    }

    this.setVisible(false);
    this.triggerCompletion();
    return false;
  }

  /** Takes the box down, whatever was still to be read: somebody skipped the talk. */
  public dismiss(): void {
    this.beSeen();
    this.setVisible(false);
    this.triggerCompletion();
  }

  /** How many boxes of this talk are still to be read, the one showing included. */
  public get boxesLeft(): number {
    return this.visible ? Math.max(0, this.lineOfBox.length - this.lineIndex) : 0;
  }

  /**
   * The lines of this talk not read to the end, each whole, the one in the box
   * first: what a page that goes now cuts off (`run/cutOffTalk.ts`).
   */
  public get linesLeft(): readonly string[] {
    return this.visible && this.typewriter && !this.typewriter.isDone ? this.lines.slice(this.lineOfBox[this.lineIndex] ?? 0) : [];
  }

  public get isCurrentMessageComplete(): boolean {
    return (this.typewriter?.isComplete ?? false) && this.heldMs <= 0 && this.unseenMs <= 0;
  }

  /** The words in the box now, as far as they have typed: for test mode's `describe()`. */
  public get shownText(): string {
    return this.visible ? this.textObject.text : '';
  }

  /** The whole of the box up now, typed or not: what a scene waits on to show the thing a line names. */
  public get boxText(): string {
    return this.visible ? (this.typewriter?.currentMessage ?? '') : '';
  }

  public get isDone(): boolean {
    return this.typewriter?.isDone ?? true;
  }

  /**
   * Every line as the boxes it is read in, cut where a reader would pause, no
   * box ending on a word alone and no row breaking inside a name (`dialogBoxes.ts`).
   */
  private shareIntoBoxes(texts: readonly string[]): { text: string; line: number }[] {
    const rows = this.rowsPerBox();
    const wrap = (words: string): readonly string[] => this.textObject.getWrappedText(words);
    const kept = keepingNamesWhole(wrap);
    return texts.flatMap((text, line) =>
      shareLine(text, rows, kept).map((box) => ({ text: withNamesWhole(withoutWidow(box, kept), wrap), line })),
    );
  }

  /**
   * How many rows of text stand inside the frame, measured on the box's own
   * text: the face is loaded before any scene that speaks is started, so the
   * first measure is the one that holds.
   */
  private rowsPerBox(): number {
    if (this.rowsFitting === null) {
      const shown = this.textObject.text;
      const oneRow = this.textObject.setText('M').height;
      const nextRow = this.textObject.setText('M\nM').height - oneRow;
      this.textObject.setText(shown);
      const room = this.heightPx - this.paddingPx * 2;
      this.rowsFitting =
        nextRow > 0
          ? Math.max(1, 1 + Math.floor((room - oneRow) / nextRow))
          : Number.POSITIVE_INFINITY;
    }
    return this.rowsFitting;
  }

  private triggerCompletion(): void {
    if (this.hasTriggeredCompletion) {
      return;
    }

    this.hasTriggeredCompletion = true;
    this.onComplete?.();
  }

  /**
   * A key that does not read the line on was pressed - an arrow, trying to walk
   * away from a line nobody asked for. The prompt names the key that does read
   * on and stands steady a moment, so the game answers the press without the
   * arrow doing a second job (the navigation audit, 25 Nov 2026: arrows only
   * move). Nothing while the line is still being typed or held.
   */
  public nudge(): void {
    if (!this.visible || !this.prompting || this.heldMs > 0 || !this.isCurrentMessageComplete) {
      return;
    }
    this.setPrompt(touchPlay() ? TOUCH_INDICATOR_TEXT : this.givenPrompt ?? NAMED_INDICATOR_TEXT);
    this.showPrompt(true);
    this.indicatorElapsedMs = 0;
    this.steadyMs = NUDGE_STEADY_MS;
  }

  /**
   * Keeps the line up for the scene to move on from by itself, with `note`
   * standing steady where the prompt to go on would blink - an evolution,
   * which no key but B can touch, says so there. The next `showMessages`
   * prompts again.
   */
  public holdWithNote(note: string): void {
    this.prompting = false;
    this.setPrompt(note);
    this.showPrompt(true);
  }

  /** Whether a point, where the box itself is placed, is on the prompt in its corner, with room round it for a finger. */
  public promptHolds(x: number, y: number): boolean {
    const { left, right, top, bottom } = this.indicatorObject.getBounds();
    const room = this.paddingPx;
    return this.visible && this.indicatorObject.visible && x >= left - room && x <= right + room && y >= top - room && y <= bottom + room;
  }

  /** What the prompt says now, its key and its arrow together. */
  public get promptWords(): string {
    return this.promptSaid;
  }

  public override destroy(fromScene?: boolean): void {
    this.stopWatchingTouch();
    super.destroy(fromScene);
  }

  /**
   * The prompt said again as touch play now stands: the plain arrow and the
   * pad's OK trade places, and a named key is a cap off the pad and the pad's
   * word on it. Shown or hidden as it was.
   */
  private sayPromptAgain(): void {
    const said = this.promptSaid;
    const asTouchStood = said === DEFAULT_INDICATOR_TEXT || said === TOUCH_INDICATOR_TEXT;
    this.setPrompt(asTouchStood && this.givenPrompt === undefined ? this.promptText : said);
    this.showPrompt(this.indicatorObject.visible);
  }

  /** The prompt says `words`: a key before its arrow is drawn as a cap, off the touch pad. */
  private setPrompt(words: string): void {
    this.promptSaid = words;
    const named = touchPlay() ? null : /^(SPACE|ENTER) ([▼▲])$/.exec(words);
    this.keyed = named !== null;
    this.indicatorObject.setText(named ? named[2] : words);
    this.capGraphics.clear();
    if (!named) {
      this.capText.setVisible(false);
      this.capGraphics.setVisible(false);
      return;
    }
    this.capText.setText(named[1]);
    // The cap as tall as the arrow's line, standing on its foot, a gap left of it.
    const height = Math.ceil(this.indicatorObject.height);
    const width = Math.ceil(this.capText.width) + PROMPT_CAP_PAD * 2;
    const right = Math.round(this.indicatorObject.x - Math.ceil(this.indicatorObject.width) - PROMPT_CAP_GAP);
    const top = Math.round(this.indicatorObject.y - height);
    this.capGraphics.fillStyle(this.capFill, 1).fillRect(right - width, top, width, height);
    this.capText.setPosition(right - width + PROMPT_CAP_PAD, top + Math.round((height - Math.ceil(this.capText.height)) / 2));
  }

  /** The prompt shown or hidden: its arrow, and its key's cap with it. */
  private showPrompt(shown: boolean): void {
    this.indicatorObject.setVisible(shown);
    this.capGraphics.setVisible(shown && this.keyed);
    this.capText.setVisible(shown && this.keyed);
  }

  private blinkIndicator(deltaMs: number): void {
    if (!this.prompting) {
      return;
    }
    if (this.heldMs > 0) {
      this.showPrompt(false);
      return;
    }
    if (this.steadyMs > 0) {
      this.steadyMs -= Math.max(0, deltaMs);
      this.showPrompt(true);
      return;
    }
    this.indicatorElapsedMs += Math.max(0, deltaMs);
    const blinkPhase = Math.floor(this.indicatorElapsedMs / this.indicatorBlinkMs) % 2 === 0;
    this.showPrompt(blinkPhase);
  }

  private drawBackground(options: DialogBoxOptions): void {
    const cornerRadius = options.cornerRadius ?? DEFAULT_CORNER_RADIUS;
    const borderWidth = options.borderWidth ?? DEFAULT_BORDER_WIDTH;
    const borderColor = options.borderColor ?? DEFAULT_BORDER_COLOR;
    const backgroundColor = options.backgroundTexture
      ? 0x000000
      : (options.backgroundColor ?? DEFAULT_BACKGROUND_COLOR);
    const alpha = options.backgroundTexture ? 0 : 1;

    this.backgroundGraphics.clear();
    if (options.framedWindow) {
      drawFramedWindow(
        this.backgroundGraphics,
        options.frame ?? { x: 0, y: 0, width: this.widthPx, height: this.heightPx },
        backgroundColor,
      );
      return;
    }
    if (options.pixelWindow) {
      drawPixelWindow(
        this.backgroundGraphics,
        { x: 0, y: 0, width: this.widthPx, height: this.heightPx },
        { fill: backgroundColor, border: borderColor, fillAlpha: alpha },
      );
      return;
    }
    this.backgroundGraphics.fillStyle(backgroundColor, alpha);
    this.backgroundGraphics.fillRoundedRect(0, 0, this.widthPx, this.heightPx, cornerRadius);

    if (borderWidth > 0 && !options.backgroundTexture) {
      this.backgroundGraphics.lineStyle(borderWidth, borderColor, 1);
      this.backgroundGraphics.strokeRoundedRect(
        borderWidth / 2,
        borderWidth / 2,
        this.widthPx - borderWidth,
        this.heightPx - borderWidth,
        cornerRadius,
      );
    }
  }
}
