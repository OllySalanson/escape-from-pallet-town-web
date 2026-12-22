import { describe, expect, it } from 'vitest';
import { BUBBLE } from '../base/learnRoomArt';
import { MOVE_CATALOGUE } from '../pokemon/moveCatalogue';
import { moveLook } from './moveMotion';
import { moveSign, paintBit, shownBits, SHOWN_LANDS_MS, type SignBit } from './moveSigns';

const MOVES = Object.entries(MOVE_CATALOGUE);
const pixelsOf = (bits: readonly SignBit[]): Map<string, string> => {
  const seen = new Map<string, string>();
  bits.forEach((bit) => paintBit(bit, bit.x, bit.y, (x, y, ink) => seen.set(`${x},${y}`, ink)));
  return seen;
};

describe("a move's own picture", () => {
  it('is there for every move in the game, in ink that is known, and inside its bubble', () => {
    const faults: string[] = [];
    for (const [name, move] of MOVES) {
      const pixels = pixelsOf(moveSign(move));
      if (pixels.size < 12) faults.push(`${name} is ${pixels.size} pixels of picture`);
      if ([...pixels.values()].some((ink) => !/^#[0-9a-f]{6}$/i.test(ink ?? ''))) faults.push(`${name} has a letter with no ink`);
      const furthest = Math.max(...[...pixels.keys()].map((at) => Math.hypot(...(at.split(',').map((n) => Number(n) + 0.5) as [number, number]))));
      if (furthest > BUBBLE / 2 - 0.4) faults.push(`${name} reaches ${furthest.toFixed(1)} from the middle`);
    }
    expect(faults).toEqual([]);
  });

  it('tells the first moves a new player has apart', () => {
    const first = ['tackle', 'growl', 'scratch', 'ember', 'tail-whip', 'thunder-shock', 'quick-attack', 'sand-attack', 'gust', 'vine-whip', 'bubble', 'string-shot'];
    const drawn = first.map((name) => [...pixelsOf(moveSign(MOVE_CATALOGUE[name]))].join('|'));
    expect(new Set(drawn).size).toBe(first.length);
  });

  it('has more in it the harder the move hits', () => {
    for (const kind of [
      ['tackle', 'headbutt', 'double-edge'],
      ['ember', 'fire-punch', 'flamethrower'],
      ['powder-snow', 'aurora-beam', 'ice-beam'],
      ['water-gun', 'surf'],
      ['thunder-shock', 'thunder-punch', 'thunderbolt'],
      ['razor-leaf', 'solar-beam'],
      ['psybeam', 'psychic'],
    ]) {
      const sizes = kind.map((name) => pixelsOf(moveSign(MOVE_CATALOGUE[name])).size);
      expect(sizes, kind.join(', ')).toEqual([...new Set(sizes)].sort((a, b) => a - b));
    }
  });

  it('points up for a stat that rises and down for one that falls', () => {
    const widest = (name: string) => {
      const rows = moveSign(MOVE_CATALOGUE[name])[0].rows.map((row) => [...row].filter((letter) => letter !== '.').length);
      return rows.indexOf(Math.max(...rows)) / rows.length;
    };
    expect(widest('growth')).toBeLessThan(0.5 + 0.01);
    expect(widest('tail-whip')).toBeGreaterThan(0.4);
    expect(pixelsOf(moveSign(MOVE_CATALOGUE.growth))).not.toEqual(pixelsOf(moveSign(MOVE_CATALOGUE['tail-whip'])));
  });
});

describe('a move done to be looked at', () => {
  const to = { x: -76, y: -40 };
  it('is in the air on the way there, and over a moment after', () => {
    for (const [name, move] of MOVES) {
      // What is sipped comes back from there, so it is only seen once it has landed.
      const seen = [0.3, 0.5, 0.7, 0.9, 1.2, 1.5].some((share) => shownBits(move, SHOWN_LANDS_MS * share, to).length > 0);
      expect(seen, name).toBe(true);
      expect(shownBits(move, 5000, to), name).toEqual([]);
      expect(shownBits(move, -1, to), name).toEqual([]);
    }
  });

  it('goes to its bubble when it is done to another, and rises round whoever does it when it is done to oneself', () => {
    const other = MOVES.map(([, move]) => move).find((move) => !moveLook(move) && move.name === 'Tail Whip');
    const own = MOVE_CATALOGUE['swords-dance'];
    expect(other && shownBits(other, SHOWN_LANDS_MS - 190, to)[0].x).toBeLessThan(-60);
    expect(shownBits(own, 300, to).every(({ x }) => Math.abs(x) <= 21)).toBe(true);
  });
});
