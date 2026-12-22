import type Phaser from 'phaser';
import type { GridPosition } from '../movement/gridMovement';
import { STEP_DURATION_MS } from '../movement/stepClock';
import type { Wear } from '../pokemon/wear';
import { PARTNER_FEET_PIXEL_Y, PARTNER_FRAME, sameTile } from './partner';
import { paintPixelArt } from './shinyGlint';

/**
 * A hurt partner looks hurt.
 *
 * It trotted along at the player's heel on 1 HP exactly as it did on full, and
 * the only sign of it was a box of Oak's, "CHARMANDER's hurt! PACK (B) has a
 * POTION.", over the game (the captain, 22 Dec 2026: show it, and "stuff like
 * that" in place of the words). Now below half its health it pants - its
 * whole body sinks a pixel on its feet and rises again, and a bead of sweat
 * flies off its head with every breath - and it drops a step behind. At a
 * quarter it hangs its head, pants quicker and deeper, sweats twice as much
 * and trails further. Healed, it is at the player's heel again with a hop.
 *
 * It costs the player nothing: the partner was never collision, its place is
 * still the tile the player has just left (`partner.ts`), and only where it is
 * drawn trails behind that, over tiles they have both already walked.
 *
 * This is the rule, as numbers, and the beads; `PartnerFigure` draws the rest.
 * `still` is reduced motion: it hangs its head by its pixel and one bead
 * stands at its brow, and nothing moves.
 */

/** How one wear pants: how long each part of a breath is, how far it has sunk in each, and how many beads fly with it. */
interface Pant {
  readonly partMs: number;
  /** Pixels sunk, a part at a time. */
  readonly sunk: readonly (0 | 1 | 2)[];
  readonly beads: 1 | 2;
}

const PANTS: Readonly<Record<Exclude<Wear, 'fine'>, Pant>> = {
  hurt: { partMs: 150, sunk: [0, 0, 0, 1, 1, 1], beads: 1 },
  spent: { partMs: 120, sunk: [1, 1, 2, 2, 2], beads: 2 },
};

/** How long a breath takes. */
export function breathMs(wear: Exclude<Wear, 'fine'>): number {
  return PANTS[wear].partMs * PANTS[wear].sunk.length;
}

/** How far the partner has sunk on its feet, `ms` into being this worn. */
export function pantSunk(wear: Wear, ms: number, still = false): 0 | 1 | 2 {
  if (wear === 'fine') {
    return 0;
  }
  const { partMs, sunk } = PANTS[wear];
  return still ? 1 : sunk[Math.floor(ms / partMs) % sunk.length];
}

/** A bead of sweat, in `BEAD_INKS`: a dark rim, as everything has that must read on grass, sand and snow alike. */
export const BEAD_ART: readonly string[] = [
  '...k...',
  '..kwk..',
  '..kbk..',
  '.kwbbk.',
  '.kwbbk.',
  '.kbbbk.',
  '..kkk..',
];
export const BEAD_INKS: Readonly<Record<string, number>> = { k: 0x1c3c70, b: 0x68b8f8, w: 0xffffff };

/** A bead's flight off the head, out and over: pixels from where it starts, one place every `BEAD_STEP_MS`. */
const BEAD_FLIGHT: readonly { readonly out: number; readonly up: number }[] = [
  { out: 0, up: 0 },
  { out: 2, up: 3 },
  { out: 4, up: 4 },
  { out: 5, up: 3 },
  { out: 6, up: 1 },
];
const BEAD_STEP_MS = 70;
/** Where a bead starts and, under reduced motion, stands: this far from the middle of the head, and above its top. */
const BEAD_OUT = 7;
const BEAD_UP = 1;

/** A bead as it is now, in pixels from the top of the middle of the head. */
export interface Bead {
  readonly dx: number;
  readonly dy: number;
}

/** How long after the first the second bead of a breath flies, when both go the one way. */
const SECOND_BEAD_MS = BEAD_STEP_MS * 2;

