import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { BALL_AT, BULBS, dimAt, glowAt, lightAt, LIGHTS_ON_MS, noteOf, OPENS_MS, RATTLES_MS, snowAt, topAt, type BulbColour } from '../feel/treeLights';
import type { GridPosition } from '../movement/gridMovement';
import { atRow, FIGURE_BAND, HARBOUR_CLOUD_DEPTH } from '../world/depths';
import { TILE_SIZE } from '../worldMap';

const INK: Readonly<Record<BulbColour, { readonly bulb: number; readonly glow: number }>> = {
  red: { bulb: 0xff8070, glow: 0xf03828 },
  yellow: { bulb: 0xfff8c0, glow: 0xf0b020 },
  blue: { bulb: 0xb8e0ff, glow: 0x3878f0 },
};
/** The light round a bulb, widest first. */
const GLOW = [
  { reach: 3.6, alpha: 0.13 },
  { reach: 2.2, alpha: 0.24 },
  { reach: 1.3, alpha: 0.36 },
] as const;

const DIM_INK = 0x0a1030;
const DIM = 0.45;
const ROOM_AROUND = 64;
const DIM_DEPTH = HARBOUR_CLOUD_DEPTH;

const OUTLINE = 0x203828;
const LID = 0xe84838;
const CUP = 0xf8f8f8;
const STAR = ['....o....', '...oyo...', '...oyo...', 'oooywyooo', 'oyywwwyyo', '.oywwwyo.', '.oyywyyo.', 'oyyo.oyyo', 'ooo...ooo'] as const;
const STAR_INKS: Readonly<Record<string, number>> = { o: 0xa86010, y: 0xf8c828, w: 0xfff8d0 };
const STAR_MIDDLE = { x: 4, y: 4 } as const;
const RAY_INK = 0xfff0a0;
/** Its rays thin out as they go. */
const RAY = [
  { long: 1, half: 0.06, alpha: 0.3 },
  { long: 0.72, half: 0.1, alpha: 0.4 },
] as const;

/** The tree in the corner of THE BOLTHOLE with its lights on (`feel/treeLights.ts`), from the press until the player goes. */
export class TreeLightsView {
  private readonly dim: Phaser.GameObjects.Rectangle;
  /** Under the dark, and over it: a bulb is still lit once the room is light again. */
  private readonly glow: Phaser.GameObjects.Graphics;
  private readonly top: Phaser.GameObjects.Graphics;
  private readonly left: number;
  private readonly crown: number;
  private readonly still: boolean;
  private readonly starIsOut: () => void;
  private ms = 0;
  /** Since this press, and since the lights first came on: a second press has them on already, and starts at the ball. */
  private pressedMs = 0;
  private litMs = 0;
  private readMs: number | null = null;

  /** `tree` is its top tile. */
  public constructor(
    scene: Phaser.Scene,
    tree: GridPosition,
    still: boolean,
    starIsOut: () => void,
  ) {
    this.still = still;
    this.starIsOut = starIsOut;
    this.left = tree.x * TILE_SIZE;
    this.crown = tree.y * TILE_SIZE;
    this.dim = scene.add
      .rectangle(-ROOM_AROUND, -ROOM_AROUND, scene.cameras.main.width + ROOM_AROUND * 4, scene.cameras.main.height + ROOM_AROUND * 4, DIM_INK, 1)
      .setOrigin(0, 0)
      .setDepth(DIM_DEPTH)
      .setAlpha(0);
    this.glow = scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    this.top = scene.add.graphics();
    this.seat(true);
    this.draw();
  }

  /** Pressed again: the ball once more, over lights that are on already. */
  public again(): void {
    if (this.readMs !== null) {
      this.ms = LIGHTS_ON_MS;
      this.pressedMs = 0;
      this.readMs = null;
      this.seat(true);
    }
  }

  /** The words are read: the star goes back in, and the lights stay on. */
  public read(): void {
    this.readMs ??= 0;
    this.litMs = Math.max(this.litMs, LIGHTS_ON_MS);
  }

  public update(deltaMs: number): void {
    const [was, lit] = [this.ms, this.litMs];
    this.ms += deltaMs;
    this.pressedMs += deltaMs;
    this.litMs += deltaMs;
    if (this.readMs !== null) {
      this.readMs += deltaMs;
    } else if (!this.still) {
      this.sound(was, lit);
    }
    const opens = this.still ? 1 : OPENS_MS;
    if (this.readMs === null && was < opens && this.ms >= opens) {
      this.starIsOut();
    }
    this.draw();
  }

  public destroy(): void {
    this.dim.destroy();
    this.glow.destroy();
    this.top.destroy();
  }

