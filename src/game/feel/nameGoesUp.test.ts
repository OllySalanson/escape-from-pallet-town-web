import { describe, expect, it } from 'vitest';
import { PLATE, plateLetters } from '../base/namePlateArt';
import { DROP_MS, FALL_MS, GLEAM_MS, GLINT_EVERY_MS, NameGoesUp, PICTURE, ROUND } from './nameGoesUp';

const FRAME = 16;
const wait = (plate: NameGoesUp, ms: number): void => {
  for (let at = 0; at < ms; at += FRAME) {
    plate.update(FRAME);
  }
};
const picture = (plate: NameGoesUp): Map<string, string> => {
  const drawn = new Map<string, string>();
  plate.draw((x, y, ink) => {
    expect(x >= 0 && y >= 0 && x < PICTURE.width && y < PICTURE.height).toBe(true);
    drawn.set(`${x},${y}`, ink.join());
  });
  return drawn;
};
const same = (a: Map<string, string>, b: Map<string, string>): boolean => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
/** What is drawn off the board: a letter on its way on or off it. */
const inTheAir = (drawn: Map<string, string>): number =>
  [...drawn.keys()].filter((key) => {
    const [x, y] = key.split(',').map(Number);
    return y < ROUND.over || y >= ROUND.over + PLATE.height || x < ROUND.beside || x >= ROUND.beside + PLATE.width;
  }).length;

describe('a name on the plate', () => {
  it.each([['A'], ['MISTY'], ['J. R. OAK'], ['WWWWWWWWWW'], ['MMMMMMMMMM'], ['!!!!!!!!!!']])('has room for %s, in the middle', (name) => {
    const letters = plateLetters(name);
    const [left, right] = [letters[0].x, letters.at(-1)!.x + letters.at(-1)!.width];
    expect(left).toBeGreaterThanOrEqual(3);
    expect(right).toBeLessThanOrEqual(PLATE.width - 2);
    expect(Math.abs(left - (PLATE.width - right))).toBeLessThanOrEqual(3);
  });

  it('goes up a letter at a time, each dropping on, and ends up as it would have stood', () => {
    const plate = new NameGoesUp('');
    plate.update(FRAME);
    for (const typed of ['S', 'SA', 'SAM']) {
      expect(plate.type(typed)).toBe(1);
      plate.update(FRAME);
      expect(inTheAir(picture(plate))).toBeGreaterThan(0);
      wait(plate, DROP_MS);
    }
    wait(plate, 600);
    expect(plate.name).toBe('SAM');
    expect(same(picture(plate), picture(new NameGoesUp('SAM')))).toBe(true);
  });

  it('drops one taken back off the board', () => {
    const plate = new NameGoesUp('SAMM');
    expect(plate.type('SAM')).toBe(-1);
    wait(plate, FALL_MS / 2);
    expect(inTheAir(picture(plate))).toBeGreaterThan(0);
    wait(plate, FALL_MS);
    expect(same(picture(plate), picture(new NameGoesUp('SAM')))).toBe(true);
  });

  it("shakes its head at somebody else's, and stays red until it is changed", () => {
    const plate = new NameGoesUp('ASH');
    const before = picture(plate);
    plate.refuse();
    wait(plate, 1000);
    const red = picture(plate);
    expect(same(red, before)).toBe(false);
    wait(plate, 5000);
    expect(same(picture(plate), red)).toBe(true);
    plate.type('ASHE');
    wait(plate, 1000);
    expect(same(picture(plate), picture(new NameGoesUp('ASHE')))).toBe(true);
  });

  it('is drawn again only while something on it moves', () => {
    const plate = new NameGoesUp('SAM');
    plate.update(FRAME);
    expect(Array.from({ length: 600 }, () => plate.update(FRAME)).some(Boolean)).toBe(false);
    plate.shine();
    expect(plate.update(FRAME)).toBe(true);
    wait(plate, GLEAM_MS);
    expect(plate.update(FRAME)).toBe(false);
  });

  it('catches the sun now and then while it is bare', () => {
    const plate = new NameGoesUp('');
    plate.update(FRAME);
    const drawn = Array.from({ length: Math.ceil((GLINT_EVERY_MS * 2.5) / FRAME) }, () => plate.update(FRAME)).filter(Boolean).length;
    expect(drawn).toBeGreaterThan(20);
    expect(drawn).toBeLessThan(((GLEAM_MS / FRAME) + 4) * 2 + 2);
  });

  it('with less motion asked for is there at once, and keeps still', () => {
    const plate = new NameGoesUp('', true);
    plate.type('SAM');
    plate.update(FRAME);
    expect(same(picture(plate), picture(new NameGoesUp('SAM')))).toBe(true);
    plate.refuse();
    plate.shine();
    plate.update(FRAME);
    expect(Array.from({ length: 600 }, () => plate.update(FRAME)).some(Boolean)).toBe(false);
  });

  it('shows where the next letter goes, until there is no room for one', () => {
    const plate = new NameGoesUp('');
    plate.asking = true;
    plate.update(FRAME);
    expect(same(picture(plate), picture(new NameGoesUp('')))).toBe(false);
    plate.set('WWWWWWWWWW');
    plate.update(FRAME);
    expect(same(picture(plate), picture(new NameGoesUp('WWWWWWWWWW')))).toBe(true);
  });
});
