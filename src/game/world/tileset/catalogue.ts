import type { Material } from './materials';

/**
 * A tile's job inside its material.
 *
 * Bare seams are what separate a stamped map from a drawn one, and a bare seam
 * is what you get when edges are placed by hand. Naming the job instead lets
 * one rule pick the tile from a neighbourhood, so a brush cannot draw a seam
 * even if the author is careless.
 */
export type TileRole =
  /** Surrounded by its own kind. */
  | 'fill'
  /** One side is something else: the edge faces that way. */
  | 'edge-n'
  | 'edge-s'
  | 'edge-e'
  | 'edge-w'
  /** Two adjacent sides are something else: an outside corner. */
  | 'corner-nw'
  | 'corner-ne'
  | 'corner-sw'
  | 'corner-se'
  /** Every side matches but a diagonal does not: the material turns a notch. */
  | 'inner-nw'
  | 'inner-ne'
  | 'inner-sw'
  | 'inner-se'
  /** Two opposite sides are something else: a one-tile run. */
  | 'run-h'
  | 'run-v'
  /** The end of a one-tile run, and a tile entirely on its own. */
  | 'cap-n'
  | 'cap-s'
  | 'cap-e'
  | 'cap-w'
  | 'single';

export const TILE_ROLES: readonly TileRole[] = [
  'fill',
  'edge-n',
  'edge-s',
  'edge-e',
  'edge-w',
  'corner-nw',
  'corner-ne',
  'corner-sw',
  'corner-se',
  'inner-nw',
  'inner-ne',
  'inner-sw',
  'inner-se',
  'run-h',
  'run-v',
  'cap-n',
  'cap-s',
  'cap-e',
  'cap-w',
  'single',
];

/**
 * A material's tiles. `fill` is the only required role: everything else is what
 * the art happens to provide, and `resolveTile` falls back along a named chain
 * rather than drawing a hole when a sheet is missing a corner.
 */
export interface MaterialTiles {
  /** Extra fill tiles. Variation is chosen by position, never at random, so a
   *  map builds byte-identically every time. Used sparingly on purpose: even
   *  spacing and random scatter both read as generated. */
  readonly fillVariants?: readonly number[];
  /** How often a variant is used, as one tile in N. Higher is calmer. */
  readonly variantRarity?: number;
  readonly roles: Partial<Record<TileRole, number>>;
  /** Drawn on the overlay layer over whatever ground is beneath it. */
  readonly overlay?: boolean;
  /**
   * Other materials this one runs into without drawing an edge. A sheet's
   * shallows are drawn with a bank round them, and a bank is right against
   * land and wrong against the deep water the shallows are part of: a ford
   * across a river came out as a pool of its own with a lip down both sides,
   * and the river either side of it as two more.
   */
  readonly joins?: readonly Material[];
  /** Multiplied into the tile when drawn, the way Phaser tints. */
  readonly tint?: number;
  /**
   * A fill laid as a repeating weave rather than one tile with accents: row
   * `y % rows`, column `x % columns`. FireRed's grass is four tiles laid two
   * by two - the plain green and three with blades drawn in - and a lawn of
   * one of them is the flat mat the earlier maps were. Overrides `fill` and
   * `fillVariants` for the fill role only; edges are still roles.
   */
  readonly weave?: readonly (readonly number[])[];
  /**
   * The ground an overlay material always stands on, whatever is beside it. A
   * FireRed wood has grass under every tree, and its edge cells carry that grass
   * in them: stood on the sand of the road beside it, a tree would be a tree in
   * a sandpit.
   */
  readonly floor?: Material;
  /**
   * An overlay with open corners in its art stands on the ground around it, the
   * sea included, where one with no `floor` takes the commonest dry ground. A
   * rock mound's rounded corners are open: stood on grass whatever was beside
   * it, a cliff on Frostreef's ice or out in the sea had green squares at its
   * corners (the vale screen hunt, 2 Dec 2026).
   */
  readonly floorAround?: boolean;
  /**
   * A wood of FireRed's conifers: see `LatticeTiles`. Drawn by the lattice
   * rule in `lattice.ts` rather than by an edge role.
   */
  readonly lattice?: LatticeTiles;
  /**
   * A post-and-rail fence whose vertical runs are drawn on one side of the
   * tile or the other: FireRed draws a fence's west side with its posts on the
   * west half and its east side on the east half, so a pen is fenced round its
   * outside. A vertical run takes the side of the corner it runs into.
   */
  readonly railSides?: {
    /** A vertical run whose corner opens east - the west side of a pen. */
    readonly west: number;
    /** A vertical run whose corner opens west - the east side of a pen. */
    readonly east: number;
  };
  /**
   * A mound of rock as FireRed draws Diglett's Cave: a rim two tiles deep, a
   * face two tiles deep at the foot, sides two wide. `cells` is the source
   * mound, eight wide and six deep, and every tile of the material takes the
   * cell its distance from each edge picks - so any rectangle four wide and
   * five deep is a mound. The art has no inside corner, so a range of any other
   * shape is drawn as a heap of rectangles, each a whole mound and the nearer in
   * front (`moundHeap` in `tiles.ts`).
   */
  readonly mound?: readonly (readonly number[])[];
  /**
   * Whether the edge of the map is something this material stops against, as
   * a neighbour that is not it would be. Off the map is ordinarily more of the
   * same for ground, so a wood run to the edge carries on out of sight; a
   * FireRed room's floor is shaded down its west side, which is the room's own
   * edge, and only reads as a room if that edge is drawn. An overlay's edge
   * roles ordinarily stop at the map's edge - a hedge along it grows its rim -
   * and `false` carries one on instead: a cave's rock, whose back wall is the
   * room's top row and is no rim.
   */
  readonly edgesAtMapEdge?: boolean;
  /**
   * A material a sheet draws by a rule of its own, read off what is round it
   * rather than off whether its neighbours match: FireRed's Rocket Hideout
   * draws the white rule of a room's border on the dark beside it, which side
   * depending on where the room is. `at` names the material that far from the
   * tile, undefined off the map; an undefined answer falls back to the roles.
   */
  readonly pick?: (at: (dx: number, dy: number) => Material | undefined) => number | undefined;
}

