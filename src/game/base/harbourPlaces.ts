import type { GridPosition } from '../movement/gridMovement';

/**
 * The parts of THE HARBOUR, by name, as a raid map names its districts
 * (`world/districts.ts`) - and for the same reason. A stranger who walks a
 * place once remembers the parts that said what they were; a harbour that is
 * one name from the jetty to the green is one place with a lot of ground.
 *
 * Each is rectangles of tiles, the first listed winning where two overlap, and
 * every walkable tile of the yard is in one (`harbourPlaces.test.ts`). Walking
 * from one into another puts its name up in FireRed's own way - the map-name
 * sign at the top of the screen, for a moment (`base/placeNameSign.ts`).
 */
export interface HarbourPlace {
  readonly id: string;
  /** What the sign says. */
  readonly name: string;
  readonly areas: readonly { readonly x: number; readonly y: number; readonly width: number; readonly height: number }[];
}

export const HARBOUR_PLACES: readonly HarbourPlace[] = [
  {
    id: 'pleasure-pier',
    name: 'THE PLEASURE PIER',
    areas: [
      { x: 84, y: 41, width: 3, height: 10 },
      { x: 82, y: 47, width: 8, height: 2 },
      { x: 80, y: 51, width: 11, height: 5 },
    ],
  },
  {
    id: 'beach',
    name: 'THE BEACH',
    areas: [{ x: 61, y: 41, width: 52, height: 8 }],
  },
  {
    // THE PROMENADE's four places, each a screen of the front from the
    // gravel to the point (`baseMap.ts`, `plantPromenade`).
    id: 'pier-square',
    name: 'PIER SQUARE',
    areas: [{ x: 80, y: 27, width: 16, height: 14 }],
  },
  {
    id: 'gardens',
    name: 'THE GARDENS',
    areas: [{ x: 96, y: 27, width: 17, height: 14 }],
  },
  {
    id: 'point',
    name: 'THE POINT',
    areas: [{ x: 113, y: 27, width: 14, height: 14 }],
  },
  {
    id: 'promenade',
    name: 'THE PROMENADE',
    areas: [{ x: 61, y: 27, width: 19, height: 14 }],
  },
  {
    id: 'long-pier',
    name: 'THE LONG PIER',
    areas: [{ x: 27, y: 46, width: 3, height: 6 }],
  },
  {
    id: 'breakwater',
    name: 'THE BREAKWATER',
    areas: [
      { x: 59, y: 45, width: 2, height: 9 },
      { x: 38, y: 54, width: 23, height: 2 },
    ],
  },
  {
    id: 'cove',
    name: 'THE COVE',
    areas: [{ x: 54, y: 41, width: 7, height: 7 }],
  },
  {
    id: 'docks',
    name: 'THE DOCKS',
    // The wharf the long pier leaves from, the quay under the warehouses and
    // the boutique, and the lane down to it between them.
    areas: [
      { x: 36, y: 42, width: 18, height: 3 },
      { x: 48, y: 41, width: 6, height: 1 },
      { x: 46, y: 38, width: 2, height: 4 },
      { x: 22, y: 44, width: 14, height: 3 },
    ],
  },
  {
    id: 'quay',
    name: 'THE QUAY',
    // The quay along the water, and its west end: Oak's Lab and Brock's
    // Workshop where THE RAID ARENA's forecourt was, and the clearing the wood
    // was opened up into behind them.
    areas: [
      { x: 3, y: 41, width: 33, height: 6 },
      { x: 3, y: 27, width: 11, height: 14 },
    ],
  },
  {
    id: 'square',
    name: 'HARBOUR SQUARE',
    areas: [{ x: 22, y: 38, width: 14, height: 3 }],
  },
  {
    // THE RAID ARENA's colosseum and its forecourt, and the avenue of its
    // statues down to KEEPERS' ROW, on the line of HARBOUR SQUARE's fountain.
    id: 'fossil-avenue',
    name: 'FOSSIL AVENUE',
    areas: [
      { x: 14, y: 2, width: 29, height: 28 },
      { x: 22, y: 30, width: 13, height: 6 },
    ],
  },
  {
    id: 'green',
    name: 'THE GREEN',
    areas: [{ x: 44, y: 26, width: 19, height: 15 }],
  },
  {
    id: 'yard',
    name: 'KEEPERS’ ROW',
    areas: [{ x: 14, y: 30, width: 30, height: 11 }],
  },
];

/** The part of the harbour a tile is in, or null where nobody can stand. */
export function harbourPlaceAt(tile: GridPosition): HarbourPlace | null {
  return (
    HARBOUR_PLACES.find((place) =>
      place.areas.some(
        (area) => tile.x >= area.x && tile.x < area.x + area.width && tile.y >= area.y && tile.y < area.y + area.height,
      ),
    ) ?? null
  );
}
