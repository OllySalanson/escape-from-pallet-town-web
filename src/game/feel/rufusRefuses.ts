import type { FightTurn, TeamsLeft } from './fightTurns';

/**
 * RUFUS will not have it. He lost the final, ran off with the CHAMPION BELT and swore the
 * referee blinked, and in the fight for it he was nowhere to be seen: his MANKEY fell over,
 * and the rest was four boxes of talk. Now it is a match, and there is a crowd (23 Dec 2026):
 *
 *  - he stands behind his MANKEY with the belt on, chin up, and three wild Pokemon come
 *    to see what this is. First blood, and more come running in off the moor. They jump
 *    at every blow, one after the other, away from where it landed;
 *  - his MANKEY goes down. That one did not count, says RUFUS, so up it gets
 *    (`TrainerBattle.again`), and by now half the moor is there;
 *  - it goes down again, and that one does not count either. So his own MANKEY gets up,
 *    looks at him, and has the belt off him. He goes round like a top.
 *
 * Nobody says any of that. Nothing in the fight waits for it, and all of it is under the
 * plates. With less motion asked for they are all simply where they would have got to.
 * Pure: `ui/RufusRefuses.ts` draws what `seen` says. `RUFUS_REFUSES` false is him
 * leaving the field, as every other trainer does.
 */
export const RUFUS_REFUSES: boolean = true;

/** The pictures of him, in the order `scripts/draw-rufus.mjs` draws them, and the belt on its own. */
export const CELLS = { smug: 0, refuses: 1, bites: 2, aghast: 3, robbed: 4, belt: 5 } as const;

/** Where he stands behind a lone foe: all of him, and the belt, on the narrowest screen. */
export const STANDS_X = 291;

/** Who lives in the grass at THE GREY STONES, where he is hiding (`ROUTE_MEADOW_WILDLIFE`). */
export type Watcher = 'pidgey' | 'rattata' | 'jigglypuff' | 'caterpie';

/**
 * Where each of them stands, in the order they turn up: across the field, and how far in
 * front of the ground his Pokemon stands on (behind it, less than nothing). The first are
 * nearest the fight; the last are over the edge of a phone, and are only for a wide screen.
 */
export const SEATS: readonly (readonly [who: Watcher, x: number, front: number])[] = [
  ['jigglypuff', 132, -5], ['pidgey', 147, 13], ['rattata', 108, -3],
  ['caterpie', 121, 12], ['pidgey', 84, -6],
  ['rattata', 95, 14], ['jigglypuff', 60, -4], ['pidgey', 70, 11], ['rattata', 36, -5],
  ['caterpie', 45, 13], ['jigglypuff', 20, 12], ['pidgey', 12, -4],
  ['rattata', -6, 11], ['jigglypuff', -14, -5], ['pidgey', -30, 12], ['caterpie', -38, -3],
];
/** How many have come: before a blow, at first blood, once he is worried, as his MANKEY goes down, as it gets up, and for the end of it. */
export const GATHERED = { first: 3, blood: 5, worried: 7, down: 9, again: 12, over: SEATS.length } as const;
/** They come in from off the left of the widest field, this fast. */
const COMES_FROM = -76;
const RUN_MS_A_PIXEL = 3;

const HOP_MS = 190;
/** One hop runs away through them from the fight. */
const WAVE_MS_A_PIXEL = 1.3;
const HOPS = { blow: { high: 4, times: 1 }, down: { high: 8, times: 3 } } as const;
/** They have gone mad: how high, and how long a hop is, and no two beside one another by the same. */
const MAD = [{ high: 9, ms: 300 }, { high: 6, ms: 240 }, { high: 11, ms: 340 }] as const;
const BOBS_MS = 300;

/** He points at you for this long, or until something is hit. */
const REFUSES_MS = 1500;
const FLINCH_MS = 160;
/** With this much of its bar left, or less, he has his nails in his mouth. */
const WORRIED = 0.5;

/** From him saying the last one does not count: his MANKEY gets up, looks at him, is over there and back with the belt. */
export const TAKES = { up: 240, looks: 520, goes: 720, has: 860, back: 1080 } as const;
const SPIN_MS = 460;
const SPIN_TURN_MS = 65;
/** How far over to him it goes. */
const OVER_TO_HIM = 27;

