import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HOME_PIECES } from '../base/generated/homePieces';
import { decodePng } from '../testing/pngPixels';
import { BALL_AT, BULBS, dimAt, glowAt, lightAt, LIGHTS_ON_MS, noteOf, OPENS_MS, RATTLES_MS, snowAt, STAR_DOWN_MS, topAt } from './treeLights';

const TILE = 16;
const sheet = decodePng(readFileSync(new URL('../../../public/assets/frlg-home.png', import.meta.url)));
const { column, row } = HOME_PIECES['home.festiveTree'];
/** What colour the tree is there, by which of the three the bulbs come in it is nearest: null for the tree itself. */
function drawnAt(x: number, y: number): string | null {
  const [red, green, blue, alpha] = sheet.at(column * TILE + x, row * TILE + y);
  if (alpha < 128) return null;
  if (blue > 200 && red < 130) return 'blue';
  if (red > 200 && green > 180 && blue < 120) return 'yellow';
  return red > 200 && green < 100 ? 'red' : null;
}

describe('the lights on the little tree', () => {
  it('are on every bulb that is drawn on it, each in its own colour, and nowhere else', () => {
    const drawn: string[] = [];
    for (let y = 4; y < 25; y += 1) {
      for (let x = 0; x < TILE; x += 1) {
        const colour = drawnAt(x, y);
        if (colour) drawn.push(`${x},${y} ${colour}`);
      }
    }
    expect(BULBS.map(({ x, y, colour }) => `${x},${y} ${colour}`).sort()).toEqual(drawn.sort());
    expect(drawnAt(BALL_AT.x - 1, BALL_AT.y - 1)).toBe('red');
  });

  it('come on from the bottom up, each a note higher, and none above the bell itself', () => {
    BULBS.slice(1).forEach(({ y }, index) => {
      expect(y).toBeLessThanOrEqual(BULBS[index].y);
      expect(noteOf(index + 1)).toBeGreaterThan(noteOf(index));
      expect(lightAt(index + 1)).toBeGreaterThan(lightAt(index));
    });
    expect(noteOf(BULBS.length - 1)).toBeLessThanOrEqual(1);
  });

  it('are off until their turn, bright as they come on, and never go out again', () => {
    expect(glowAt(0, -1)).toBe(0);
    expect(glowAt(0, 0)).toBe(1);
    for (let ms = 0; ms < 20_000; ms += 70) BULBS.forEach((_, index) => expect(glowAt(index, ms)).toBeGreaterThan(0.3));
  });
});

describe('the ball on top of it', () => {
  it('waits for the last light, rattles, and opens on the star', () => {
    expect(RATTLES_MS).toBeGreaterThan(LIGHTS_ON_MS);
    expect(topAt(LIGHTS_ON_MS, null)).toEqual({ rattle: 0, isOpen: false, star: null });
    expect(new Set([0, 70, 140, 200, 270, 330].map((ms) => topAt(RATTLES_MS + ms, null).rattle))).toEqual(new Set([-1, 0, 1]));
    expect(topAt(OPENS_MS + 600, null)).toEqual({ rattle: 0, isOpen: true, star: { up: 4, size: 1 } });
  });

  it('has the star back in it once it is read, and no star at all for somebody quicker than it', () => {
    expect(topAt(OPENS_MS + 600, STAR_DOWN_MS)).toEqual({ rattle: 0, isOpen: false, star: null });
    expect(topAt(OPENS_MS + 1, OPENS_MS - 300).star).toBeNull();
  });

  it('snows once, round the tree, and has the room light again after', () => {
    expect(snowAt(OPENS_MS - 1)).toEqual([]);
    const all = Array.from({ length: 80 }, (_, index) => snowAt(OPENS_MS + index * 30)).flat();
    expect(all.length).toBeGreaterThan(100);
    all.forEach(({ x, y }) => {
      expect(Math.abs(x)).toBeLessThanOrEqual(21);
      expect(y).toBeLessThanOrEqual(36);
    });
    expect(new Set(snowAt(OPENS_MS + 1000).map(({ y }) => y)).size).toBeGreaterThan(8);
    expect(snowAt(OPENS_MS + 3000)).toEqual([]);
    expect(dimAt(5000, null)).toBe(1);
    expect(dimAt(5000, 5000)).toBe(0);
  });
});
