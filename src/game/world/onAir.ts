/**
 * ON AIR: a raid as THE RAID ARENA's stands see it (the first-hour plan Olly
 * picked on 30 Nov 2026, decision 6: "When Sam lifts the parcel, the pit's beam
 * comes down on Sam, and the stands are heard on the radio").
 *
 * The moment a raid lifts what it went down for - its stake, a prize, or a
 * thing somebody at home is waiting on - the pit's beam comes down on the
 * player: a column of light out of the sky, bright for the moment and then
 * faint, which stays on them for the rest of the raid. They are on air, and
 * from then on the stands are heard on the radio: a corner chip for a moment at
 * a time, never a box over the play. A long "ooh" at the lift, a GASP when a
 * hunter has them in its sights, a hush when the clock is nearly gone, and a
 * roar when a hunter is beaten. Before the lift, nobody is watching.
 *
 * Nothing here is a rule of the raid: the beam hides nobody and shows nobody,
 * and a cry costs no time. It is how a raid feels while it is played, and it
 * gives the gasp in raid one its meaning before anything explains it: the
 * stands can see the hunter coming when the player cannot.
 */

/** What the stands shout, each heard once and shown for `STANDS_CRY_MS`. */
export type StandsCry = 'ooh' | 'gasp' | 'hush' | 'roar';

/** How long a cry stays on its chip. */
export const STANDS_CRY_MS = 2_000;

/**
 * Each cry as the chip spells it, and whether it is loud: the little crowd on
 * the chip jumps with a loud one, and an alarm is written in red.
 */
export const STANDS_CRIES: Readonly<Record<StandsCry, { readonly words: string; readonly loud: boolean; readonly alarm: boolean }>> = {
  ooh: { words: 'Ooooooh!', loud: false, alarm: false },
  gasp: { words: 'GASP!', loud: true, alarm: true },
  // The whole house holding its breath, which is a chip with nothing to say.
  hush: { words: '. . .', loud: false, alarm: false },
  roar: { words: 'ROOOAAAR!', loud: true, alarm: false },
};

/** A cry and when it was heard, on the scene's clock. */
export interface StandsCryHeard {
  readonly cry: StandsCry;
  readonly atMs: number;
}

/** What the stands' chip shows now: the cry while it is fresh, and how long it has been up. */
export function standsChip(heard: StandsCryHeard | null, nowMs: number): { readonly cry: StandsCry; readonly ageMs: number } | null {
  if (!heard) {
    return null;
  }
  const ageMs = nowMs - heard.atMs;
  return ageMs >= 0 && ageMs < STANDS_CRY_MS ? { cry: heard.cry, ageMs } : null;
}

/**
 * The beam's strength, in sixteenths of the light at its heart, as long after
 * the lift: it comes down over `BEAM_GROW_MS`, holds for `BEAM_HOLD_MS`, then
 * settles over `BEAM_SETTLE_MS` to what stays on the player while they are on
 * air. Stepped in whole sixteenths, as the pit's glow is (`base/pitGlow.ts`):
 * each step is one opacity of the one drawn beam (`beamOpacity`), never a fade.
 */
export const BEAM_GROW_MS = 500;
export const BEAM_HOLD_MS = 1_800;
export const BEAM_SETTLE_MS = 700;
export const BEAM_FULL = 8;
export const BEAM_STAYS = 5;

/**
 * @param sinceLiftMs How long since the last lift, or null when the beam is
 * on the player from before this scene was built (back from a fight, or a
 * raid resumed): it is already settled.
 */
export function beamStrength(sinceLiftMs: number | null): number {
  if (sinceLiftMs === null) {
    return BEAM_STAYS;
  }
  if (sinceLiftMs < BEAM_GROW_MS) {
    return Math.max(1, Math.ceil((Math.max(0, sinceLiftMs) / BEAM_GROW_MS) * BEAM_FULL));
  }
  const settling = sinceLiftMs - BEAM_GROW_MS - BEAM_HOLD_MS;
  if (settling < 0) {
    return BEAM_FULL;
  }
  if (settling >= BEAM_SETTLE_MS) {
    return BEAM_STAYS;
  }
  return BEAM_FULL - Math.floor((settling / BEAM_SETTLE_MS) * (BEAM_FULL - BEAM_STAYS));
}

