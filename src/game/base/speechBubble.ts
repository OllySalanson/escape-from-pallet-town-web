import type Phaser from 'phaser';
import { GAME_FONT } from '../ui/gameFont';
import { WINDOW_BORDER, WINDOW_PAPER, WINDOW_INK, drawPixelWindow } from '../ui/pixelWindow';
import { CHIP_FONT_SIZE } from '../ui/screenType';
import { BIG_SPEECH, speaksBig } from '../ui/speechBox';
import { SPEECH_DEPTH } from '../world/depths';

/**
 * A quick phrase over whoever said it (`harbour/harbourPhrases.ts`): the name
 * plate's own cream window and type, with the emote bubble's tail pointing
 * down at the speaker, drawn with the emotes over every figure and crown so
 * nobody walking past hides what was said. Its words are the screen's size
 * wherever the world is drawn larger (`harbourZoom.ts`), as a caption's are,
 * and on a phone the size everybody speaks there (`speechBox.ts`).
 */

/** Pixels of cream either side of the words, inside the frame - the name plate's. */
const PAD_X = 3;
/** The same round words set big, how much longer the tail is then, and how much of a phone's screen a row of them may take. */
const BIG_PAD_X = 6;
const BIG_TAIL_MORE = 2;
const BIG_ROW = 0.8;

/** How far the tail hangs below the window. */
export const SPEECH_TAIL = 2;

export interface BubbleBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Whether two boxes share a pixel. */
export function overlaps(a: BubbleBox, b: BubbleBox): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

/** How far in from a window's ends its tail may be drawn. */
const TAIL_INSET = 2;

/**
 * Where a bubble `width` wide goes, its tail's tip on `tipY` over `centreX`:
 * centred, slid along to stay over the place, and clear of whatever is seated
 * already. Sideways first, as far as keeps the tail on the window and so on
 * the speaker, because a bubble lifted off its speaker's head is a bubble over
 * somebody else's; lifted only when there is no room either side. `unit` is
 * one of the bubble's own pixels in the world's: a half while the world is
 * drawn twice over and the bubble is not.
 */
export function bubbleSeat(
  centreX: number,
  tipY: number,
  width: number,
  height: number,
  placeWidth: number | null,
  seated: readonly BubbleBox[],
  unit = 1,
): { readonly x: number; readonly tipY: number } {
  const within = (x: number): number =>
    placeWidth !== null && width <= placeWidth ? Math.min(Math.max(x, 0), placeWidth - width) : x;
  const centred = within(Math.round(centreX - width / 2));
  const fullHeight = height + SPEECH_TAIL * unit;
  let tip = tipY;
  for (let lifts = 0; lifts <= seated.length; lifts += 1) {
    const y = bubbleTop(tip, height, unit);
    const clearAt = (x: number): boolean => !seated.some((other) => overlaps({ x, y, width, height: fullHeight }, other));
    if (clearAt(centred)) {
      return { x: centred, tipY: tip };
    }
    const tail = Math.round(centreX);
    const sideways = seated
      .filter((other) => overlaps({ x: centred, y, width, height: fullHeight }, other))
      .flatMap((other) => [within(other.x - width), within(other.x + other.width)])
      .filter((x) => tail - x >= TAIL_INSET * unit && tail - x <= width - unit - TAIL_INSET * unit && clearAt(x))
      .sort((a, b) => Math.abs(a - centred) - Math.abs(b - centred) || a - b);
    if (sideways.length > 0) {
      return { x: sideways[0], tipY: tip };
    }
    tip = Math.min(...seated.filter((other) => overlaps({ x: centred, y, width, height: fullHeight }, other)).map((other) => other.y - 1));
  }
  return { x: centred, tipY: tip };
}

/** Where a window `height` tall goes so its tail's last pixel is on `tipY`. */
function bubbleTop(tipY: number, height: number, unit: number): number {
  return Math.round(tipY - height - (SPEECH_TAIL - 1) * unit);
}

