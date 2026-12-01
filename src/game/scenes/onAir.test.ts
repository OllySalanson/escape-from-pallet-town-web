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
