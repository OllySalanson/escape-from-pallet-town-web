/**
 * A door that opens: FireRed's own room for the building it is (`maker/areas.ts`),
 * named for who keeps it, with somebody or something in it. What a place has that
 * a route does not, and the same few lines for every district that has one.
 */
import { makeInside } from '../../../../src/game/maker/areas';
import type { MapFile, MapFileArea, MapFileBuilding, MapFileOutdoorBuildingKind } from '../../../../src/game/world/mapFile';

export interface InsideExtras extends Partial<Pick<MapFile, 'itemSpots' | 'pokemon' | 'landmarks'>> {
  /** A different room from the one its building would open on. */
  readonly room?: Pick<MapFileArea, 'style' | 'width' | 'height' | 'ground' | 'buildings'>;
  /** Furniture to take out of the room its building opens on. */
  readonly without?: readonly string[];
}

const HOUSE_GROUND = ['BBBBBBBBBBBB', 'BBBBBBBBBBBB', ...Array<string>(7).fill('PPPPPPPPPPPP')];

/** The public room of an inn: FireRed's house with the tables out, for a house that is an inn. */
export const INN_ROOM: NonNullable<InsideExtras['room']> = {
  style: 'house',
  width: 12,
  height: 9,
  ground: HOUSE_GROUND,
  buildings: [
    { kind: 'kitchen-sink', x: 0, y: 1 },
    { kind: 'cupboard', x: 2, y: 0 },
    { kind: 'notice', x: 5, y: 0 },
    { kind: 'window', x: 7, y: 0 },
    { kind: 'tall-drawers', x: 10, y: 0 },
    { kind: 'dining-table', x: 1, y: 3 },
    { kind: 'dining-table', x: 7, y: 3 },
    { kind: 'dining-table', x: 1, y: 6 },
    { kind: 'dining-table', x: 8, y: 6 },
    { kind: 'potted-plant', x: 11, y: 2 },
  ],
};

/** A glasshouse: FireRed's house with every wall a window and every floor a pot. */
export const GLASSHOUSE_ROOM: NonNullable<InsideExtras['room']> = {
  style: 'house',
  width: 12,
  height: 9,
  ground: HOUSE_GROUND,
  buildings: [
    { kind: 'window', x: 1, y: 0 },
    { kind: 'window', x: 4, y: 0 },
    { kind: 'window', x: 7, y: 0 },
    { kind: 'window', x: 10, y: 0 },
    { kind: 'potted-plant', x: 0, y: 2 },
    { kind: 'potted-plant', x: 2, y: 2 },
    { kind: 'potted-plant', x: 9, y: 2 },
    { kind: 'potted-plant', x: 11, y: 2 },
    { kind: 'plant', x: 2, y: 5 },
    { kind: 'plant', x: 4, y: 5 },
    { kind: 'plant', x: 7, y: 5 },
    { kind: 'plant', x: 9, y: 5 },
    { kind: 'house-plant', x: 0, y: 6 },
    { kind: 'house-plant', x: 11, y: 6 },
    { kind: 'workbench', x: 5, y: 2 },
  ],
};

// --- One look for each kind of place ---------------------------------------
// The vale screen hunt of 2 Dec 2026 found thirty of its rooms one FireRed
// kitchen, eleven one shed and seven one inn: a bothy, a shop, a toll house and
// an inn were the same room with a different name over the door. A place is
// dressed as what it is, in FireRed's own rooms, and the kinds with many
// members have more than one layout, so two neighbours' houses are not twins.
// Each keeps clear the tiles its people, finds and Pokémon stand on, which the
// world's checks hold it to; `roomLooks.test.ts` caps how many rooms share one.

type Room = NonNullable<InsideExtras['room']>;
const SHED_GROUND = ['BBBBBBBBB', 'BBBBBBBBB', ...Array<string>(5).fill('PPPPPPPPP')];
const house = (style: Room['style'], buildings: Room['buildings']): Room => ({
  style,
  width: 12,
  height: 9,
  ground: HOUSE_GROUND,
  buildings,
});
const shed = (style: Room['style'], buildings: Room['buildings']): Room => ({
  style,
  width: 9,
  height: 7,
  ground: SHED_GROUND,
  buildings,
});

/** A home's kitchen, FireRed's own house as it comes: the sink, the table, the television. */
export const KITCHEN_ROOM = house('house', [
  { kind: 'kitchen-sink', x: 0, y: 1 },
  { kind: 'cupboard', x: 2, y: 0 },
  { kind: 'television', x: 5, y: 0 },
  { kind: 'window', x: 6, y: 0 },
  { kind: 'dining-table', x: 4, y: 4 },
  { kind: 'potted-plant', x: 0, y: 6 },
  { kind: 'potted-plant', x: 11, y: 6 },
]);

