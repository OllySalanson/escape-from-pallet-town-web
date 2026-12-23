import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import type { Point } from '../base/partnerSendOut';
import { CROSS_LANDS_MS, flecksAt, heatAt, LINE_RUN_MS, LINE_RUNS_MS, lineAt, PIN_MS, pieceAt, pinAt, PINNED_MS, SLAPS_MS, type LineRunning } from '../feel/chartPinned';
import { CHART_INK, type ChartPoint, type LoosePiece } from '../treasure/chartWall';
import { atRow, FIGURE_BAND } from '../world/depths';
import type { PaintedPicture } from '../world/minimap';
import { TILE_SIZE } from '../worldMap';
import type { Rect } from './labelPlacement';

const TEXTURE = 'chart-going-up';
const PIECE_TEXTURE = 'chart-going-up-piece';
const SHADE_TEXTURE = 'chart-going-up-shade';
const LAID_TEXTURE = 'chart-going-up-laid';
const SHADE: Ink = [16, 24, 24, 110];
/** Room round the board for a piece bigger than it is, over its place. */
const ROUND = TILE_SIZE;
type Ink = readonly [number, number, number, number];
/** The line under the spark, and as it cools. */
const HOT = [
  { over: 0.8, ink: '#f8f8f0' },
  { over: 0.5, ink: '#f8e060' },
  { over: 0.22, ink: '#f89838' },
  { over: 0, ink: '#f05838' },
] as const;
/** A press this soon is still the YES that sent it up. */
const LISTENS_MS = 120;
/** Two pixels in from the board's edge: where the frame's trim is. */
const TRIM = 2;

export interface ChartGoingUp {
  /** The board, in tiles. */
  readonly board: Rect;
  /** The player's hands, in the room's own pixels. */
  readonly hands: Point;
  readonly piece: LoosePiece;
  /** The walk the red line is of, on the board, when this is the last of the pieces: null when it is not. */
  readonly course: readonly ChartPoint[] | null;
  /** The board is to have it on it for good: it is drawn again. */
  readonly pinned: () => void;
  /** Whoever jumps for joy at the end of the line, as they are by then. */
  readonly glad: () => Phaser.GameObjects.Sprite | undefined;
}

/** Draws a piece of the treasure map going up on the board, and the line on it running once it is whole (`feel/chartPinned.ts`), in the board's own pixels. */
export class ChartPinned {
  private readonly scene: Phaser.Scene;
  private readonly up: ChartGoingUp;
  private readonly left: number;
  private readonly top: number;
  private readonly wide: number;
  private readonly high: number;
  private readonly context: CanvasRenderingContext2D | null;
  private readonly refresh: () => void;
  private readonly image: Phaser.GameObjects.Image | null;
  private readonly piece: CanvasImageSource | null;
  private readonly shade: CanvasImageSource | null;
  private readonly laid: CanvasImageSource | null;
  private ms = 0;
  private lineMs: number | null = null;
  private isPinned = false;
  private gladFrom: number | undefined;

  public constructor(scene: Phaser.Scene, up: ChartGoingUp) {
    this.scene = scene;
    this.up = up;
    this.left = up.board.x * TILE_SIZE - ROUND;
    this.top = up.board.y * TILE_SIZE;
    this.wide = up.board.width * TILE_SIZE + ROUND * 2;
    this.high = Math.ceil(up.hands.y) - this.top + ROUND;
    const canvas = this.blank(TEXTURE, this.wide, this.high);
    this.context = canvas?.context ?? null;
    this.refresh = () => canvas?.refresh();
    this.image = canvas && scene.add.image(this.left, this.top, TEXTURE).setOrigin(0, 0).setDepth(atRow(FIGURE_BAND, 0));
    this.piece = this.painted(PIECE_TEXTURE, up.piece.picture);
    this.shade = this.painted(SHADE_TEXTURE, shadeOf(up.piece.picture));
    this.laid = this.painted(LAID_TEXTURE, up.piece.laid);
    this.draw();
  }

  /** The player is watching it go up. */
  public get isGoingUp(): boolean {
    return this.ms < PINNED_MS;
  }

  /** Its pin is in. */
  public get isUp(): boolean {
    return this.isPinned;
  }

  /** Whether a press now is one to have it up. */
  public get listens(): boolean {
    return this.isGoingUp && this.ms >= LISTENS_MS;
  }

  /** Pinned at once. */
  public straightUp(): void {
    this.pin();
    this.ms = PINNED_MS;
    this.draw();
  }

  /** The chart is whole, and MARLOW is saying so. */
  public lineRuns(): void {
    if (this.up.course && this.lineMs === null) {
      this.lineMs = 0;
      audioManager.play('lineRuns');
    }
  }

