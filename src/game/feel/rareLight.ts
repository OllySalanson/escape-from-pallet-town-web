import { SEARCH_OPEN_MS, isPrizeFind, pieceSearchMs, piecesRevealed, type CacheSearchState, type SearchPiece } from '../world/cacheSearch';

/**
 * The light a rare find comes up in. A bag's rare find came to light as one
 * more line of the search panel, in blue where the Potion above it was black.
 *
 * Now the bag gives it away first. While the thing is still being searched for,
 * a thread of its colour leaks out of the lid and the world dims a shade; the
 * thread draws in and holds, like a breath; then the thing comes to light, and
 * the lid with it: a beam out of the bag and the thing itself risen up in it,
 * specks of light going up past it. The world stays dim until the beam closes:
 * light is only bright beside dark, and over pale paving it was hardly seen.
 *
 * It takes no time of its own. The leak and the breath are the time that piece
 * takes to search anyway, frozen when the search is, and the beam plays over a
 * world and a panel that have already moved on.
 *
 * Pure: `ui/RareLight.ts` draws it. `RARE_LIGHT` false is a find without it.
 */
export const RARE_LIGHT = true;

export type RareTier = 'rare' | 'treasure';

export interface Beam {
  /** Half its width, and its height, in whole pixels. */
  readonly half: number;
  readonly height: number;
  /** 0 to 1. */
  readonly strength: number;
}

export interface LightNow {
  readonly beam: Beam | null;
  /** How dark the world round it is, 0 to 1. */
  readonly dusk: number;
  /** The thing itself: how far up out of the bag, and how solid. */
  readonly thing: { readonly rise: number; readonly alpha: number } | null;
  /** Specks going up in the beam: how far across from its middle, and how far up. */
  readonly specks: readonly { readonly x: number; readonly up: number; readonly size: number }[];
}

export const NO_LIGHT: LightNow = { beam: null, dusk: 0, thing: null, specks: [] };

/** How dark the breath is, and the shares of the search the leak starts at and the breath is held from. */
export const BREATH_DUSK = 0.34;
const LEAK_FROM = 0.2;
const HELD_FROM = 0.68;

/** The rare piece being searched for this moment, and how far along it is; null for anything else. */
export function rareBeingSearched(
  state: CacheSearchState,
  pieces: readonly SearchPiece[],
): { readonly tier: RareTier; readonly share: number } | null {
  const index = piecesRevealed(pieces, state.searchedMs);
  const piece = pieces[index];
  if (!piece || !isPrizeFind(piece)) {
    return null;
  }
  const before = pieces.slice(0, index).reduce((total, each) => total + pieceSearchMs(each), SEARCH_OPEN_MS);
  const share = (state.searchedMs - before) / pieceSearchMs(piece);
  return share < 0 ? null : { tier: piece.find, share };
}

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/** The lid still shut, `share` of the way through the search for it. */
export function lightLeaking(share: number): LightNow {
  if (share < LEAK_FROM) {
    return NO_LIGHT;
  }
  const dusk = BREATH_DUSK * clamp01((share - LEAK_FROM) / 0.35);
  if (share >= HELD_FROM) {
    return { beam: { half: 1, height: 7, strength: 0.45 }, dusk, thing: null, specks: [] };
  }
  const grown = clamp01((share - LEAK_FROM) / (HELD_FROM - LEAK_FROM));
  // Two flickers on the way, as something moves about under the lid.
  const flicker = Math.floor(grown * 7) % 3 === 1 ? 0.55 : 1;
  return { beam: { half: grown > 0.6 ? 2 : 1, height: Math.round(9 + 21 * grown), strength: 0.8 * flicker }, dusk, thing: null, specks: [] };
}

const OPEN_MS = 90;
/** How long the beam stands, and how wide it opens, by how rare the thing is. */
export const LIGHT_MS: Readonly<Record<RareTier, number>> = { rare: 760, treasure: 980 };
const BEAM_HALF: Readonly<Record<RareTier, number>> = { rare: 10, treasure: 13 };
const BEAM_HEIGHT = 104;
const CLOSING_MS = 260;
export const THING_RISE_PX = 26;
const SPECKS = [
  { x: -7, late: 60, size: 2 },
  { x: 5, late: 20, size: 3 },
  { x: -2, late: 180, size: 2 },
  { x: 8, late: 240, size: 2 },
  { x: -9, late: 330, size: 3 },
  { x: 3, late: 420, size: 2 },
] as const;
const SPECK_MS = 520;

/** The lid open, `sinceMs` after the thing came to light; null once it is over. */
export function lightRisen(sinceMs: number, tier: RareTier): LightNow | null {
  const lasts = LIGHT_MS[tier];
  if (sinceMs >= lasts) {
    return null;
  }
  const opening = clamp01(sinceMs / OPEN_MS);
  const closing = clamp01((sinceMs - (lasts - CLOSING_MS)) / CLOSING_MS);
  const risen = 1 - (1 - clamp01(sinceMs / 200)) ** 3;
  return {
    beam: {
      half: Math.max(1, Math.round(BEAM_HALF[tier] * opening * (1 - closing))),
      height: Math.round(BEAM_HEIGHT * (0.4 + 0.6 * opening)),
      strength: 1 - closing * 0.7,
    },
    dusk: BREATH_DUSK * (1 - closing),
    thing: { rise: Math.round(THING_RISE_PX * risen), alpha: 1 - clamp01((closing - 0.5) * 2) },
    specks: SPECKS.flatMap(({ x, late, size }) => {
      const share = (sinceMs - late) / SPECK_MS;
      return share < 0 || share >= 1 || closing > 0.8 ? [] : [{ x, up: Math.round(4 + 78 * share), size: share > 0.7 ? size - 1 : size }];
    }),
  };
}

/** The beam's colours, its edge and its heart: the blue and the gold a find of each tier is already named in. */
export const LIGHT_INK: Readonly<Record<RareTier, { readonly edge: number; readonly heart: number }>> = {
  rare: { edge: 0x58a8f8, heart: 0xe8f8ff },
  treasure: { edge: 0xf8c038, heart: 0xfffbe0 },
};