export interface WatcherNow {
  readonly who: Watcher;
  readonly x: number;
  readonly front: number;
  readonly up: number;
  readonly frame: 0 | 1;
}
export interface TakerNow {
  /** From where his Pokemon stands, and off the ground, in the field's pixels. */
  readonly x: number;
  readonly up: number;
  /** How much of it is out of the ground yet. */
  readonly out: number;
  /** Whether it is looking round at him. */
  readonly turned: boolean;
  /** Whether it has the belt over its head. */
  readonly belt: boolean;
}
export interface Seen {
  readonly cell: number;
  readonly up: number;
  readonly turned: boolean;
  readonly taker: TakerNow | null;
  readonly crowd: readonly WatcherNow[];
}

const arc = (ms: number, of: number, high: number): number => (ms < 0 || ms >= of ? 0 : Math.round(high * 4 * (ms / of) * (1 - ms / of)));
const between = (ms: number, from: number, to: number): number => Math.min(1, Math.max(0, (ms - from) / (to - from)));

type Doing = 'stands' | 'refuses' | 'aghast' | 'over';

export class RufusRefusing {
  private doing: Doing = 'stands';
  private ms = 0;
  /** Since each of them set out, in the order of `SEATS`: as many as have come. */
  private readonly came: number[] = [];
  private hop: { ms: number; readonly high: number; readonly times: number } = { ms: Number.POSITIVE_INFINITY, high: 0, times: 0 };
  /** His MANKEY has been down, and is on its feet again. */
  private gotUp = false;
  private mad = false;
  private clock = 0;
  private flinch = Number.POSITIVE_INFINITY;
  private aimed: number | null = null;
  private left: TeamsLeft['theirs'] = [];
  private readonly still: boolean;

  /** `still` is that less motion was asked for. */
  constructor(still = false) {
    this.still = still;
  }

  /** `theirs` is what each of his has left, by the bars on the screen. */
  public update(deltaMs: number, left: TeamsLeft['theirs']): void {
    // Taken up after it had been down once, there is only the one that got up.
    const theirs = left.length === 1 ? [0, ...left] : left;
    this.gotUp ||= left.length === 1;
    const met = this.left.length > 0;
    const wentDown = (this.left[0] ?? 0) > 0 && theirs[0] <= 0;
    this.left = theirs;
    this.clock += deltaMs;
    this.ms += deltaMs;
    this.hop.ms += deltaMs;
    this.flinch += deltaMs;
    this.came.forEach((ms, each) => { this.came[each] = ms + deltaMs; });
    // Whoever was there when it was taken up half way has been there all along.
    this.gather(this.due(), (met || theirs[0] >= 1) && !this.still ? 0 : Number.POSITIVE_INFINITY);
    if (wentDown && !this.mad) {
      this.go('aghast');
      this.hops(HOPS.down);
    }
    if (this.aimed !== null && (this.aimed -= deltaMs) <= 0) {
      this.aimed = null;
      this.hops(HOPS.blow);
    }
  }

  public turned(turn: FightTurn): void {
    if (turn === 'last') {
      this.go('aghast');
      this.mad = true;
    }
  }

  /** A blow of his is on its way, and lands in this long. */
  public aims(lands: number): void {
    this.aimed = lands;
    this.calms();
  }

  /** One of yours has landed. */
  public struck(): void {
    this.flinch = 0;
    this.calms();
    this.hops(HOPS.blow);
  }

  /** "That one didn't count!" */
  public again(): void {
    this.gotUp = true;
    this.go('refuses');
  }

  /** "That one doesn't count either!" */
  public answers(): void {
    this.go('over');
    this.mad = true;
    if (this.still) {
      this.ms = TAKES.back + SPIN_MS;
    }
  }

