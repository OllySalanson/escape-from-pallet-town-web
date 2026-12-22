import { describe, expect, it } from 'vitest';
import { EVOLUTIONS, stoneChoices } from '../pokemon/evolution';
import { EVOLVES_MS } from './evolves';
import { BURSTS_MS, CHANGES_FROM_MS, PRESS_ARMING_MS, pressAt, STONE_MOMENT, STONE_MOMENT_MS, stoneAt } from './stoneMoment';

const HANGS = 60;
const EVERY_STEP = Array.from({ length: Math.ceil(STONE_MOMENT_MS / 15) + 1 }, (_step, index) => Math.min(STONE_MOMENT_MS, index * 15));

describe('a stone given to somebody', () => {
  it('is on, and is over in little more than a level takes', () => {
    expect(STONE_MOMENT).toBe(true);
    expect(STONE_MOMENT_MS).toBeLessThan(EVOLVES_MS + 1_500);
  });

  it('shows everything it could be, each as strong as the next, until the stone bursts', () => {
    for (const ms of EVERY_STEP.filter((each) => each < BURSTS_MS)) {
      const { others, becomes, stone, evolving } = stoneAt(ms, HANGS);
      expect(becomes).toEqual({ strength: others, middle: 0 });
      // Drawn as what it is now, the one it will be was the odd one out and gave it away.
      expect(evolving.shadow.shape).toBe('is');
      expect(stone).not.toBeNull();
    }
    expect(stoneAt(BURSTS_MS - 15, HANGS).others).toBe(1);
  });

  it('puts the others out as the light goes in, and has nothing of the stone left once it changes', () => {
    expect(stoneAt(BURSTS_MS, HANGS)).toMatchObject({ stone: null, others: 1 });
    expect(stoneAt(BURSTS_MS + 30, HANGS).shards.length).toBeGreaterThan(12);
    const now = stoneAt(CHANGES_FROM_MS, HANGS);
    expect(now).toMatchObject({ others: 0, becomes: { strength: 1, middle: 1 }, lit: 0, shards: [] });
  });

  it('is never the same shape as its shadow while they trade, and is what it becomes in a field of light at the end', () => {
    const shapes = new Set<string>();
    for (const ms of EVERY_STEP.filter((each) => each >= CHANGES_FROM_MS)) {
      const { evolving } = stoneAt(ms, HANGS);
      expect(evolving.shadow.shape).not.toBe(evolving.shape);
      shapes.add(evolving.shape);
    }
    expect([...shapes].sort()).toEqual(['is', 'was']);
    expect(stoneAt(STONE_MOMENT_MS, HANGS)).toMatchObject({ evolving: { shape: 'is', bloom: 1 }, becomes: { strength: 0 } });
  });

  it('jumps nowhere: the dark, the shadows and the light move a little at a time', () => {
    for (const [index, ms] of EVERY_STEP.slice(1).entries()) {
      const [was, now] = [stoneAt(EVERY_STEP[index], HANGS), stoneAt(ms, HANGS)];
      expect(Math.abs(now.dark - was.dark)).toBeLessThan(0.11);
      expect(Math.abs(now.others - was.others)).toBeLessThan(0.12);
      expect(Math.abs(now.becomes.middle - was.becomes.middle)).toBeLessThan(0.14);
      expect(Math.abs(now.lit - was.lit)).toBeLessThan(0.15);
      expect(Math.abs(now.evolving.white - was.evolving.white)).toBeLessThan(0.08);
    }
  });

  it('is one still picture with less motion asked for', () => {
    expect(new Set(EVERY_STEP.map((ms) => JSON.stringify(stoneAt(ms, HANGS, true)))).size).toBe(1);
    expect(stoneAt(0, HANGS, true)).toMatchObject({ dark: 1, others: 1, shards: [], evolving: { shape: 'was', bloom: 0, shadow: { shape: 'is' } } });
  });

  it('goes to what it is now on a press, and back to the bag on the next', () => {
    expect(pressAt(PRESS_ARMING_MS - 1, false)).toBe('waits');
    expect(pressAt(PRESS_ARMING_MS, false)).toBe('goes to the end');
    // The same press held or mashed does not also put it away.
    expect(pressAt(PRESS_ARMING_MS - 1, true)).toBe('waits');
    expect(pressAt(PRESS_ARMING_MS, true)).toBe('back to the bag');
  });
});

describe('what a stone could make of somebody', () => {
  it('is three for an EEVEE, one for a PIKACHU and nothing for a PIDGEY', () => {
    expect(stoneChoices('eevee').map(({ id }) => id).sort()).toEqual(['flareon', 'jolteon', 'vaporeon']);
    expect(stoneChoices('pikachu').map(({ id }) => id)).toEqual(['raichu']);
    expect(stoneChoices('pidgey')).toEqual([]);
  });

  it('has room in a row for the most any of them has', () => {
    const most = Math.max(...EVOLUTIONS.map(({ from }) => stoneChoices(from).length));
    expect(most).toBe(3);
  });
});