/** The screen, in world pixels: what a bubble over the world must stand inside. */
export interface ScreenView {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/**
 * Either side of the screen as two walls a bubble is seated clear of, so one
 * over a speaker near an edge slides along inside it rather than being cut by
 * it. They reach a screen above and below, so a bubble that cannot slide is
 * lifted right off the screen, where `wholeOnScreen` says so.
 */
export function offScreenSides(view: ScreenView): BubbleBox[] {
  const y = view.top - view.height;
  const height = view.height * 3;
  return [
    { x: view.left - view.width, y, width: view.width, height },
    { x: view.left + view.width, y, width: view.width, height },
  ];
}

/**
 * Where a bubble goes that has no room over its speaker or under them: the place
 * its tail ends nearest to them of those wholly on the screen and clear of
 * whatever is seated, and of the speaker. `bubbleSeat` keeps its tail on the speaker and so may only
 * move so far along; beside something it cannot move past, near the edge of a
 * small phone, that put it off the bottom of the screen with its words unread
 * (24 Dec 2026). With nowhere clear at all it is over whatever is there: covering
 * something is better than never being said.
 */
export function nearestSeat(speaker: BubbleBox, width: number, height: number, view: ScreenView, seated: readonly BubbleBox[]): BubbleBox {
  const within = (value: number, least: number, most: number): number => Math.max(least, Math.min(most, value));
  const x = (value: number): number => within(value, view.left, view.left + view.width - width);
  const y = (value: number): number => within(value, view.top, view.top + view.height - height);
  const inTheWay = [speaker, ...seated];
  const middle = { x: speaker.x + speaker.width / 2, y: speaker.y + speaker.height / 2 };
  // Centred on them, and hard up against each side of everything there is to keep clear of.
  const across = [Math.round(middle.x - width / 2), ...inTheWay.flatMap((box) => [Math.floor(box.x - width), Math.ceil(box.x + box.width)])].map(x);
  const down = inTheWay.flatMap((box) => [Math.floor(box.y - height), Math.ceil(box.y + box.height)]).map(y);
  // From the end of its tail, which hangs from the foot of it unless it is under them: level with them, one more foot down was a tail on whoever stood below.
  const away = (at: BubbleBox): number => Math.hypot(within(middle.x, at.x, at.x + width) - middle.x, (hangsUnder(speaker, at) ? at.y : at.y + height) - middle.y);
  let best: BubbleBox | undefined;
  for (const top of down) {
    for (const left of across) {
      const at = { x: left, y: top, width, height };
      if ((!best || away(at) < away(best)) && !inTheWay.some((box) => overlaps(at, box))) {
        best = at;
      }
    }
  }
  return best ?? { x: across[0], y: y(speaker.y - height), width, height };
}

/** Whether a bubble seated there is under its speaker, and its tail points up at them. */
const hangsUnder = (speaker: BubbleBox, at: BubbleBox): boolean => at.y >= speaker.y + speaker.height;

/** Whether a seated bubble is wholly on the screen. */
export function wholeOnScreen(box: BubbleBox, view: ScreenView): boolean {
  return box.x >= view.left && box.y >= view.top && box.x + box.width <= view.left + view.width && box.y + box.height <= view.top + view.height;
}

export class SpeechBubble {
  private readonly scene: Phaser.Scene;
  private readonly frame: Phaser.GameObjects.Graphics;
  private readonly text: Phaser.GameObjects.Text;
  private readonly padX: number;
  /** Rows of tail past `SPEECH_TAIL`'s, which stand in `ownHeight`. */
  private readonly tailMore: number;
  private words = '';
  private placed: BubbleBox | null = null;

  /** `depth` is over whatever else is at the edge of the screen, for words that are said from there. */
  public constructor(scene: Phaser.Scene, depth = SPEECH_DEPTH) {
    this.scene = scene;
    const big = speaksBig(scene.scale?.zoom);
    this.padX = big ? BIG_PAD_X : PAD_X;
    this.tailMore = big ? BIG_TAIL_MORE : 0;
    this.frame = scene.add.graphics().setDepth(depth);
    this.text = scene.add
      .text(0, 0, '', {
        fontFamily: GAME_FONT,
        fontSize: big ? BIG_SPEECH : CHIP_FONT_SIZE,
        color: WINDOW_INK,
        ...(big ? { wordWrap: { width: Math.round(scene.scale.width * BIG_ROW) } } : {}),
      })
      .setDepth(depth + 0.0001);
  }

  /** One of the bubble's own pixels, in the world's: a half while the world is drawn twice over. */
  private get unit(): number {
    return 1 / (this.scene.cameras?.main?.zoom ?? 1);
  }

  /** The window's size with these words in it, but for the last `SPEECH_TAIL` rows of its tail, in the world's pixels. */
  public get width(): number {
    return this.ownWidth * this.unit;
  }

  public get height(): number {
    return this.ownHeight * this.unit;
  }

  /** The window's size in its own pixels, which are the screen's. */
  private get ownWidth(): number {
    return Math.ceil(this.text.width) + this.padX * 2;
  }

  private get ownHeight(): number {
    return Math.ceil(this.text.height) + 1 + this.tailMore;
  }

  /** Says these words, redrawing the window only when they change. */
  public say(words: string): this {
    if (words !== this.words) {
      this.words = words;
      this.text.setText(words);
      this.redraw();
    }
    return this;
  }

  /**
   * Seats the bubble with its tail's tip on `tipY`, centred on `centreX` and
   * slid along to stay over a place `placeWidth` wide (a room is framed on the
   * dark) and clear of whatever is `seated` already (`bubbleSeat`), the tail
   * staying over the speaker. Returns the window, tail and all.
   */
  public place(centreX: number, tipY: number, placeWidth: number | null, seated: readonly BubbleBox[] = []): BubbleBox {
    const box = this.wouldSit(centreX, tipY, placeWidth, seated);
    this.seatAt(box.x, box.y, centreX, false);
    this.placed = box;
    return box;
  }

