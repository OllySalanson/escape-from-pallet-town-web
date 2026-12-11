import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

import { BattleScene } from './BattleScene';

interface FirstCatch {
  answered: boolean;
  knockedOut?: boolean;
}

/**
 * The launch rounds, 11 Dec 2026: a FireRed player's first move against the
 * first raid's PIDGEY was RUN. The fight said "Got away safely!" and Oak, back
 * in the square, said "It fainted!". The fight writes down how it ended, so
 * the world can say only what happened.
 */
describe("how the first raid's catch fight ended", () => {
  const ending = (outcome: string, catchLesson: 'owed' | 'said' | null, firstCatch: FirstCatch | undefined) => {
    const battle = Object.create(BattleScene.prototype) as BattleScene;
    Object.assign(battle as object, { state: { outcome }, catchLesson, runSession: { firstCatch } });
    (battle as unknown as { noteFirstCatchFight(): void }).noteFirstCatchFight();
    return firstCatch;
  };

  it('is knocked out only when the fight was won', () => {
    expect(ending('victory', 'said', { answered: false })?.knockedOut).toBe(true);
  });

  it('is not knocked out when the player ran, the fight ending as it stood', () => {
    expect(ending('active', 'owed', { answered: false })?.knockedOut).toBe(false);
    expect(ending('active', 'said', { answered: false })?.knockedOut).toBe(false);
  });

  it('is written by the catch fight alone, and only while that fight is still to be answered', () => {
    // A wild fight later in the same raid is no word on the PIDGEY.
    expect(ending('victory', null, { answered: false })?.knockedOut).toBeUndefined();
    expect(ending('victory', 'said', { answered: true })?.knockedOut).toBeUndefined();
    expect(ending('victory', 'said', undefined)).toBeUndefined();
  });
});
