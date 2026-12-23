import { describe, expect, it } from 'vitest';
import { hearing, LOVES_IT_MS } from './hearsItsName';

const STANDS = 1_000;
const steps = (lasts: number) => Array.from({ length: Math.floor(lasts / 15) + 1 }, (_one, index) => index * 15);

describe('hearing its name', () => {
  it('turns round and comes up to you, once', () => {
    const seen = steps(STANDS).map((since) => hearing({ since }));
    expect(seen[0]).toMatchObject({ facing: false, x: 0, up: 0, near: 1 });
    const turned = seen.findIndex(({ facing }) => facing);
    expect(turned).toBeLessThan(8);
    expect(seen.slice(turned).every(({ facing }) => facing)).toBe(true);
    seen.slice(1).forEach((now, index) => expect(now.near).toBeGreaterThanOrEqual(seen[index].near));
  });

  it('never shows the cut its back picture ends in', () => {
    for (const since of steps(STANDS)) {
      const now = hearing({ since });
      expect(now.facing || now.up <= 0, `${since}`).toBe(true);
    }
  });

  it('is off the ground for a letter, and back down before the next one of a quick typist', () => {
    const letter = (ago: number) => hearing({ since: STANDS, letter: { ago, more: true } });
    expect(letter(65).up).toBeGreaterThan(5);
    expect(letter(65).tall).toBeGreaterThan(1);
    expect(letter(130)).toEqual(hearing({ since: STANDS }));
  });

  it('sits down a little when one is taken back, and never leaves the ground', () => {
    for (const ago of steps(130)) {
      expect(hearing({ since: STANDS, letter: { ago, more: false } }).up).toBeLessThanOrEqual(1);
    }
    expect(hearing({ since: STANDS, letter: { ago: 65, more: false } }).tall).toBeLessThan(1);
  });

  it('jumps higher for its name than for any letter, and is up again as the picture goes dark', () => {
    const named = (ms: number) => hearing({ since: STANDS, named: ms }).up;
    expect(Math.max(...steps(LOVES_IT_MS).map(named))).toBeGreaterThan(25);
    expect(named(LOVES_IT_MS)).toBeGreaterThan(8);
  });

  it('stands on whole pixels', () => {
    for (const since of steps(STANDS)) {
      for (const now of [hearing({ since }), hearing({ since, named: since }), hearing({ since: STANDS, letter: { ago: since, more: true } })]) {
        expect([now.x, now.up].every(Number.isInteger)).toBe(true);
        expect(Object.values(now).some((value) => Object.is(value, -0))).toBe(false);
      }
    }
  });
});