/**
 * FireRed's route conifer, as the fourteen cells a wood of them is made of.
 *
 * A tree is two tiles wide and three tall - a tip, a body and a base - and a
 * wood stacks them on a two-row period, so the base of one tree is the row the
 * next one's tip is drawn in. The *body* and *base* rows are the material; the
 * tip hangs over the ground above the wood, which FireRed lets you walk on, so
 * it is drawn over the figures and never shuts a tile. Every pair is
 * `[west half, east half]`. `edge` is the cell with open ground beside it and the
 * plain one has a tree beside it, whose shadow runs into this one's.
 */
export interface LatticeTiles {
  readonly tip: readonly [number, number];
  readonly body: readonly [number, number];
  readonly bodyEdge: readonly [number, number];
  /** A base with the next tree's tip drawn into it. */
  readonly overlap: readonly [number, number];
  readonly overlapEdge: readonly [number, number];
  /** A base with open ground below it. */
  readonly base: readonly [number, number];
  readonly baseEdge: readonly [number, number];
  /** A tile of the material that no whole tree covers: a bush, rather than half a tree. */
  readonly stray: number;
  /**
   * What grows where a tree is missing from the middle of a wood: a bush, a bed
   * of flowers (`woodGlades` in `lattice.ts`). Without it a wood has no glades.
   */
  readonly glade?: readonly number[];
}

export interface PropCell {
  /** -1 leaves the ground showing through. */
  readonly tile: number;
  readonly solid: boolean;
  /** Drawn over figures, so the player passes behind it. */
  readonly canopy?: boolean;
  /**
   * A canopy cell that is *walked under*: the span of an arch, the wall walk
   * of a gatehouse - something built to be gone through, where passing out of
   * sight for a step is the point. Every other canopy cell is a **crown**, and
   * a crown may never hang over ground somebody walks: one tile under a tree is
   * enough to stand in unseen, and a playtest found the player at Route 1's
   * steading with nothing showing but the chevron. `MapLayers.crowned` is where
   * the build says which tiles a crown hangs over, and `crowns.test.ts` holds
   * every map to it.
   */
  readonly walkedUnder?: boolean;
  /**
   * Drawn left for right. A sheet draws the two ends of a symmetrical thing
   * once and expects the other to be mirrored, and now and then it draws
   * something else entirely over the second one - the FireRed shop front has a
   * cat standing in its right-hand pier. A cell that says so is drawn with
   * another cell's art the right way round rather than approximated with a
   * neighbour that is nearly the same.
   */
  readonly flipX?: boolean;
}

/**
 * Something that stands on the ground and is bigger than one tile: a tree, a
 * signpost, a market stall, a bridge. Props carry their own footprint, so the
 * map says `plant(x, y, 'oak')` and collision follows the art.
 */
