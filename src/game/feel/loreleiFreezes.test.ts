import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BASE_STAGE_WIDTH } from '../display/stage';
import { trainerPicSpot } from '../scenes/battlePresentation';
import { LORELEI_FREEZING_SHEET } from '../ui/LoreleiFreezes';
import { ICE_STARTS, iceComes, iceCracks } from './iceField';
import { CELLS, LoreleiFreezing, STANDS_X } from './loreleiFreezes';

/** What is seen of her at the end of this many frames, with this much left on each side. */
const after = (lorelei: LoreleiFreezing, ms: number, yours = 1, theirs = 1, frame = 16) => {
  for (let at = 0; at < ms; at += frame) {
    lorelei.update(Math.min(frame, ms - at), { yours: [yours], theirs: [theirs] });
  }
  return lorelei.seen();
};

describe('LORELEI on her ice', () => {
  it('has it come out from her own side, and stop short of yours until she has hit you', () => {
    const lorelei = new LoreleiFreezing('level');
    expect(after(lorelei, 100).reach).toBeLessThan(ICE_STARTS);
    expect(after(lorelei, 1500)).toMatchObject({ reach: iceComes(1), cracked: 0, broken: null });
  });

  it('puts a finger to her glasses for every blow of hers, and the ice comes at you with it', () => {
    const lorelei = new LoreleiFreezing('level');
    const before = after(lorelei, 1500).reach;
    lorelei.aims(300);
    expect(after(lorelei, 200).cell).toBe(CELLS.poised);
    expect(after(lorelei, 200, 0.6).cell).toBe(CELLS.lit);
    expect(after(lorelei, 1000, 0.6).reach).toBeCloseTo(iceComes(0.6));
    expect(iceComes(0.6)).toBeGreaterThan(before);
  });

  it('cracks with every blow of yours, and goes back if you are healed', () => {
    const lorelei = new LoreleiFreezing('level');
    lorelei.struck();
    expect(after(lorelei, 50, 0.5, 0.7).jolted).toBe(true);
    expect(after(lorelei, 1500, 0.5, 0.7)).toMatchObject({ jolted: false, cracked: iceCracks(0.7) });
    expect(after(lorelei, 1500, 1, 0.7).reach).toBeCloseTo(iceComes(1));
  });

  it('is surprised at the blow that puts you in front, and then cold', () => {
    const lorelei = new LoreleiFreezing('level');
    lorelei.turned('ahead');
    expect(after(lorelei, 100)).toMatchObject({ cell: CELLS.looks, mark: true });
    after(lorelei, 700);
    const seen = Array.from({ length: 60 }, () => after(lorelei, 50));
    expect(new Set(seen.map(({ cell }) => cell))).toEqual(new Set([CELLS.hugs, CELLS.breathes, CELLS.breathed]));
    expect(new Set(seen.map(({ aside }) => aside))).toEqual(new Set([0, 1]));
    expect(seen.every(({ mark }) => !mark)).toBe(true);
  });

  it('is about to sneeze at the one that nearly does it, and does at the last, and the ice breaks whatever was seen of it', () => {
    const lorelei = new LoreleiFreezing('level');
    lorelei.turned('nearly');
    expect(after(lorelei, 100).cell).toBe(CELLS.about);
    lorelei.turned('last');
    expect(after(lorelei, 100, 1, 0)).toMatchObject({ cell: CELLS.sneezes, broken: 100 });
    expect(after(lorelei, 200, 1, 0).cell).toBe(CELLS.sneezed);
    expect(after(lorelei, 400, 1, 0).cell).toBe(CELLS.feels);
    // It is broken for good, and she stays as the sneeze left her until she has something to say.
    lorelei.turned('level');
    expect(after(lorelei, 4000, 1, 0).cell).toBe(CELLS.sniffs);
    lorelei.answers();
    expect(after(lorelei, 100, 1, 0).cell).toBe(CELLS.sniffs);
    expect(after(lorelei, 800, 1, 0).cell).toBe(CELLS.poised);
    expect(after(lorelei, 2000, 1, 0).cell).toBe(CELLS.calm);
  });

  it('sneezes in a fight that one blow ends', () => {
    const lorelei = new LoreleiFreezing('level');
    after(lorelei, 1000);
    lorelei.turned('last');
    expect(after(lorelei, 16, 1, 0)).toMatchObject({ cell: CELLS.sneezes, broken: 16 });
  });

  it('warms up again when she is winning', () => {
    const lorelei = new LoreleiFreezing('ahead');
    expect(after(lorelei, 100).cell).not.toBe(CELLS.calm);
    lorelei.turned('behind');
    expect(after(lorelei, 1000).cell).toBe(CELLS.calm);
  });

  it('with less motion asked for changes her face, and nothing of her moves', () => {
    const lorelei = new LoreleiFreezing('level', true);
    const seen = [after(lorelei, 16)];
    for (const turn of ['ahead', 'nearly', 'last'] as const) {
      lorelei.struck();
      lorelei.turned(turn);
      seen.push(...Array.from({ length: 40 }, () => after(lorelei, 50, 0.5, 0.5)));
    }
    expect(seen.every(({ hop, aside, jolted }) => hop === 0 && aside === 0 && !jolted)).toBe(true);
    expect(seen[0].reach).toBe(iceComes(1));
  });

  it('is whole on the narrowest screen, and ships a picture for each of them', () => {
    // Her hair is the furthest of her to the right: seventeen pixels from her middle.
    expect(STANDS_X + 17 * trainerPicSpot().scale).toBeLessThanOrEqual(BASE_STAGE_WIDTH);
    const file = readFileSync(join(process.cwd(), 'public', LORELEI_FREEZING_SHEET.path));
    expect([file.readUInt32BE(16), file.readUInt32BE(20)]).toEqual([LORELEI_FREEZING_SHEET.size * Object.keys(CELLS).length, LORELEI_FREEZING_SHEET.size]);
  });
});
