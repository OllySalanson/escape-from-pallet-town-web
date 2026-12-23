import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

vi.mock('../audio/AudioManager', () => ({
  audioManager: new Proxy({}, { get: () => vi.fn() }),
}));

import type { GridPosition } from '../movement/gridMovement';
import type { Led, TheWay } from '../world/pidgeyKnowsTheWay';
import { RIDE_ICONS } from '../ui/icons';
import { WorldScene } from './WorldScene';

interface Driven {
  tendTheWayHome(deltaMs: number): void;
  wayHome: unknown;
}

const RIDE: GridPosition = { x: 2, y: 5 };

/** The raid as the PIDGEY is asked about it, on open ground twenty tiles across with the bike at the west end. */
function inTheValley(over: Readonly<Record<string, unknown>> = {}, plan: Readonly<Record<string, unknown>> = { pidgeyMission: true }, missionRideCalled = true) {
  const asked: { readonly led: Led; readonly way: TheWay; readonly ride: string }[] = [];
  const wayHome = { update: (_ms: number, led: Led, way: TheWay, ride: string) => asked.push({ led, way, ride }), destroy: vi.fn() };
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  Object.assign(scene as object, {
    runSession: { plan, missionRideCalled, manager: { snapshot: () => ({ caughtPokemon: [{ shiny: false, base: { id: 'pidgey' } }] }) } },
    wayHome,
    boardedAtMs: null,
    pendingHubTransition: false,
    radioBusy: () => false,
    ridePlace: () => 'outdoors',
    nearestExitCue: () => ({ label: 'Westward Road', heading: 'WEST', position: RIDE }),
    currentMap: { width: 20, height: 10, terrain: [] },
    routeCosts: () => undefined,
    routeField: () => Array.from({ length: 10 }, (_, y) => Int32Array.from({ length: 20 }, (_each, x) => Math.abs(x - RIDE.x) + Math.abs(y - RIDE.y))),
    partnerCanStand: ({ x, y }: GridPosition) => !(x === 8 && y === 5),
    currentTile: { x: 12, y: 5 },
    player: { x: 12 * 16 + 8, y: 5 * 16 - 16, displayWidth: 16, displayHeight: 32, originX: 0, originY: 0 },
    cameras: { main: { worldView: { x: 6 * 16, y: 0, right: 18 * 16, bottom: 10 * 16 } } },
    ...over,
  });
  (scene as unknown as Driven).tendTheWayHome(16);
  return { asked, wayHome, scene: scene as unknown as Driven };
}

describe('when MISSION 1 asks whether they are lost', () => {
  it('is with the PIDGEY aboard and the bike come, of the walk the compass leads along', () => {
    const { asked } = inTheValley();
    expect(asked).toHaveLength(1);
    const { led, way, ride } = asked[0];
    // Part-way between two tiles, it goes back to where they are drawn.
    expect(led).toEqual({ tile: { x: 12, y: 5 }, at: { x: 12.5, y: 5 } });
    expect(way.toRide({ x: 12, y: 5 })).toBe(10);
    expect(way.toRide({ x: 99, y: 5 })).toBe(-1);
    expect(way.along({ x: 12, y: 5 }, 3)).toEqual({ x: 9, y: 5 });
    // What it is seen to be thinking of.
    expect(ride).toBe(RIDE_ICONS.bike);
  });

  it('comes down on open ground with a tile of the screen to spare round it, and two above it for its thought', () => {
    const { way } = inTheValley().asked[0];
    expect(way.lands({ x: 7, y: 5 })).toBe(true);
    expect(way.lands({ x: 6, y: 5 })).toBe(false);
    expect(way.seen({ x: 6, y: 5 })).toBe(true);
    expect(way.seen({ x: 5, y: 5 })).toBe(false);
    expect(way.lands({ x: 7, y: 2 })).toBe(true);
    expect(way.lands({ x: 7, y: 1 })).toBe(false);
    // Somebody stood on it.
    expect(way.lands({ x: 8, y: 5 })).toBe(false);
  });

  it('is on no other raid, and not before the bike has come', () => {
    expect(inTheValley({}, { guidedMission: { itemId: 'medicine-bag', held: true } }).asked).toHaveLength(0);
    expect(inTheValley({}, { pidgeyMission: true }, false).asked).toHaveLength(0);
  });

  it('is never under a box or a screen, and the PIDGEY waits there for them', () => {
    for (const over of [{ radioBusy: () => true }, { wireless: {} }, { mapScreen: {} }, { search: {} }, { rideGlance: {} }, { pendingHubTransition: true }]) {
      const { asked, wayHome } = inTheValley(over);
      expect(asked, Object.keys(over)[0]).toHaveLength(0);
      expect(wayHome.destroy).not.toHaveBeenCalled();
    }
  });

  it('is over with them on the bike, or in under a roof', () => {
    for (const over of [{ boardedAtMs: 0 }, { ridePlace: () => 'interior' }]) {
      const { asked, wayHome, scene } = inTheValley(over);
      expect(asked).toHaveLength(0);
      expect(wayHome.destroy).toHaveBeenCalledOnce();
      expect(scene.wayHome).toBeUndefined();
    }
  });
});
