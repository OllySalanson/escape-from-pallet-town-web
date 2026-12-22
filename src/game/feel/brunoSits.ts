import type { FightTurn } from './fightTurns';

/**
 * BRUNO stays for his fight, and sits down for it: arms folded, eyes shut, a mountain
 * (Olly, 22 Dec 2026). Every blow is so heavy in it that the ground jumps, and both of
 * the Pokemon with it, and the stones on it, and never him.
 *
 * What a blow does to him is the answer to the press (`fightTurns.ts`):
 *
 *  - `ahead`: he opens one eye, with a glint off it that can be seen from a phone;
 *  - `nearly`: both, and he is delighted. Up go his fists, and down, and the ground
 *    breaks all round the field;
 *  - `last`: the one that moves the mountain. He goes up with everything else, arms
 *    folded, and then up go his fists: he would not have missed it;
 *  - `behind` and `level`: his eyes shut again.
 *
 * Beaten, he bows to you, and stays down. Nothing waits for any of it, and only what is
 * on the grass is off it: no plate, no number and no button moves. Pure:
 * `ui/BrunoSits.ts` draws what `seen` says. `BRUNO_SITS` false is him leaving the
 * field, as he did.
 */
export const BRUNO_SITS: boolean = true;

/** The pictures of him, in the order `scripts/draw-bruno-unmoved.mjs` draws them. */
export const CELLS = { sits: 0, eye: 1, grins: 2, raises: 3, thumps: 4, bows: 5 } as const;

/** Where he sits behind a lone foe: as near the edge as he can and have all of him on the narrowest screen. */
export const STANDS_X = 283;

export interface Seen {
  readonly cell: number;
  /** How far off the ground he is, in the field's pixels. */
  readonly up: number;
  /** And how far off it everything else on the grass is. */
  readonly hop: number;
  /** How far each way the glint off his eye goes, in the field's pixels, and 0 for none. */
  readonly glint: number;
  /** How much of the way out of the ground the stones round the field have come. */
  readonly stones: number;
}

/** A blow: up and down, and once more. */
const HOP_MS = 170;
const AGAIN_MS = 100;
const HOP = 4;
/** Both eyes, and then his fists go up, and come down. */
const LOOKS_MS = 200;
const RAISES_MS = 260;
const THUMPS_MS = 420;
const THUMP = 6;
const STONES_MS = 110;
/** When his eye has a glint in it, once the burst of the blow is out of the way, and how big it is as it comes and goes. */
const GLINTS_MS = 320;
const GLINT = [4, 8, 11, 11, 9, 6, 3] as const;
const GLINT_MS = 60;
/** How far the last one sends him, and for how long: as far up as there is screen over him. */
const MOUNTAIN = 14;
const MOVED_MS = 460;
const CHEERS_MS = 640;

type Doing = 'sits' | 'eye' | 'thumps' | 'grins' | 'moved' | 'bows';

const arc = (ms: number, of: number, high: number): number => (ms < 0 || ms >= of ? 0 : Math.round(high * 4 * (ms / of) * (1 - ms / of)));

export class BrunoSitting {
  private doing: Doing;
  private ms = 0;
  private hopMs = Number.POSITIVE_INFINITY;
  private hopHigh = HOP;
  private stonesMs: number | null;
  private aimed: { ms: number; readonly lands: number } | null = null;
  private readonly still: boolean;

  /** `stands` is how the fight is as he takes his place, `still` that less motion was asked for, and `nearly` that his fists have been down already. */
  constructor(stands: 'ahead' | 'level' | 'behind', still = false, nearly = false) {
    this.doing = nearly ? 'grins' : stands === 'ahead' ? 'eye' : 'sits';
    this.stonesMs = nearly ? STONES_MS : null;
    this.still = still;
  }

  public update(deltaMs: number): void {
    this.ms += deltaMs;
    this.hopMs += deltaMs;
    if (this.stonesMs !== null) {
      this.stonesMs += deltaMs;
    }
    if (this.aimed && (this.aimed.ms += deltaMs) >= this.aimed.lands) {
      this.aimed = null;
      this.hops(HOP);
    }
    if (this.doing === 'thumps' && this.stonesMs === null && this.ms >= LOOKS_MS + RAISES_MS) {
      this.stonesMs = 0;
      this.hops(THUMP);
    }
    if (this.doing === 'thumps' && this.ms >= LOOKS_MS + RAISES_MS + THUMPS_MS) {
      this.go('grins');
    }
  }

  /** The fight has turned, and this is what he makes of it. */
  public turned(turn: FightTurn): void {
    if (this.doing === 'moved' || this.doing === 'bows') {
      return;
    }
    if (turn === 'last') {
      this.go('moved');
      this.hops(MOUNTAIN / 2);
    } else if (turn === 'nearly') {
      this.go('thumps');
    } else if (turn === 'ahead') {
      if (this.doing === 'sits') {
        this.go('eye');
      }
    } else {
      this.go('sits');
    }
  }

  /** A blow of his is on its way, and lands in this long. */
  public aims(lands: number): void {
    this.aimed = { ms: 0, lands };
  }

  /** One of yours has landed. */
  public struck(): void {
    this.hops(HOP);
  }

  /** "You stood your ground. Go!" */
  public bows(): void {
    this.go('bows');
  }

  public seen(): Seen {
    const hop = this.still ? 0 : arc(this.hopMs, HOP_MS, this.hopHigh) + arc(this.hopMs - HOP_MS, AGAIN_MS, 1);
    const stones = this.stonesMs === null ? 0 : this.still ? 1 : Math.min(1, this.stonesMs / STONES_MS);
    return { cell: this.cell(), glint: this.glint(), up: this.doing === 'moved' && !this.still ? arc(this.ms, MOVED_MS, MOUNTAIN) : 0, hop, stones };
  }

  private glint(): number {
    return this.doing === 'eye' && !this.still && this.ms >= GLINTS_MS ? GLINT[Math.floor((this.ms - GLINTS_MS) / GLINT_MS)] ?? 0 : 0;
  }

  private go(doing: Doing): void {
    this.doing = doing;
    this.ms = 0;
  }

  /** A harder one is not cut short by the blow it came with. */
  private hops(high: number): void {
    if (this.hopMs === 0 && this.hopHigh > high) {
      return;
    }
    this.hopMs = 0;
    this.hopHigh = high;
  }

  private cell(): number {
    switch (this.doing) {
      case 'sits':
        return CELLS.sits;
      case 'eye':
        return CELLS.eye;
      case 'grins':
        return CELLS.grins;
      case 'thumps':
        return this.ms < LOOKS_MS ? CELLS.grins : this.ms < LOOKS_MS + RAISES_MS ? CELLS.raises : CELLS.thumps;
      case 'moved':
        return this.ms >= MOVED_MS && this.ms < MOVED_MS + CHEERS_MS ? CELLS.raises : CELLS.grins;
      case 'bows':
        return CELLS.bows;
    }
  }
}