  private sound(was: number, lit: number): void {
    BULBS.forEach((_, index) => {
      if (lit < lightAt(index) && this.litMs >= lightAt(index)) {
        audioManager.play('homeLight', { pitch: noteOf(index), loudness: 0.8 });
      }
    });
    const passed = (at: number): boolean => was < at && this.ms >= at;
    if (passed(RATTLES_MS)) {
      audioManager.play('ballShake', { loudness: 0.7 });
    }
    if (passed(OPENS_MS)) {
      audioManager.play('ballOpen', { loudness: 0.7 });
      audioManager.play('homeLightLast');
    }
  }

  /** Over the dark for as long as there is any, and then on the tree, behind whoever stands in front of it. */
  private seat(isOverTheDark: boolean): void {
    const depth = isOverTheDark ? DIM_DEPTH + 0.001 : atRow(FIGURE_BAND, this.crown / TILE_SIZE + 1) + 0.0001;
    this.glow.setDepth(depth);
    this.top.setDepth(depth + 0.0001);
  }

  private draw(): void {
    const ms = this.still ? Math.max(this.ms, OPENS_MS + 2000) : this.ms;
    const readMs = this.still && this.readMs !== null ? Number.POSITIVE_INFINITY : this.readMs;
    const dark = dimAt(this.still ? ms : this.pressedMs, readMs);
    this.dim.setAlpha(DIM * dark);
    if (dark === 0 && this.readMs !== null) {
      this.seat(false);
    }
    this.drawLights(this.still);
    this.drawTop(ms, readMs);
  }

  private drawLights(still: boolean): void {
    this.glow.clear();
    BULBS.forEach(({ x, y, colour }, index) => {
      const strength = still ? 0.6 : glowAt(index, this.litMs - lightAt(index));
      if (strength === 0) {
        return;
      }
      const [across, down] = [this.left + x + 0.5, this.crown + y + 0.5];
      for (const { reach, alpha } of GLOW) {
        this.glow.fillStyle(INK[colour].glow, alpha * strength).fillCircle(across, down, reach * (0.7 + 0.5 * strength));
      }
      this.glow.fillStyle(INK[colour].bulb, strength).fillRect(this.left + x, this.crown + y, 1, 1);
    });
  }

  private drawTop(ms: number, readMs: number | null): void {
    this.top.clear();
    const { rattle, isOpen, star } = topAt(ms, readMs);
    const [x, y] = [this.left + BALL_AT.x, this.crown + BALL_AT.y];
    if (rattle !== 0) {
      this.ball(x + rattle, y);
    }
    if (!isOpen || !star) {
      return;
    }
    // The lid is back, and the light it came out of.
    this.top.fillStyle(OUTLINE, 1).fillRect(x - 2, y - 2, 4, 2).fillRect(x - 3, y - 4, 4, 2);
    this.top.fillStyle(LID, 1).fillRect(x - 2, y - 4, 2, 1);
    this.top.fillStyle(RAY_INK, 1).fillRect(x - 1, y - 1, 2, 1);
    for (const { x: across, y: down, alpha } of this.still ? [] : snowAt(ms)) {
      this.top.fillStyle(0xffffff, alpha).fillRect(x + across, y - 6 + down, 1, 1);
    }
    this.drawStar(x, y - 4 - star.up, star.size, ms);
  }

  private ball(x: number, y: number): void {
    this.top.fillStyle(OUTLINE, 1).fillRect(x - 1, y - 2, 2, 4).fillRect(x - 2, y - 1, 4, 2);
    this.top.fillStyle(LID, 1).fillRect(x - 1, y - 1, 2, 1);
    this.top.fillStyle(CUP, 1).fillRect(x - 1, y, 2, 1);
  }

  private drawStar(x: number, y: number, size: number, ms: number): void {
    if (size < 0.5) {
      this.top.fillStyle(STAR_INKS.w, 1).fillRect(x - 1, y - 1, 3, 3);
      return;
    }
    const turn = this.still ? 0.3 : ms / 900;
    const [across, down] = [x + 0.5, y + 0.5];
    for (let ray = 0; ray < 8; ray += 1) {
      const at = turn + (ray * Math.PI) / 4;
      for (const { long, half, alpha } of RAY) {
        const far = long * (10 + (ray % 2) * 4);
        this.top
          .fillStyle(RAY_INK, alpha)
          .fillTriangle(across, down, across + Math.cos(at - half) * far, down + Math.sin(at - half) * far, across + Math.cos(at + half) * far, down + Math.sin(at + half) * far);
      }
    }
    STAR.forEach((row, line) =>
      [...row].forEach((ink, along) => {
        if (ink !== '.') {
          this.top.fillStyle(STAR_INKS[ink], 1).fillRect(x + along - STAR_MIDDLE.x, y + line - STAR_MIDDLE.y, 1, 1);
        }
      }),
    );
  }
}
