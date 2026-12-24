import type { GridPosition } from '../movement/gridMovement';
import type { RaidProgress } from '../save/SaveManager';

/**
 * THE HARBOUR under the portal's own cloud (the captain's pick of the
 * first-hour plan, 30 Nov 2026: SEA OF CLOUD, to the first film's feel).
 *
 * The town's shut parts lie under the same cloud that hides the unwalked vale
 * in the pit. THE RAID ARENA and FOSSIL AVENUE stand out of it like an island,
 * and every raid the player comes home from, the pit breathes a bank of it
 * back in and that part of town wakes up, in this order. Nothing says a place
 * is shut: it is under cloud, and things poke up through it (`CLOUD_TEASES`).
 *
 * The order is the plan's, with the captain's own changes: home opens with the
 * square, and the patch of cloud on the path in front of its door goes with it;
 * the sixth bank is the Battle Arena alone, the seventh the Game Corner, and the
 * eighth the rest of the bay.
 *
 * Every save written before the cloud came in has earned none of it, so a
 * player already playing sees the new order as a new player does - their town
 * under cloud again, and everything they own untouched (`SaveManager`).
 */

/** A rectangle of harbour tiles. */
export interface TileRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export type CloudBankId =
  | 'center'
  | 'bolthole'
  | 'lab'
  | 'workshop'
  | 'cove'
  | 'bills'
  | 'boutique'
  | 'green'
  | 'library'
  | 'day-care'
  | 'long-pier'
  | 'battle-arena'
  | 'game-corner'
  | 'promenade';

export interface CloudBank {
  readonly id: CloudBankId;
  /** What the place sign says as it wakes. */
  readonly name: string;
  /** The tiles the bank lies over. Together the banks and the island are the whole town. */
  readonly areas: readonly TileRect[];
  /**
   * Where the camera looks as it wakes: the heart of the place, which the
   * player is shown before they are given the harbour back (the veteran hunt
   * of 2 Dec 2026: every bank after the first opened out of sight).
   */
  readonly look: GridPosition;
  /**
   * What the player has won back, roof to step: the building, or what stands
   * where there is none. The camera has all of it in the picture before the
   * harbour is theirs again (`whereToSeeIt`).
   */
  readonly stands: TileRect;
}

/**
 * The island that is never under cloud: the colosseum, its statues and the
 * avenue down to KEEPERS' ROW (`FOSSIL AVENUE` in `harbourPlaces.ts`), and the
 * wood above the town, which the cloud lies below as the plan's films show it.
 */
export const CLOUD_ISLAND: readonly TileRect[] = [
  { x: 14, y: 2, width: 29, height: 28 },
  { x: 22, y: 30, width: 13, height: 6 },
];

/** The first row of the town, below the wood: the cloud lies from here down, except on the island. */
export const CLOUD_TOP_ROW = 26;

/**
 * THE CLOUD KEEPS A TILE OFF A TREE: a bank's cloud laps a whole tile over the
 * open ground beside it, over a trunk and under a crown, so a tree standing
 * against a bank still shut had its crown laid square on the cloud with nothing
 * under it. A bank takes the tile at the side of each of its trees with it. Not
 * at the foot of the wood, whose last crowns all stand above the cloud.
 */
