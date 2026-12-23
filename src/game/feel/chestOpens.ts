/**
 * The end of the treasure hunt: four pieces of a chart, a sea crossed, a chest
 * dug up and carried home. MARLOW opened it in a cut to black, and what was in
 * it was read out.
 *
 * Now it is opened in front of you. The lock rattles and drops off, the lid
 * creaks up a notch at a time and gold light comes out from under it. What is
 * inside hops up to be seen. The old ball rocks in its straw and pops, and
 * **two ears come up over the edge, and then two eyes**. It looks at you. It
 * ducks. Your press is what brings it out, over the edge and down in front.
 *
 * The same lines are read as were, a press to a line, and nothing waits: a
 * press at any moment is the next line and what goes with it. With less motion
 * asked for each line has its one still picture. Pure: `ui/ChestMoment.ts` draws
 * it. `CHEST_OPENS` false is the cut and the lines in the box.
 *
 * Everything is in the picture's own pixels, down from the chest's rim.
 */
export const CHEST_OPENS: boolean = true;

/** What goes with each line: the lid, what is inside, the ball, and who was in it. */
export const CHEST_BEATS = ['lid', 'loot', 'ball', 'out'] as const;
export type ChestBeat = (typeof CHEST_BEATS)[number];

/** How far down its front goes, and how far up its lid does. */
export const FRONT_HIGH = 30;
export const LID_HIGH = 32;

/** It comes out of the dark. */
const COMES_UP_MS = 200;
/** He is at the lock, and then the lock is on the floor. */
export const RATTLES_MS: readonly number[] = [380, 560, 740];
const RATTLE_MS = 90;
export const LOCK_DROPS_MS = 920;
/** A notch, another notch, and all the way. */
export const LID_MS: readonly number[] = [1_120, 1_480, 1_860];
export const LID_OPEN_MS = LID_MS[LID_MS.length - 1];
const LIT_BY: readonly number[] = [0, 0.3, 0.6, 1];

/** One after another, up and back down to sit in the straw. */
export const LOOT_EVERY_MS = 210;
const LOOT_HOP_MS = 420;
const LOOT_HOP_PX = 30;
/** A thing in the straw is seen this far over the rim, of its sixteen. */
const SITS = -9;
export const HIDDEN = 8;
const LOOT_SINKS_MS = 110;

export const BALL_UP_MS = 170;
export const BALL_ROCKS_MS: readonly number[] = [330, 580, 830];
const ROCK_MS = 150;
export const BALL_POPS_MS = 1_080;
const POP_LIGHT_MS = 260;

/** From the tip of its ears to its feet, and how much of that is over the rim: its ears, and then its eyes too, clear of the straw (`STRAW_HIGH`). */
export const IT_HIGH = 40;
export const STRAW_HIGH = 4;
const EARS = 14;
const EARS_AND_EYES = 26;
const EARS_UP_MS = 170;
const EYES_FROM_MS = 420;
const EYES_UP_MS = 130;
export const DUCKS_MS = 1_750;
const DUCK_MS = 110;
/** And up again to see if you are still there. */
export const PEEKS_EVERY_MS = 2_500;

/** Down to jump, over the edge, and down in front of it. */
const CROUCH_MS = 90;
export const LANDS_MS = 560;
const LEAP_PX = 52;
const SQUASH_MS = 170;
const HOPS_FROM_MS = LANDS_MS + 420;
const HOP_MS = 230;
const HOP_PX = 5;

export interface ChestNow {
  /** How far out of the dark all of it has come. */
  readonly dark: number;
  /** Shut, up a notch, up another, or thrown back. */
  readonly lid: 0 | 1 | 2 | 3;
  /** How far it is knocked sideways. */
  readonly knock: -1 | 0 | 1;
  /** How far the lock has dropped, or null once it is gone. */
  readonly lock: number | null;
  /** How much of its light is out. */
  readonly lit: number;
  /** Where each thing in it is, or null once it is down out of sight. */
  readonly loot: readonly (number | null)[];
  readonly ball: { readonly y: number; readonly lean: -1 | 0 | 1 } | null;
  /** The light of the ball, popping. */
  readonly pop: number;
  /** Where its feet are, how wide it has landed, and whether it is over the edge and in front; null while it is out of sight. */
  readonly it: { readonly feet: number; readonly wide: number; readonly isOut: boolean } | null;
}

const held = (share: number): number => Math.max(0, Math.min(1, share));
const between = (from: number, to: number, share: number): number => Math.round(from + (to - from) * held(share));
const hopped = (ms: number, long: number, high: number): number => (ms <= 0 || ms >= long ? 0 : Math.round(high * Math.sin((Math.PI * ms) / long)));

