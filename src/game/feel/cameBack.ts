import type { Point } from '../base/partnerSendOut';
import type { Direction } from '../movement/gridMovement';

/**
 * You ask for yours back from THE DAY-CARE. It had been away for raids and
 * raids, and it was three lines in a box: the yard went dark, came back with
 * nobody in the pen, and that was that.
 *
 * Now it hears you. It turns round, runs at the fence and is over it in one
 * leap, over him as well if he is in the way, and it lands on you and knocks you
 * flat on your back. It stands on you, hopping. You get up when you have read
 * what he says, and it is in its ball.
 *
 * It takes no time of its own: it goes on beside the words, and read on early it
 * lands on you at once. With less motion asked for it is standing by you, and
 * nobody is knocked over. Pure: `ui/CameBack.ts` draws it. `CAME_BACK` false is
 * the words alone.
 */
export const CAME_BACK: boolean = true;

/** It hears you, and turns round. */
export const HEARS_MS = 260;
const SETS_OFF_MS = 560;
/** To the fence, and then over it. */
const RUN_MS = 260;
export const LEAPS_MS = SETS_OFF_MS + RUN_MS;
const LEAP_MS = 480;
export const LANDS_MS = LEAPS_MS + LEAP_MS;
/** Over the fence, and over his head. */
const LEAP_PX = 38;
/** Read on early, this much of the leap is still seen. */
export const LAST_OF_IT_MS = 170;
/** You go back on your heels, and then you are down. */
const HEELS_MS = 70;
const HEELS_PX = 4;
/** On top of you, above the ground, and how it hops there. */
const ON_YOU_PX = 9;
const HOP_MS = 230;
const HOP_PX = 6;
const HOPS = 3;
/** A heart every so often, and how long one is up. */
const HEART_EVERY_MS = 420;
const HEART_MS = 900;
const HEARTS = 4;
const DUST_MS = 300;
const PUFFS = 7;
/** Off you, and into its ball, as you get up. */
const OFF_MS = 190;
const WHITE_MS = 90;
export const GONE_MS = OFF_MS + WHITE_MS;

export interface CameBackSeat {
  /** Where it stands in the pen, and where you stand: the middle of each, on the ground. */
  readonly from: Point;
  readonly you: Point;
  /** Where along the way the fence is. */
  readonly fenceX: number;
  /** Which side your head goes. */
  readonly head: -1 | 1;
}

export interface CameBackNow {
  readonly it: {
    /** Under it, on the ground, and how far up it is. */
    readonly x: number;
    readonly y: number;
    readonly up: number;
    readonly facing: Direction;
    readonly pose: 0 | 1;
    readonly white: boolean;
    /** In the air, or on you: in front of whoever it goes over. */
    readonly isOver: boolean;
  } | null;
  /** How you are, and how far you have been pushed. */
  readonly you: { readonly is: 'up' | 'on your heels' | 'flat'; readonly x: number };
  readonly hearts: readonly Point[];
  readonly dust: readonly (Point & { readonly size: number })[];
}

const poseAt = (ms: number, every: number): 0 | 1 => (Math.floor(ms / every) % 2 === 0 ? 0 : 1);
const hop = (ms: number, long: number, high: number): number => (ms > 0 && ms < long ? Math.round(high * Math.sin((Math.PI * ms) / long)) : 0);
const along = (from: number, to: number, share: number): number => Math.round(from + (to - from) * share);

/** Where it leaves the ground: at the fence, on the straight way to you. */
export function leapsFrom({ from, you, fenceX }: CameBackSeat): Point {
  const share = from.x === you.x ? 0 : Math.max(0, Math.min(1, (from.x - fenceX) / (from.x - you.x)));
  return { x: along(from.x, you.x, share), y: along(from.y, you.y, share) };
}

