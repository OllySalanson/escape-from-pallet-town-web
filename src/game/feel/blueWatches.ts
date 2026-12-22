import type { FightTurn } from './fightTurns';

/**
 * BLUE stays for his fight. He used to stand on the field for two seconds and
 * slide off it, and the minute after that could have been anybody's (the judge of
 * the first ten minutes, 22 Dec 2026). Now he steps back and stands behind his
 * Pokemon with his nose in his POKeDEX, because he is so sure of this that he does
 * not look at you, and the corners of its finder are round your partner, because he
 * is reading it (`moments/blueScan.ts` is where a player has seen them before).
 *
 * What a blow does to him is the answer to the press (`fightTurns.ts`):
 *
 *  - an ordinary one, nothing: the finder jumps, and he reads on;
 *  - `ahead`: he looks up. It is the first time he has looked at you. From there he
 *    keeps going back to the POKeDEX, because it must be wrong, and an ordinary one
 *    has him jump and look it up again;
 *  - `nearly`: he fumbles the POKeDEX, and what it sees goes flying round the field
 *    with it, and ends up round his own Pokemon;
 *  - `last`: he drops it, and the corners of the finder drop too;
 *  - `behind`: he puts it away. He has seen enough;
 *  - `level`: he goes back to his reading.
 *
 * Nothing waits for any of it, it is all under the plates, and the finder is behind
 * the Pokemon, so what a move did is as easy to see as ever. Pure: `ui/BlueWatches.ts`
 * draws what `seen` says. `BLUE_WATCHES` false is him leaving, as he did.
 */
export const BLUE_WATCHES: boolean = true;

/** The pictures of him, in the order `scripts/draw-blue-watching.mjs` draws them. */
export const CELLS = { reads: 0, readsLit: 1, looks: 2, gloats: 3, handUp: 4, handDown: 5, beaten: 6, pretends: 7 } as const;
/** The POKeDEX on its own: a quarter turn each, and on its back on the ground. */
export const DROPPED_CELL = 4;

/** Where he stands behind a lone foe: near enough to the edge to be out of its way, and whole on the narrowest screen. */
export const STANDS_X = 302;

export interface Point {
  readonly x: number;
  readonly y: number;
}
/** What the finder is round, in the field's pixels: the middle of it, and half of it each way. */
export interface Finder extends Point {
  readonly wide: number;
  readonly tall: number;
  /** The ground under it, for when it comes down. */
  readonly ground: number;
}
export interface Seen {
  readonly cell: number;
  /** How far off the ground he is, in the pixels he is drawn in. */
  readonly hop: number;
  /** The "!" over him. */
  readonly mark: boolean;
  /** The POKeDEX when it is not in his hand: from the middle of his picture, in the pixels he is drawn in. */
  readonly loose: (Point & { readonly cell: number }) | null;
  readonly finder: Finder | null;
  readonly red: boolean;
  /** How much of the way to the ground each corner of the finder has come, on its own. */
  readonly fallen: number;
}

/** What the finder is round when it is round yours, and when it is round his. */
export interface FieldPlaces {
  readonly yours: Finder;
  readonly his: Finder;
}

/** He starts at being hurt, and that is a hop and a mark. */
const START_MS = 150;
const MARK_MS = 620;
/** Up, he goes back to it now and then, and at once when he is hit: it says he is winning. */
const CHECKS_MS = 1500;
const CHECKS_FOR_MS = 430;
const FLINCH_MS = 110;
/** The finder is as tight as it goes when the blow lands, and red for the last of it. */
const TIGHT = 0.72;
const RED_MS = 90;
const LETS_GO_MS = 220;
const JUMPED_MS = 240;
/** From nowhere to round your partner. */
const FINDS_MS = 320;

/** Hand to hand, and every one of them is a throw it did not mean to make. */
const TOSS_MS = 150;
const HANDS: readonly Point[] = [{ x: -14, y: -6 }, { x: 16, y: -14 }, { x: -13, y: -14 }, { x: 16, y: -5 }, { x: -13, y: -6 }];
const TOSS_UP = 13;
export const FUMBLE_MS = TOSS_MS * (HANDS.length - 1);
/** Where the finder is flung with each of them, as shares of the way from your partner to his. */
const FLUNG: readonly Point[] = [{ x: 0, y: 0 }, { x: 0.25, y: 1.15 }, { x: 0.72, y: 0.1 }, { x: 0.4, y: 0.75 }, { x: 1, y: 1 }];
/** Round his own, it is red until it has seen what it is looking at. */
const OWN_RED_MS = 260;

