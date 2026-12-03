import { describe, expect, it, vi } from 'vitest';
import type { GridPosition } from '../movement/gridMovement';
import type { WirelessFaced, WirelessThing } from '../objectives/oakWireless';
import { WORLD_GATES } from '../world/gates';
import { getWorldMap } from '../worldMap';
import { WorldScene } from './WorldScene';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

const GATE = WORLD_GATES.find((gate) => gate.bossId !== undefined)!;
const MAP = getWorldMap(GATE.mapId);
const HERE: GridPosition = { x: 10, y: 10 };
const AHEAD: GridPosition = { x: 10, y: 9 };

interface Stood {
  readonly at?: GridPosition;
  readonly facing?: 'up' | 'down' | 'left' | 'right';
  readonly guards?: readonly { readonly position: GridPosition; readonly species: string; readonly guards: { readonly poiId: string } }[];
  readonly pois?: readonly { readonly id: string; readonly position: GridPosition; readonly locked?: true }[];
  readonly shimmer?: GridPosition;
  readonly shimmerMet?: boolean;
  readonly exits?: readonly { readonly label: string; readonly position: GridPosition; readonly open: boolean }[];
  readonly doors?: readonly string[];
  readonly bosses?: readonly { readonly bossId: string; readonly mapId: string; readonly position: GridPosition }[];
  readonly walls?: readonly GridPosition[];
  readonly opened?: readonly string[];
}

/** What the real scene makes of the tiles in front of a player stood like this. */
function faced(stood: Stood, things: readonly WirelessThing[] = []): WirelessFaced | undefined {
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  const same = (one: GridPosition, other: GridPosition): boolean => one.x === other.x && one.y === other.y;
  const session = {
    shimmerMet: stood.shimmerMet === true,
    plan: {
      insertion: { mapId: MAP.id },
      ...(stood.shimmer ? { shimmer: { position: stood.shimmer, speciesId: 'squirtle', level: 5 } } : {}),
      extractionPoints: (stood.exits ?? []).map((exit) => ({ mapId: MAP.id, label: exit.label, position: exit.position })),
    },
  };
  Object.assign(scene as object, {
    currentMap: MAP,
    currentTile: stood.at ?? HERE,
    facing: stood.facing ?? 'up',
    runSession: session,
    guardsHere: () => stood.guards ?? [],
    poisHere: () => stood.pois ?? [],
    openedDoorKeys: () => stood.doors ?? [],
    isExtractionOpen: (point: { readonly label: string }) => stood.exits?.find((exit) => exit.label === point.label)?.open === true,
    trainerEncounters: stood.bosses ?? [],
    activatedPoiIds: new Set(stood.opened ?? []),
    completedContracts: [],
    isBlocked: (tile: GridPosition) => (stood.walls ?? []).some((wall) => same(wall, tile)),
  });
  return (scene as unknown as { facedForOak(session: unknown, things: readonly WirelessThing[]): WirelessFaced | undefined }).facedForOak(session, things);
}

describe('what the player stands facing when they call Oak (WorldScene.facedForOak)', () => {
  it('is nothing on open ground', () => {
    expect(faced({})).toBeUndefined();
  });

  it("is this raid's glittering grass on the tile in front, until something has been through it", () => {
    expect(faced({ shimmer: AHEAD })).toEqual({ kind: 'glitter', at: AHEAD });
    expect(faced({ shimmer: AHEAD, shimmerMet: true })).toBeUndefined();
    // Two tiles off is not in front of anybody.
    expect(faced({ shimmer: { x: 10, y: 8 } })).toBeUndefined();
    // Nor is the tile behind.
    expect(faced({ shimmer: AHEAD, facing: 'down' })).toBeUndefined();
  });

  it('is a way out by the ride on it, open or shut', () => {
    const ride = faced({ exits: [{ label: 'Mill Gate', position: AHEAD, open: true }] });
    expect(ride).toMatchObject({ kind: 'ride', at: AHEAD, label: 'Mill Gate', open: true });
    expect(['bike', 'boat', 'bird', 'minecart']).toContain((ride as { vehicle: string }).vehicle);
    expect(faced({ exits: [{ label: 'Mill Gate', position: AHEAD, open: false }] })).toMatchObject({ kind: 'ride', open: false });
  });

  it("is a boss's gate while it is shut, with the trainer who keeps it when they are on this map", () => {
    const [tile] = GATE.tiles;
    const at = { x: tile.x, y: tile.y + 1 };
    const keeper = { x: tile.x + 4, y: tile.y - 6 };
    expect(faced({ at })).toEqual({ kind: 'gate', at: tile, label: GATE.label });
    expect(faced({ at, bosses: [{ bossId: GATE.bossId, mapId: MAP.id, position: keeper }] })).toEqual({ kind: 'gate', at: tile, label: GATE.label, keeper });
    // The keeper of another map's gate is nobody to point at.
    expect(faced({ at, bosses: [{ bossId: GATE.bossId, mapId: 'somewhere-else', position: keeper }] })).toEqual({ kind: 'gate', at: tile, label: GATE.label });
    // Opened, it is a way through and nothing to ask about.
    expect(faced({ at, doors: [GATE.bossId] })).toBeUndefined();
  });

  it('is a locked box until it is opened, and no other landmark', () => {
    const box = { id: 'strongbox', position: AHEAD, locked: true as const };
    expect(faced({ pois: [box] })).toEqual({ kind: 'box', at: AHEAD });
    expect(faced({ pois: [box], opened: ['strongbox'] })).toBeUndefined();
    expect(faced({ pois: [{ id: 'crate', position: AHEAD }] })).toBeUndefined();
  });

  it('is a key the set already has for that tile, before anything a key would be made for', () => {
    const things: readonly WirelessThing[] = [{ id: 'favour:oaks-parcel', name: "OAK'S PARCEL", say: '', at: AHEAD }];
    expect(faced({ pois: [{ id: 'strongbox', position: AHEAD, locked: true }] }, things)).toEqual({ kind: 'thing', id: 'favour:oaks-parcel' });
  });

  it('is a guard, or the cache it sits on, from as far as three tiles off', () => {
    const cache = { x: 10, y: 7 };
    const guard = { position: { x: 10, y: 8 }, species: 'snorlax', guards: { poiId: 'hoard' } };
    const pois = [{ id: 'hoard', position: cache }];
    expect(faced({ guards: [guard], pois })).toEqual({ kind: 'guard', at: guard.position, name: 'SNORLAX' });
    expect(faced({ at: { x: 10, y: 11 }, guards: [guard], pois })).toEqual({ kind: 'guard', at: guard.position, name: 'SNORLAX' });
    // Four tiles off it is not yet in front.
    expect(faced({ at: { x: 10, y: 12 }, guards: [guard], pois })).toBeUndefined();
    // The cache alone, seen past the guard's shoulder from the side.
    expect(faced({ at: { x: 12, y: 7 }, facing: 'left', guards: [guard], pois })).toEqual({ kind: 'guard', at: cache, name: 'SNORLAX' });
    // A beaten guard is not on the list, and its cache is a cache.
    expect(faced({ pois })).toBeUndefined();
  });

  it('does not see a guard through a wall', () => {
    const guard = { position: { x: 10, y: 7 }, species: 'snorlax', guards: { poiId: 'hoard' } };
    expect(faced({ guards: [guard], walls: [AHEAD] })).toBeUndefined();
  });
});
