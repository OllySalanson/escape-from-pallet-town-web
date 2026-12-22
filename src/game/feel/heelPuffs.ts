import type { Material } from '../world/tileset/materials';

/**
 * The puff a runner's heels leave: a little cloud of the ground they are running
 * on, in its own colour, gone inside three steps. Three steps in, so a turn on
 * the spot or a step to a door kicks nothing up. The partner running behind
 * leaves its own, or it would stand on the player's and nobody would see any.
 *
 * Pure: `ui/HeelPuffs.ts` draws them. `HEEL_PUFFS` false is a run that leaves none.
 */
export const HEEL_PUFFS = true;

/** Ground with something loose on it: dust, sand, bits of blade, or a splash. A swept floor and a deck give nothing. */
export const LOOSE_GROUND: ReadonlySet<Material> = new Set(['grass', 'turf', 'tall-grass', 'earth', 'sand', 'beach', 'gravel', 'ford']);

/** How many steps in a row are a run. */
export const RUNNING_STEPS = 3;
/** Stood still this long, it is not a run any more. */
export const RUN_LAPSES_MS = 90;
export const PUFF_MS = 420;

export interface Speck {
  /** From the heel, in whole pixels. */
  readonly x: number;
  readonly y: number;
  readonly size: number;
  /** The ground's own colour made lighter, or darker. */
  readonly light: boolean;
}

const OFF = [
  { x: -5, y: 0, size: 5, light: true },
  { x: 4, y: 1, size: 4, light: true },
  { x: 0, y: -3, size: 4, light: true },
  { x: -7, y: -3, size: 2, light: false },
  { x: 6, y: -4, size: 2, light: false },
] as const;

/** One step's specks, `sinceMs` after it, thrown back along `heading` (the way the runner is going). */
export function puffAt(sinceMs: number, step: number, heading: { readonly x: number; readonly y: number }): readonly Speck[] {
  if (sinceMs < 0 || sinceMs >= PUFF_MS) {
    return [];
  }
  const share = sinceMs / PUFF_MS;
  const out = 1 - (1 - share) ** 2;
  return OFF.map(({ x, y, size, light }, index) => ({
    // One foot and then the other: the specks change sides with the step.
    x: Math.round((step % 2 === 0 ? x : -x) * (0.6 + out * 0.8) - heading.x * out * 7),
    y: Math.round(y - heading.y * out * 6 - Math.sin(share * Math.PI) * (3 + index)),
    size: Math.max(1, Math.round(size * (share < 0.3 ? 1 : 1 - ((share - 0.3) / 0.7) * 0.8))),
    light,
  }));
}

/** The ground's colour as a speck wears it: over half way to white, or a third darker. */
export function speckInk([red, green, blue]: readonly [number, number, number], light: boolean): number {
  const shade = (value: number): number => Math.round(light ? value + (255 - value) * 0.58 : value * 0.66);
  return (shade(red) << 16) | (shade(green) << 8) | shade(blue);
}