/** Everything about it, `ms` after his first word, and `offMs` after the last of them was read. */
export function cameBackAt(ms: number, seat: CameBackSeat, offMs: number | null = null): CameBackNow {
  const { from, you, head } = seat;
  const towards: Direction = you.x < from.x ? 'left' : 'right';
  const nothing = { hearts: [], dust: [] };
  if (offMs !== null) {
    const off = Math.min(1, offMs / OFF_MS);
    return {
      ...nothing,
      it: offMs >= GONE_MS ? null : { x: you.x - head * Math.round(13 * off), y: you.y, up: Math.round(ON_YOU_PX * (1 - off)) + hop(offMs, OFF_MS, 9), facing: head < 0 ? 'left' : 'right', pose: 1, white: offMs >= OFF_MS, isOver: true },
      you: { is: 'up', x: 0 },
    };
  }
  const standing = { is: 'up', x: 0 } as const;
  if (ms < SETS_OFF_MS) {
    const heard = ms >= HEARS_MS;
    return { ...nothing, it: { ...from, up: hop(ms - HEARS_MS, SETS_OFF_MS - HEARS_MS, HOP_PX), facing: heard ? towards : 'up', pose: poseAt(ms, 200), white: false, isOver: false }, you: standing };
  }
  const fence = leapsFrom(seat);
  if (ms < LEAPS_MS) {
    const share = (ms - SETS_OFF_MS) / RUN_MS;
    return { ...nothing, it: { x: along(from.x, fence.x, share), y: along(from.y, fence.y, share), up: 0, facing: towards, pose: poseAt(ms, 65), white: false, isOver: false }, you: standing };
  }
  if (ms < LANDS_MS) {
    const share = (ms - LEAPS_MS) / LEAP_MS;
    return {
      ...nothing,
      it: { x: along(fence.x, you.x, share), y: along(fence.y, you.y, share), up: Math.round(ON_YOU_PX * share + LEAP_PX * 4 * share * (1 - share)), facing: towards, pose: 1, white: false, isOver: true },
      you: standing,
    };
  }
  const on = ms - LANDS_MS;
  const flat = on >= HEELS_MS;
  const push = head * Math.min(HEELS_PX, Math.ceil(on / 18));
  const hopping = on - HEELS_MS;
  const beat = Math.floor(hopping / HOP_MS);
  return {
    it: { x: you.x + push, y: you.y, up: ON_YOU_PX + (flat && beat < HOPS ? hop(hopping % HOP_MS, HOP_MS, HOP_PX) : 0), facing: head < 0 ? 'left' : 'right', pose: beat < HOPS ? poseAt(on, HOP_MS / 2) : poseAt(on, 260), white: false, isOver: true },
    you: { is: flat ? 'flat' : 'on your heels', x: push },
    hearts: Array.from({ length: HEARTS }, (_heart, index) => (on - 120 - index * HEART_EVERY_MS) / HEART_MS).flatMap((share, index) =>
      share < 0 || share >= 1 ? [] : [{ x: you.x + push + (index % 2 === 0 ? -9 : 8) + Math.round(2 * Math.sin(share * 7 + index)), y: you.y - 27 - Math.round(20 * share) }],
    ),
    dust:
      on >= DUST_MS
        ? []
        : Array.from({ length: PUFFS }, (_puff, index) => {
            const angle = ((index + 0.5) / PUFFS) * Math.PI * 2;
            const out = 1 - (1 - on / DUST_MS) ** 2;
            return { x: Math.round(you.x + push + Math.cos(angle) * 21 * out), y: Math.round(you.y - 3 + Math.sin(angle) * 8 * out), size: on < DUST_MS / 2 ? 3 : 2 };
          }),
  };
}

/** Which side your head goes: away from the pen, unless there is somebody lying in wait there. */
export function headGoes(you: { readonly x: number; readonly y: number }, penX: number, isOpen: (tile: { readonly x: number; readonly y: number }) => boolean): -1 | 1 {
  const away = you.x < penX ? -1 : 1;
  const open = (side: number): boolean => isOpen({ x: you.x + side, y: you.y });
  return !open(away) && open(-away) ? (-away as -1 | 1) : away;
}
