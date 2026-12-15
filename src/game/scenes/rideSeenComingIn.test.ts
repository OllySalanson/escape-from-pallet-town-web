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
function world(viewTileX: number, viewTileY: number, rides: ReturnType<typeof rideAt>[], scene: Record<string, unknown> = {}) {
  const world = Object.create(WorldScene.prototype) as WorldScene;
  const x = viewTileX * TILE;
  const y = viewTileY * TILE;
  Object.assign(world as object, {
    time: { now: 1_000 },
    boardedAtMs: null,
    collisionData: Array.from({ length: 100 }, () => new Array<boolean>(100).fill(false)),
    cameras: { main: { worldView: { x, y, right: x + 25 * TILE, bottom: y + 16 * TILE } } },
    extractionMarkers: rides.map(({ ride }) => ({ point: { position: { x: ride.rect.x / TILE, y: ride.rect.y / TILE } }, ride })),
    ...scene,
  });
  (world as unknown as { animateExitRides(): void }).animateExitRides();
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

  it("waits for Oak to name it, the find read first, and comes in under his line", () => {
    // Called with the find, in view at the screen's edge, it rode in under
    // "You found the MEDICINE BAG!" - before anybody said what it was for
    // (usability retest, 15 Dec 2026).
    const called = rideAt(50, 50, 'bike');
    const other = rideAt(52, 50, 'bike');
    const due = { rideGlanceDue: { line: "OAK: The bike's coming to WESTWARD ROAD!", exit: { x: 50, y: 50 } } };
    world(40, 44, [called, other], { ...due, dialogBox: { visible: true } });
    expect(called.seen).toEqual([false]);
    expect(other.seen).toEqual([true]);
    // With no box up, nothing is being read, and it is not held for a line that may never come.
    const unheld = rideAt(50, 50, 'bike');
    world(40, 44, [unheld], { ...due, dialogBox: { visible: false } });
    expect(unheld.seen).toEqual([true]);
  });

  it("waits while the view glides out to it, and comes in once the view is there", () => {
    const called = rideAt(50, 50, 'bike');
    const glance = (elapsedMs: number) => ({ rideGlance: { elapsedMs, from: { x: 0, y: 0 }, to: { x: 808, y: 808 }, travelMs: 800, exit: { x: 50, y: 50 } } });
    world(40, 44, [called], glance(400));
    world(40, 44, [called], glance(900));
    expect(called.seen).toEqual([false, true]);
  });

  it("rings in as it comes: the Bicycle's bell, a boat's horn, and nothing for a bird", () => {
    played.length = 0;
    world(40, 44, [rideAt(50, 50, 'bike', true), rideAt(52, 50, 'boat', true), rideAt(54, 50, 'bird', true), rideAt(56, 50, 'bike')]);
    expect(played).toEqual(['bikeBell', 'distantHorn']);
  });
});
