import type { FightTurn } from './fightTurns';
import type { FieldSpots } from './iceField';

/**
 * AGATHA stays for her fight, and does not move for any of it. Her shadow does (Olly, 22
 * Dec 2026). It is hers to begin with, her hair and her stick laid down over the grass,
 * and then it opens its eyes.
 *
 *  - every blow of hers, it is out over the grass at your partner before it lands, and
 *    has its teeth in it as it does, and goes back; every one of yours, it ducks;
 *  - `behind`: it stays out there, and grins at you;
 *  - `ahead`: it is back on her side of the grass, and it does not like this;
 *  - `nearly`: it is behind her, shaking, and there is a good deal more of it than of her;
 *  - `last`: up on its own two feet, with both hands in the air.
 *
 * And beaten, "...Shoo, then", off it goes on the ends of its toes, all the way over the
 * field, with one look back, and she has no shadow. Nothing waits for any of it, and it
 * is behind the Pokemon and under the plates. Pure: `ui/AgathaStands.ts` draws what
 * `seen` says. `AGATHA_STANDS` false is her leaving the field, as she did.
 */
export const AGATHA_STANDS: boolean = true;

/** The pictures of it, in the order `scripts/draw-agatha-shadow.mjs` draws them. */
export const CELLS = { hers: 0, wakes: 1, darts: 2, bites: 3, grins: 4, ducks: 5, worries: 6, frights: 7, tiptoes: 8, tiptoed: 9, looksBack: 10, peeps: 11 } as const;

/** Where she stands behind a lone foe: as near the edge as she can and have all of her on the narrowest screen. */
export const STANDS_X = 294;

export interface Seen {
  /** Which picture of it, and where the middle of its foot is; none once it has gone. */
  readonly shadow: { readonly cell: number; readonly x: number; readonly y: number; readonly hop: number } | null;
}

/** How long it is only her shadow for. */
const WAKES_MS = 700;
const BITES_MS = 170;
const STAYS_MS = 230;
const GOES_BACK_MS = 240;
const DUCKS_MS = 260;
const SHAKES_MS = 60;
/** Up, and off the ground with it. */
const JUMPS_MS = 260;
const JUMP = 9;
/** Its way off: so far a second, a step at a time, and it stops to look. */
const SNEAKS = 128;
const STEP_MS = 170;
const STOPS_AT = 0.42;
const LOOKS_MS = 620;
/** Off the widest screen there is. */
const GONE_X = -110;

type Doing = 'hers' | 'grins' | 'worries' | 'hides' | 'frights' | 'sneaks';
interface Place {
  readonly x: number;
  readonly y: number;
}

const between = (from: Place, to: Place, share: number): Place => ({ x: Math.round(from.x + (to.x - from.x) * share), y: Math.round(from.y + (to.y - from.y) * share) });
const eased = (share: number): number => 1 - (1 - Math.min(1, Math.max(0, share))) ** 2;

export class AgathaStanding {
  private doing: Doing;
  private ms: number;
  private aimed: { ms: number; readonly lands: number } | null = null;
  private duckedMs = Number.POSITIVE_INFINITY;
  private readonly still: boolean;

  /** `stands` is how the fight is as she takes her place, `still` that less motion was asked for, and `nearly` that it is behind her already. */
  constructor(stands: 'ahead' | 'level' | 'behind', still = false, nearly = false) {
    this.doing = nearly ? 'hides' : stands === 'ahead' ? 'worries' : stands === 'behind' ? 'grins' : 'hers';
    this.still = still;
    this.ms = stands === 'level' ? 0 : WAKES_MS;
  }

  public update(deltaMs: number): void {
    this.ms += deltaMs;
    this.duckedMs += deltaMs;
    if (this.aimed && (this.aimed.ms += deltaMs) >= this.aimed.lands + BITES_MS + STAYS_MS + GOES_BACK_MS) {
      this.aimed = null;
    }
  }