/** Out of his hand, and down, and once off the ground again. */
const DROP_MS = 330;
const BOUNCE_MS = 190;
const DROP_FROM: Point = { x: -14, y: -4 };
/** His picture's last row but one is the ground, and it is eight pixels from its middle to its foot. */
const DROP_TO: Point = { x: -21, y: 23 };
const LIES_MS = 520;

/** Reading, the light of it changes now and then: it is on a page, and then on another. */
const PAGE_MS = 1900;
const PAGE_LIT_MS = [[0, 90], [170, 330]] as const;

type Doing = 'reads' | 'looks' | 'gloats' | 'fumbles' | 'drops' | 'pretends';

const between = (from: number, to: number, share: number): number => from + (to - from) * share;
const step = (value: number): number => Math.round(value);
const share = (ms: number, of: number): number => Math.min(1, Math.max(0, ms / of));

export class BlueWatching {
  private doing: Doing;
  private ms = 0;
  /** The finder's own clock: since it was sent to your partner, was told of a blow of his, or was knocked off by one of yours. */
  private finderMs = 0;
  private aimed: { ms: number; readonly lands: number } | null = null;
  private jumpedMs = Number.POSITIVE_INFINITY;
  /** Fumbled once, it is his own Pokemon it is reading. */
  private readsHisOwn = false;
  private readonly still: boolean;

  /** `stands` is how the fight is as he takes his place, and `still` that less motion was asked for. */
  constructor(stands: 'ahead' | 'level' | 'behind', still = false) {
    this.doing = stands === 'ahead' ? 'looks' : stands === 'behind' ? 'gloats' : 'reads';
    this.still = still;
    this.ms = stands === 'level' ? 0 : MARK_MS;
  }

  public update(deltaMs: number): void {
    this.ms += deltaMs;
    this.finderMs += deltaMs;
    this.jumpedMs += deltaMs;
    if (this.aimed) {
      this.aimed.ms += deltaMs;
      if (this.aimed.ms >= this.aimed.lands + LETS_GO_MS) {
        this.aimed = null;
      }
    }
    if (this.doing === 'fumbles' && this.ms >= FUMBLE_MS) {
      this.go('looks', MARK_MS + this.ms - FUMBLE_MS);
    }
  }

  /** The fight has turned, and this is what he makes of it. */
  public turned(turn: FightTurn): void {
    if (this.doing === 'drops' || this.doing === 'pretends') {
      return;
    }
    if (turn === 'last') {
      this.go('drops');
    } else if (turn === 'nearly') {
      this.readsHisOwn = true;
      this.go(this.still ? 'looks' : 'fumbles');
    } else if (turn === 'ahead' && this.doing !== 'fumbles') {
      this.go('looks');
    } else if (turn === 'behind') {
      this.readsHisOwn = false;
      this.go('gloats');
    } else if (turn === 'level') {
      this.readsHisOwn = false;
      this.finderMs = 0;
      this.go('reads');
    }
  }

  /** A blow of his is on its way, and lands in this long. */
  public aims(lands: number): void {
    this.aimed = { ms: 0, lands };
  }

  /** One of yours has landed. */
  public struck(): void {
    this.jumpedMs = 0;
  }

  /** "Just warming up..." */
  public pretends(): void {
    this.go('pretends');
  }

  public seen(places: FieldPlaces): Seen {
    const { cell, hop, mark } = this.him();
    return { cell, hop, mark, loose: this.loose(), ...this.finder(places) };
  }

  private go(doing: Doing, from = 0): void {
    this.doing = doing;
    this.ms = from;
  }

  private him(): Pick<Seen, 'cell' | 'hop' | 'mark'> {
    const starts = !this.still && this.ms < START_MS ? step(4 * Math.sin((this.ms / START_MS) * Math.PI)) : 0;
    switch (this.doing) {
      case 'reads': {
        const page = this.ms % PAGE_MS;
        const lit = !this.still && PAGE_LIT_MS.some(([from, to]) => page >= from && page < to);
        return { cell: lit ? CELLS.readsLit : CELLS.reads, hop: 0, mark: false };
      }
      case 'looks': {
        const mark = this.ms < MARK_MS;
        if (this.still || mark) {
          return { cell: CELLS.looks, hop: starts, mark };
        }
        const flinch = this.jumpedMs < FLINCH_MS ? step(3 * Math.sin((this.jumpedMs / FLINCH_MS) * Math.PI)) : 0;
        const checks = (this.jumpedMs >= FLINCH_MS && this.jumpedMs < FLINCH_MS + CHECKS_FOR_MS) || (this.ms - MARK_MS) % CHECKS_MS >= CHECKS_MS - CHECKS_FOR_MS;
        return { cell: checks ? CELLS.reads : CELLS.looks, hop: flinch, mark };
      }
      case 'gloats':
        // He laughs: three small ones.
        return { cell: CELLS.gloats, hop: !this.still && this.ms < 480 && this.ms % 160 < 80 ? 1 : 0, mark: false };
      case 'fumbles':
        // The hand it is on its way to is the one that is up.
        return { cell: HANDS[Math.min(HANDS.length - 1, Math.floor(this.ms / TOSS_MS) + 1)].x < 0 ? CELLS.handUp : CELLS.handDown, hop: 0, mark: false };
      case 'drops':
        return { cell: CELLS.beaten, hop: starts, mark: false };
      case 'pretends':
        return { cell: CELLS.pretends, hop: 0, mark: false };
    }
  }