/**
 * The beads in the air `ms` into being this worn: one a breath, a side at a
 * time, or one off each side at once. With the player at one side of it they
 * all fly off the other (`away`, -1 left and 1 right), two of them one after
 * the other: a drop flung over the player's face read as the player's own.
 */
export function beadsAt(wear: Wear, ms: number, still = false, away: -1 | 0 | 1 = 0): readonly Bead[] {
  if (wear === 'fine') {
    return [];
  }
  if (still) {
    return [{ dx: (away || 1) * BEAD_OUT, dy: -BEAD_UP }];
  }
  const breath = breathMs(wear);
  const side = away || (Math.floor(ms / breath) % 2 === 0 ? 1 : -1);
  const flying = (way: number, afterMs = 0): readonly Bead[] => {
    const place = BEAD_FLIGHT[Math.floor(((ms % breath) - afterMs) / BEAD_STEP_MS)];
    return place ? [{ dx: way * (BEAD_OUT + place.out), dy: -(BEAD_UP + place.up) }] : [];
  };
  if (PANTS[wear].beads === 1) {
    return flying(side);
  }
  return [...flying(side), ...(away === 0 ? flying(-side) : flying(side, SECOND_BEAD_MS))];
}

/** The beads of one partner, drawn over it. */
export class SweatBeads {
  private readonly drawn: Phaser.GameObjects.Graphics[] = [];
  private readonly scene: Phaser.Scene;

  public constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  /** Draws `beads` round a head whose top is at `x`, `y`, as faint as the partner is. */
  public place(beads: readonly Bead[], x: number, y: number, depth: number, alpha: number): void {
    for (let index = 0; index < Math.max(beads.length, this.drawn.length); index += 1) {
      const bead = beads[index];
      if (!bead || alpha <= 0) {
        this.drawn[index]?.setVisible(false);
        continue;
      }
      let graphics = this.drawn[index];
      if (!graphics) {
        graphics = this.scene.add.graphics();
        paintPixelArt(graphics, BEAD_ART, BEAD_INKS);
        this.drawn[index] = graphics;
      }
      graphics.setPosition(Math.round(x + bead.dx), Math.round(y + bead.dy)).setDepth(depth).setAlpha(alpha).setVisible(true);
    }
  }

  public hide(): void {
    this.drawn.forEach((graphics) => graphics.setVisible(false));
  }

  public destroy(): void {
    this.drawn.forEach((graphics) => graphics.destroy());
    this.drawn.length = 0;
  }
}

/** The rows of its frame its legs keep: everything above them sinks onto them. */
const LEGS_FROM_ROW = PARTNER_FEET_PIXEL_Y - 2;

/**
 * The sheet `texture` with every picture on it sunk `sunk` pixels on its feet:
 * all of it but the legs moved down over the rows under it, so every pixel is
 * still one of the artist's own and a whole pixel wide. Painted once, and the
 * sheet as it is where the scene cannot paint one.
 */
export function sunkTexture(scene: Phaser.Scene, texture: string, sunk: 1 | 2): string {
  const key = `${texture}-sunk-${sunk}`;
  // A stand-in scene has no textures to paint in.
  if (scene.textures?.exists(key)) {
    return key;
  }
  const source = scene.textures?.get?.(texture)?.getSourceImage?.() as HTMLImageElement | undefined;
  const sheet = source?.width ? scene.textures.createCanvas(key, source.width, source.height) : null;
  if (!source || !sheet) {
    return texture;
  }
  const { context } = sheet;
  let frame = 0;
  for (let y = 0; y < source.height; y += PARTNER_FRAME) {
    for (let x = 0; x < source.width; x += PARTNER_FRAME) {
      const legs = PARTNER_FRAME - LEGS_FROM_ROW;
      context.drawImage(source, x, y + LEGS_FROM_ROW, PARTNER_FRAME, legs, x, y + LEGS_FROM_ROW, PARTNER_FRAME, legs);
      const body = LEGS_FROM_ROW - sunk;
      context.drawImage(source, x, y, PARTNER_FRAME, body, x, y + sunk, PARTNER_FRAME, body);
      sheet.add(frame, 0, x, y, PARTNER_FRAME, PARTNER_FRAME);
      frame += 1;
    }
  }
  sheet.refresh();
  return key;
}

