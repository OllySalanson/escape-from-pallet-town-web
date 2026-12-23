import type { FightTurn, TeamsLeft } from './fightTurns';
import type { FieldSpots } from './iceField';

/**
 * LANCE stays for his fight with his back to it (Olly, 22 Dec 2026). He is waiting to
 * be shown that you are worth turning round for, and what is over the grass meanwhile is
 * the shadow of his dragon: high up, and lower, and lower still, the better you do.
 *
 *  - it comes from behind you and goes up the field to him, now and then and after every
 *    blow of yours; what there is of theirs left is how high it is;
 *  - `ahead`: it comes round again and again, and has his cape in its wind;
 *  - `nearly`: it is right over the field, and stays there;
 *  - `last`: down it comes, over everything, the wind takes his cape and he turns round.
 *
 * He turns for the last blow and for nothing before it. Nothing waits for any of it, and
 * it is on the ground, behind the Pokemon and under the plates. Pure: `ui/LanceWaits.ts`
 * draws what `seen` says. `LANCE_WAITS` false is him leaving the field, as he did.
 */
export const LANCE_WAITS: boolean = true;

/** The pictures of him, and of its shadow from its wings out to its wings in, in the order `scripts/draw-lance-turned.mjs` draws them. */
export const CELLS = { waits: 0, stirs: 1, sways: 2, blows: 3, flaps: 4, flies: 5, faces: 6 } as const;

/** Where he stands behind a lone foe: as near the edge as he can and have his cape on the narrowest screen when nothing is blowing it. */
export const STANDS_X = 292;

export interface Seen {
  readonly cell: number;
  /** The shadow on the grass: its picture, its middle, how big it is of that and how dark. */
  readonly wings: { readonly cell: number; readonly x: number; readonly y: number; readonly size: number; readonly dark: number } | null;
  /** How long there has been a wind over the whole field. */
  readonly gust: number | null;
}

const PASSES_MS = 1500;
const EVERY_MS = 4600;
const EVERY_AHEAD_MS = 2300;
/** How big it is at the far end of the field, of what it is over you. */
const FAR = 0.36;
const HIGH = 0.56;
const LOW = 0.9;
/** Dark enough to be seen on the grass at night. */
const FAINT = 0.52;
const DARK = 0.72;
const SETTLES_MS = 520;
/** A beat of its wings: down hard, and up slowly. */
const BEATS = [0, 1, 2, 3, 3, 2, 2, 1, 1, 0] as const;
const BEAT_MS = 62;
/** The last of it: down, over everything, and gone; and he has turned round before it is. */
const DIVES_MS = 720;
const DIVE = 2.2;
/** How far its head is from the middle of its picture: that stays where it is as it comes down, for there is no grass over it to lie on. */
const HEAD_UP = 56;
export const TURNS_MS = 330;
const GUSTS_MS = 1300;
const SWAYS = [CELLS.waits, CELLS.stirs, CELLS.sways, CELLS.stirs] as const;
const SWAYS_MS = 420;
const FLAPS_MS = 120;

type Doing = 'waits' | 'ahead' | 'over' | 'turns';

const share = (value: number): number => Math.min(1, Math.max(0, value));
const between = (from: number, to: number, by: number): number => from + (to - from) * by;

export class LanceWaiting {
  private doing: Doing;
  private ms = 0;
  /** How long until it is over again, under nothing while it is. */
  private untilMs: number;
  /** How far down it is, 0 to 1, going after what the bars say. */
  private low = 0;
  private aimedAt = 0;
  private readonly still: boolean;

  /** `stands` is how the fight is as he takes his place, `still` that less motion was asked for, and `nearly` that it is right over the field already. */
  constructor(stands: 'ahead' | 'level' | 'behind', still = false, nearly = false) {
    this.doing = nearly ? 'over' : stands === 'ahead' ? 'ahead' : 'waits';
    this.still = still;
    this.untilMs = 700;
  }

