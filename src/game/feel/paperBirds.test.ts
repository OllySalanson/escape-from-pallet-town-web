import { describe, expect, it } from 'vitest';
import { ALL_HOME_MS, BIRDS, bookFallsOpen, FALLS_OPEN_MS, OPEN_BOOK, openBook, PAPER_BIRD, PAPER_INKS, paperBirdsAt } from './paperBirds';

const every = Array.from({ length: Math.ceil(ALL_HOME_MS / 15) + 1 }, (_each, step) => step * 15);

describe('a book shut for forty years', () => {
  it('has every page out of it at once, and every one of them back', () => {
    expect(paperBirdsAt(0)).toEqual([]);
    expect(Math.max(...every.map((ms) => paperBirdsAt(ms).length))).toBe(BIRDS);
    expect(paperBirdsAt(ALL_HOME_MS)).toEqual([]);
    // One has not noticed.
    expect(paperBirdsAt(ALL_HOME_MS - 60)).toHaveLength(1);
    // About as long as its line takes to read.
    expect(ALL_HOME_MS).toBeLessThan(3_600);
  });

  it('goes round whoever has it, in front of them and behind, and stays on the smallest window', () => {
    const [flying] = [paperBirdsAt(1_300)];
    expect(flying.some(({ behind }) => behind)).toBe(true);
    expect(flying.some(({ behind }) => !behind)).toBe(true);
    const furthest = Math.max(...every.flatMap((ms) => paperBirdsAt(ms).map(({ x }) => Math.abs(x))));
    expect(furthest).toBeLessThan(70);
  });

  it('never jumps: a bird goes no more than a few pixels between one picture and the next', () => {
    const steps = every.slice(1).flatMap((ms) => {
      const [was, now] = [paperBirdsAt(ms - 15), paperBirdsAt(ms)];
      return was.length === now.length ? now.map(({ x, y }, index) => Math.hypot(x - was[index].x, y - was[index].y)) : [];
    });
    expect(Math.max(...steps)).toBeLessThan(9);
  });

  it('is drawn in rows nine wide, in its own inks', () => {
    for (const row of Object.values(PAPER_BIRD).flat()) {
      expect(row).toHaveLength(9);
      expect([...row].every((key) => key === '.' || Object.hasOwn(PAPER_INKS, key))).toBe(true);
    }
  });

  it('is open and bare while they are out of it, and full again before it shuts', () => {
    expect(new Set(OPEN_BOOK.map((row) => row.length))).toEqual(new Set([17]));
    expect(openBook(0)).toEqual(OPEN_BOOK);
    expect(openBook(1).join('')).not.toMatch(/[pls](?=.{51})/);
    const { hides } = bookFallsOpen();
    expect([0, FALLS_OPEN_MS, ALL_HOME_MS - 1, ALL_HOME_MS].map((up) => hides?.(up, 1))).toEqual([false, true, true, false]);
  });

  it('has them all in at once when its line is read on past', () => {
    const drawn = (left: number): readonly number[] => {
      const across: number[] = [];
      const bit = (x: number): void => void across.push(Math.abs(x));
      bookFallsOpen().draws(bit, { x: 0, y: 0 }, 1_300, left, bit);
      return across;
    };
    expect(Math.max(...drawn(1))).toBeGreaterThan(50);
    expect(Math.max(...drawn(0))).toBeLessThan(10);
  });
});