export interface PropDefinition {
  readonly width: number;
  readonly height: number;
  /** Row-major, `width * height` cells. */
  readonly cells: readonly PropCell[];
  /** What a caption would call it. Kept beside the art so signage cannot drift. */
  readonly label: string;
  /**
   * Art that rises above the footprint, into the row over its top: the top of
   * a FireRed broadleaf's crown is drawn over the grass of the tile above its
   * 3x3 block, and a tree cut to the block stands with its crown sliced off in
   * a straight line. It decides nothing - it is not collision, not a crown a
   * figure can stand hidden under, and it is clipped at the map's edge - it is
   * only drawn, over the figures and over every crown, because the thing it
   * belongs to is in front of whatever is in the row above it.
   */
  readonly brim?: PropBrim;
}

/** The row of art a prop draws above its own footprint (`PropDefinition.brim`). */
export interface PropBrim {
  /** One per column of the prop; -1 draws nothing in that column. */
  readonly tiles: readonly number[];
  /**
   * How many pixels of the brim's tiles are drawn, up from their bottom edge.
   * A caption only has to keep clear of what is actually drawn there.
   */
  readonly depth: number;
}

/**
 * The eight ways a tile of ground can touch water, drawn on the land side.
 *
 * A shoreline is the one edge a map must never be asked to place by hand: it
 * changes every time a bank is nudged, and a missed piece is a bare seam.
 * `buildMapLayers` derives all of it from the collision the map already has.
 */
export interface ShoreTiles {
  /** Land with water to the south, and so on round the compass. */
  readonly waterSouth: number;
  readonly waterNorth: number;
  readonly waterEast: number;
  readonly waterWest: number;
  /** Land with water on two sides: the bank turns a corner here. */
  readonly waterNorthWest: number;
  readonly waterNorthEast: number;
  readonly waterSouthWest: number;
  readonly waterSouthEast: number;
  /** Land touching water only at a diagonal: the outside of the bank's corner. */
  readonly diagonalSouthEast: number;
  readonly diagonalSouthWest: number;
  readonly diagonalNorthEast: number;
  readonly diagonalNorthWest: number;
}

export interface ShoreRule {
  /** The material the rim is drawn against. */
  readonly material: Material;
  /** Ground the rim may be drawn over. Paving meets water at a kerb, not a beach. */
  readonly onlyOver: readonly Material[];
  readonly tiles: ShoreTiles;
}

/**
 * One image a catalogue draws from.
 *
 * A catalogue may draw from more than one, because the answer to "which sheet"
 * is different for the ground and for the things standing on it. The ground has
 * to be one palette or it reads as two games stitched together - the shipped
 * `tileset.png` is GBA Pokemon art at hue 152 and the CC0 Zelda-like sheet is
 * hue 123, which is a different colour of green rather than a different shade.
 * Objects travel between them perfectly well, which is not a guess: the sprite
 * every figure in the game is drawn from comes from the second sheet and has
 * been standing on the first sheet's grass since the first commit.
 */
export interface TileSource {
  /** The Phaser texture key this sheet is loaded under. */
  readonly textureKey: string;
  /** Path under `public/`, so the loader and the tools agree on one string. */
  readonly imagePath: string;
  readonly columns: number;
  readonly rows: number;
  /**
   * Where this sheet's tiles begin in the catalogue's own numbering. Phaser
   * calls it a firstgid: one tilemap, several images, one index space.
   */
  readonly firstIndex: number;
}

/**
 * The Rocket Hideout's spinner floor drawn as `tiles` on a sheet that has no
 * art for it. Only a room dressed as the hideout lays it (`insideTileset.ts`);
 * anywhere else this is a stray tile's fallback, and it still spins, because
 * what a tile does is its material, never its art.
 */
export function spinnerFallback(
  tiles: MaterialTiles,
): Record<'spin-up' | 'spin-down' | 'spin-left' | 'spin-right' | 'spin-stop', MaterialTiles> {
  return { 'spin-up': tiles, 'spin-down': tiles, 'spin-left': tiles, 'spin-right': tiles, 'spin-stop': tiles };
}

/** Numbers tiles from a sheet into a catalogue's shared index space. */
export function tileReader(source: Omit<TileSource, 'firstIndex'>, firstIndex: number) {
  const at = (column: number, row: number): number =>
    firstIndex + row * source.columns + column;
  return { source: { ...source, firstIndex }, at };
}

/**
 * The same landmark with one cell drawn from another, mirrored.
 *
 * Used where a sheet's own art is wrong rather than missing: see `flipX`.
 */
export function withMirroredCell(
  prop: PropDefinition,
  at: readonly [number, number],
  from: readonly [number, number],
): PropDefinition {
  const source = prop.cells[from[1] * prop.width + from[0]];
  const index = at[1] * prop.width + at[0];
  const target = prop.cells[index];
  if (source === undefined || target === undefined) {
    throw new Error(`mirrored cell is outside '${prop.label}'`);
  }
  return {
    ...prop,
    cells: prop.cells.map((cell, ordinal) =>
      ordinal === index ? { ...target, tile: source.tile, flipX: true } : cell,
    ),
  };
}

