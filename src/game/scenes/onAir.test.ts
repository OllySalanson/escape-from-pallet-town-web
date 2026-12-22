import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

const played: string[] = [];
vi.mock('../audio/AudioManager', () => ({
  audioManager: new Proxy({}, { get: (_target, key) => (key === 'play' ? (name: string) => played.push(name) : vi.fn()) }),
}));

import { WorldScene } from './WorldScene';
import type { ActiveRunSession } from '../run/RunSession';
import { Bag } from '../items/Bag';
import type { WorldLoot } from '../world/loot';
import { STANDS_CRY_MS, standsChip } from '../world/onAir';

/** The raid's scene with nothing but a clock and a session: the stands are all that is asked of it. */
function raid(onAir = false) {
  played.length = 0;
  const session = { onAir } as unknown as ActiveRunSession;
  const scene = Object.create(WorldScene.prototype) as Record<string, unknown>;
  let now = 10_000;
  Object.assign(scene, {
    runSession: session,
    standsHeard: null,
    liftedAtMs: null,
    time: { get now() { return now; } },
  });
  const call = (name: string, ...args: unknown[]): unknown => (scene[name] as (...rest: unknown[]) => unknown).apply(scene, args);
  const chip = () => standsChip(scene.standsHeard as never, now);
  return { scene, session, call, chip, later: (ms: number) => (now += ms) };
}

/**
 * ON AIR (`world/onAir.ts`, the first-hour plan's decision 6): nobody in the
 * stands is heard until the raid lifts what it went down for, and then the
 * beam comes down and they are, a cry at a time on a corner chip.
 */
describe('a raid on air', () => {
  beforeEach(() => {
    played.length = 0;
  });

  it('hears nothing from the stands before the lift', () => {
    const { call, chip } = raid();
    for (const cry of ['gasp', 'hush', 'roar']) {
      call('standsCry', cry);
    }
    expect(chip()).toBeNull();
    expect(played).toEqual([]);
  });

  it('goes on air at the lift: the beam comes down, the session keeps it, and the stands go "ooh"', () => {
    const { scene, session, call, chip } = raid();
    call('goOnAir');
    expect(session.onAir).toBe(true);
    expect(scene.liftedAtMs).toBe(10_000);
    expect(chip()?.cry).toBe('ooh');
    expect(played).toEqual(['standsOoh']);
  });

  it('gasps at a hunter, roars at one beaten, and holds its breath without a sound', () => {
    const { call, chip, later } = raid(true);
    call('standsCry', 'gasp');
    expect(chip()?.cry).toBe('gasp');
    later(STANDS_CRY_MS);
    expect(chip()).toBeNull();
    call('standsCry', 'roar');
    call('standsCry', 'hush');
    expect(chip()?.cry).toBe('hush');
    expect(played).toEqual(['standsGasp', 'crowdRoar']);
  });
});

/**
 * What the raid went down for is what puts it on air: the stake, a prize, a
 * thing somebody at home is waiting on. The first session's look, 9 Dec 2026:
 * the stake trail's first coin, ₽10 laid in sight of the landing, put every
 * raid on air seven steps in, long before IVY'S WATERING CAN.
 */
describe('what puts a raid on air', () => {
  const AT = { x: 100, y: 160 };

  /** Picks the piece up as a step onto it does, and says whether the beam came down. */
  function pickUp(piece: WorldLoot): boolean {
    let lifted = false;
    const scene = Object.create(WorldScene.prototype) as WorldScene;
    Object.assign(scene as object, {
      collectedLootIds: new Set<string>(),
      refusedLootIds: new Set<string>(),
      isLootAvailable: () => true,
      bag: new Bag(),
      packReseated: false,
      runSession: { manager: { registerFoundItem: () => undefined, remainingMs: () => 240_000, isEnraged: false } },
      putDownHere: () => undefined,
      goOnAir: () => {
        lifted = true;
      },
      sendHunterForPlayer: () => undefined,
      popFind: () => undefined,
      missionRideHeld: () => null,
      cameras: { main: { flash: () => undefined } },
      takeLootMarksOff: () => undefined,
    });
    (scene as unknown as { collectLootHere(loot: WorldLoot, stepped: boolean): unknown }).collectLootHere(piece, true);
    return lifted;
  }

  it('stays off air for the money on the way to a stake, which keeps its light and chip as a prize', () => {
    for (const id of ['stake-money-1', 'stake-money-2']) {
      expect(pickUp({ id: `greystone-vale/${id}`, itemId: 'money', quantity: 10, position: AT, chance: 1 }), id).toBe(false);
    }
  });

  it('goes on air for the stake itself, and for a prize on the ground', () => {
    expect(pickUp({ id: 'greystone-vale/stake', itemId: 'money', quantity: 200, position: AT, chance: 1 })).toBe(true);
    expect(pickUp({ id: 'greystone-vale/loot-7', itemId: 'moon-stone', quantity: 1, position: AT, chance: 0.1 })).toBe(true);
  });
});
