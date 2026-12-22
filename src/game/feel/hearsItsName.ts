import { TURNED, TURNED_MS, turnsRound, type Running } from './runsForIt';

/**
 * You give the one you caught a name. It had just come to stand beside your
 * own, the best moment of a raid, and the question took you away from it: a
 * wooden page with a form on it, and when the form was sent the picture went
 * dark. Nobody had heard.
 *
 * Now it is named where it stands. It turns round, comes up to you and looks at
 * you, and you type in the box the fight is told in. It hops at every letter and
 * sits down a little when you take one back. Then it has a name, and it jumps
 * for joy, and calls.
 *
 * Nothing waits for it to hop, and any press ends the last jump. With less
 * motion asked for it is turned round to you and stands still. Pure:
 * `ui/JoinsYou.ts` draws it, on the one it has just brought over.
 * `HEARS_ITS_NAME` false is the wooden page.
 */
export const HEARS_ITS_NAME: boolean = true;

/** Up to you, once it has turned. */
const COMES_UP_MS = 330;
const COMES_X = 12;
const NEAR = 1.55;
/** One letter's hop, over before the next of somebody typing fast. */
const LETTER_MS = 130;
/** It breathes: a pixel, as slowly as this. */
const BREATH_MS = 460;

/** The first jump, and the second, which is still coming down as the picture goes dark. */
const JUMP_MS = 230;
const AGAIN_MS = 210;
/** How long after its name the picture waits before it goes dark. */
export const LOVES_IT_MS = 320;

export interface Heard {
  /** Since it was asked what to call it. */
  readonly since: number;
  /** The last letter: how long ago, and whether it was one more or one less. */
  readonly letter?: { readonly ago: number; readonly more: boolean };
  /** Since it was given its name. */
  readonly named?: number;
}

const arc = (share: number): number => (share > 0 && share < 1 ? Math.sin(Math.PI * share) : 0);
/** Down before it goes up, and down again as it lands. */
const spring = (share: number): number => (share <= 0 || share >= 1 ? 0 : share < 0.16 || share > 0.88 ? -1 : 1 - share);

/** How it stands, from where it stood beside your own. */
export function hearing({ since, letter, named }: Heard): Running {
  if (since < TURNED_MS) {
    return turnsRound(Math.max(0, since));
  }
  const up = Math.min(1, (since - TURNED_MS) / (COMES_UP_MS - TURNED_MS));
  const stands = {
    ...TURNED,
    x: Math.round(COMES_X * up),
    near: TURNED.near + (NEAR - TURNED.near) * up,
  };
  const came = Math.round(8 * arc(up));
  if (named !== undefined) {
    const first = named / JUMP_MS;
    const second = (named - JUMP_MS) / AGAIN_MS;
    const sprung = spring(first) || spring(second);
    return { ...stands, up: came + Math.round(34 * arc(first) + 18 * arc(second)), wide: 1 - 0.09 * sprung, tall: 1 + 0.12 * sprung };
  }
  const share = letter ? letter.ago / LETTER_MS : 1;
  if (letter && !letter.more) {
    return { ...stands, up: came, wide: 1 + 0.05 * arc(share), tall: 1 - 0.12 * arc(share) };
  }
  const breath = since > COMES_UP_MS && share >= 1 ? Math.floor(since / BREATH_MS) % 2 : 0;
  const sprung = arc(share);
  return { ...stands, up: came + breath + Math.round(9 * sprung), wide: 1 - 0.05 * sprung, tall: 1 + 0.07 * sprung };
}