/** A home's front room: books, the television, a rug before it. */
export const PARLOUR_ROOM = house('house', [
  { kind: 'bookshelf', x: 0, y: 0 },
  { kind: 'television', x: 3, y: 0 },
  { kind: 'window', x: 6, y: 0 },
  { kind: 'tall-drawers', x: 10, y: 0 },
  { kind: 'rug', x: 3, y: 4 },
  { kind: 'potted-plant', x: 0, y: 6 },
  { kind: 'potted-plant', x: 11, y: 6 },
]);

/** A home that is one room to sleep in: the bed, the drawers, a desk with a PC. */
export const BEDROOM_ROOM = house('house', [
  { kind: 'single-bed', x: 0, y: 2 },
  { kind: 'tall-drawers', x: 3, y: 0 },
  { kind: 'window', x: 5, y: 0 },
  { kind: 'bookshelf', x: 9, y: 0 },
  { kind: 'computer-desk', x: 10, y: 4 },
  { kind: 'small-rug', x: 6, y: 5 },
  { kind: 'potted-plant', x: 0, y: 7 },
]);

/** A village shop: FireRed's Mart, its counter, shelves and fridges. */
export const SHOP_ROOM = house('mart', [
  { kind: 'mart-wall-shelves', x: 0, y: 0 },
  { kind: 'mart-poster', x: 6, y: 0 },
  { kind: 'mart-fridges', x: 9, y: 1 },
  { kind: 'mart-counter', x: 2, y: 4 },
  { kind: 'mart-racks', x: 6, y: 3 },
  { kind: 'mart-rack', x: 9, y: 4 },
  { kind: 'mart-plant', x: 11, y: 7 },
]);

/** An office with business on its desk: Oak's lab, its computers and its table. */
export const OFFICE_ROOM = house('lab', [
  { kind: 'bookcase', x: 0, y: 0 },
  { kind: 'shelves-books', x: 6, y: 0 },
  { kind: 'computers', x: 8, y: 2 },
  { kind: 'table', x: 4, y: 4 },
  { kind: 'plant', x: 0, y: 6 },
  { kind: 'plant', x: 11, y: 6 },
]);

/** An office that keeps the records: shelves the length of it, and a table. */
export const RECORDS_ROOM = house('lab', [
  { kind: 'shelves-books', x: 0, y: 0 },
  { kind: 'shelves-empty', x: 6, y: 0 },
  { kind: 'table', x: 6, y: 6 },
  { kind: 'plant-pot', x: 11, y: 2 },
]);

/** A post on a road: FireRed's gatehouse, windows, palms and a table to sit at. */
export const GATEHOUSE_ROOM = house('gatehouse', [
  { kind: 'gate-window', x: 1, y: 0 },
  { kind: 'gate-window', x: 5, y: 0 },
  { kind: 'gate-window', x: 9, y: 0 },
  { kind: 'gate-plant', x: 0, y: 2 },
  { kind: 'gate-plant', x: 11, y: 2 },
  { kind: 'gate-chair', x: 7, y: 6 },
  { kind: 'gate-table', x: 8, y: 6 },
  { kind: 'gate-chair-east', x: 10, y: 6 },
]);

/** A club or a hall: Bill's grey walls over boards, a desk, books and his PC. */
export const CLUB_ROOM = house('cottage', [
  { kind: 'pc', x: 1, y: 1 },
  { kind: 'books', x: 8, y: 2 },
  { kind: 'books', x: 9, y: 2 },
  { kind: 'drawers', x: 10, y: 2 },
  { kind: 'desk', x: 4, y: 4 },
  { kind: 'house-plant', x: 0, y: 6 },
  { kind: 'house-plant', x: 11, y: 5 },
]);

/** A rest house: beds in a row along the back, for whoever comes in off the road. */
export const HOSTEL_ROOM = house('cottage', [
  { kind: 'bed', x: 0, y: 2 },
  { kind: 'bed', x: 6, y: 2 },
  { kind: 'bed', x: 9, y: 2 },
  { kind: 'drawers', x: 11, y: 2 },
  { kind: 'house-plant', x: 0, y: 6 },
]);

/** A bothy: one bed, the drovers' boxes and books, and a desk to write the tally at. */
export const BOTHY_ROOM = house('cottage', [
  { kind: 'bed', x: 0, y: 2 },
  { kind: 'wooden-box', x: 5, y: 2 },
  { kind: 'wooden-box', x: 6, y: 2 },
  { kind: 'books', x: 7, y: 2 },
  { kind: 'drawers', x: 11, y: 2 },
  { kind: 'desk', x: 8, y: 5 },
]);

/** A hide: windows the length of it, chairs at them, and the watcher's books. */
export const HIDE_ROOM = shed('cottage', [
  { kind: 'gate-window', x: 1, y: 0 },
  { kind: 'gate-window', x: 5, y: 0 },
  { kind: 'gate-chair', x: 2, y: 2 },
  { kind: 'gate-chair', x: 6, y: 2 },
  { kind: 'books', x: 8, y: 2 },
  { kind: 'wooden-box', x: 0, y: 5 },
]);

