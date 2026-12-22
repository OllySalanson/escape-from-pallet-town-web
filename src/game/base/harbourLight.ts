import { windowLight, type WindowLight } from './homeClock';

/**
 * The harbour by the player's own clock. THE BOLTHOLE's window already goes
 * orange at dusk and dark at night (`homeClock.ts`); this is the same hour laid
 * over the whole harbour (`harbourNight.ts` draws it). Nothing is stored and
 * nothing changes but the picture: the harbour has no clock of its own, and
 * a night raid is decided by the same hour (`world/nightRaids.ts`).
 */
export interface HarbourWash {
  readonly colour: number;
  /** How much of the wash is laid over the picture. */
  readonly alpha: number;
}

/** The wash for this hour: warm at dusk, deep blue at night, none by day. */
export function harbourWash(now: Date): HarbourWash | null {
  return washFor(windowLight(now));
}

/**
 * The wash for a light: the harbour's own, and a raid's for the hour it was
 * deployed at (`world/raidNight.ts`), so the vale at night is the harbour's night.
 */
export function washFor(light: WindowLight): HarbourWash | null {
  switch (light) {
    case 'day':
      return null;
    case 'dusk':
      return { colour: 0xff8a3d, alpha: 0.16 };
    case 'night':
      // Deep enough to read as night at a glance, not a teal dusk (wave 1's playtest).
      return { colour: 0x08103a, alpha: 0.64 };
  }
}

/** The light a wash is of, for whatever is handed the wash alone: a fight, which paints that light's sky (`scenes/battleBackdrop.ts`). */
export function lightUnder(wash: HarbourWash | null): WindowLight {
  return (['dusk', 'night'] as const).find((light) => washFor(light)?.colour === wash?.colour) ?? 'day';
}

/** Whether the windows, the ships and the harbour light are lit: from dusk until morning. */
export function lightsAreOn(now: Date): boolean {
  return lightsAreOnFor(windowLight(now));
}

/** Whether the windows are lit in this light: from dusk until morning, in the harbour and on a raid. */
export function lightsAreOnFor(light: WindowLight): boolean {
  return light !== 'day';
}

/** How long the harbour light takes to swing across the bay and back. */
export const BEAM_SWEEP_MS = 7_000;
/** The arc it swings through, in radians, screen-wise (0 is east, a quarter turn is south). */
export const BEAM_ARC = { from: -0.25, to: 1.75 } as const;

/** Which way the harbour light points, `ms` after the harbour was drawn. */
export function beamAngle(ms: number): number {
  const phase = (Math.cos((ms / BEAM_SWEEP_MS) * Math.PI * 2) + 1) / 2;
  return BEAM_ARC.from + (BEAM_ARC.to - BEAM_ARC.from) * phase;
}
