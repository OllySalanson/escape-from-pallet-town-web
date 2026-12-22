/**
 * Tall grass that is waded through. A figure in it stood on top of a picture of
 * grass: nothing covered its legs and nothing moved as it came in, on the one
 * ground in the game with something living in it.
 *
 * Now the front blades of the tile a figure is on are drawn over its legs, they
 * shiver as it pushes in, and a few bits of blade go up. It is the tile's own
 * picture, cut across the middle, so it is the grass of whatever sheet the map
 * is drawn on.
 *
 * Pure: `ui/Wading.ts` draws it. `WADING` false is a figure standing on the
 * grass as it did.
 */
export const WADING = true;

/** How much of a tile's picture is in front of a figure on it: from here down, in pixels. */
export const BLADES_FROM_PX = 7;

/** The shiver as somebody pushes in: a pixel one way, a pixel the other, still. */
const SHIVER = [1, -1, 1, 0] as const;
const SHIVER_BEAT_MS = 55;
export function bladeShiver(sinceMs: number): number {
  return SHIVER[Math.min(SHIVER.length - 1, Math.max(0, Math.floor(sinceMs / SHIVER_BEAT_MS)))];
}

export const BITS_MS = 420;
/** Bits of blade going up either side: how far out, how high, and which way up each starts. */
const BITS = [
  { out: -7, high: 11, late: 0 },
  { out: 6, high: 13, late: 20 },
  { out: -3, high: 15, late: 45 },
  { out: 9, high: 8, late: 60 },
] as const;

export interface Bit {
  /** From the foot of the tile's middle, in whole pixels. */
  readonly x: number;
  readonly y: number;
  /** Its long side across, or up: it turns over as it falls. */
  readonly flat: boolean;
  readonly light: boolean;
}

/** The bits in the air `sinceMs` after somebody pushed in; `turn` is any number, and says which side leads. */
export function bitsAt(sinceMs: number, turn: number): readonly Bit[] {
  const side = turn % 2 === 0 ? 1 : -1;
  return BITS.flatMap(({ out, high, late }, index) => {
    const share = (sinceMs - late) / (BITS_MS - late);
    if (share < 0 || share >= 1) {
      return [];
    }
    return [{
      x: Math.round(side * out * (0.5 + share)),
      // Up quickly and down slowly, the way a bit of grass falls.
      y: -6 - Math.round(high * Math.sin(Math.PI * Math.min(1, share ** 0.7))),
      flat: Math.floor(share * 4 + index) % 2 === 0,
      light: index % 2 === 0,
    }];
  });
}