/** The beam's picture: as wide as its top, and as tall as any screen it can stand in. */
export const BEAM_WIDTH = 39;
export const BEAM_HEIGHT = 256;
/** How far the beam is widest at its foot, either side of its middle column. */
const FOOT_HALF = 7;
/** How much wider it is a pixel higher: a cone out of the sky, not a pipe. */
const WIDENING = 0.044;

/** FireRed's 4x4 ordered dither, the threshold for each pixel of a tile. */
const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
] as const;

export type BeamInk = 'core' | 'edge';

/**
 * Every lit pixel of the beam at a strength, its foot on the bottom row and
 * its middle at `BEAM_WIDTH`'s middle column: white at the heart and pale blue
 * at the edges, thinner towards the sky, on the 4x4 ordered dither so every
 * pixel is whole. A pixel is lit where the light at it, in sixteenths, is
 * over the dither's threshold there.
 */
export function beamPixels(strength: number): readonly { readonly x: number; readonly y: number; readonly ink: BeamInk }[] {
  const lit: { x: number; y: number; ink: BeamInk }[] = [];
  const middle = (BEAM_WIDTH - 1) / 2;
  for (let y = 0; y < BEAM_HEIGHT; y += 1) {
    const aboveFoot = BEAM_HEIGHT - 1 - y;
    const half = Math.min(middle, Math.round(FOOT_HALF + aboveFoot * WIDENING));
    // Brighter towards the ground it lands on.
    const fall = 0.6 + 0.4 * (y / (BEAM_HEIGHT - 1));
    for (let x = middle - half; x <= middle + half; x += 1) {
      const across = Math.abs(x - middle) / (half + 1);
      const light = (1 - across) * fall * strength;
      if (BAYER[y % 4][x % 4] < light) {
        lit.push({ x, y, ink: across < 0.3 ? 'core' : 'edge' });
      }
    }
  }
  return lit;
}

/**
 * The strength the beam is drawn at, once: dense, its heart all but solid. A
 * strength is shown as how opaque that one picture is (`beamOpacity`), never
 * as a thinner dither of it: thinned to the few pixels in sixteen it settled
 * at, the beam was a lattice of dots that read as a broken dotted line (the
 * fresh-player playtest, 2 Dec 2026). Shown faint, it is a column of light.
 */
export const BEAM_DRAWN = 24;

/** How opaque the beam is shown at a strength: the light at its heart, in sixteenths. */
export function beamOpacity(strength: number): number {
  return Math.max(0, Math.min(16, strength)) / 16;
}

/** The beam's inks: FireRed's flash white at the heart, and the sky's pale blue round it. */
export const BEAM_INKS: Readonly<Record<BeamInk, number>> = { core: 0xffffff, edge: 0xd8ecff };

/**
 * The motes rising in the beam, as offsets from its foot: six of them, each
 * climbing from the ground to the top of the screen once every
 * `MOTE_CLIMB_MS`, spread across the column. Whole pixels, two tall.
 */
export const MOTE_CLIMB_MS = 1_400;
export function beamMotes(nowMs: number, height: number): readonly { readonly x: number; readonly y: number }[] {
  const motes: { x: number; y: number }[] = [];
  for (let i = 0; i < 6; i += 1) {
    const life = (nowMs / MOTE_CLIMB_MS + i / 6) % 1;
    // A fixed spread rather than a roll, so the motes never bunch.
    const x = [-5, 3, -1, 5, -3, 1][i];
    motes.push({ x, y: -Math.round(life * height) });
  }
  return motes;
}
