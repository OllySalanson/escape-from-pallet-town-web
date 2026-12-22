import { describe, expect, it } from 'vitest';
import { FightTurns, NEARLY, type FightTurn } from './fightTurns';

const told = (turns: FightTurns, bars: readonly (readonly [readonly number[], readonly number[]])[]): (FightTurn | null)[] =>
  bars.map(([yours, theirs]) => turns.now({ yours, theirs }));

describe('when a fight turns', () => {
  it('answers three ordinary hits on a lone Pokemon three different ways', () => {
    expect(told(new FightTurns({ yours: [1], theirs: [1] }), [
      [[1], [0.62]], [[0.9], [0.62]], [[0.9], [0.25]], [[0.8], [0.25]], [[0.8], [0]],
    ])).toEqual(['ahead', null, 'nearly', null, 'last']);
  });

  it('says a fight is turned round when it is, however often', () => {
    const turns = new FightTurns({ yours: [1], theirs: [1] });
    expect(told(turns, [[[0.7], [1]], [[0.7], [0.65]], [[0.7], [0.4]], [[0.35], [0.4]], [[0.1], [0.4]]])).toEqual(['behind', 'level', 'ahead', 'level', 'behind']);
    expect(turns.stands).toBe('behind');
  });

  it('says nothing for a scratch, or for a bar that goes up and turns nothing', () => {
    expect(told(new FightTurns({ yours: [1], theirs: [1] }), [[[1], [0.9]], [[0.92], [0.9]], [[1], [0.9]]])).toEqual([null, null, null]);
  });

  it('is nearly done only with their last one, and only once', () => {
    const turns = new FightTurns({ yours: [1, 1], theirs: [1, 1] });
    expect(told(turns, [[[1, 1], [0.1, 1]], [[1, 1], [0, 1]], [[1, 1], [0, NEARLY]], [[1, 1], [0, 0.5]], [[1, 1], [0, 0.2]], [[1, 1], [0, 0]]])).toEqual([
      'ahead', null, 'nearly', null, null, 'last',
    ]);
  });

  it('goes straight to the last when one hit does it, and has no more to say', () => {
    expect(told(new FightTurns({ yours: [1], theirs: [1] }), [[[1], [0]], [[1], [0]], [[0], [0]]])).toEqual(['last', null, null]);
  });

  it('takes up a fight half way through as it stands, and says nothing that was said', () => {
    expect(new FightTurns({ yours: [0.3], theirs: [1] }).stands).toBe('behind');
    const nearlyWon = new FightTurns({ yours: [1], theirs: [0.2] });
    expect(nearlyWon.stands).toBe('ahead');
    expect(nearlyWon.wasNearly).toBe(true);
    expect(new FightTurns({ yours: [1], theirs: [0.6] }).wasNearly).toBe(false);
    expect(told(nearlyWon, [[[0.9], [0.2]], [[0.9], [0.1]]])).toEqual([null, null]);
  });
});
