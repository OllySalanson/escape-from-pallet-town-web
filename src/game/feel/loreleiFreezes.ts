import type { FightTurn, TeamsLeft } from './fightTurns';
import { iceComes, iceCracks } from './iceField';

/**
 * LORELEI stays for her fight, and freezes the field for it (Olly, 22 Dec 2026). The
 * ice is the score (`iceField.ts`): a finger to her glasses, the light goes across
 * them, and it comes at you with every blow of hers; every blow of yours cracks it.
 *
 * And she is standing on it, which is the joke. Winning, she does not feel a thing.
 * What a blow does to her is the answer to the press (`fightTurns.ts`):
 *
 *  - `ahead`: she did not think that would happen. From there she is cold: her arms
 *    go round herself, her nose is red and her breath is on the air;
 *  - `nearly`: ah... ah...
 *  - `last`: CHOO, and all of the ice there is goes up with it, whether you had ever
 *    looked at it or not;
 *  - `behind` and `level`: her arms come down, and she has the light in her glasses.
 *
 * Beaten, she puts her glasses straight and is LORELEI again. Nothing waits for any
 * of it, and it is all behind the Pokemon and under the plates. Pure:
 * `ui/LoreleiFreezes.ts` draws what `seen` says. `LORELEI_FREEZES` false is her
 * leaving the field, as she did.
 */
export const LORELEI_FREEZES: boolean = true;

/** The pictures of her, in the order `scripts/draw-lorelei-freezing.mjs` draws them. */
export const CELLS = { calm: 0, lit: 1, looks: 2, hugs: 3, breathes: 4, breathed: 5, about: 6, sneezes: 7, sneezed: 8, feels: 9, sniffs: 10, poised: 11 } as const;

/** Where she stands behind a lone foe: as near the edge as she can and have all of her hair on the narrowest screen. */
export const STANDS_X = 296;

export interface Seen {
  readonly cell: number;
  /** How far off the ground she is, and how far to one side, in the pixels she is drawn in. */
  readonly hop: number;
  readonly aside: number;
  /** The "!" over her. */
  readonly mark: boolean;
  /** How far the ice has come and how far the cracks have run (`iceField.ts`). */
  readonly reach: number;
  readonly cracked: number;
  /** A blow has just gone through it. */
  readonly jolted: boolean;
  /** How long ago it broke. */
  readonly broken: number | null;
}

const START_MS = 150;
const MARK_MS = 620;
const JUMPED_MS = 110;
const JOLT_MS = 90;
/** The light goes across her glasses as the ice comes, and now and then when nothing has happened. */
const LIT_MS = 420;
const GLINTS_MS = 2300;
const GLINTS_FOR_MS = 260;
/** Cold, she shakes a pixel either way, and lets a breath go. */
const SHAKES_MS = 70;
const BREATH_MS = 1500;
const BREATHS = [[500, 760, CELLS.breathes], [760, 1100, CELLS.breathed]] as const;
/** Ah... and it does not come, and she is cold again until it nearly does. */
const ABOUT_MS = 900;
const ABOUT_EVERY_MS = 2300;
/** CHOO, and her glasses go; and she has a hand out for them until she has them. */
const CHOO_MS = 130;
const GLASSES_GO_MS = 430;
const SNEEZES_MS = 1150;
/** Beaten: they are not straight, and then a finger puts them so. */
const SNIFFS_MS = 700;
const STRAIGHTENS_MS = 520;
/** All of what there is to come or to crack would take this long, at the start of it and after a blow. */
const COMES_MS = 700;
const RUNS_MS = 900;

type Doing = 'calm' | 'cold' | 'about' | 'sneezes' | 'recovers';

const towards = (from: number, to: number, by: number): number => (from < to ? Math.min(to, from + by) : Math.max(to, from - by));

export class LoreleiFreezing {
  private doing: Doing;
  private ms: number;
  private aimed: { ms: number; readonly lands: number } | null = null;
  private jumpedMs = Number.POSITIVE_INFINITY;
  private reach = 0;
  private cracked = 0;
  private broken: number | null = null;
  private readonly still: boolean;

  /** `stands` is how the fight is as she takes her place, and `still` that less motion was asked for. */
  constructor(stands: 'ahead' | 'level' | 'behind', still = false) {
    this.doing = stands === 'ahead' ? 'cold' : 'calm';
    this.still = still;
    this.ms = stands === 'ahead' ? MARK_MS : 0;
  }