  /** The fight has turned, and this is what it makes of it. */
  public turned(turn: FightTurn): void {
    if (this.doing === 'frights' || this.doing === 'sneaks') {
      return;
    }
    if (turn === 'last') {
      this.aimed = null;
      this.go('frights');
    } else if (turn === 'nearly') {
      this.go('hides');
    } else if (turn === 'ahead') {
      if (this.doing !== 'hides') {
        this.go('worries');
      }
    } else {
      this.go(turn === 'behind' ? 'grins' : 'hers', WAKES_MS);
    }
  }

  /** A blow of hers is on its way, and lands in this long. */
  public aims(lands: number): void {
    this.aimed = { ms: 0, lands };
  }

  /** One of yours has landed. */
  public struck(): void {
    this.duckedMs = 0;
  }

  /** "...Shoo, then." */
  public shoos(): void {
    this.go('sneaks');
  }

  public seen({ yours, his }: FieldSpots): Seen {
    const feet = { x: STANDS_X, y: his.ground };
    // Left of whoever is fighting for her, and over your plate.
    const home = { x: his.x - 42, y: his.ground + 24 };
    // Between the two of them, and clear of both.
    const out = { x: Math.round((yours.x + his.x) / 2) - 14, y: Math.round(his.ground + (yours.ground - his.ground) * 0.3) };
    // On its feet, and clear of both the plates.
    const front = { x: his.x - 42, y: his.ground + 16 };
    const at = (cell: number, { x, y }: Place, hop = 0): Seen => ({ shadow: { cell, x, y, hop } });
    if (this.doing === 'sneaks') {
      return this.sneaking(front);
    }
    if (this.doing === 'frights') {
      const up = this.still || this.ms >= JUMPS_MS ? 0 : Math.round(JUMP * 4 * (this.ms / JUMPS_MS) * (1 - this.ms / JUMPS_MS));
      return at(CELLS.frights, front, up);
    }
    const hides = { x: STANDS_X - 14, y: his.ground };
    const rests = this.doing === 'grins' ? out : this.doing === 'hides' ? hides : home;
    // With less motion asked for it is where it was until her blow lands.
    if (this.aimed && (!this.still || this.aimed.ms >= this.aimed.lands)) {
      const { ms, lands } = this.aimed;
      const since = ms - lands;
      if (since < 0) {
        return at(CELLS.darts, between(rests, out, eased(ms / lands)));
      }
      if (since < BITES_MS) {
        return at(CELLS.bites, out);
      }
      if (since < BITES_MS + STAYS_MS) {
        return at(CELLS.grins, out);
      }
      if (!this.still && rests !== out) {
        return at(CELLS.darts, between(out, rests, eased((since - BITES_MS - STAYS_MS) / GOES_BACK_MS)));
      }
    }
    if (this.doing === 'hides') {
      return at(CELLS.peeps, { x: hides.x + (this.still ? 0 : Math.floor(this.ms / SHAKES_MS) % 2), y: hides.y });
    }
    if (this.duckedMs < DUCKS_MS) {
      return at(CELLS.ducks, rests);
    }
    if (this.doing === 'hers') {
      return at(this.ms < WAKES_MS ? CELLS.hers : CELLS.wakes, feet);
    }
    return at(this.doing === 'grins' ? CELLS.grins : CELLS.worries, rests);
  }

  private go(doing: Doing, from = 0): void {
    this.doing = doing;
    this.ms = from;
  }

  /** All the way over the field to the far side of it, but for once when it looks back. */
  private sneaking(from: Place): Seen {
    if (this.still) {
      return { shadow: null };
    }
    const long = from.x - GONE_X;
    const stops = (long * STOPS_AT) / SNEAKS * 1000;
    const walked = this.ms < stops ? this.ms : Math.max(stops, this.ms - LOOKS_MS);
    const x = Math.round(from.x - (walked / 1000) * SNEAKS);
    if (x <= GONE_X) {
      return { shadow: null };
    }
    const looks = this.ms >= stops && this.ms < stops + LOOKS_MS;
    const step = Math.floor(walked / STEP_MS);
    return { shadow: { cell: looks ? CELLS.looksBack : step % 2 === 0 ? CELLS.tiptoes : CELLS.tiptoed, x, y: from.y, hop: looks ? 0 : step % 2 } };
  }
}