  public update(deltaMs: number, { theirs }: TeamsLeft): void {
    this.ms += deltaMs;
    this.untilMs -= deltaMs;
    if (this.untilMs <= -PASSES_MS) {
      this.untilMs = this.doing === 'ahead' ? EVERY_AHEAD_MS - PASSES_MS : EVERY_MS - PASSES_MS;
    }
    this.aimedAt = 1 - theirs.reduce((sum, left) => sum + left, 0) / Math.max(1, theirs.length);
    this.low = this.aimedAt > this.low ? Math.min(this.aimedAt, this.low + deltaMs / 900) : Math.max(this.aimedAt, this.low - deltaMs / 900);
  }

  /** The fight has turned. */
  public turned(turn: FightTurn): void {
    if (this.doing === 'turns') {
      return;
    }
    if (turn === 'last') {
      this.go('turns');
    } else if (turn === 'nearly') {
      this.go('over');
    } else if (turn === 'ahead') {
      if (this.doing !== 'over') {
        this.go('ahead');
      }
    } else {
      this.go('waits');
    }
  }

  /** One of yours has landed: whatever is up there has seen it. */
  public struck(): void {
    if (this.untilMs > 260) {
      this.untilMs = 260;
    }
  }

  public seen({ yours, his }: FieldSpots): Seen {
    // From behind you, over the open grass between their plate and yours, where the whole
    // of it is seen, and away at the far end of the field.
    const at = (along: number): { readonly x: number; readonly y: number } => ({ x: between(yours.x + 14, yours.x + 62, along), y: between(yours.ground + 40, his.ground - 34, 1 - (1 - along) ** 1.5) });
    const over = { x: yours.x + 36, y: his.ground + 22 };
    const beat = this.still ? 0 : BEATS[Math.floor(this.ms / BEAT_MS) % BEATS.length];
    if (this.doing === 'turns') {
      const down = share(this.ms / DIVES_MS);
      const size = between(LOW, DIVE, down ** 0.8);
      return {
        cell: this.still || this.ms >= TURNS_MS ? CELLS.faces : CELLS.flies,
        wings: this.still || down >= 1 ? null : { cell: beat, x: Math.round(between(over.x, (yours.x + his.x) / 2, down)), y: Math.round(over.y + (size - LOW) * HEAD_UP), size, dark: DARK * (1 - down ** 4) },
        gust: !this.still && this.ms < GUSTS_MS ? this.ms : null,
      };
    }
    if (this.doing === 'over') {
      const settles = this.still ? 1 : share(this.ms / SETTLES_MS);
      const swings = this.still ? 0 : Math.sin(this.ms / 520) * 7;
      return {
        cell: this.still ? CELLS.blows : this.flapping(),
        wings: { cell: beat, x: Math.round(between(at(0).x, over.x, settles) + swings), y: Math.round(between(at(0).y, over.y, 1 - (1 - settles) ** 2)), size: LOW * between(1.3, 1, settles), dark: between(FAINT, DARK, settles) },
        gust: null,
      };
    }
    const sways = this.still ? CELLS.waits : SWAYS[Math.floor(this.ms / SWAYS_MS) % SWAYS.length];
    if (this.untilMs > 0) {
      return { cell: sways, wings: null, gust: null };
    }
    const through = share(-this.untilMs / PASSES_MS);
    const along = this.still ? 0.5 : through;
    const { x, y } = at(along);
    // It has his cape in its wind as it comes to him.
    const low = this.low > 0.3 && through > 0.4;
    return {
      cell: low && !this.still ? this.flapping() : sways,
      wings: { cell: beat, x: Math.round(x), y: Math.round(y), size: between(HIGH, LOW, this.low) * between(1, FAR, along), dark: between(FAINT, DARK, this.low) },
      gust: null,
    };
  }

  private flapping(): number {
    return Math.floor(this.ms / FLAPS_MS) % 2 === 0 ? CELLS.blows : CELLS.flaps;
  }

  private go(doing: Doing): void {
    this.doing = doing;
    this.ms = 0;
  }
}
