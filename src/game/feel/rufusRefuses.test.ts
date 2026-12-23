import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BASE_STAGE_WIDTH } from '../display/stage';
import { ROUTE_MEADOW_WILDLIFE } from '../pokemon/encounters';
import { trainerPicSpot } from '../scenes/battlePresentation';
import { RUFUS_SHEET } from '../ui/RufusRefuses';
import { CELLS, GATHERED, RufusRefusing, SEATS, STANDS_X, TAKES } from './rufusRefuses';

/** Everything that is seen over this long, a frame at a time. */
const over = (rufus: RufusRefusing, ms: number, theirs: readonly number[], frame = 16) => {
  const seen = [];
  for (let at = 0; at < ms; at += frame) {
    rufus.update(Math.min(frame, ms - at), theirs);
    seen.push(rufus.seen());
  }
  return seen;
};
const last = <T>(all: readonly T[]): T => all[all.length - 1];

describe('RUFUS, who will not have it', () => {
  it('has more and more of them stop to watch, and never fewer', () => {
    const rufus = new RufusRefusing();
    const comes = (...theirs: number[]) => last(over(rufus, 400, theirs)).crowd.length;
    const came = [comes(1, 0.25), comes(0.6, 0.25), comes(0.4, 0.25), comes(0, 0.25)];
    rufus.again();
    // However little it gets up with, one more blow is one more lot of them.
    came.push(comes(0, 0.25), comes(0, 0));
    expect(came).toEqual([GATHERED.first, GATHERED.blood, GATHERED.worried, GATHERED.down, GATHERED.again, GATHERED.over]);
    // Every one of them is seen to come, and none is long about it.
    const fresh = new RufusRefusing();
    for (const [theirs, before, now] of [[[1, 0.5], 0, GATHERED.first], [[0.6, 0.5], GATHERED.first, GATHERED.blood]] as const) {
      expect(over(fresh, 16, theirs)[0].crowd.slice(before).every(({ x }) => x < SEATS[SEATS.length - 1][1])).toBe(true);
      expect(last(over(fresh, 1000, theirs)).crowd.map(({ x }) => x)).toEqual(SEATS.slice(0, now).map(([, x]) => x));
    }
  });

  it('has them live there, and stand clear of one another', () => {
    const wild = new Set<string>(ROUTE_MEADOW_WILDLIFE.entries.map(({ speciesId }) => speciesId));
    expect(SEATS.filter(([who]) => !wild.has(who))).toEqual([]);
    const close = SEATS.flatMap(([, x, front], each) => SEATS.slice(each + 1).filter(([, otherX, otherFront]) => Math.abs(x - otherX) < 20 && Math.abs(front - otherFront) < 12));
    expect(close).toEqual([]);
  });

  it('has a blow run through them, the nearest first', () => {
    const rufus = new RufusRefusing();
    over(rufus, 100, [1, 0.5]);
    over(rufus, 1500, [0.6, 0.5]);
    rufus.struck();
    const seen = over(rufus, 600, [0.6, 0.5]);
    const jumps = SEATS.slice(0, GATHERED.blood).map(([, x], each) => ({ x, at: seen.findIndex(({ crowd }) => crowd[each].up > 0) }));
    expect(jumps.every(({ at }) => at >= 0)).toBe(true);
    const inOrder = [...jumps].sort((a, b) => b.x - a.x).map(({ at }) => at);
    expect(inOrder).toEqual([...inOrder].sort((a, b) => a - b));
    expect(last(seen).crowd.every(({ up }) => up === 0)).toBe(true);
  });

  it('is sure of himself, then has his nails in his mouth, then his hands in his hair, and then it did not count', () => {
    const rufus = new RufusRefusing();
    expect(last(over(rufus, 200, [1, 0.5])).cell).toBe(CELLS.smug);
    expect(last(over(rufus, 200, [0.4, 0.5])).cell).toBe(CELLS.bites);
    expect(last(over(rufus, 200, [0, 0.5])).cell).toBe(CELLS.aghast);
    // Tapped through, the blow that did it comes after its bar has emptied.
    rufus.struck();
    expect(last(over(rufus, 200, [0, 0.5])).cell).toBe(CELLS.aghast);
    rufus.again();
    expect(last(over(rufus, 200, [0, 0.5])).cell).toBe(CELLS.refuses);
    rufus.struck();
    expect(last(over(rufus, 200, [0, 0.4])).cell).toBe(CELLS.bites);
    rufus.turned('last');
    expect(last(over(rufus, 200, [0, 0])).cell).toBe(CELLS.aghast);
  });

  it('loses the belt to his own MANKEY as he says it, and never gets it back', () => {
    const rufus = new RufusRefusing();
    over(rufus, 200, [0, 0.4]);
    rufus.turned('last');
    expect(over(rufus, 1000, [0, 0]).every(({ taker }) => taker === null)).toBe(true);
    rufus.answers();
    const seen = over(rufus, 3000, [0, 0]);
    const has = seen.findIndex(({ taker }) => taker?.belt);
    expect(has * 16).toBeLessThanOrEqual(TAKES.has + 32);
    expect(has * 16).toBeLessThan(1000);
    // It is over with him when it takes it, and it is one or the other of them who has it.
    expect(seen[has].taker!.x).toBeGreaterThan(20);
    seen.forEach(({ taker, cell }, each) => expect(cell === CELLS.robbed).toBe(each >= has && taker!.belt));
    expect(last(seen).taker!.x).toBe(0);
    expect(new Set(seen.slice(has, has + 20).map(({ turned }) => turned)).size).toBe(2);
    expect(seen.slice(has).some(({ crowd }) => crowd.length === SEATS.length && crowd.some(({ up }) => up >= 8))).toBe(true);
  });

  it('is taken up half way with everybody there already, and one MANKEY left', () => {
    const rufus = new RufusRefusing();
    const [first] = over(rufus, 16, [0.4]);
    expect(first.crowd.map(({ x }) => x)).toEqual(SEATS.slice(0, GATHERED.again).map(([, x]) => x));
    expect(first.cell).toBe(CELLS.bites);
  });

  it('is all where it would have got to, with less motion asked for', () => {
    const rufus = new RufusRefusing(true);
    over(rufus, 32, [1, 0.5]);
    const seen = [...over(rufus, 500, [0.5, 0.5]), ...over(rufus, 500, [0, 0.5])];
    rufus.turned('last');
    rufus.answers();
    const after = over(rufus, 1500, [0, 0]);
    for (const { crowd, up, turned, taker } of [...seen, ...after]) {
      expect(crowd.every(({ x, up: off }, each) => off === 0 && x === SEATS[each][1])).toBe(true);
      expect([up, turned, taker?.up ?? 0]).toEqual([0, false, 0]);
    }
    expect(after[0].taker).toMatchObject({ belt: true, x: 0, out: 1 });
  });

  it('has a picture for each of them, and all of him on the narrowest screen', () => {
    const file = readFileSync(join(process.cwd(), 'public', RUFUS_SHEET.path));
    expect([file.readUInt32BE(16), file.readUInt32BE(20)]).toEqual([RUFUS_SHEET.size * Object.keys(CELLS).length, RUFUS_SHEET.size]);
    // Hands on his hips he is 38 across.
    expect(STANDS_X + 19 * trainerPicSpot().scale).toBeLessThanOrEqual(BASE_STAGE_WIDTH);
  });
});
