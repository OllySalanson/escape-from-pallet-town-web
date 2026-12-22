import { describe, expect, it } from 'vitest';
import { MOVE_CATALOGUE } from '../pokemon/moveCatalogue';
import { MOVE_ART, moveArtSheet, paintMoveArt } from './moveArt';
import { MOVE_AFTER_MS, moveBits, moveLook, type MoveLook } from './moveMotion';

const LANDS = 420;
const move = (identifier: string) => {
  const found = MOVE_CATALOGUE[identifier];
  if (!found) throw new Error(`no move called ${identifier}`);
  return found;
};
const EVERY_LOOK = [...new Set(Object.values(MOVE_CATALOGUE).map(moveLook))].filter((look): look is MoveLook => look !== null);

describe('what a move looks like', () => {
  it('gives the first moves a new player meets a look of their own', () => {
    const first = { ember: 'fire', bubble: 'bubbles', 'vine-whip': 'whip', 'leech-seed': 'seeds', scratch: 'claws', tackle: 'blow', growl: 'voice', 'quick-attack': 'dash', peck: 'peck', gust: 'gust', 'poison-sting': 'sting', 'string-shot': 'thread', 'sand-attack': 'sand', 'thunder-shock': 'spark', absorb: 'sip', 'low-kick': 'sweep' };
    for (const [name, look] of Object.entries(first)) {
      expect(moveLook(move(name)), name).toBe(look);
    }
  });

  it('lends a type\'s look to a move that hits, never to one that only helps its user', () => {
    expect(moveLook(move('flamethrower'))).toBe('fire');
    expect(moveLook(move('sunny-day'))).toBeNull();
    expect(moveLook(move('swords-dance'))).toBeNull();
  });
});

describe('how it moves', () => {
  const to = { x: 113, y: -36 };

  it.each(EVERY_LOOK)('%s is there around the blow, and gone soon after it', (look) => {
    const seen = Array.from({ length: 12 }, (_each, index) => moveBits(look, LANDS - 60 + index * 15, LANDS, to).length);
    expect(Math.max(...seen)).toBeGreaterThan(0);
    expect(moveBits(look, LANDS + MOVE_AFTER_MS, LANDS, to)).toEqual([]);
    expect(moveBits(look, -1, LANDS, to)).toEqual([]);
  });

  it.each(EVERY_LOOK)('%s asks only for pictures there are, and never for many', (look) => {
    const { cells } = moveArtSheet();
    for (let since = 0; since < LANDS + MOVE_AFTER_MS; since += 10) {
      for (const aim of [to, { x: -to.x, y: -to.y }]) {
        const bits = moveBits(look, since, LANDS, aim);
        expect(bits.length).toBeLessThanOrEqual(70);
        bits.forEach((bit) => expect(cells.has(`${bit.art}-${bit.frame}`), `${bit.art}-${bit.frame}`).toBe(true));
      }
    }
  });

  it("leaves its star out of a blow that has a big hit's own, and nothing else", () => {
    const at = (starred: boolean) => moveBits('whip', LANDS + 20, LANDS, to, starred);
    expect(at(false).filter(({ art }) => art === 'star')).toHaveLength(1);
    expect(at(true)).toEqual(at(false).filter(({ art }) => art !== 'star'));
  });

  it.each(['fire', 'bubbles', 'water', 'leaves', 'sting', 'sand', 'seeds'] as const)('the first of %s gets there as the blow lands', (look) => {
    const first = moveBits(look, LANDS - 1, LANDS, to)[0];
    expect(Math.hypot(first.x - to.x, first.y - to.y)).toBeLessThan(24);
    const before = moveBits(look, LANDS - 120, LANDS, to)[0];
    expect(Math.hypot(before.x - to.x, before.y - to.y)).toBeGreaterThan(30);
  });
});

describe('the pictures', () => {
  it('are whole: every row as long as the rest, every letter a colour', () => {
    for (const [name, frames] of Object.entries(MOVE_ART)) {
      frames.forEach((rows) => expect(new Set(rows.map((row) => row.length)).size, name).toBe(1));
    }
    paintMoveArt((_x, _y, ink) => expect(ink).toMatch(/^#[0-9a-f]{6}$/));
  });
});