  /** False once there is no more of it to see. */
  public update(deltaMs: number): boolean {
    if (this.isGoingUp) {
      const was = this.ms;
      this.ms += deltaMs;
      if (was < SLAPS_MS && this.ms >= SLAPS_MS) {
        audioManager.play('paperSlap');
      }
      if (this.ms >= PIN_MS) {
        this.pin();
      }
      this.draw();
      return this.isGoingUp || this.up.course !== null;
    }
    if (this.lineMs === null) {
      return this.up.course !== null;
    }
    const was = this.lineMs;
    this.lineMs += deltaMs;
    const passed = (at: number): boolean => was < at && (this.lineMs ?? 0) >= at;
    if (passed(LINE_RUNS_MS)) {
      audioManager.play('ledgeHop');
    }
    if (passed(CROSS_LANDS_MS)) {
      audioManager.play('landThud');
      audioManager.play('itemObtained');
      this.scene.cameras.main.shake(140, 0.0025);
    }
    this.draw();
    return this.lineMs < LINE_RUN_MS;
  }

  public destroy(): void {
    this.gladAt(0);
    this.image?.destroy();
    [TEXTURE, PIECE_TEXTURE, SHADE_TEXTURE, LAID_TEXTURE].forEach((key) => {
      if (this.scene.textures.exists(key)) {
        this.scene.textures.remove(key);
      }
    });
  }

  private pin(): void {
    if (!this.isPinned) {
      this.isPinned = true;
      audioManager.play('chartPin');
      this.up.pinned();
    }
  }