/** A store: crates stacked to the roof along the back, and a box by the door. */
export const STORE_ROOM = shed('warehouse', [
  { kind: 'big-crate', x: 0, y: 2 },
  { kind: 'big-crate', x: 2, y: 2 },
  { kind: 'boxes', x: 4, y: 2 },
  { kind: 'tall-box', x: 5, y: 2 },
  { kind: 'big-crate', x: 7, y: 2 },
  { kind: 'box', x: 0, y: 4 },
  { kind: 'tall-box', x: 8, y: 4 },
]);

/** A loft or barn: the store, as long as a house. */
export const BIG_STORE_ROOM = house('warehouse', [
  { kind: 'big-crate', x: 0, y: 2 },
  { kind: 'tall-box', x: 2, y: 2 },
  { kind: 'boxes', x: 3, y: 2 },
  { kind: 'big-crate', x: 6, y: 2 },
  { kind: 'boxes', x: 8, y: 2 },
  { kind: 'big-crate', x: 10, y: 2 },
  { kind: 'box', x: 4, y: 6 },
  { kind: 'tall-box', x: 0, y: 7 },
]);

/** A shelter: bunks either side, a sofa and the telephone. */
export const SHELTER_ROOM = shed('warehouse', [
  { kind: 'bunk', x: 0, y: 2 },
  { kind: 'sofa', x: 3, y: 2 },
  { kind: 'telephone', x: 5, y: 0 },
  { kind: 'bunk', x: 7, y: 2 },
]);

/** A taproom: the bar across the room, the landlord behind it, tables in front. */
export const TAPROOM_ROOM = house('house', [
  { kind: 'tall-drawers', x: 6, y: 0 },
  { kind: 'cupboard', x: 7, y: 0 },
  { kind: 'kitchen-sink', x: 10, y: 1 },
  { kind: 'gate-long-counter', x: 3, y: 4 },
  { kind: 'dining-table', x: 1, y: 6 },
  { kind: 'dining-table', x: 7, y: 6 },
]);

/** A canteen: the kitchen along the back and two long tables. */
export const CANTEEN_ROOM = house('house', [
  { kind: 'kitchen-sink', x: 0, y: 1 },
  { kind: 'cupboard', x: 2, y: 0 },
  { kind: 'notice', x: 5, y: 0 },
  { kind: 'window', x: 8, y: 0 },
  { kind: 'tall-drawers', x: 11, y: 0 },
  { kind: 'dining-table', x: 1, y: 5 },
  { kind: 'dining-table', x: 7, y: 5 },
  { kind: 'potted-plant', x: 0, y: 7 },
]);

/** A snug: books by the fire, one table, and the plants. */
export const SNUG_ROOM = house('house', [
  { kind: 'bookshelf', x: 0, y: 0 },
  { kind: 'window', x: 3, y: 0 },
  { kind: 'notice', x: 6, y: 0 },
  { kind: 'cupboard', x: 10, y: 0 },
  { kind: 'dining-table', x: 3, y: 5 },
  { kind: 'potted-plant', x: 0, y: 7 },
  { kind: 'potted-plant', x: 11, y: 5 },
]);

/** `file` with the building of this kind at this tile opening on a room of this name. */
export function withInside(
  file: MapFile,
  prefix: string,
  kind: MapFileOutdoorBuildingKind,
  x: number,
  y: number,
  name: string,
  people: NonNullable<MapFile['people']>,
  more: InsideExtras = {},
): MapFile {
  const index = file.buildings.findIndex(
    (building: MapFileBuilding) => building.kind === kind && building.x === x && building.y === y,
  );
  const made = makeInside(file, index);
  if (!made.made) throw new Error(`${name}: ${made.reason}`);
  const area = made.area;
  const id = `${prefix}-${name.toLowerCase().replace(/[^a-z]+/g, '-')}`.slice(0, 40);
  return {
    ...made.file,
    areas: (made.file.areas ?? []).map((one) =>
      one.id === area
        ? { ...one, ...more.room, buildings: (more.room?.buildings ?? one.buildings).filter((piece) => !more.without?.includes(piece.kind)), id, name }
        : one,
    ),
    links: (made.file.links ?? []).map((link) => ({
      ...link,
      ends: link.ends.map((end) =>
        end.area === area
          ? { ...end, area: id, ...(more.room ? { x: Math.floor(more.room.width / 2), y: more.room.height - 1 } : {}) }
          : end,
      ) as unknown as typeof link.ends,
    })),
    people: [...(made.file.people ?? []), ...people.map((one) => ({ ...one, area: id }))],
    itemSpots: [...made.file.itemSpots, ...(more.itemSpots ?? []).map((one) => ({ ...one, area: id }))],
    pokemon: [...(made.file.pokemon ?? []), ...(more.pokemon ?? []).map((one) => ({ ...one, area: id }))],
    landmarks: [...(made.file.landmarks ?? []), ...(more.landmarks ?? []).map((one) => ({ ...one, area: id }))],
  };
}