  public seen(): Seen {
    const taker = this.doing === 'over' ? this.taker() : null;
    const spun = this.ms - TAKES.has;
    return {
      cell: this.cell(),
      up: this.still ? 0 : arc(this.flinch, FLINCH_MS, 3) + (taker?.belt ? arc(spun, SPIN_MS, 10) : 0),
      turned: taker !== null && spun >= 0 && spun < SPIN_MS && !this.still && Math.floor(spun / SPIN_TURN_MS) % 2 === 0,
      taker,
      crowd: this.came.map((ms, each) => this.watcher(each, ms)),
    };
  }

  private cell(): number {
    switch (this.doing) {
      case 'stands':
        return (this.left.find((share) => share > 0) ?? 1) <= WORRIED ? CELLS.bites : CELLS.smug;
      case 'refuses':
        return this.ms < REFUSES_MS ? CELLS.refuses : CELLS.smug;
      case 'aghast':
        return CELLS.aghast;
      case 'over':
        return this.ms < TAKES.looks ? CELLS.refuses : this.ms < TAKES.has ? CELLS.smug : CELLS.robbed;
    }
  }

  private taker(): TakerNow | null {
    const { ms } = this;
    if (ms < TAKES.up) {
      return null;
    }
    const over = between(ms, TAKES.goes, TAKES.has) - between(ms, TAKES.has, TAKES.back);
    const hopping = arc(ms - TAKES.goes, TAKES.has - TAKES.goes, 12) + arc(ms - TAKES.has, TAKES.back - TAKES.has, 16);
    const [{ high, ms: hop }] = MAD;
    return {
      x: Math.round(OVER_TO_HIM * over),
      up: this.still ? 0 : hopping + (ms >= TAKES.back ? arc((ms - TAKES.back) % hop, hop, high) : 0),
      out: between(ms, TAKES.up, TAKES.looks - 60),
      turned: ms >= TAKES.looks && ms < TAKES.has,
      belt: ms >= TAKES.has,
    };
  }

  private watcher(each: number, ms: number): WatcherNow {
    const [who, x, front] = SEATS[each];
    const run = (x - COMES_FROM) * RUN_MS_A_PIXEL;
    const frame = Math.floor(this.clock / BOBS_MS + each * 0.4) % 2 === 0 ? 0 : 1;
    if (this.still) {
      return { who, x, front, up: 0, frame: 0 };
    }
    if (ms < run) {
      return { who, x: Math.round(COMES_FROM + ms / RUN_MS_A_PIXEL), front, up: arc(ms % HOP_MS, HOP_MS, 5), frame };
    }
    if (this.mad) {
      const { high, ms: long } = MAD[each % MAD.length];
      return { who, x, front, up: arc((this.clock + each * 97) % long, long, high), frame };
    }
    // From the fight outwards, so it runs through them.
    const since = this.hop.ms - Math.max(0, SEATS[1][1] - x) * WAVE_MS_A_PIXEL;
    const hopping = since >= 0 && since < HOP_MS * this.hop.times;
    return { who, x, front, up: hopping ? arc(since % HOP_MS, HOP_MS, this.hop.high) : 0, frame };
  }

  /** How many ought to be there, by how the fight stands. */
  private due(): number {
    const [first = 1, second] = this.left;
    if (this.mad || (first <= 0 && (second ?? 0) <= 0)) {
      return GATHERED.over;
    }
    if (first <= 0) {
      return this.gotUp ? GATHERED.again : GATHERED.down;
    }
    return first <= WORRIED ? GATHERED.worried : first < 1 ? GATHERED.blood : GATHERED.first;
  }

  private gather(due: number, since: number): void {
    while (this.came.length < due) {
      // One behind another, and not in a line.
      this.came.push(since - (since === 0 ? (this.came.length % 3) * 90 : 0));
    }
  }

  private hops(hop: { readonly high: number; readonly times: number }): void {
    this.hop = { ms: 0, ...hop };
  }

  /** He has something else to look at. */
  private calms(): void {
    // The blow that put his MANKEY down can be told of after its bar is seen to be empty.
    const down = (this.left[0] ?? 1) <= 0 && !this.gotUp;
    if (this.doing === 'refuses' || (this.doing === 'aghast' && !this.mad && !down)) {
      this.go('stands');
    }
  }

  private go(doing: Doing): void {
    this.doing = doing;
    this.ms = 0;
  }
}