/** The chest, `ms` into the line that `beat` goes with, with `things` in it. */
export function chestAt(beat: ChestBeat, ms: number, things: number, still = false): ChestNow {
  const open: ChestNow = { dark: 1, lid: 3, knock: 0, lock: null, lit: 1, loot: Array.from({ length: things }, () => null), ball: null, pop: 0, it: null };
  switch (beat) {
    case 'lid':
      return still ? open : { ...open, ...lidAt(ms) };
    case 'loot':
      return { ...open, loot: open.loot.map((_none, index) => (still ? SITS : lootAt(ms - 60 - index * LOOT_EVERY_MS))) };
    case 'ball':
      return still ? { ...open, ball: { y: SITS, lean: 0 } } : { ...open, ...ballAt(ms, things) };
    case 'out':
      return { ...open, it: still ? { feet: FRONT_HIGH, wide: 1, isOut: true } : outAt(ms) };
  }
}

function lidAt(ms: number): Partial<ChestNow> {
  const lid = LID_MS.filter((at) => ms >= at).length as ChestNow['lid'];
  const rattle = RATTLES_MS.find((at) => ms >= at && ms < at + RATTLE_MS);
  const dropping = ms - LOCK_DROPS_MS;
  const lock = dropping < 0 ? 0 : Math.round((dropping / 16) ** 2 * 0.55);
  return {
    dark: held(ms / COMES_UP_MS),
    lid,
    knock: rattle === undefined ? 0 : ms - rattle < RATTLE_MS / 2 ? -1 : 1,
    lock: lock > FRONT_HIGH ? null : lock,
    lit: LIT_BY[lid],
  };
}

function lootAt(ms: number): number | null {
  if (ms <= 0) {
    return null;
  }
  const share = held(ms / LOOT_HOP_MS);
  return between(HIDDEN, SITS, share) - hopped(ms, LOOT_HOP_MS, LOOT_HOP_PX);
}

function ballAt(ms: number, things: number): Partial<ChestNow> {
  const down = ms < LOOT_SINKS_MS ? between(SITS, HIDDEN, ms / LOOT_SINKS_MS) : null;
  const rock = BALL_ROCKS_MS.find((at) => ms >= at && ms < at + ROCK_MS);
  return {
    loot: Array.from({ length: things }, () => down),
    ball: ms < LOOT_SINKS_MS || ms >= BALL_POPS_MS ? null : { y: between(HIDDEN, SITS, (ms - LOOT_SINKS_MS) / BALL_UP_MS), lean: rock === undefined ? 0 : ms - rock < ROCK_MS / 2 ? -1 : 1 },
    pop: ms < BALL_POPS_MS ? 0 : 1 - held((ms - BALL_POPS_MS) / POP_LIGHT_MS),
    it: peeksAt(ms - BALL_POPS_MS),
  };
}

/** Its ears, and then its eyes, and down again: and round again for as long as the line is up. */
function peeksAt(since: number): ChestNow['it'] {
  if (since <= 0) {
    return null;
  }
  const ms = since % PEEKS_EVERY_MS;
  const up =
    ms < EYES_FROM_MS
      ? between(0, EARS, ms / EARS_UP_MS)
      : ms < DUCKS_MS
        ? between(EARS, EARS_AND_EYES, (ms - EYES_FROM_MS) / EYES_UP_MS)
        : between(EARS_AND_EYES, 0, (ms - DUCKS_MS) / DUCK_MS);
  return up > 0 ? { feet: IT_HIGH - up, wide: 1, isOut: false } : null;
}

function outAt(ms: number): ChestNow['it'] {
  if (ms < CROUCH_MS) {
    return null;
  }
  if (ms < LANDS_MS) {
    const share = (ms - CROUCH_MS) / (LANDS_MS - CROUCH_MS);
    return { feet: Math.round(IT_HIGH + (FRONT_HIGH - IT_HIGH) * share - LEAP_PX * Math.sin(Math.PI * share)), wide: 0.92, isOut: share >= 0.5 };
  }
  const since = ms - LANDS_MS;
  const hops = ms - HOPS_FROM_MS;
  return {
    feet: FRONT_HIGH - (hops < HOP_MS * 2 ? hopped(((hops % HOP_MS) + HOP_MS) % HOP_MS, HOP_MS, hops > 0 ? HOP_PX : 0) : 0),
    wide: since < SQUASH_MS ? 1 + 0.16 * (1 - since / SQUASH_MS) : 1,
    isOut: true,
  };
}
