import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

import { Bag } from '../items';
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

/**
 * A non-gamer's playtest, 22 Dec 2026: Oak had said "BALL it now!", they pressed
 * HEAL first, and the arrow came back on FIGHT. SPACE and SPACE again then
 * knocked out the PIDGEY they had been told to keep.
 */
describe("where the arrow waits after a HEAL in the first raid's catch", () => {
  const restsOn = (catchLesson: 'owed' | 'said' | null, balls: number): string | undefined => {
    const battle = Object.create(BattleScene.prototype) as BattleScene;
    const bag = new Bag();
    if (balls > 0) {
      bag.add('poke-ball', balls);
    }
    Object.assign(battle as object, { catchLesson, bag, lastMainCommand: 5, wildEscapeLabel: () => 'RUN' });
    const menu = battle as unknown as { rememberFight(): void; restingMainCommand(): number; mainActions(): readonly { type: string }[] };
    menu.rememberFight();
    return menu.mainActions()[menu.restingMainCommand()]?.type;
  };

  it('is BALL once Oak has said to throw one', () => {
    expect(restsOn('said', 3)).toBe('choose-ball');
  });

  it('is FIGHT with no ball left to throw', () => {
    expect(restsOn('said', 0)).toBe('choose-fight');
  });

  it('is FIGHT before he has said it, and in every other fight', () => {
    expect(restsOn('owed', 3)).toBe('choose-fight');
    expect(restsOn(null, 3)).toBe('choose-fight');
  });
});
