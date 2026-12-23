/**
 * You run from a fight. RUN was pressed, a box said "Got away safely!", and
 * nobody had moved: yours and the wild one stood looking at each other until
 * the map came back.
 *
 * A fight is seen from behind your own Pokemon, so all of it you have only its
 * back. Now it ducks, turns round, sees you, and comes straight at you and over
 * your head, and the wild one is left with nobody in front of it. One that
 * cannot get away turns round too, and the wild one jumps in close, and it
 * turns back.
 *
 * It goes on behind the box and nothing waits for it: a press leaves, as it
 * did. A hunter is run from without a box, so there it is only the last of it,
 * as the picture goes dark. With less motion asked for nobody moves. Pure.
 * `RUNS_FOR_IT` false is everybody standing there.
 */
export const RUNS_FOR_IT: boolean = true;

/** Down out of sight of the turn, and up the other way round. */
const DUCKS_MS = 70;
export const TURNED_MS = 150;
/** Long enough to see who it is looking at. */
const LOOKS_MS = 330;
/** Off the ground, on its way over you. */
export const JUMPS_MS = 480;
/** Its face right across the field, and up from there. */
const IN_YOUR_FACE_MS = 610;
export const AWAY_MS = 800;

/** The wild one lands in front of it, and it has turned back. */
const CUT_OFF_MS = 430;
const TURNS_BACK_MS = 520;
export const CAUGHT_MS = 620;

/** How long the picture takes to go dark on the way back to the map (`BattleScene.returnToWorld`). */
export const BOLTS_MS = 180;

/** How one of them stands, from its own seat. */
export interface Running {
  /** Whether it has turned round to face you. */
  readonly facing: boolean;
  readonly x: number;
  /** How far up the screen its feet are; below where they were is less than nothing. */
  readonly up: number;
  /** How much nearer it is than where it stood. */
  readonly near: number;
  /** Stretched from its feet. */
  readonly wide: number;
  readonly tall: number;
}

const STOOD: Running = { facing: false, x: 0, up: 0, near: 1, wide: 1, tall: 1 };
/** Its back is seen from right behind it, and its front from as near. */
export const TURNED: Running = { ...STOOD, facing: true, near: 1.25 };
/** How near the smallest comes: any nearer and it is squares. */
const NEAREST = 3.6;

/** Never minus nothing. */
const whole = (value: number): number => Math.round(value) || 0;
const between = (ms: number, from: number, to: number): number => Math.min(1, Math.max(0, (ms - from) / (to - from)));
const hop = (share: number, high: number): number => high * Math.sin(Math.PI * share);

/** Down, round, and up again with a stretch: the back picture never leaves the ground, because it ends in a straight cut the box hides. */
export function turnsRound(ms: number): Running {
  if (ms < DUCKS_MS) {
    const down = between(ms, 0, DUCKS_MS);
    return { ...STOOD, up: whole(-16 * down), wide: 1 + 0.08 * down };
  }
  const risen = between(ms, DUCKS_MS, TURNED_MS);
  return { ...TURNED, up: whole(hop(risen, 9)), wide: 1.14 - 0.14 * risen, tall: 0.7 + 0.3 * risen };
}

/** What it runs in. */
export interface Room {
  /** How near it can come and still have its face on the field. */
  readonly fills: number;
  /** How much sky a tall screen has over the field. */
  readonly sky: number;
}
const FIELD: Room = { fills: NEAREST, sky: 0 };

/** Away: at you, and over your head. */
export function runsAt(ms: number, { fills, sky }: Room = FIELD): Running {
  if (ms < TURNED_MS) {
    return turnsRound(Math.max(0, ms));
  }
  if (ms < LOOKS_MS) {
    return { ...TURNED, x: Math.floor(ms / 45) % 2 };
  }
  const nearest = Math.max(TURNED.near + 0.6, Math.min(NEAREST, fills));
  const jumpsFrom = TURNED.near + 0.3;
  if (ms < JUMPS_MS) {
    const come = between(ms, LOOKS_MS, JUMPS_MS);
    return { ...TURNED, x: whole(18 * come), up: whole(-14 * come + 7 * Math.abs(Math.sin(come * Math.PI * 2))), near: TURNED.near + (jumpsFrom - TURNED.near) * come };
  }
  if (ms < IN_YOUR_FACE_MS) {
    const jumps = between(ms, JUMPS_MS, IN_YOUR_FACE_MS);
    return { ...TURNED, x: whole(18 + 52 * jumps), up: whole(-14 + 14 * jumps), near: jumpsFrom + (nearest - jumpsFrom) * jumps };
  }
  const over = between(ms, IN_YOUR_FACE_MS, AWAY_MS);
  return { ...TURNED, x: whole(70 + 12 * over), up: whole((260 + sky) * over ** 1.6), near: nearest * (1 + 0.4 * over) };
}

/** From a hunter: all of the coming at you in the time the picture takes to go dark. */
export const boltsAt = (ms: number, room?: Room): Running => runsAt(LOOKS_MS + between(ms, 0, BOLTS_MS) * (AWAY_MS - LOOKS_MS), room);

/** Not away: round, and round again. */
export function caughtAt(ms: number): Running {
  if (ms < TURNED_MS) {
    return turnsRound(Math.max(0, ms));
  }
  if (ms < CUT_OFF_MS) {
    const come = between(ms, LOOKS_MS - 60, CUT_OFF_MS);
    return { ...TURNED, x: ms < LOOKS_MS - 60 ? Math.floor(ms / 45) % 2 : whole(-6 * come), near: TURNED.near + 0.1 * come };
  }
  if (ms < TURNS_BACK_MS) {
    const down = between(ms, CUT_OFF_MS, TURNS_BACK_MS);
    return { ...TURNED, x: whole(-6 * (1 - down)), up: whole(-14 * down), near: TURNED.near + 0.1 * (1 - down), tall: 1 - 0.25 * down };
  }
  return ms >= CAUGHT_MS ? STOOD : { ...STOOD, up: whole(-16 * (1 - between(ms, TURNS_BACK_MS, CAUGHT_MS))) };
}

/** The wild one that will not have it: in close at a bound, and back to its place. */
export function cutsOffAt(ms: number): Running {
  const come = between(ms, LOOKS_MS - 110, CUT_OFF_MS);
  const back = between(ms, TURNS_BACK_MS - 40, CAUGHT_MS);
  const near = come * (1 - back * back * (3 - 2 * back));
  return { ...STOOD, facing: true, x: whole(-104 * near), up: whole(-62 * near + hop(come < 1 ? come : back, come < 1 ? 34 : 12)), near: 1 + 0.55 * near };
}
