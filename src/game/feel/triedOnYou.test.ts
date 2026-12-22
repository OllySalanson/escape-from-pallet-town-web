import { describe, expect, it } from 'vitest';
import { MACHINES } from '../pokemon/machines';
import { MOVE_ART } from './moveArt';
import { ALONE_FROM_MS, discAt, GOES_IN_MS, heardBetween, HITS_MS, triedAt, triedIn, TRIED_ON_YOU, TRIED_ON_YOU_MS, type Glass, type Mark } from './triedOnYou';

const LAPTOP: Glass = { wide: 602, high: 312, x: 301, ground: 236, head: 76, scale: 3 };
const SMALL_PHONE: Glass = { wide: 345, high: 256, x: 173, ground: 208, head: 48, scale: 3 };
const MOVES = Object.values(MACHINES).map(({ move }) => move.name);
const EVERY_STEP = Array.from({ length: Math.ceil(TRIED_ON_YOU_MS / 15) }, (_step, index) => index * 15);
const numbersOf = (mark: Mark): readonly number[] =>
  mark.kind === 'line' ? [mark.from.x, mark.from.y, mark.to.x, mark.to.y, mark.thick] : mark.kind === 'box' ? [mark.x, mark.y, mark.wide, mark.high] : mark.kind === 'disc' ? [mark.x, mark.y, mark.r] : [mark.x, mark.y, mark.scale];

describe('a move tried on you', () => {
  it('is on, and lasts no longer than the practice post did', () => {
    expect(TRIED_ON_YOU).toBe(true);
    expect(TRIED_ON_YOU_MS).toBe(2_000);
  });

  it('is there for every disc in the game, and no two do the same thing', () => {
    expect(MOVES.length).toBeGreaterThan(0);
    for (const move of MOVES) expect(triedIn(move), move).toMatch(/^#[0-9a-f]{6}$/);
    const does = MOVES.map((move) => JSON.stringify([HITS_MS - 60, HITS_MS + 30, HITS_MS + 300].map((ms) => triedAt(move, ms, LAPTOP))));
    expect(new Set(does).size).toBe(MOVES.length);
    expect(triedIn('Tackle')).toBeNull();
  });

  it('is drawn in whole pixels, from pictures there are, and never so much of it that a phone is kept waiting', () => {
    const faults: string[] = [];
    for (const glass of [LAPTOP, SMALL_PHONE]) {
      for (const move of MOVES) {
        for (const ms of EVERY_STEP) {
          const now = triedAt(move, ms, glass);
          const marks = [...now.behind, ...now.before];
          if (marks.length > 700) faults.push(`${move} at ${ms}: ${marks.length} things to draw`);
          if (![now.x, now.y, now.slid, now.shake.x, now.shake.y].every(Number.isInteger)) faults.push(`${move} at ${ms}: stands between pixels`);
          for (const mark of marks) {
            if (!numbersOf(mark).every(Number.isInteger)) faults.push(`${move} at ${ms}: ${JSON.stringify(mark)}`);
            if (mark.kind === 'art' ? !MOVE_ART[mark.art][mark.frame] || mark.scale < 1 : (mark.alpha ?? 1) < 0 || (mark.alpha ?? 1) > 1) faults.push(`${move} at ${ms}: ${JSON.stringify(mark)}`);
          }
        }
      }
    }
    expect(faults.slice(0, 5)).toEqual([]);
  });

  it('waits for the disc to go in, and leaves nothing behind it', () => {
    for (const move of MOVES) {
      expect(triedAt(move, GOES_IN_MS - 15, LAPTOP), move).toMatchObject({ behind: [], before: [], x: 0, y: 0, isThere: true, lifted: 0, slid: 0 });
      for (const ms of [ALONE_FROM_MS, TRIED_ON_YOU_MS - 15]) {
        expect(triedAt(move, ms, LAPTOP), move).toMatchObject({ behind: [], before: [], x: 0, nearer: 0, sunk: 0, isThere: true, lifted: 0, slid: 0, shake: { x: 0, y: 0 } });
      }
    }
    expect(discAt(0)).not.toBeNull();
    expect(discAt(GOES_IN_MS)).toBeNull();
  });

  it('cuts the picture in two, picks up the box of words, and walls you in', () => {
    expect(triedAt('Cut', HITS_MS - 15, LAPTOP).slid).toBe(0);
    expect(triedAt('Cut', HITS_MS + 200, LAPTOP).slid).toBeGreaterThan(40);
    expect(triedAt('Strength', HITS_MS, LAPTOP).lifted).toBe(1);
    expect(triedAt('Strength', HITS_MS + 500, LAPTOP).lifted).toBe(1);
    const rocks = triedAt('Rock Tomb', HITS_MS + 400, LAPTOP).before.filter((mark) => mark.kind === 'art');
    expect(rocks.length).toBeGreaterThan(30);
    // Right across, and up to the top.
    expect(Math.min(...rocks.map(({ x }) => x))).toBeLessThan(40);
    expect(Math.max(...rocks.map(({ x }) => x))).toBeGreaterThan(LAPTOP.wide - 40);
    expect(Math.min(...rocks.map(({ y }) => y))).toBeLessThan(60);
  });

  it('is heard as it lands, and is quiet by the time it stands alone', () => {
    for (const move of MOVES) {
      const heard = heardBetween(move, 0, TRIED_ON_YOU_MS);
      expect(heard.some(({ at }) => Math.abs(at - HITS_MS) <= 100), move).toBe(true);
      expect(heard.every(({ at }) => at >= GOES_IN_MS && at < ALONE_FROM_MS), move).toBe(true);
      // A frame at a time says each of them once.
      expect(EVERY_STEP.flatMap((ms) => heardBetween(move, ms, ms + 15)), move).toEqual([...heard].sort((a, b) => a.at - b.at));
    }
  });

  it('only stands there where less motion is asked for', () => {
    for (const ms of EVERY_STEP) {
      expect(triedAt('Surf', ms, LAPTOP, true)).toMatchObject({ behind: [], before: [], x: 0, y: 0, white: 0, lifted: 0, slid: 0, shake: { x: 0, y: 0 } });
    }
  });
});
