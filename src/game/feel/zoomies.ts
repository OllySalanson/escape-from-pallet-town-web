import { pathToBed } from '../base/partnerBed';
import type { PlacedPiece } from '../home/arrangement';
import type { GridPosition } from '../movement/gridMovement';

/**
 * The first time you walk into your own house, your partner cannot believe it
 * either. It tears round the rug as fast as it can go, round your legs if they are
 * in the way, and takes a flying leap onto its bed.
 *
 * It trotted to its cushion before, on the one visit that is not like the others.
 * It does this once, holds nobody up, and trots there ever after (`partnerBed.ts`);
 * nearly fainted it has not got it in it, and with less motion asked for it trots.
 *
 * Pure: `PartnerFigure` runs it and `base/zoomiesView.ts` draws what it kicks up.
 * `ZOOMIES` false is the trot every time.
 */
export const ZOOMIES: boolean = true;

/** A tile of it: more than twice as quick as the player walks one. Tried at 45, where the eye loses it, and at 80. */
export const ZOOM_TILE_MS = 60;
/** Whole times round, before the way round to its bed. */
const LAPS = 1;
/** How high the leap onto its bed goes at its top, in pixels, and how long it is in the air: `JUMP_ON_PIXELS` and `JUMP_ON_MS` are its everyday one. */
export const FLYING_LEAP_PIXELS = 20;
export const FLYING_LEAP_MS = 340;

const same = (a: GridPosition, b: GridPosition): boolean => a.x === b.x && a.y === b.y;

/** The outside tiles of the biggest rug in the room, in order round it, or none. */
function roundTheRug(pieces: readonly PlacedPiece[]): readonly GridPosition[] {
  const size = ({ cells }: PlacedPiece): number => cells.length * (cells[0]?.length ?? 0);
  const [rug] = pieces.filter(({ definition }) => definition.layer === 'floor').sort((a, b) => size(b) - size(a));
  if (!rug || rug.cells.length < 3 || rug.cells[0].length < 3) {
    return [];
  }
  const [right, bottom] = [rug.x + rug.cells[0].length - 1, rug.y + rug.cells.length - 1];
  const ring: GridPosition[] = [];
  for (let x = rug.x; x < right; x += 1) ring.push({ x, y: rug.y });
  for (let y = rug.y; y < bottom; y += 1) ring.push({ x: right, y });
  for (let x = right; x > rug.x; x -= 1) ring.push({ x, y: bottom });
  for (let y = bottom; y > rug.y; y -= 1) ring.push({ x: rug.x, y });
  return ring;
}

/**
 * Every tile of it from `from`: onto the rug the nearest way, round it, the long way
 * round to the bed's side of it, and onto the bed. Null in a room with no rug to run
 * round, or with something stood on the edge of it: it trots to bed.
 */
export function zoomiesWay(
  from: GridPosition,
  bed: GridPosition,
  pieces: readonly PlacedPiece[],
  blocked: (tile: GridPosition) => boolean,
  player: GridPosition,
): readonly GridPosition[] | null {
  const ring = roundTheRug(pieces);
  if (ring.length === 0 || ring.some(blocked)) {
    return null;
  }
  const nearest = <T>(ways: readonly T[], length: (way: T) => number): T | undefined => [...ways].sort((a, b) => length(a) - length(b))[0];
  const free = ring.map((tile, at) => ({ tile, at })).filter(({ tile }) => !same(tile, player));
  const on = nearest(
    free.flatMap(({ tile, at }) => {
      const way = pathToBed(from, tile, blocked, player);
      return way ? [{ at, way }] : [];
    }),
    ({ way }) => way.length,
  );
  const off = nearest(
    free.flatMap(({ tile, at }) => {
      const way = pathToBed(tile, bed, blocked, player);
      return way ? [{ at, way }] : [];
    }),
    ({ way }) => way.length,
  );
  if (!on || !off) {
    return null;
  }
  const { length } = ring;
  const forwards = (off.at - on.at + length) % length;
  const turn = forwards >= length - forwards ? 1 : -1;
  const tiles = LAPS * length + (turn === 1 ? forwards : length - forwards);
  const round = Array.from({ length: tiles }, (_, step) => ring[(((on.at + turn * (step + 1)) % length) + length) % length]);
  return [...on.way, ...round, ...off.way];
}

/** How far ahead it sees somebody in its way: further than it goes in the longest frame there is. */
const SEES_TILES = 4;

/**
 * The rest of its way from `here`, round whoever has just stepped into it: back onto
 * it at the first tile past them. Null while nobody is in it, or there is no way round.
 */
export function roundTheirLegs(
  here: GridPosition,
  rest: readonly GridPosition[],
  legs: readonly GridPosition[],
  blocked: (tile: GridPosition) => boolean,
): readonly GridPosition[] | null {
  const inTheWay = (tile: GridPosition): boolean => legs.some((each) => same(each, tile));
  if (!rest.slice(0, SEES_TILES).some(inTheWay)) {
    return null;
  }
  const last = rest.length - 1;
  const past = rest.findIndex((tile, at) => at > rest.findIndex(inTheWay) && !inTheWay(tile) && (at === last || !blocked(tile)));
  if (past < 0) {
    return null;
  }
  const round = pathToBed(here, rest[past], (tile) => blocked(tile) || inTheWay(tile), legs[0]);
  return round && [...round, ...rest.slice(past + 1)];
}
