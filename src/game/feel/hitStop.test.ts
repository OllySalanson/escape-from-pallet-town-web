import { describe, expect, it, vi } from 'vitest';
import type { BattleEvent } from '../pokemon/battle/battleEngine';
import { HIT_STOP_MS, HitStop, isBigHit, type Blow } from './hitStop';

const blow = (damage: number, targetMaxHp = 100): Blow => ({ target: 'enemy', targetSlot: 0, damage, targetMaxHp });
const critical: BattleEvent = { type: 'critical-hit' };
const effective = (multiplier: number): BattleEvent => ({ type: 'effectiveness', multiplier });
const faints = (user: 'player' | 'enemy', slot = 0): BattleEvent => ({ type: 'fainted', user, slot, name: 'RATTATA' });
const nextBlow = { type: 'used-move', user: 'enemy', name: 'RATTATA', move: 'Tackle' } as BattleEvent;

describe('which blows are big', () => {
  it('stops for a critical, a super effective blow, a knockout and a heavy one', () => {
    expect(isBigHit(blow(10), [critical])).toBe(true);
    expect(isBigHit(blow(10), [effective(2)])).toBe(true);
    expect(isBigHit(blow(10), [faints('enemy')])).toBe(true);
    expect(isBigHit(blow(40), [])).toBe(true);
  });

  it('never stops for an ordinary blow, a weak one or one that took nothing', () => {
    expect(isBigHit(blow(10), [])).toBe(false);
    expect(isBigHit(blow(10), [effective(0.5)])).toBe(false);
    expect(isBigHit(blow(0), [critical])).toBe(false);
  });

  it('reads only its own lines: what the next blow does is the next blow\'s', () => {
    expect(isBigHit(blow(10), [nextBlow, critical])).toBe(false);
    expect(isBigHit(blow(10), [faints('player')])).toBe(false);
    expect(isBigHit(blow(10), [faints('enemy', 1)])).toBe(false);
  });
});

describe('holding the picture', () => {
  it('lets go once its time is up, and not before', () => {
    const stop = new HitStop();
    const after = vi.fn();
    stop.hold(HIT_STOP_MS, after);
    expect(stop.advance(HIT_STOP_MS - 1)).toBe(true);
    expect(after).not.toHaveBeenCalled();
    expect(stop.advance(1)).toBe(false);
    expect(after).toHaveBeenCalledTimes(1);
    expect(stop.advance(1000)).toBe(false);
    expect(after).toHaveBeenCalledTimes(1);
  });

  it('lets go at once for a press, and lands the blow once', () => {
    const stop = new HitStop();
    const after = vi.fn();
    stop.hold(HIT_STOP_MS, after);
    stop.release();
    stop.release();
    expect(stop.holding).toBe(false);
    expect(after).toHaveBeenCalledTimes(1);
  });

  it('a second blow lands the first before it holds its own', () => {
    const stop = new HitStop();
    const first = vi.fn();
    stop.hold(HIT_STOP_MS, first);
    stop.hold(HIT_STOP_MS, vi.fn());
    expect(first).toHaveBeenCalledTimes(1);
    expect(stop.holding).toBe(true);
  });

  it('a fight that is over lands nothing', () => {
    const stop = new HitStop();
    const after = vi.fn();
    stop.hold(HIT_STOP_MS, after);
    stop.forget();
    stop.advance(HIT_STOP_MS);
    expect(after).not.toHaveBeenCalled();
  });
});
