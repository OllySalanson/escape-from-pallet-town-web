import { describe, expect, it, vi } from 'vitest';
import { RunManager } from '../run';
import { Pokemon, BULBASAUR } from '../pokemon';
import { WorldScene } from './WorldScene';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

interface Driven {
  raidWay(): {
    readonly cue?: string;
    readonly errand?: string;
    readonly mark: { readonly tile: { x: number; y: number }; readonly out: boolean } | null;
  };
  collectedLootIds: Set<string>;
}

/** A corridor thirty steps long, the player at its tenth tile. */
const CORRIDOR = [Array.from({ length: 30 }, () => false)];
const HERE = { x: 10, y: 0 };
/** BILL's OLD AMBER, four steps east along it. */
const AMBER = { id: 'errand-old-amber', itemId: 'old-amber', quantity: 1, position: { x: 14, y: 0 } };
/** The nearest way out, the other way. */
const EXIT = { label: 'Deer Gap', heading: 'WEST', position: { x: 0, y: 0 } };

/** The pack's hunter after the player, `steps` walking steps off (`WorldScene.hunterStepsAway` adds the step onto them). */
const after = (steps: number) => ({ gap: steps - 1, position: { x: 10 + steps, y: 0 } });

/**
 * The real scene's `raidWay` on a raid out for BILL's OLD AMBER, with the
 * hunter `hunter` steps off or nobody after the player, and its ride held
 * till the amber is got or not.
 */
function outForTheAmber(hunter: { steps: number } | null, held = false): Driven & { hunter: { gap: number } | null } {
  const manager = new RunManager();
  manager.startRun({ party: [new Pokemon(BULBASAUR, 5)], items: [] }, { mapId: 'greystone-vale', durationMs: 300_000 });
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  const driven = scene as unknown as Driven & { hunter: { gap: number } | null };
  Object.assign(scene as object, {
    currentMap: { id: 'greystone-vale', width: 30 },
    collisionData: CORRIDOR,
    currentTile: HERE,
    facing: 'right',
    wayFields: new Map(),
    routeFields: new Map(),
    collectedLootIds: new Set(),
    activatedPoiIds: new Set(),
    bag: { revision: 0 },
    runSession: {
      manager,
      plan: { guidedMission: { errandId: 'old-amber', itemId: 'old-amber', bank: 'bills', ...(held ? { held: true } : {}) } },
    },
    hunter: hunter ? after(hunter.steps) : null,
    hunterPackHere: () => ({ lead: () => driven.hunter ?? undefined }),
    nearestExitCue: () => EXIT,
    contractTarget: () => undefined,
    gymDoorNear: () => undefined,
    leaderHere: () => undefined,
    firstCatchFigure: () => undefined,
    carryingTheMissionThing: () => false,
    lootForCurrentMap: () => [AMBER],
    wayMarkTo: (tile: { x: number; y: number }, out: boolean) => ({ tile, out }),
    headingTo: () => 'EAST',
  });
  return driven;
}

describe('the compass on a guided mission with a hunter after the player (WorldScene.guidedThingWhileHunted)', () => {
  it('points at the thing while nobody is after the player', () => {
    const way = outForTheAmber(null).raidWay();
    expect(way.errand).toBe('favour:old-amber');
    expect(way.mark).toEqual({ tile: AMBER.position, out: false });
  });

  it('keeps to the thing while it is nearer than the hunter', () => {
    // Four steps short of the amber with the hunter 69 off, the compass turned
    // for home and the raid came back with nothing (the missions phone test, 10 Dec 2026).
    const way = outForTheAmber({ steps: 69 }).raidWay();
    expect(way.cue).toBe('OLD AMBER: EAST');
    expect(way.mark).toEqual({ tile: AMBER.position, out: false });
  });

  it('is the way out once the hunter is as near as the thing, or nearer', () => {
    for (const steps of [4, 3, 1]) {
      const way = outForTheAmber({ steps }).raidWay();
      expect(way.errand).toBe('home');
      expect(way.mark).toEqual({ tile: EXIT.position, out: true });
    }
  });

  it('turns out while the player stands, as the hunter walks in', () => {
    const scene = outForTheAmber({ steps: 12 });
    expect(scene.raidWay().mark).toEqual({ tile: AMBER.position, out: false });
    scene.hunter = after(4);
    expect(scene.raidWay().mark).toEqual({ tile: EXIT.position, out: true });
  });

  it('is the way out once the thing is got', () => {
    const scene = outForTheAmber({ steps: 69 });
    scene.collectedLootIds.add(AMBER.id);
    expect(scene.raidWay().mark).toEqual({ tile: EXIT.position, out: true });
  });

  it("keeps to a held mission's thing however near the hunter, since its ride waits on it", () => {
    const way = outForTheAmber({ steps: 1 }, true).raidWay();
    expect(way.mark).toEqual({ tile: AMBER.position, out: false });
  });
});