  private draw(): void {
    const { context } = this;
    if (!context) {
      return;
    }
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, this.wide, this.high);
    context.imageSmoothingEnabled = false;
    // Everything from here is where it is on the board.
    context.translate(ROUND, 0);
    const isFlat = this.ms >= SLAPS_MS;
    if (!this.isPinned && !isFlat) {
      this.drawPiece(context);
    } else if (!this.isPinned && this.laid) {
      context.drawImage(this.laid, 0, 0);
    }
    if (this.up.course) {
      const running = lineAt(this.lineMs ?? -1, this.up.course.length);
      if (isFlat || this.isPinned) {
        this.drawTrim(context, running.gilt);
      }
      this.drawLine(context, this.up.course, running);
      this.gladAt(running.hop);
    }
    if (this.isGoingUp) {
      this.drawPin(context);
    }
    this.refresh();
  }

  private drawPiece(context: CanvasRenderingContext2D): void {
    const { piece, hands } = this.up;
    const { along, over, scale, turn, off } = pieceAt(this.ms);
    const from = { x: hands.x - this.left - ROUND, y: hands.y - this.top };
    const x = Math.round(from.x + (piece.middle.x - from.x) * along);
    const y = Math.round(from.y + (piece.middle.y - from.y) * along - over);
    const lay = (picture: CanvasImageSource | null, dx: number, dy: number): void => {
      if (!picture) {
        return;
      }
      context.save();
      context.translate(x + dx, y + dy);
      context.rotate(turn);
      context.scale(scale, scale);
      context.drawImage(picture, -piece.middle.x, -piece.middle.y);
      context.restore();
    };
    if (off > 0.5) {
      this.onTheBoard(context, () => lay(this.shade, Math.round(off), Math.round(off)));
    }
    lay(this.piece, 0, 0);
  }

  /** A shadow is on the board, and never on whoever stands by it. */
  private onTheBoard(context: CanvasRenderingContext2D, shadow: () => void): void {
    const { board } = this.up;
    context.save();
    context.beginPath();
    context.rect(0, 0, board.width * TILE_SIZE, board.height * TILE_SIZE);
    context.clip();
    shadow();
    context.restore();
  }

  private drawPin(context: CanvasRenderingContext2D): void {
    const { pin } = this.up.piece;
    const size = pinAt(this.ms);
    if (size !== null) {
      // Its head, round and red, from in front: the light is on the top left of it.
      const [radius, x, y] = [Math.max(1, Math.round(size)), pin.x + 1, pin.y + 1];
      disc(context, x, y, radius + 1, CHART_INK.outline);
      disc(context, x, y, radius, CHART_INK.pin);
      disc(context, x - Math.round(radius * 0.35), y - Math.round(radius * 0.35), Math.max(1, Math.round(radius * 0.3)), CHART_INK.pinLight);
    }
    context.fillStyle = CHART_INK.dash;
    for (const { x, y } of flecksAt(this.ms)) {
      context.fillRect(pin.x + x, pin.y + y, 1, 1);
    }
  }

  /** The frame has its gold on it already, being whole: the plain wood goes back over what has not turned yet. */
  private drawTrim(context: CanvasRenderingContext2D, gilt: number): void {
    const { board } = this.up;
    const [wide, high] = [board.width * TILE_SIZE, board.height * TILE_SIZE];
    // Both ways round from the bottom right corner, the X's own, to meet at the top left.
    const all = wide + high - TRIM * 4;
    const turned = Math.round(all * gilt);
    const [across, along] = [wide - TRIM * 2, high - TRIM * 2];
    const strips = [
      // Along the bottom and up the left side: up the right side and along the top.
      { at: (n: number): ChartPoint => (n < across ? { x: wide - TRIM - 1 - n, y: high - TRIM - 1 } : { x: TRIM, y: high - TRIM - 1 - (n - across) }) },
      { at: (n: number): ChartPoint => (n < along ? { x: wide - TRIM - 1, y: high - TRIM - 1 - n } : { x: wide - TRIM - 1 - (n - along), y: TRIM }) },
    ];
    for (const { at } of strips) {
      for (let n = turned; n < all; n += 1) {
        const { x, y } = at(n);
        const glint = gilt > 0 && n < turned + 5;
        context.fillStyle = glint ? HOT[0].ink : CHART_INK.frame;
        context.fillRect(x, y, 1, 1);
      }
    }
  }

  private drawLine(context: CanvasRenderingContext2D, course: readonly ChartPoint[], running: LineRunning): void {
    course.forEach((point, step) => {
      const heat = heatAt(step, running);
      if (heat > 0) {
        context.fillStyle = (HOT.find(({ over }) => heat > over) ?? HOT[HOT.length - 1]).ink;
        // As wide as the walk is drawn, and a pixel more behind the spark.
        const wide = heat > 0.3 ? 2 : 1;
        context.fillRect(point.x, point.y, wide, wide);
      }
    });
    if (running.spark !== null) {
      const { x, y } = course[Math.min(course.length - 1, Math.round(running.spark))];
      // Red round it, or it is lost on the sand.
      const ray = Math.round(running.spark) % 2 === 0 ? 7 : 5;
      context.fillStyle = HOT[3].ink;
      context.fillRect(x - ray, y, ray * 2 + 1, 1);
      context.fillRect(x, y - ray, 1, ray * 2 + 1);
      disc(context, x, y, 4, HOT[3].ink);
      disc(context, x, y, 3, HOT[1].ink);
      disc(context, x, y, 1.5, HOT[0].ink);
    }
    const spot = course[course.length - 1];
    if (running.cross) {
      const { scale, up } = running.cross;
      // Its shadow on the paper it came up off, and then it.
      this.onTheBoard(context, () => {
        context.beginPath();
        crossSquares(spot.x + up, spot.y + up, scale, (left, top) => context.rect(left, top, scale, scale));
        const [red, green, blue, dark] = SHADE;
        context.fillStyle = `rgba(${red}, ${green}, ${blue}, ${dark / 255})`;
        context.fill();
      });
      crossSquares(spot.x, spot.y - up, scale, (left, top, isRight) => {
        context.fillStyle = isRight ? CHART_INK.redLight : CHART_INK.red;
        context.fillRect(left, top, scale, scale);
      });
    }
    if (running.flash > 0) {
      const out = Math.round(5 + 9 * (1 - running.flash));
      context.fillStyle = running.flash > 0.5 ? HOT[0].ink : HOT[1].ink;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]] as const) {
        context.fillRect(spot.x + Math.round(dx * out), spot.y + Math.round(dy * out), 2, 2);
      }
    }
  }

  private gladAt(hop: number): void {
    const glad = this.up.glad();
    if (!glad || (hop === 0 && this.gladFrom === undefined)) {
      return;
    }
    this.gladFrom ??= glad.y;
    glad.setY(this.gladFrom - hop);
  }

  private blank(key: string, wide: number, high: number): Phaser.Textures.CanvasTexture | null {
    if (this.scene.textures.exists(key)) {
      this.scene.textures.remove(key);
    }
    return this.scene.textures.createCanvas(key, wide, high);
  }

  private painted(key: string, picture: PaintedPicture): CanvasImageSource | null {
    const canvas = this.blank(key, picture.width, picture.height);
    canvas?.context.putImageData(new ImageData(picture.data, picture.width, picture.height), 0, 0);
    return canvas?.canvas ?? null;
  }
}

/** The same shape, in shadow. */
function shadeOf({ width, height, data }: PaintedPicture): PaintedPicture {
  const shade = new Uint8ClampedArray(data.length);
  for (let at = 3; at < data.length; at += 4) {
    if (data[at] > 0) {
      shade.set(SHADE, at - 3);
    }
  }
  return { width, height, data: shade };
}

/** A round of whole pixels. */
function disc(context: CanvasRenderingContext2D, x: number, y: number, radius: number, ink: string): void {
  context.fillStyle = ink;
  const reach = Math.floor(radius);
  for (let dy = -reach; dy <= reach; dy += 1) {
    const half = Math.floor(Math.sqrt(radius * radius - dy * dy));
    context.fillRect(x - half, y + dy, half * 2 + 1, 1);
  }
}

/** The chart's own X (`chartWall.ts`'s `chartPicture`), `scale` times its size, a square a pixel of it. */
function crossSquares(x: number, y: number, scale: number, square: (left: number, top: number, isRight: boolean) => void): void {
  for (let d = -3; d <= 3; d += 1) {
    for (const dy of [d, -d]) {
      square(x + d * scale, y + dy * scale, false);
      square(x + (d + 1) * scale, y + dy * scale, d !== 0);
    }
  }
}
