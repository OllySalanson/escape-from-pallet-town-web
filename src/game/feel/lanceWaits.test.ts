import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DRAGON_SHEET, LANCE_SHEET } from '../ui/LanceWaits';
import { CELLS, LanceWaiting, TURNS_MS } from './lanceWaits';

const SPOTS = { yours: { x: 81, ground: 175 }, his: { x: 245, ground: 90 } };
const left = (theirs: number) => ({ yours: [1], theirs: [theirs] });
/** Everything that is seen of him and of what is over the grass for this long, a frame at a time. */
const over = (lance: LanceWaiting, ms: number, theirs = 1, frame = 16) => {
  const seen = [];
  for (let at = 0; at < ms; at += frame) {
    lance.update(Math.min(frame, ms - at), left(theirs));
    seen.push(lance.seen(SPOTS));
  }
  return seen;
};
const last = <T>(all: readonly T[]): T => all[all.length - 1];
const biggest = (seen: readonly { readonly wings: { readonly size: number } | null }[]): number => Math.max(0, ...seen.map(({ wings }) => wings?.size ?? 0));

describe('LANCE, with his back to it', () => {
  it('does not turn round for anything but the last blow', () => {
    const lance = new LanceWaiting('level');
    const seen = [];
    for (const turn of ['ahead', 'behind', 'level', 'ahead', 'nearly'] as const) {
      lance.struck();
      lance.turned(turn);
      seen.push(...over(lance, 3000, 0.4));
    }
    expect(seen.every(({ cell }) => cell !== CELLS.faces)).toBe(true);
    lance.turned('last');
    const turns = over(lance, 1500, 0);
    expect(turns.findIndex(({ cell }) => cell === CELLS.faces) * 16).toBeLessThan(TURNS_MS + 32);
    // And he does not turn his back again.
    lance.turned('level');
    expect(over(lance, 3000, 0).every(({ cell }) => cell === CELLS.faces)).toBe(true);
  });

  it('has the shadow over the grass lower the less there is left of theirs', () => {
    const passes = [1, 0.7, 0.4].map((theirs) => {
      const lance = new LanceWaiting('level');
      over(lance, 1500, theirs);
      return biggest(over(lance, 6000, theirs));
    });
    expect(passes[0]).toBeGreaterThan(0);
    expect(passes[1]).toBeGreaterThan(passes[0]);
    expect(passes[2]).toBeGreaterThan(passes[1]);
  });

  it('comes from behind you and up the field to him, further off all the way', () => {
    const lance = new LanceWaiting('level');
    const seen = over(lance, 2300).flatMap(({ wings }) => (wings ? [wings] : []));
    expect(seen[0].y).toBeGreaterThan(SPOTS.yours.ground + 30);
    expect(last(seen).y).toBeLessThan(SPOTS.his.ground - 30);
    expect(seen.every(({ y, size }, at) => at === 0 || (y <= seen[at - 1].y && size <= seen[at - 1].size))).toBe(true);
    // And its wings are beating.
    expect(new Set(seen.map(({ cell }) => cell)).size).toBe(4);
    // Over the open grass, left of where theirs stands.
    expect(seen.every(({ x }) => x < SPOTS.his.x - 90)).toBe(true);
  });

  it('comes over soon after a blow of yours, and stays there at the one that nearly does it', () => {
    const lance = new LanceWaiting('level');
    over(lance, 2600);
    expect(last(over(lance, 200)).wings).toBeNull();
    lance.struck();
    expect(last(over(lance, 400)).wings).not.toBeNull();
    lance.turned('nearly');
    expect(over(lance, 5000, 0.2).every(({ wings }) => wings !== null)).toBe(true);
  });

  it('is gone at the last, with a wind behind it that blows itself out', () => {
    const lance = new LanceWaiting('ahead');
    lance.turned('last');
    const seen = over(lance, 2000, 0);
    expect(biggest(seen)).toBeGreaterThan(1.8);
    expect(seen[0].gust).not.toBeNull();
    expect(last(seen)).toMatchObject({ cell: CELLS.faces, wings: null, gust: null });
  });

  it('with less motion asked for turns round at once, and nothing blows', () => {
    const lance = new LanceWaiting('level', true);
    lance.turned('nearly');
    const waits = over(lance, 1500, 0.2);
    expect(new Set(waits.map(({ cell, wings }) => `${cell} ${wings?.x} ${wings?.y} ${wings?.cell}`)).size).toBe(1);
    lance.turned('last');
    expect(over(lance, 500, 0).every(({ cell, wings, gust }) => cell === CELLS.faces && wings === null && gust === null)).toBe(true);
  });

  it('ships a picture for each of them', () => {
    for (const [sheet, cells] of [[LANCE_SHEET, Object.keys(CELLS).length], [DRAGON_SHEET, 4]] as const) {
      const file = readFileSync(join(process.cwd(), 'public', sheet.path));
      expect([file.readUInt32BE(16), file.readUInt32BE(20)]).toEqual([sheet.width * cells, sheet.height]);
    }
  });
});