// -- the step behind ---------------------------------------------------------

/** How far behind its place it trails, in tiles, and how much of the player's pace it keeps. */
const TRAILS: Readonly<Record<Wear, { readonly tiles: number; readonly pace: number }>> = {
  fine: { tiles: 0, pace: 1.6 },
  hurt: { tiles: 1, pace: 0.65 },
  spent: { tiles: 1.6, pace: 0.45 },
};
/** Out of somebody's way, or out of the player's: this many tiles a step. */
const HURRY_PACE = 4;

/** How many tiles it can be behind at all, so how many tiles of its walk are kept. */
const TRAIL_KEPT = 4;

/** Where along its own footsteps the partner is drawn. */
export interface TrailPlace {
  readonly at: { readonly x: number; readonly y: number };
  /** The tile it is coming from and the one it is going to, where it is between two. */
  readonly from: GridPosition;
  readonly to: GridPosition;
  /** How far between them, 0 to 1. */
  readonly progress: number;
  /** Which of its steps that is, for the foot it is on. */
  readonly step: number;
}

/**
 * The partner's own last few footsteps, and how far back along them it is
 * drawn. Its place (`PartnerPlace`) is the newest of them always.
 */
export class PartnerTrail {
  private tiles: GridPosition[] = [];
  private taken = 0;
  private behind = 0;
  private hurrying = false;

  /** How far behind its place it is drawn, in tiles. */
  public get behindTiles(): number {
    return this.behind;
  }

  /** It is put somewhere, rather than walking there. */
  public restart(): void {
    this.tiles = [];
    this.behind = 0;
    this.hurrying = false;
  }

  /** It steps from one tile onto the next beside it. */
  public step(from: GridPosition, to: GridPosition): void {
    if (this.tiles.length === 0 || !sameTile(this.tiles[this.tiles.length - 1], from)) {
      this.tiles = [{ ...from }];
      this.behind = 0;
    }
    this.tiles.push({ ...to });
    this.taken += 1;
    if (this.tiles.length > TRAIL_KEPT) {
      this.tiles.shift();
    }
  }

  /** Close up at once: somebody is coming through where it is, or the player has turned back into it. */
  public hurry(): void {
    this.hurrying = this.behind > 0;
  }

  /**
   * A frame on. `walking` is the player part-way through a step, when it falls
   * back until it is as far behind as it is worn; otherwise it catches up at
   * its own pace.
   */
  public update(deltaMs: number, wear: Wear, walking: boolean): void {
    const { tiles, pace } = TRAILS[wear];
    const steps = deltaMs / STEP_DURATION_MS;
    if (this.hurrying) {
      this.behind = Math.max(0, this.behind - HURRY_PACE * steps);
      this.hurrying = this.behind > 0;
    } else if (walking && this.behind < tiles) {
      this.behind = Math.min(tiles, this.behind + (1 - pace) * steps);
    } else {
      // Standing, all the way up to the heel; walking, back to as far behind as it is worn now.
      const rest = walking ? tiles : 0;
      this.behind = Math.max(rest, this.behind - pace * steps);
    }
  }

  /** Where it is drawn while its place is `toGo` of a step short of the newest of its tiles; null while it is no way behind. */
  public place(toGo: number): TrailPlace | null {
    if (this.behind <= 0 || this.tiles.length < 2) {
      return null;
    }
    const last = this.tiles.length - 1;
    const back = Math.min(last, toGo + this.behind);
    const index = Math.max(1, Math.ceil(last - back));
    const progress = last - back - (index - 1);
    const from = this.tiles[index - 1];
    const to = this.tiles[index];
    return {
      at: { x: from.x + (to.x - from.x) * progress, y: from.y + (to.y - from.y) * progress },
      from,
      to,
      progress,
      step: this.taken - (last - index),
    };
  }
}
