import type { Material } from '../world/tileset/materials';
import type { SoundEffectName } from '../audio/soundEffects';

/**
 * The player's own feet in a raid: soft on grass and sand, hard on stone, hollow
 * on boards. A run home with a hunter behind you had nothing in it to hear, for
 * more than half of it (the first ten minutes watched as one film, 22 Dec 2026).
 *
 * A sound under every step is a patter, so it is a stride: a foot is heard every
 * third tile, and every other one with a hunter after you, which is how it is
 * quicker when nobody walks any quicker. And it is news and not a clock: heard as
 * you set off, and as the ground changes, and then going out of your notice as
 * you walk on, till somebody is behind you. No two in a row are the same foot.
 *
 * The last ten seconds have louder ones of their own (`lastSeconds.ts`), with the
 * ground's still there under each, or a chase would go quieter as they began.
 *
 * On the Bicycle there are no feet to hear, and the wheel ticks round instead.
 *
 * Pure: `WorldScene` tells it of each step. `OWN_FEET` false is a raid on tiptoe.
 */
export const OWN_FEET = true;

export type Footfall = Extract<SoundEffectName, 'footSoft' | 'footHard' | 'footBoards' | 'freewheel'>;

/** What the ground says underfoot. Water, ice and a spinning floor carry you, and say nothing. */
export const UNDERFOOT: Partial<Readonly<Record<Material, Footfall>>> = {
  grass: 'footSoft',
  turf: 'footSoft',
  'tall-grass': 'footSoft',
  earth: 'footSoft',
  sand: 'footSoft',
  beach: 'footSoft',
  gravel: 'footHard',
  paving: 'footHard',
  stone: 'footHard',
  boards: 'footBoards',
};

/** How many tiles there are to a foot that is heard. */
const TILES_A_FOOT = 3;
const TILES_A_FOOT_HUNTED = 2;
/** Stood still this long, it is setting off again. */
const SETS_OFF_AFTER_MS = 350;
/** How loud a foot is as somebody sets off, what it sinks to as they walk on, and how many feet it is half way there in. */
const SETTING_OFF = 0.8;
const WALKING_ON = 0.3;
const HALF_WAY_IN = 4;
/** One foot is put down harder than the other, and neither ever quite as it was: a share of the loudness, and of the pitch. */
const FEET = [
  [1, 1],
  [0.78, 0.93],
  [0.92, 1.04],
  [0.84, 0.96],
  [1, 0.97],
  [0.72, 1.02],
  [0.88, 0.91],
] as const;

export interface Step {
  readonly ground: Material | undefined;
  /** How long they had stood still before it. */
  readonly stoodMs: number;
  readonly hunted: boolean;
  readonly riding?: boolean;
  /** One of the last ten seconds' own: this foot is heard, whichever tile it is. */
  readonly last?: boolean;
}

export interface FootHeard {
  readonly name: Footfall;
  readonly loudness: number;
  readonly pitch: number;
}

export class OwnFeet {
  private on: Footfall | undefined;
  /** Ground they have come on to and not heard yet. */
  private newGround = false;
  private tiles = 0;
  /** Feet heard since they set off. */
  private feet = 0;
  private foot = 0;

  /** A step has landed: the foot that is heard, or null for one that is not. */
  public step({ ground, stoodMs, hunted, riding = false, last = false }: Step): FootHeard | null {
    const foot = ground && UNDERFOOT[ground];
    const name = foot && riding ? 'freewheel' : foot;
    const settingOff = stoodMs >= SETS_OFF_AFTER_MS || (this.tiles === 0 && this.foot === 0);
    this.newGround ||= name !== this.on;
    this.on = name;
    this.tiles += 1;
    if (settingOff || this.newGround) {
      this.feet = 0;
    }
    // Never two tiles running, or the edge of a path would patter.
    if (!name || (!settingOff && !last && this.tiles < (hunted || this.newGround ? TILES_A_FOOT_HUNTED : TILES_A_FOOT))) {
      return null;
    }
    this.newGround = false;
    this.tiles = 0;
    const [weight, pitch] = FEET[this.foot % FEET.length];
    this.foot += 1;
    const calm = WALKING_ON + (SETTING_OFF - WALKING_ON) * 0.5 ** (this.feet / HALF_WAY_IN);
    this.feet += 1;
    return { name, loudness: (hunted || last ? 1 : calm) * weight, pitch };
  }
}