export const CLOUD_BANKS: readonly CloudBank[] = [
  {
    // Joy's Pokémon Center and its forecourt, and the street along the
    // avenue's foot that leads to it.
    id: 'center',
    name: 'POKéMON CENTER',
    look: { x: 19, y: 37 },
    stands: { x: 17, y: 31, width: 5, height: 5 },
    areas: [
      { x: 14, y: 30, width: 8, height: 8 },
      { x: 22, y: 36, width: 13, height: 2 },
    ],
  },
  {
    // Home: THE BOLTHOLE and its garden, the street on past its door to the
    // green, and HARBOUR SQUARE with its fountain below the avenue's foot,
    // down to the quay's edge.
    id: 'bolthole',
    name: 'HARBOUR SQUARE',
    look: { x: 28, y: 39 },
    stands: { x: 36, y: 31, width: 5, height: 5 },
    areas: [
      { x: 35, y: 30, width: 9, height: 8 },
      // The mast's lot BY THE BOLTHOLE, on the lawn the house looks out on.
      { x: 44, y: 32, width: 1, height: 3 },
      { x: 21, y: 38, width: 15, height: 6 },
    ],
  },
  {
    // Oak's Lab on the old forecourt, the clearing behind it, and the quay
    // below down to the water - all of it but Brock's Workshop and Bill's.
    id: 'lab',
    name: "OAK'S LAB",
    look: { x: 5, y: 37 },
    stands: { x: 3, y: 32, width: 4, height: 4 },
    areas: [
      { x: 0, y: CLOUD_TOP_ROW, width: 8, height: 10 },
      // The clearing's lot for the second healing machine's tent.
      { x: 8, y: CLOUD_TOP_ROW, width: 1, height: 4 },
      { x: 0, y: 36, width: 10, height: 2 },
      { x: 11, y: 36, width: 3, height: 2 },
      { x: 10, y: 37, width: 1, height: 1 },
      { x: 0, y: 38, width: 21, height: 1 },
      { x: 0, y: 39, width: 12, height: 5 },
      { x: 18, y: 39, width: 3, height: 5 },
      { x: 12, y: 43, width: 6, height: 1 },
    ],
  },
  {
    // Brock's Workshop, and the step of the street at its door.
    id: 'workshop',
    name: "BROCK'S WORKSHOP",
    look: { x: 10, y: 34 },
    stands: { x: 9, y: 32, width: 4, height: 4 },
    areas: [
      { x: 9, y: CLOUD_TOP_ROW, width: 5, height: 10 },
      { x: 8, y: 30, width: 1, height: 6 },
      { x: 10, y: 36, width: 1, height: 1 },
    ],
  },
  {
    // The warehouses on their quay, THE COVE where the ANGLER fishes, and THE
    // BREAKWATER out across the bay. Not the lane up between the warehouses
    // and the boutique: a build may stand at its foot, and then it is the
    // street's, which wakes with THE GREEN.
    id: 'cove',
    name: 'THE COVE',
    look: { x: 56, y: 43 },
    stands: { x: 36, y: 38, width: 10, height: 5 },
    areas: [
      { x: 36, y: 38, width: 10, height: 6 },
      { x: 46, y: 43, width: 2, height: 1 },
      { x: 53, y: 38, width: 8, height: 5 },
      { x: 48, y: 43, width: 13, height: 1 },
      { x: 38, y: 44, width: 23, height: 14 },
    ],
  },
  {
    // Bill's cottage, the jetty and the SEAGALLOP, and the sea she sails on.
    id: 'bills',
    name: "BILL'S COTTAGE",
    look: { x: 14, y: 42 },
    stands: { x: 13, y: 39, width: 5, height: 3 },
    areas: [
      { x: 12, y: 39, width: 6, height: 4 },
      // Out to the long pier's quay wall, with the rowing boat moored against it.
      { x: 0, y: 44, width: 22, height: 14 },
    ],
  },
  {
    // The boutique on the quay, with its flower box.
    id: 'boutique',
    name: 'THE BOUTIQUE',
    look: { x: 49, y: 42 },
    stands: { x: 48, y: 38, width: 5, height: 4 },
    areas: [{ x: 48, y: 38, width: 5, height: 5 }],
  },
  {
    // THE GREEN, the derby's board at its east end, and the lane down from the
    // street between the warehouses and the boutique.
    id: 'green',
    name: 'THE GREEN',
    look: { x: 54, y: 34 },
    stands: { x: 56, y: 32, width: 9, height: 4 },
    areas: [
      { x: 43, y: CLOUD_TOP_ROW, width: 11, height: 4 },
      { x: 60, y: CLOUD_TOP_ROW, width: 5, height: 5 },
      { x: 44, y: 30, width: 10, height: 1 },
      { x: 44, y: 31, width: 3, height: 1 },
      { x: 45, y: 32, width: 2, height: 3 },
      // The healing machine's lot BESIDE THE DAY-CARE, on the lawn below THE GREAT LIBRARY's.
      { x: 54, y: 30, width: 3, height: 2 },
      { x: 44, y: 35, width: 1, height: 1 },
      { x: 46, y: 35, width: 1, height: 1 },
      { x: 53, y: 31, width: 1, height: 1 },
      { x: 60, y: 31, width: 5, height: 1 },
      { x: 53, y: 32, width: 12, height: 4 },
      { x: 44, y: 36, width: 21, height: 2 },
      { x: 61, y: 38, width: 4, height: 2 },
      { x: 46, y: 38, width: 2, height: 5 },
    ],
  },
  {
    // THE GREAT LIBRARY at the top of the green, its step and the lawn before it.
    id: 'library',
    name: 'THE GREAT LIBRARY',
    look: { x: 57, y: 30 },
    stands: { x: 55, y: 25, width: 5, height: 5 },
    areas: [
      { x: 54, y: CLOUD_TOP_ROW, width: 6, height: 4 },
      { x: 57, y: 30, width: 3, height: 2 },
    ],
  },
  {
    // THE DAY-CARE's pen on the green, and its keeper at the fence.
    id: 'day-care',
    name: 'THE DAY-CARE',
    look: { x: 50, y: 33 },
    stands: { x: 47, y: 31, width: 7, height: 5 },
    areas: [
      { x: 47, y: 31, width: 6, height: 5 },
      { x: 45, y: 35, width: 1, height: 1 },
    ],
  },
  {
    // The long pier out from the square, and the S.S. Anne tied up beside it.
    id: 'long-pier',
    name: 'THE LONG PIER',
    look: { x: 29, y: 49 },
    stands: { x: 27, y: 44, width: 11, height: 8 },
    areas: [{ x: 22, y: 44, width: 16, height: 14 }],
  },
  {
    // The Battle Arena alone, with its forecourt and the promenade in front of
    // it, and the grass at the side of the tree behind it.
    id: 'battle-arena',
    name: 'THE BATTLE ARENA',
    look: { x: 72, y: 32 },
    stands: { x: 67, y: 29, width: 7, height: 5 },
    areas: [
      { x: 65, y: CLOUD_TOP_ROW, width: 15, height: 14 },
      // `THE CLOUD KEEPS A TILE OFF A TREE`.
      { x: 80, y: 27, width: 1, height: 5 },
    ],
  },
  {
    // The Game Corner and its prize window, and the promenade in front of
    // them: out to the east edge of its square - the tree in the grass behind
    // the benches, and the kerb of their bay - and down to the rail round the
    // pier square's foot, the row the square juts out over the sand with the
    // pier's arch, its sign and the ice-cream cart. A column short, the cloud
    // cut the tree down the middle in a straight line; a row short, it cut the
    // square through the middle and lapped up over the cart to its parasol
    // (the later-missions hunt, 6 Dec 2026). The sand under the rail and the
    // pier's first plank are THE PROMENADE's: nobody can walk to them yet.
    id: 'game-corner',
    name: 'THE GAME CORNER',
    look: { x: 87, y: 32 },
    stands: { x: 82, y: 28, width: 10, height: 5 },
    areas: [
      { x: 81, y: CLOUD_TOP_ROW, width: 14, height: 14 },
      { x: 80, y: CLOUD_TOP_ROW, width: 1, height: 1 },
      { x: 80, y: 32, width: 1, height: 8 },
      { x: 95, y: CLOUD_TOP_ROW, width: 1, height: 10 },
      // `THE CLOUD KEEPS A TILE OFF A TREE`.
      { x: 96, y: 27, width: 1, height: 5 },
      { x: 81, y: 40, width: 14, height: 1 },
    ],
  },
  {
    // The rest of the bay: the gardens, THE POINT and the course, the beach,
    // the pleasure pier and the sea.
    id: 'promenade',
    name: 'THE PROMENADE',
    look: { x: 106, y: 38 },
    stands: { x: 101, y: 29, width: 8, height: 9 },
    areas: [
      { x: 97, y: CLOUD_TOP_ROW, width: 33, height: 10 },
      { x: 96, y: CLOUD_TOP_ROW, width: 1, height: 1 },
      { x: 96, y: 32, width: 1, height: 4 },
      { x: 95, y: 36, width: 35, height: 4 },
      // The sand and the sea, round THE GAME CORNER's foot under its rail.
      { x: 61, y: 40, width: 20, height: 18 },
      { x: 81, y: 41, width: 14, height: 17 },
      { x: 95, y: 40, width: 35, height: 18 },
    ],
  },
];