  /** The ice goes after what the bars say, a little behind them. */
  public update(deltaMs: number, { yours, theirs }: TeamsLeft): void {
    this.ms += deltaMs;
    this.jumpedMs += deltaMs;
    if (this.aimed) {
      this.aimed.ms += deltaMs;
      if (this.aimed.ms >= this.aimed.lands + LIT_MS) {
        this.aimed = null;
      }
    }
    if (this.doing === 'sneezes' && this.ms >= SNEEZES_MS) {
      this.go('recovers', Number.NEGATIVE_INFINITY);
    }
    if (this.broken !== null) {
      this.broken += deltaMs;
      return;
    }
    const share = (each: readonly number[]): number => each.reduce((sum, left) => sum + left, 0) / Math.max(1, each.length);
    this.reach = towards(this.reach, iceComes(share(yours)), this.still ? 9 : deltaMs / COMES_MS);
    this.cracked = towards(this.cracked, iceCracks(share(theirs)), this.still ? 9 : deltaMs / RUNS_MS);
  }

  /** The fight has turned, and this is what it does to her. */
  public turned(turn: FightTurn): void {
    if (this.broken !== null) {
      return;
    }
    if (turn === 'last') {
      this.broken = 0;
      this.go('sneezes');
    } else if (turn === 'nearly') {
      this.go('about');
    } else if (turn === 'ahead') {
      if (this.doing !== 'about') {
        this.go('cold');
      }
    } else {
      this.go('calm');
    }
  }

  /** A blow of hers is on its way, and lands in this long. */
  public aims(lands: number): void {
    this.aimed = { ms: 0, lands };
  }

  /** One of yours has landed. */
  public struck(): void {
    this.jumpedMs = 0;
  }

  /** "You're better than I thought!" */
  public answers(): void {
    this.go('recovers');
  }

  public seen(): Seen {
    const jolted = !this.still && this.jumpedMs < JOLT_MS;
    return { ...this.her(), reach: this.reach, cracked: this.cracked, jolted, broken: this.broken };
  }

  private go(doing: Doing, from = 0): void {
    this.doing = doing;
    this.ms = from;
  }

  private her(): Pick<Seen, 'cell' | 'hop' | 'aside' | 'mark'> {
    const starts = !this.still && this.ms < START_MS ? Math.round(4 * Math.sin((this.ms / START_MS) * Math.PI)) : 0;
    const stands = { hop: 0, aside: 0, mark: false };
    if (this.doing === 'sneezes') {
      const cell = this.ms < CHOO_MS ? CELLS.sneezes : this.ms < GLASSES_GO_MS ? CELLS.sneezed : CELLS.feels;
      return { ...stands, cell, hop: starts, aside: this.still || this.ms >= 240 ? 0 : -Math.round(3 * (1 - this.ms / 240)) };
    }
    if (this.doing === 'recovers') {
      return { ...stands, cell: this.ms < SNIFFS_MS ? CELLS.sniffs : this.ms < SNIFFS_MS + STRAIGHTENS_MS ? CELLS.poised : this.ms < SNIFFS_MS + STRAIGHTENS_MS + LIT_MS ? CELLS.lit : CELLS.calm };
    }
    if (this.aimed) {
      return { ...stands, cell: this.aimed.ms < this.aimed.lands ? CELLS.poised : CELLS.lit };
    }
    const jump = !this.still && this.jumpedMs < JUMPED_MS ? Math.round(3 * Math.sin((this.jumpedMs / JUMPED_MS) * Math.PI)) : 0;
    if (this.doing === 'calm') {
      return { ...stands, cell: this.ms < LIT_MS || (!this.still && this.ms % GLINTS_MS >= GLINTS_MS - GLINTS_FOR_MS) ? CELLS.lit : CELLS.calm };
    }
    if (this.doing === 'cold' && this.ms < MARK_MS) {
      return { ...stands, cell: CELLS.looks, hop: starts, mark: true };
    }
    if (this.doing === 'about' && this.ms % ABOUT_EVERY_MS < ABOUT_MS) {
      // Up, and up again: a breath in, and another.
      return { ...stands, cell: CELLS.about, hop: this.still ? 0 : this.ms % ABOUT_EVERY_MS < ABOUT_MS / 2 ? 1 : 2 };
    }
    if (this.still) {
      return { ...stands, cell: CELLS.hugs };
    }
    const breath = this.ms % BREATH_MS;
    return {
      ...stands,
      cell: BREATHS.find(([from, to]) => breath >= from && breath < to)?.[2] ?? CELLS.hugs,
      hop: jump,
      aside: Math.floor(this.ms / SHAKES_MS) % 2,
    };
  }
}
