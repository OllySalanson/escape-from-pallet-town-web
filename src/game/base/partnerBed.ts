import { pieceTiles, type PlacedPiece } from '../home/arrangement';
import { DIRECTION_DELTAS, type Direction, type GridPosition } from '../movement/gridMovement';

/**
 * The partner's own spot at home: the BALL CUSHION the POLICEMAN finds on the
 * step as THE BOLTHOLE's key turns, which the house stands out on the front
 * room's floor (`standWhatCameHome`). Whenever the player is in a room of the
 * house with it on the floor, the partner trots ahead to it, turns round on it
 * and settles with its happy bubble, and rests there while the player moves
 * about; on the door mat or by the stairs it gets up and trots back to their
 * heel, to go out with them.
 * No words: the house is the partner's home too, and the gift is its bed (the
 * captain's pick for the first free minutes, 7 Dec 2026: the first step into
 * the house was silent, the partner at heel and nothing in the room moving).
 *
 * Pure: the scene asks, this answers, and `PartnerFigure` draws.
 */

/** The cushion that is the partner's bed. Any other cushion is only a cushion. */
export const PARTNER_BED_ID = 'ball-cushion';

/** How long the partner takes over each tile of its trot home: a little quicker than the player's walk. */
export const TROT_STEP_MS = 120;

/**
 * The last step of its trot, up onto the cushion, is a jump (the captain's
 * homecoming, 10 Dec 2026: "your Pokemon can jump on its little bed"): twice
 * as long as a trot step, up in an arc as it goes.
 */
export const JUMP_ON_MS = TROT_STEP_MS * 2;

/** How high the jump onto the cushion goes at its top, in pixels: twice a hop's. */
export const JUMP_ON_PIXELS = 6;

/** How far up the jump onto the cushion is, `progress` (0 to 1) through it, in whole pixels, `high` at its top. */
export function jumpOnLift(progress: number, high = JUMP_ON_PIXELS): number {
  return Math.round(high * Math.sin(Math.PI * Math.min(1, Math.max(0, progress))));
}

/** Once round on the cushion, a facing at a time, ending looking out into the room. */
export const SETTLE_TURNS: readonly Direction[] = ['left', 'up', 'right', 'down'];

/** How long it faces each way while it turns round. */
export const SETTLE_TURN_MS = 80;

/** The whole turn round, after which it settles. */
export const SETTLE_MS = SETTLE_TURNS.length * SETTLE_TURN_MS;

/**
 * The tile of the partner's bed among the pieces standing in a room: a BALL
 * CUSHION on the floor, or on a mat or a rug. One stood on a table top or a
 * desk is not for lying on, and a room without one has no bed.
 */
export function partnerBed(pieces: readonly PlacedPiece[]): GridPosition | null {
  for (const piece of pieces) {
    if (piece.definition.id !== PARTNER_BED_ID) {
      continue;
    }
    const tile = { x: piece.x, y: piece.y };
    const onTop = pieces.some(
      (other) =>
        other !== piece &&
        other.definition.layer !== 'floor' &&
        pieceTiles(other).some((each) => each.x === tile.x && each.y === tile.y),
    );
    if (!onTop) {
      return tile;
    }
  }
  return null;
}

/**
 * The way the partner trots from where it stands to its bed: every tile it
 * steps onto, the bed last, or null when there is no way. It walks only where
 * anybody could, round the furniture, and never through the player; the bed
 * itself is a cushion nobody else may stand on, and it is the one solid tile
 * the partner steps onto.
 */
export function pathToBed(
  from: GridPosition,
  bed: GridPosition,
  blocked: (tile: GridPosition) => boolean,
  player: GridPosition,
): readonly GridPosition[] | null {
  const isBed = (tile: GridPosition): boolean => tile.x === bed.x && tile.y === bed.y;
  return trotPath(from, isBed, (tile) => !isBed(tile) && blocked(tile), player);
}

/**
 * The way the partner trots back to the player's heel from its bed: the
 * nearest free tile beside them, round the furniture and never through them.
 * None to go when it is beside them already; null when there is no way.
 */
export function pathToHeel(
  from: GridPosition,
  blocked: (tile: GridPosition) => boolean,
  player: GridPosition,
): readonly GridPosition[] | null {
  const beside = (tile: GridPosition): boolean => Math.abs(tile.x - player.x) + Math.abs(tile.y - player.y) === 1;
  return trotPath(from, beside, blocked, player);
}

/** Every tile from `from` to the nearest tile `arrived` takes, by open floor and never through the player. */
function trotPath(
  from: GridPosition,
  arrived: (tile: GridPosition) => boolean,
  blocked: (tile: GridPosition) => boolean,
  player: GridPosition,
): readonly GridPosition[] | null {
  const key = (tile: GridPosition): string => `${tile.x},${tile.y}`;
  if (arrived(from)) {
    return [];
  }
  const cameFrom = new Map<string, GridPosition | null>([[key(from), null]]);
  const queue: GridPosition[] = [from];
  // Plenty for any room of the house; a bed further than this is no bed.
  for (let head = 0; head < queue.length && head < 4_096; head += 1) {
    const here = queue[head];
    for (const direction of ['up', 'down', 'left', 'right'] as const) {
      const next = { x: here.x + DIRECTION_DELTAS[direction].x, y: here.y + DIRECTION_DELTAS[direction].y };
      if (cameFrom.has(key(next)) || blocked(next) || (next.x === player.x && next.y === player.y)) {
        continue;
      }
      cameFrom.set(key(next), here);
      if (arrived(next)) {
        const path: GridPosition[] = [];
        for (let at: GridPosition | null = next; at && !(at.x === from.x && at.y === from.y); at = cameFrom.get(key(at)) ?? null) {
          path.unshift(at);
        }
        return path;
      }
      queue.push(next);
    }
  }
  return null;
}

/**
 * Whether the player is at a way out of the room - on its door mat, or on or
 * beside its stairs - where the partner gets up off its bed and comes to
 * their heel, to go out with them.
 */
export function byTheWayOut(
  player: GridPosition,
  room: { readonly mat: GridPosition | null; readonly stairs: readonly { readonly tile: GridPosition }[] },
): boolean {
  if (room.mat && room.mat.x === player.x && room.mat.y === player.y) {
    return true;
  }
  return room.stairs.some((stair) => Math.abs(stair.tile.x - player.x) + Math.abs(stair.tile.y - player.y) <= 1);
}

/**
 * How many pixels up the partner stands on its cushion: its feet on the
 * cushion's middle, so its rim shows under them and it is sitting on its bed,
 * not standing in front of a grey square. Stood at the cushion's foot it
 * covered the whole cushion but its edges (the first take of the clip in
 * `docs/screens/partner-bed/`).
 */
export const CUSHION_LIFT = 3;

/**
 * The lift at `at`, a place in tiles that is part of the way between two
 * mid-step: whole on the cushion, none a tile off it, and stepped up and down
 * in whole pixels between, so it climbs on and off rather than jumping.
 */
export function cushionLift(at: { readonly x: number; readonly y: number }, cushion: GridPosition | null): number {
  if (!cushion) {
    return 0;
  }
  const away = Math.abs(at.x - cushion.x) + Math.abs(at.y - cushion.y);
  return Math.round(CUSHION_LIFT * Math.max(0, 1 - away));
}

/** Which way it faces `elapsedMs` into turning round on its bed, or null once it has settled. */
export function settleFacing(elapsedMs: number): Direction | null {
  const index = Math.floor(elapsedMs / SETTLE_TURN_MS);
  return SETTLE_TURNS[index] ?? null;
}