/** How many banks there are: a save that has come home this many times has a town with no cloud left on it. */
export const CLOUD_BANK_COUNT = CLOUD_BANKS.length;

const inRect = (tile: GridPosition, rect: TileRect): boolean =>
  tile.x >= rect.x && tile.x < rect.x + rect.width && tile.y >= rect.y && tile.y < rect.y + rect.height;

/** Whether a tile is on the island, which no cloud ever covers. */
export function onCloudIsland(tile: GridPosition): boolean {
  return CLOUD_ISLAND.some((rect) => inRect(tile, rect));
}

/** Which bank a tile lies under while it is shut, or null for the island, the wood above the town and anywhere off the map's town. */
export function cloudBankIndexAt(tile: GridPosition): number | null {
  if (onCloudIsland(tile)) {
    return null;
  }
  const index = CLOUD_BANKS.findIndex((bank) => bank.areas.some((rect) => inRect(tile, rect)));
  return index < 0 ? null : index;
}

/** A rectangle of the harbour in world pixels: what a camera sees, or all of the ground it may see. */
export interface PixelRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** How near its middle a view of a place has to be to be a look at it already. */
const NEAR_ENOUGH = 16;

/**
 * Where a camera seeing this much goes to show a place that has come home: the
 * middle of what stands there, as near as the edge of the town lets it. Null
 * where the whole of it, with half a tile round it, is in the picture already,
 * or as much of it as a picture this size can hold. An upright phone sees 12
 * tiles across, and the house, the lab and the ANGLER's shop a player had just
 * won back stood half off the edge of it (the new phone player of 22 Dec 2026,
 * finding 7).
 */