/**
 * The same landmark with named cells opened up to be stood on.
 *
 * A door is the one part of a building that is ground: the player walks into
 * the doorway exactly as they do in the games this is dressed as, and the
 * figure is drawn over the dark of the opening. A prop is the last word on its
 * own tiles (`buildMapLayers`), so this is all it takes.
 */
export function withDoorway(
  prop: PropDefinition,
  cells: readonly (readonly [number, number])[],
): PropDefinition {
  const opened = new Set(cells.map(([x, y]) => y * prop.width + x));
  for (const index of opened) {
    if (prop.cells[index] === undefined) {
      throw new Error(`doorway is outside '${prop.label}'`);
    }
  }
  return {
    ...prop,
    cells: prop.cells.map((cell, ordinal) =>
      opened.has(ordinal) ? { ...cell, solid: false } : cell,
    ),
  };
}

export interface TilesetCatalogue<PropName extends string = string> {
  readonly sources: readonly TileSource[];
  readonly materials: Readonly<Record<Material, MaterialTiles>>;
  readonly props: Readonly<Record<PropName, PropDefinition>>;
  /** Omitted by a sheet with no shoreline art; the bank is then a plain edge. */
  readonly shore?: ShoreRule;
}

/**
 * Which tile draws this material in this role.
 *
 * The fallback chain is deliberate and ordered by how little it lies: a missing
 * corner is drawn as the edge it is most like, a missing edge as fill. A sheet
 * that has no corner art therefore renders as a blunt-cornered mass rather than
 * as a hole, and the map still reads.
 */
const FALLBACKS: Readonly<Record<TileRole, readonly TileRole[]>> = {
  fill: [],
  'edge-n': ['fill'],
  'edge-s': ['fill'],
  'edge-e': ['fill'],
  'edge-w': ['fill'],
  'corner-nw': ['edge-n', 'edge-w', 'fill'],
  'corner-ne': ['edge-n', 'edge-e', 'fill'],
  'corner-sw': ['edge-s', 'edge-w', 'fill'],
  'corner-se': ['edge-s', 'edge-e', 'fill'],
  'inner-nw': ['fill'],
  'inner-ne': ['fill'],
  'inner-sw': ['fill'],
  'inner-se': ['fill'],
  'run-h': ['edge-n', 'fill'],
  'run-v': ['edge-w', 'fill'],
  'cap-n': ['run-v', 'edge-n', 'fill'],
  'cap-s': ['run-v', 'edge-s', 'fill'],
  'cap-e': ['run-h', 'edge-e', 'fill'],
  'cap-w': ['run-h', 'edge-w', 'fill'],
  single: ['cap-n', 'run-v', 'fill'],
};

export function resolveTile(tiles: MaterialTiles, role: TileRole): number {
  const direct = tiles.roles[role];
  if (direct !== undefined) {
    return direct;
  }
  for (const fallback of FALLBACKS[role]) {
    const tile = tiles.roles[fallback];
    if (tile !== undefined) {
      return tile;
    }
  }
  return tiles.roles.fill ?? -1;
}

/**
 * A fill tile that is sometimes a variant.
 *
 * Variation is a function of position so a map is byte-identical on every
 * build, and it is sparse: a sheet's fourteen grass tiles used evenly read as
 * noise, which is its own kind of generated.
 */
export function fillTile(tiles: MaterialTiles, x: number, y: number): number {
  const weave = tiles.weave;
  if (weave && weave.length > 0) {
    const row = weave[y % weave.length];
    return row[x % row.length];
  }
  const base = resolveTile(tiles, 'fill');
  const variants = tiles.fillVariants;
  if (!variants || variants.length === 0) {
    return base;
  }
  const rarity = tiles.variantRarity ?? 7;
  const hash = positionHash(x, y);
  if (hash % rarity !== 0) {
    return base;
  }
  return variants[(hash >>> 11) % variants.length];
}

/**
 * A well-mixed hash of a tile position.
 *
 * The obvious version - multiply by two odd numbers and xor - leaves the low
 * bits correlated with the inputs, and the low bits are exactly what a `% n`
 * reads, so "one tile in six" came out as one in three and in a visible
 * diagonal. Two shift-xor-multiply rounds avalanche it properly.
 */
function positionHash(x: number, y: number): number {
  let hash = (Math.imul(x, 0x27d4_eb2d) + Math.imul(y, 0x1656_67b1)) | 0;
  hash ^= hash >>> 15;
  hash = Math.imul(hash, 0x2545_f491);
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0x85eb_ca6b);
  hash ^= hash >>> 16;
  return hash >>> 0;
}
