import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

const played: string[] = [];
vi.mock('../audio/AudioManager', () => ({
  audioManager: { play: (name: string) => played.push(name) },
}));

import { WorldScene } from './WorldScene';

const TILE = 16;

/** A ride standing on one tile, which answers `update` as told and remembers whether it was seen. */
function rideAt(tileX: number, tileY: number, vehicle: string, comesIn = false) {
  const seen: boolean[] = [];
  return {
    seen,
    ride: {
      rect: { x: tileX * TILE, y: tileY * TILE, width: TILE, height: TILE },
      leaving: false,
      ride: { vehicle },
      update: (_now: number, isSeen: boolean) => {
        seen.push(isSeen);
        return comesIn && isSeen;
      },
    },
  };
}

/** A 100x100-tile map with the camera's view at the given tile, 25 tiles by 16. */
function world(viewTileX: number, viewTileY: number, rides: ReturnType<typeof rideAt>[]) {
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  const x = viewTileX * TILE;
  const y = viewTileY * TILE;
  Object.assign(scene as object, {
    time: { now: 1_000 },
    boardedAtMs: null,
    collisionData: Array.from({ length: 100 }, () => new Array<boolean>(100).fill(false)),
    cameras: { main: { worldView: { x, y, right: x + 25 * TILE, bottom: y + 16 * TILE } } },
    extractionMarkers: rides.map(({ ride }) => ({ ride })),
  });
  (scene as unknown as { animateExitRides(): void }).animateExitRides();
}

describe('a ride is seen coming in', () => {
  it('only once its exit is on screen with a tile to spare, so the whole of it is watched', () => {
    const inside = rideAt(50, 50, 'bike');
    const onTheEdge = rideAt(40, 50, 'bike');
    const justOff = rideAt(39, 50, 'bike');
    world(40, 44, [inside, onTheEdge, justOff]);
    expect(inside.seen).toEqual([true]);
    expect(onTheEdge.seen).toEqual([false]);
    expect(justOff.seen).toEqual([false]);
  });

  it("right against the side of the screen where that is the map's own edge, as an exit at the edge always is", () => {
    const westEdge = rideAt(0, 90, 'bike');
    const southEdge = rideAt(10, 99, 'boat');
    world(0, 84, [westEdge, southEdge]);
    expect(westEdge.seen).toEqual([true]);
    expect(southEdge.seen).toEqual([true]);
  });

  it("rings in as it comes: the Bicycle's bell, a boat's horn, and nothing for a bird", () => {
    played.length = 0;
    world(40, 44, [rideAt(50, 50, 'bike', true), rideAt(52, 50, 'boat', true), rideAt(54, 50, 'bird', true), rideAt(56, 50, 'bike')]);
    expect(played).toEqual(['bikeBell', 'distantHorn']);
  });
});