export function whereToSeeIt(bank: number, view: PixelRect, town: PixelRect, tile = 16): { readonly x: number; readonly y: number } | null {
  const { stands } = CLOUD_BANKS[bank];
  const [left, top, width, height] = [stands.x * tile, stands.y * tile, stands.width * tile, stands.height * tile];
  const round = tile / 2;
  if (left - round >= view.x && top - round >= view.y && left + width + round <= view.x + view.width && top + height + round <= view.y + view.height) {
    return null;
  }
  const along = (middle: number, seen: number, from: number, all: number): number =>
    seen >= all ? from + all / 2 : Math.min(Math.max(middle, from + seen / 2), from + all - seen / 2);
  const x = Math.round(along(left + width / 2, view.width, town.x, town.width));
  const y = Math.round(along(top + height / 2, view.height, town.y, town.height));
  return Math.hypot(x - (view.x + view.width / 2), y - (view.y + view.height / 2)) <= NEAR_ENOUGH ? null : { x, y };
}

/** The bank by its id. */
export function cloudBankIndex(id: CloudBankId): number {
  return CLOUD_BANKS.findIndex((bank) => bank.id === id);
}

/** Whether a tile is still under cloud once this many banks have lifted. */
export function isUnderCloud(tile: GridPosition, lifted: number): boolean {
  const index = cloudBankIndexAt(tile);
  return index !== null && index >= lifted;
}

/** A figure's picture in world pixels, and the row of tiles it stands on. */
export interface FigurePicture {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
  readonly row: number;
}

/**
 * Whether a figure standing out of the cloud has its picture over a shut bank,
 * where the cloud, drawn over every figure to bury what stands in a shut place,
 * would cut it. A figure is drawn taller and often wider than its tile - a head
 * over the row behind, feet a few pixels into the row in front, a Pokémon 32
 * pixels wide - so one beside a bank lost a slice to it (the veteran hunt of
 * 2 Dec 2026: "half a Rattata and half a Pokémon poke out of the cloud's
 * edge"). One standing in a shut bank is buried, as meant, so it is never cut.
 */
export function cutByCloud(picture: FigurePicture, lifted: number, tile = 16): boolean {
  if (standsInTheCloud(picture, lifted, tile)) {
    return false;
  }
  for (let y = Math.floor(picture.top / tile); y <= Math.floor((picture.top + picture.height - 1) / tile); y += 1) {
    for (let x = Math.floor(picture.left / tile); x <= Math.floor((picture.left + picture.width - 1) / tile); x += 1) {
      if (isUnderCloud({ x, y }, lifted)) {
        return true;
      }
    }
  }
  return false;
}

/** A figure at the cloud: its picture, and its depth among the figures, where a larger one is drawn in front. */
export interface FigureAtTheCloud extends FigurePicture {
  readonly depth: number;
}

/**
 * Which figures are drawn over the cloud for the frame, by their places in the
 * list: every one it would cut (`cutByCloud`), and every figure standing out of
 * the cloud in front of one so drawn whose picture reaches over it. Lifting only
 * the cut one drew it over whoever stood before it: BROCK, a row behind the
 * player at his workshop with his head over a shut bank, stood on the player's
 * hair as he took his crate (the phone hunt, 10 Dec 2026). Lifted together, they
 * keep the order they had.
 */