  /** Where `place` would seat it, tail and all, without seating it there. */
  public wouldSit(centreX: number, tipY: number, placeWidth: number | null, seated: readonly BubbleBox[] = []): BubbleBox {
    const unit = this.unit;
    const width = this.width;
    const height = this.height;
    const seat = bubbleSeat(centreX, tipY, width, height, placeWidth, seated, unit);
    return { x: seat.x, y: bubbleTop(seat.tipY, height, unit), width, height: height + SPEECH_TAIL * unit };
  }

  /**
   * Seats the bubble hanging under its speaker instead, its tail pointing up
   * from its tip on `tipY` - under their feet - centred on `centreX` and slid
   * along to stay over a place `placeWidth` wide: for somebody leading others
   * down the screen, whose bubble over their head would be over the head of
   * whoever walks behind them. Clear of whatever is `seated`, as `place` is,
   * and let down past it where there is no room either side. Returns the
   * window, tail and all.
   */
  public placeUnder(centreX: number, tipY: number, placeWidth: number | null, seated: readonly BubbleBox[] = []): BubbleBox {
    const unit = this.unit;
    const width = this.width;
    // The seat over a head, turned upside down about the tail's tip.
    const over = seated.map((box) => ({ ...box, y: 2 * tipY - box.y - box.height + 1 }));
    const seat = bubbleSeat(centreX, tipY, width, this.height, placeWidth, over, unit);
    const tip = 2 * tipY - seat.tipY;
    this.seatAt(seat.x, Math.round(tip + (SPEECH_TAIL + this.tailMore) * unit), centreX, true);
    this.placed = { x: seat.x, y: tip, width, height: this.height + SPEECH_TAIL * unit };
    return this.placed;
  }

  /**
   * Seats it as near `speaker` as there is room on the screen for all of it
   * (`nearestSeat`), its tail at the end nearest to them: for words with no
   * room over them or under them.
   */
  public placeNear(speaker: BubbleBox, view: ScreenView, seated: readonly BubbleBox[] = []): BubbleBox {
    const unit = this.unit;
    const box = nearestSeat(speaker, this.width, this.height + SPEECH_TAIL * unit, view, seated);
    const under = hangsUnder(speaker, box);
    this.seatAt(box.x, box.y + (under ? (SPEECH_TAIL + this.tailMore) * unit : 0), speaker.x + speaker.width / 2, under);
    this.placed = box;
    return box;
  }

  /** Whether it hangs under its speaker now. */
  public get hangs(): boolean {
    return this.under;
  }

  private seatAt(x: number, y: number, centreX: number, under: boolean): void {
    const unit = this.unit;
    this.frame.setPosition(x, y).setScale(unit);
    this.text.setPosition(x + this.padX * unit, y).setScale(unit);
    // The tail is drawn where the speaker is, wherever the window was slid to.
    const tail = Math.round((Math.round(centreX) - x) / unit);
    if (tail !== this.tailFrom || under !== this.under) {
      this.tailFrom = tail;
      this.under = under;
      this.redraw(tail);
    }
  }

  /** Where it was last seated, tail and all. */
  public get box(): BubbleBox | null {
    return this.placed;
  }

  public destroy(): void {
    this.frame.destroy();
    this.text.destroy();
  }

  private tailAt = -1;
  /** The tail's place as asked for, before it was kept inside the window. */
  private tailFrom = Number.NaN;
  /** Whether it hangs under its speaker, its tail pointing up (`placeUnder`). */
  private under = false;

  private redraw(tail = this.tailAt): void {
    const width = this.ownWidth;
    const height = this.ownHeight - this.tailMore;
    const inset = TAIL_INSET + this.tailMore;
    this.tailAt = Math.min(Math.max(tail, inset), width - 1 - inset);
    const t = this.tailAt;
    const box = (colour: number, x: number, y: number, w: number, h: number): void => {
      this.frame.fillStyle(colour, 1).fillRect(x, y, w, h);
    };
    this.frame.clear();
    drawPixelWindow(this.frame, { x: 0, y: 0, width, height }, { fill: WINDOW_PAPER });
    // The emote bubble's tail (`drawEmoteBubble`), opened into the window: down
    // from its foot, or up from its top while it hangs under its speaker.
    // A row at a time, a pixel narrower either side each, to the one of its tip.
    const [opening, away] = this.under ? [0, -1] : [height - 1, 1];
    const rows = SPEECH_TAIL + this.tailMore;
    for (let out = 0; out < rows; out += 1) {
      const y = opening + out * away;
      const half = Math.min(rows - 2, rows - 1 - out);
      box(WINDOW_PAPER, t - half, y, half * 2 + 1, 1);
      if (out > 0) {
        box(WINDOW_BORDER, t - half - 1, y, 1, 1);
        box(WINDOW_BORDER, t + half + 1, y, 1, 1);
      }
    }
    box(WINDOW_BORDER, t, opening + rows * away, 1, 1);
  }
}
