import type Phaser from 'phaser';
import type { WindowLight } from '../base/homeClock';
import { EYES_SHUT, darkFor, eyesAlone } from '../moments/agathaEyes';
import { FINDER_BLINKS, finderAlone } from '../moments/blueFinder';
import { rocksAlone, rocksFor } from '../moments/brunoRocks';
import { frostAlone, frostFor } from '../moments/frost';
import { eased, type Screen, type Spot } from '../moments/landPaint';
import { wayFrom, type EdgeOver, type EdgePart } from '../moments/screenEdge';
import type { HunterEdgeKind } from '../world/hunterSigns';
import { HUNTER_GLOW_DEPTH } from './HunterEdgeGlow';
import { prefersReducedMotion } from './reducedMotion';

/** It is painted again only as it changes, and this many times in all of its coming or its going. */
const STEPS = 12;

/** One of the things a hunter puts on the edge of the screen. */
interface Edge {
  /** How long it takes to come, how long it is there and how long it takes to go. */
  readonly comes: number;
  readonly stays: number;
  readonly goes: number;
  /** How much of it there is part of the way through its coming, 0 to 1. */
  readonly coming: (ms: number) => number;
  /** And of the way through its being there, for one that is never still. */
  readonly staying?: (ms: number) => number;
  readonly paint: (inks: Uint32Array, screen: Screen, over: EdgeOver, ...parts: readonly EdgePart[]) => void;
  /** Whether where you are is anything to it, so it is painted again as that changes. */
  readonly follows?: true;
  /** Works out what it is made of. */
  readonly ready: (screen: Screen) => void;
}

export const EDGES: Readonly<Record<HunterEdgeKind, Edge>> = {
  // Closer with each of three notes (`blueNear`), and then it hunts about, or has you and blinks, as what he is holding goes off.
  finder: {
    comes: 260, stays: 1_300, goes: 260, follows: true, coming: (ms) => [0, 100, 200].reduce((sum, note) => sum + eased(ms, note, note + 50) / 3, 0),
    staying: (ms) => ((ms > 340 && ms < 410) || (ms > 460 && ms < 530) || (ms > 900 && ms < 1_000) ? FINDER_BLINKS : 1), paint: finderAlone, ready: () => undefined,
  },
  frost: { comes: 700, stays: 1_500, goes: 1_100, coming: (ms) => eased(ms, 0, 700), paint: (inks, screen, _, ...parts) => frostAlone(inks, frostFor(screen), ...parts), ready: frostFor },
  // In on two thuds (`brunoNear`), and back down in one.
  rocks: { comes: 580, stays: 1_400, goes: 500, coming: (ms) => 0.5 * eased(ms, 320, 370) + 0.5 * eased(ms, 520, 580), paint: rocksAlone, ready: rocksFor },
  // Nearer with each of three taps (`agathaNear`), and then they blink, all of them at once.
  eyes: {
    comes: 570, stays: 1_600, goes: 700, coming: (ms) => [0, 260, 520].reduce((sum, tap) => sum + eased(ms, tap, tap + 50) / 3, 0),
    staying: (ms) => ((ms > 420 && ms < 500) || (ms > 1_080 && ms < 1_150) ? EYES_SHUT : 1), paint: eyesAlone, ready: darkFor,
  },
};

/** How near the edge of the screen somebody is for it to make way for them, and how far they go before it is painted again. */
const NEAR = 52;
const PACE = 6;
export function walksOnAt(at: Spot | null, { width, height }: Screen): Spot | null {
  const near = at && Math.min(at.x, at.y, width - at.x, height - at.y);
  return at && near !== null && near > -PACE * 4 && near < NEAR ? { x: Math.round(at.x / PACE) * PACE, y: Math.round(at.y / PACE) * PACE } : null;
}

const isSame = (one: Spot | null, other: Spot | null): boolean => one?.x === other?.x && one?.y === other?.y;

/** How much of it there is, this long after it began to come: 0 to 1, or null once it has gone. */
export function edgeGrown({ comes, stays, goes, coming, staying }: Edge, ms: number, still: boolean): number | null {
  if (ms >= comes + stays + goes) {
    return null;
  }
  if (!still && staying && ms > comes && ms < comes + stays) {
    return staying(ms - comes);
  }
  return still ? 1 : Math.round(Math.min(coming(ms), 1 - eased(ms, comes + stays, comes + stays + goes)) * STEPS) / STEPS;
}