export function figuresOverTheCloud(figures: readonly FigureAtTheCloud[], lifted: number, tile = 16): ReadonlySet<number> {
  const over = new Set<number>();
  const behind: number[] = [];
  figures.forEach((figure, index) => {
    if (cutByCloud(figure, lifted, tile)) {
      over.add(index);
      behind.push(index);
    }
  });
  while (behind.length > 0) {
    const under = figures[behind.pop() as number];
    figures.forEach((figure, index) => {
      if (over.has(index) || figure.depth < under.depth || !picturesOverlap(figure, under) || standsInTheCloud(figure, lifted, tile)) {
        return;
      }
      over.add(index);
      behind.push(index);
    });
  }
  return over;
}

/** Whether a figure stands in a shut bank, where the cloud buries it whole. */
function standsInTheCloud(picture: FigurePicture, lifted: number, tile: number): boolean {
  return isUnderCloud({ x: Math.floor((picture.left + picture.width / 2) / tile), y: picture.row }, lifted);
}

function picturesOverlap(a: FigurePicture, b: FigurePicture): boolean {
  return a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height;
}

/** Whether a bank has lifted, once this many have. */
export function hasLifted(id: CloudBankId, lifted: number): boolean {
  return cloudBankIndex(id) < lifted;
}

const clampBanks = (value: number | undefined): number =>
  Number.isInteger(value) ? Math.max(0, Math.min(CLOUD_BANK_COUNT, value as number)) : 0;

/** How many banks the save has earned: one for every raid it came home from since the cloud came in. */
export function cloudBanksEarned(progress: Pick<RaidProgress, 'cloudEarned'>): number {
  return clampBanks(progress.cloudEarned);
}

/** How many banks the player has watched lift. The rest lift the next time they are out in the harbour. */
export function cloudBanksLifted(progress: Pick<RaidProgress, 'cloudEarned' | 'cloudLifted'>): number {
  return Math.min(cloudBanksEarned(progress), clampBanks(progress.cloudLifted));
}

/** One more bank earned, for a raid come home from: never past the last. */
export function earnCloudBank<T extends Pick<RaidProgress, 'cloudEarned'>>(progress: T): T {
  const earned = cloudBanksEarned(progress);
  return earned >= CLOUD_BANK_COUNT ? progress : { ...progress, cloudEarned: earned + 1 };
}

/**
 * Something of a shut place poking up through its cloud, which is how the town
 * says what is under there without a word: a red roof, a chimney smoking, two
 * funnels, a pink glow, sparks from a workshop. Each goes with its bank.
 */
export interface CloudTease {
  readonly bank: CloudBankId;
  readonly kind: 'roof' | 'smoke' | 'glow' | 'sparks';
  /** For a roof: the tiles of it that show through a hole in the cloud. */
  readonly rect?: TileRect;
  /** For smoke, a glow or sparks: where it rises from, in tiles (fractions allowed). */
  readonly at?: { readonly x: number; readonly y: number };
}

/** The top of THE BOLTHOLE's chimney, in tiles: its building stands at 36, 31 (`base/doors.ts`). It smokes for good once the house is out (`base/chimneySmoke.ts`). */
export const BOLTHOLE_CHIMNEY = { x: 39.5, y: 31.2 } as const;

export const CLOUD_TEASES: readonly CloudTease[] = [
  // Joy's red roof, beside the avenue's foot.
  { bank: 'center', kind: 'roof', rect: { x: 17, y: 31, width: 5, height: 2 } },
  // The Bolthole's chimney: someone has lit a fire.
  { bank: 'bolthole', kind: 'smoke', at: BOLTHOLE_CHIMNEY },
  // Brock at work in his shut workshop.
  { bank: 'workshop', kind: 'sparks', at: { x: 10.5, y: 32.4 } },
  // The S.S. Anne's two funnels, out past the square, smoking out of their
  // mouths: the hole stands round them and the deck under them. A row higher it
  // showed open sea with the mouths cut off along its rim, two dark eyes on a
  // blue blob, and the smoke rose out of bare cloud above (the first session's
  // look, 7 Dec 2026).
  { bank: 'long-pier', kind: 'roof', rect: { x: 34, y: 48, width: 3, height: 2 } },
  { bank: 'long-pier', kind: 'smoke', at: { x: 35.2, y: 48.7 } },
  { bank: 'long-pier', kind: 'smoke', at: { x: 36.2, y: 48.7 } },
  // The Game Corner's neon, a pink glow through the cloud.
  { bank: 'game-corner', kind: 'glow', at: { x: 85.5, y: 28.6 } },
];

/** The teases still standing out of the cloud, once this many banks have lifted. */
export function teasesShowing(lifted: number): readonly CloudTease[] {
  return CLOUD_TEASES.filter((tease) => !hasLifted(tease.bank, lifted));
}