  private loose(): Seen['loose'] {
    if (this.doing === 'fumbles') {
      const toss = Math.min(HANDS.length - 2, Math.floor(this.ms / TOSS_MS));
      const through = share(this.ms - toss * TOSS_MS, TOSS_MS);
      const [from, to] = [HANDS[toss], HANDS[toss + 1]];
      return {
        x: step(between(from.x, to.x, through)),
        y: step(between(from.y, to.y, through) - TOSS_UP * 4 * through * (1 - through)),
        cell: Math.floor(this.ms / 50) % 4,
      };
    }
    if (this.doing !== 'drops' && this.doing !== 'pretends') {
      return null;
    }
    if (this.doing === 'drops' && !this.still && this.ms < DROP_MS + BOUNCE_MS) {
      const down = share(this.ms, DROP_MS);
      const up = share(this.ms - DROP_MS, BOUNCE_MS);
      return {
        x: step(between(DROP_FROM.x, DROP_TO.x, 0.7 * down + 0.3 * up)),
        y: step(between(DROP_FROM.y, DROP_TO.y, down * down) - 5 * 4 * up * (1 - up)),
        cell: up > 0 ? 1 : Math.floor(this.ms / 80) % 4,
      };
    }
    return { ...DROP_TO, cell: DROPPED_CELL };
  }

  private finder({ yours, his }: FieldPlaces): Pick<Seen, 'finder' | 'red' | 'fallen'> {
    const none = { finder: null, red: false, fallen: 0 };
    if (this.doing === 'fumbles') {
      const toss = Math.min(FLUNG.length - 2, Math.floor(this.ms / TOSS_MS));
      const through = share(this.ms - toss * TOSS_MS, TOSS_MS);
      const at = { x: between(FLUNG[toss].x, FLUNG[toss + 1].x, through), y: between(FLUNG[toss].y, FLUNG[toss + 1].y, through) };
      return { finder: this.towards(yours, his, at), red: true, fallen: 0 };
    }
    if (this.doing === 'drops') {
      const down = this.still ? 1 : share(this.ms, DROP_MS) ** 2;
      return this.ms >= LIES_MS ? none : { finder: this.readsHisOwn ? his : yours, red: true, fallen: down };
    }
    if (this.doing === 'looks' && this.readsHisOwn) {
      return { finder: his, red: this.ms < MARK_MS + OWN_RED_MS, fallen: 0 };
    }
    // He is not reading it if he is looking at you, or has put it away.
    if (this.doing !== 'reads') {
      return none;
    }
    if (this.still) {
      return { finder: yours, red: false, fallen: 0 };
    }
    let size = between(1.9, 1, share(this.finderMs, FINDS_MS));
    let red = this.finderMs < FINDS_MS;
    let aside = 0;
    if (this.aimed) {
      const { ms, lands } = this.aimed;
      size = ms < lands ? between(1, TIGHT, share(ms, lands)) : between(TIGHT, 1, share(ms - lands, LETS_GO_MS));
      red = ms >= lands - RED_MS && ms < lands + RED_MS;
    } else if (this.jumpedMs < JUMPED_MS) {
      // Knocked off what it was reading, and back.
      aside = step(9 * (1 - share(this.jumpedMs, JUMPED_MS)));
      red = true;
    }
    return { finder: { ...yours, x: yours.x - aside, y: yours.y + step(aside / 3), wide: step(yours.wide * size), tall: step(yours.tall * size) }, red, fallen: 0 };
  }

  private towards(from: Finder, to: Finder, at: Point): Finder {
    return {
      ...to,
      x: step(between(from.x, to.x, at.x)),
      y: step(between(from.y, to.y, at.y)),
      wide: step(between(from.wide, to.wide, Math.min(1, at.x))),
      tall: step(between(from.tall, to.tall, Math.min(1, at.x))),
    };
  }
}
