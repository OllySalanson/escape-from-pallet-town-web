import { isFollowerSpecies } from '../base/partner';
import { isPackId } from '../items/packs';
import { readHonours } from '../look/gymHonours';
import type { Direction, GridPosition } from '../movement/gridMovement';
import { encodeLook, HARBOUR_PATH_MAX, isPlayerId, readWireLook, type HarbourMove } from '../harbour/harbourProtocol';

/**
 * What two players in a raid room tell each other, and the one rule for
 * reading it, which is the harbour's (`harbour/harbourProtocol.ts`): **nothing
 * heard is believed beyond drawing it**.
 *
 * A message comes from the other player's browser, so it is read through
 * `readRaidMove` and `readRaidPresence`, which take only the shapes the game
 * sends - a place, a short path of whole tiles, a facing - and drop anything
 * else whole. A message never carries a name: the name over a figure is the one
 * on that player's door (`harbour_names`).
 *
 * Beyond the walk a move says how the player looks - what they wear, the pack
 * on their back, their gym honours - and who walks at their heel: the party's
 * lead (`world/raidFollower.ts`), believed only as a kind with walking art and
 * shiny only as `1`, so a friend's Pokemon follows them on this screen as it
 * does on theirs and a friend with none out walks alone.
 *
 * Where a player is, is the room's map while they raid it and `lab` while they
 * are getting ready at base: the two never share a screen, but the other
 * player is told which, so a friend still packing is not a friend who left.
 */

/** Where a player in a room is: getting ready at base, or on a map, by its id. */
export type RaidPlace = 'lab' | `map:${string}`;

/** The place a raid on this map is. */
export function mapPlace(mapId: string): RaidPlace {
  return `map:${mapId}`;
}

/** A map id as the game writes one, and as the database holds a room's. */
const MAP_ID = /^[a-z0-9-]{1,48}$/;

export function isRaidPlace(value: unknown): value is RaidPlace {
  return value === 'lab' || (typeof value === 'string' && value.startsWith('map:') && MAP_ID.test(value.slice(4)));
}

/**
 * The largest tile a figure may stand on. A shipped map's rooms are laid east
 * of its outdoors (`world/buildingInsides.ts`), so the grid is wider than any
 * map is; this is the format's largest map with every inside beside it, and
 * room to spare.
 */
const MAX_TILE = 2047;

const FACINGS: readonly Direction[] = ['up', 'down', 'left', 'right'];

function isTileNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= MAX_TILE;
}

export type RaidMove = HarbourMove<RaidPlace>;

/** What goes on the wire for a move: short keys, whole numbers. */
export function encodeRaidMove(move: RaidMove): Record<string, unknown> {
  return {
    u: move.from,
    p: move.place,
    s: move.path.slice(-HARBOUR_PATH_MAX).map((tile) => [tile.x, tile.y]),
    f: move.facing,
    // Who walks at their heel, and whether it is shiny.
    ...(move.partner ? { k: move.partner } : {}),
    ...(move.partner && move.partnerShiny ? { y: 1 } : {}),
    // What they wear, as the harbour says it (`harbour/harbourProtocol.ts`).
    ...(move.look ? { w: encodeLook(move.look) } : {}),
    // The pack on their back.
    ...(move.pack ? { b: move.pack } : {}),
    // And the gym honours they wear, as the harbour says them.
    ...(move.honours && move.honours.length > 0 ? { g: move.honours } : {}),
  };
}

/** A move heard from the other browser, or null if it is anything but one the game sends. */
export function readRaidMove(payload: unknown): RaidMove | null {
  if (typeof payload !== 'object' || payload === null) {
    return null;
  }
  const { u, p, s, f, k, y, w, b, g } = payload as Record<string, unknown>;
  if (!isPlayerId(u) || !isRaidPlace(p) || typeof f !== 'string' || !FACINGS.includes(f as Direction)) {
    return null;
  }
  if (!Array.isArray(s) || s.length === 0 || s.length > HARBOUR_PATH_MAX) {
    return null;
  }
  const path: GridPosition[] = [];
  for (const step of s) {
    if (!Array.isArray(step) || step.length !== 2 || !isTileNumber(step[0]) || !isTileNumber(step[1])) {
      return null;
    }
    path.push({ x: step[0], y: step[1] });
  }
  // A partner is believed only as a kind the game can draw walking; anything else walks alone.
  const partner = typeof k === 'string' && isFollowerSpecies(k) ? k : undefined;
  // A look is believed only as the boutique's own pieces; anything else is the classic figure.
  const look = readWireLook(w);
  // A pack is believed only as one the catalogue has; anything else is nothing on their back.
  const pack = typeof b === 'string' && isPackId(b) ? b : undefined;
  // Honours are believed only as the catalogue's own (`look/gymHonours.ts`).
  const honours = readHonours(g);
  return {
    from: u,
    place: p,
    path,
    facing: f as Direction,
    ...(partner ? { partner } : {}),
    ...(partner && y === 1 ? { partnerShiny: true } : {}),
    ...(look ? { look } : {}),
    ...(pack ? { pack } : {}),
    ...(honours.length > 0 ? { honours } : {}),
  };
}

/** What a player says about themselves on joining: only where they are. */
export function encodeRaidPresence(place: RaidPlace): Record<string, unknown> {
  return { p: place };
}

/** The place a presence says, or null if it says anything else. */
export function readRaidPresence(payload: unknown): RaidPlace | null {
  if (typeof payload !== 'object' || payload === null) {
    return null;
  }
  const { p } = payload as Record<string, unknown>;
  return isRaidPlace(p) ? p : null;
}

/** Who is on the channel and where each says they are, read off Realtime's presence state. */
export function raidMembersOf(state: Record<string, readonly unknown[]>): ReadonlyMap<string, RaidPlace> {
  const members = new Map<string, RaidPlace>();
  for (const [key, metas] of Object.entries(state)) {
    if (!isPlayerId(key)) {
      continue;
    }
    for (const meta of metas) {
      const place = readRaidPresence(meta);
      if (place) {
        members.set(key, place);
        break;
      }
    }
  }
  return members;
}
