import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BASE_STAGE_WIDTH } from '../display/stage';
import { trainerPicSpot } from '../scenes/battlePresentation';
import { BRUNO_UNMOVED_SHEET } from '../ui/BrunoSits';
import { BrunoSitting, CELLS, STANDS_X } from './brunoSits';

/** Everything that is seen of him over this long, a frame at a time. */
const over = (bruno: BrunoSitting, ms: number, frame = 16) => {
  const seen = [];
  for (let at = 0; at < ms; at += frame) {
    bruno.update(Math.min(frame, ms - at));
    seen.push(bruno.seen());
  }
  return seen;
};
const last = <T>(all: readonly T[]): T => all[all.length - 1];

describe('BRUNO, sitting', () => {
  it('has everything on the grass jump at every blow, either way, and never him', () => {
    const bruno = new BrunoSitting('level');
    bruno.struck();
    const yours = over(bruno, 600);
    bruno.aims(300);
    const before = over(bruno, 280);
    const his = over(bruno, 600);
    for (const blow of [yours, his]) {
      expect(Math.max(...blow.map(({ hop }) => hop))).toBeGreaterThanOrEqual(3);
      expect(last(blow).hop).toBe(0);
    }
    expect(before.every(({ hop }) => hop === 0)).toBe(true);
    expect([...yours, ...before, ...his].every(({ cell, up }) => cell === CELLS.sits && up === 0)).toBe(true);
  });

  it('opens one eye at the blow that puts you in front, and shuts it if you do not stay there', () => {
    const bruno = new BrunoSitting('level');
    bruno.turned('ahead');
    const opens = over(bruno, 2000);
    expect(opens.every(({ cell }) => cell === CELLS.eye)).toBe(true);
    // And there is a glint off it, once.
    expect(Math.max(...opens.map(({ glint }) => glint))).toBeGreaterThanOrEqual(8);
    expect(last(opens).glint).toBe(0);
    bruno.turned('level');
    expect(last(over(bruno, 100)).cell).toBe(CELLS.sits);
  });

  it('brings both fists down at the one that nearly does it, and the ground comes up as they land', () => {
    const bruno = new BrunoSitting('ahead');
    bruno.turned('nearly');
    const seen = over(bruno, 1200);
    expect([...new Set(seen.map(({ cell }) => cell))]).toEqual([CELLS.grins, CELLS.raises, CELLS.thumps]);
    const lands = seen.findIndex(({ cell }) => cell === CELLS.thumps);
    expect(seen.slice(0, lands).every(({ hop, stones }) => hop === 0 && stones === 0)).toBe(true);
    expect(Math.max(...seen.slice(lands).map(({ hop }) => hop))).toBeGreaterThanOrEqual(5);
    // And it stays up.
    expect(last(seen)).toMatchObject({ cell: CELLS.grins, stones: 1, hop: 0 });
  });

  it('has the ground up already in a fight come back to after that', () => {
    const bruno = new BrunoSitting('ahead', false, true);
    expect(bruno.seen()).toMatchObject({ cell: CELLS.grins, stones: 1, hop: 0, glint: 0 });
    expect(over(bruno, 1000).every(({ cell, stones }) => cell === CELLS.grins && stones === 1)).toBe(true);
    // And one that had not got that far has not.
    expect(new BrunoSitting('ahead').seen()).toMatchObject({ cell: CELLS.eye, stones: 0 });
  });

  it('is off the ground himself at the last, and bows, and nothing after it has him up again', () => {
    const bruno = new BrunoSitting('level');
    bruno.struck();
    bruno.turned('last');
    const seen = over(bruno, 1500);
    expect(Math.max(...seen.map(({ up }) => up))).toBeGreaterThanOrEqual(12);
    // Arms folded all the way up and down, and then not.
    expect(seen.filter(({ up }) => up > 0).every(({ cell }) => cell === CELLS.grins)).toBe(true);
    expect(seen.some(({ cell }) => cell === CELLS.raises)).toBe(true);
    expect(last(seen).up).toBe(0);
    bruno.bows();
    bruno.turned('level');
    expect(over(bruno, 3000).every(({ cell }) => cell === CELLS.bows)).toBe(true);
  });

  it('with less motion asked for changes his face, and nothing is off the ground', () => {
    const bruno = new BrunoSitting('level', true);
    for (const turn of ['ahead', 'nearly', 'last'] as const) {
      bruno.struck();
      bruno.turned(turn);
      expect(over(bruno, 1500).every(({ up, hop, glint }) => up === 0 && hop === 0 && glint === 0)).toBe(true);
    }
  });

  it('is whole on the narrowest screen, and ships a picture for each of them', () => {
    // His elbows, with his fists up, are the widest of him: twenty-six pixels from his middle.
    expect(STANDS_X + 26 * trainerPicSpot().scale).toBeLessThanOrEqual(BASE_STAGE_WIDTH);
    const file = readFileSync(join(process.cwd(), 'public', BRUNO_UNMOVED_SHEET.path));
    expect([file.readUInt32BE(16), file.readUInt32BE(20)]).toEqual([BRUNO_UNMOVED_SHEET.size * Object.keys(CELLS).length, BRUNO_UNMOVED_SHEET.size]);
  });
});