/**
 * What a hunter puts on the edge of the screen (`world/hunterSigns.ts`), LORELEI's
 * frost or BRUNO's rocks: it comes in from the side they are on and goes again, over
 * the raid as it is played. Under every chip and box, like the red rim and the dark it
 * is with, and the middle of the screen is never touched, but by the corners of BLUE's
 * finder, which are never over you. With less motion asked for it
 * is there and then it is not.
 *
 * There is one for each kind there is anybody out there to bring, so two of them near at
 * once are both there. What it is made of is worked out as they come into the raid, so
 * its coming costs a slow phone nothing but a few paintings.
 */
export class HunterEdge {
  private readonly scene: Phaser.Scene;
  private readonly edge: Edge;
  private readonly texture: string;
  private readonly light: WindowLight;
  private image: Phaser.GameObjects.Image | undefined;
  private pixels: ImageData | undefined;
  private from: { readonly ms: number; readonly towards: number | null } | null = null;
  /** What was there already when it came again: it stays until that goes, so frost on the glass never jumps back. */
  private under: EdgePart | null = null;
  private painted = -1;
  private walkedOn: Spot | null = null;
  private around: Spot | null = null;

  public constructor(scene: Phaser.Scene, kind: HunterEdgeKind, light: WindowLight) {
    this.scene = scene;
    this.light = light;
    this.edge = EDGES[kind];
    this.texture = `hunter-edge-${kind}`;
    // A scene under test draws nothing.
    if (typeof scene.textures?.createCanvas === 'function' && scene.scale) {
      this.edge.ready(scene.scale);
    }
  }

  /** It comes: from over there, how far across and how far down, or from all round. */
  public come(ms: number, towards: { readonly x: number; readonly y: number } | null): void {
    this.under = this.from && this.painted > 0 ? { grown: this.painted, towards: this.from.towards } : null;
    this.from = { ms, towards: towards && wayFrom(towards.x, towards.y) };
    this.painted = -1;
  }

  /** Whether any of it is on the screen, coming or going. */
  public get up(): boolean {
    return this.from !== null;
  }

  /** It is all there already, from the look it has just been in, and goes. */
  public go(ms: number): void {
    this.under = null;
    this.from = { ms: ms - this.edge.comes - this.edge.stays, towards: null };
    this.painted = -1;
    this.update(ms);
  }

  /** Whoever brings it is `at` here on the screen, and it is never in front of them; and you are here, or in the middle of it. */
  public update(ms: number, at: Spot | null = null, here?: Spot): void {
    const grown = this.from && edgeGrown(this.edge, ms - this.from.ms, prefersReducedMotion());
    if (!this.from || grown === null) {
      this.clear();
      return;
    }
    const canvas = this.canvas();
    const walksOn = walksOnAt(at, this.scene.scale);
    const you = here ?? { x: Math.round(this.scene.scale.width / 2), y: Math.round(this.scene.scale.height / 2) };
    const asItWas = grown === this.painted && isSame(walksOn, this.walkedOn) && (!this.edge.follows || isSame(you, this.around));
    if (!canvas || !this.pixels || asItWas) {
      return;
    }
    this.painted = grown;
    this.walkedOn = walksOn;
    this.around = you;
    const { edge, from: { ms: since, towards }, under } = this;
    const left = under && ms - since > edge.comes ? Math.min(under.grown, grown) : under?.grown;
    edge.paint(new Uint32Array(this.pixels.data.buffer), this.scene.scale, { light: this.light, you, walksOn }, { grown, towards }, ...(under && left ? [{ grown: left, towards: under.towards }] : []));
    canvas.context.putImageData(this.pixels, 0, 0);
    canvas.refresh();
  }

  public destroy(): void {
    this.clear();
  }

  /** The picture it is painted in, made as it is wanted and again for a screen of another size. */
  private canvas(): Phaser.Textures.CanvasTexture | null {
    const { width, height } = this.scene.scale;
    if (this.image && this.pixels?.width === width && this.pixels.height === height) {
      return this.scene.textures.get(this.texture) as Phaser.Textures.CanvasTexture;
    }
    this.image?.destroy();
    this.image = undefined;
    if (this.scene.textures.exists(this.texture)) {
      this.scene.textures.remove(this.texture);
    }
    const texture = this.scene.textures.createCanvas(this.texture, width, height);
    if (!texture) {
      return null;
    }
    this.pixels = new ImageData(width, height);
    this.painted = -1;
    this.image = this.scene.add.image(0, 0, this.texture).setOrigin(0, 0).setScrollFactor(0).setDepth(HUNTER_GLOW_DEPTH - 0.05);
    return texture;
  }

  private clear(): void {
    this.from = null;
    this.under = null;
    if (this.image) {
      this.image.destroy();
      this.image = undefined;
      this.scene.textures.remove(this.texture);
    }
  }
}
