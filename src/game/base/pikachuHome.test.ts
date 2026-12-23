import { describe, expect, it } from 'vitest';
import type { GridPosition } from '../movement/gridMovement';
import { SUN_HAT_ART } from '../look/sunHat';
import { GIRLS_HAT_TOP, inHerHat } from '../look/girlsHat';
import { COMES_IN_MS } from './closeUp';
import {
  GIRL_THERE_MS,
  PIKACHU_CAUGHT_MS,
  PIKACHU_DROPS_MS,
  PIKACHU_HOME_MS,
  PIKACHU_JUMPS_MS,
  PIKACHU_LANDS_MS,
  PIKACHU_SEEN_MS,
  RUNS_MS,
  broughtDown,
  girlHops,
  heldClearOfHim,
  inFromTheEdge,
  stepsBack,
  pikachuAt,
  runsAlong,
  seesHimComing,
  wayToThem,
} from './pikachuHome';

const HEAD = { x: 100, y: 80 };
const HERS = { x: 116, y: 90 };

describe('PIKACHU comes home, on your head (Olly, 23 Dec 2026)', () => {
  it('lands, is run to, and jumps, in that order, and in under three seconds', () => {
    const order = [0, PIKACHU_LANDS_MS, PIKACHU_SEEN_MS, GIRL_THERE_MS, PIKACHU_JUMPS_MS, PIKACHU_CAUGHT_MS, PIKACHU_HOME_MS];
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(PIKACHU_HOME_MS).toBeLessThan(3000);
    // Somebody in a hurry has seen who it is, and no more than a second has gone.
    expect(PIKACHU_SEEN_MS).toBeGreaterThan(PIKACHU_LANDS_MS);
    expect(PIKACHU_SEEN_MS).toBeLessThanOrEqual(1000);
  });

  it('is brought straight down by a key, still seen landing and sat there, and by no key after that', () => {
    expect(broughtDown(0)).toBe(PIKACHU_LANDS_MS - PIKACHU_DROPS_MS);
    expect(broughtDown(PIKACHU_LANDS_MS - 1)).toBe(PIKACHU_LANDS_MS - 1);
    expect(broughtDown(PIKACHU_HOME_MS)).toBe(PIKACHU_HOME_MS);
    // From the first press of somebody pressing all the way, to TEAM PLANET's film.
    expect(PIKACHU_SEEN_MS - broughtDown(0)).toBeLessThanOrEqual(330);
    expect(PIKACHU_SEEN_MS - PIKACHU_LANDS_MS).toBeGreaterThanOrEqual(200);
  });

  it('comes out of the sky onto their head, and is over hers at the end of it', () => {
    expect(pikachuAt(0, HEAD, HERS).y).toBeLessThan(HEAD.y - 130);
    expect(pikachuAt(PIKACHU_LANDS_MS, HEAD, HERS)).toMatchObject(HEAD);
    // Never under the top of the head he is on.
    for (let ms = 0; ms < PIKACHU_JUMPS_MS; ms += 10) {
      expect(pikachuAt(ms, HEAD, HERS).y, `${ms}ms`).toBeLessThanOrEqual(HEAD.y);
      expect(pikachuAt(ms, HEAD, HERS).x).toBe(HEAD.x);
    }
    for (let ms = PIKACHU_CAUGHT_MS; ms < PIKACHU_HOME_MS; ms += 10) {
      expect(pikachuAt(ms, HEAD, HERS).x).toBe(HERS.x);
      expect(pikachuAt(ms, HEAD, HERS).y).toBeLessThanOrEqual(HERS.y);
    }
  });

  it('moves in whole pixels, and never further in a frame than the eye can follow', () => {
    let was = pikachuAt(PIKACHU_LANDS_MS, HEAD, HERS);
    for (let ms = PIKACHU_LANDS_MS; ms < PIKACHU_HOME_MS; ms += 16) {
      const now = pikachuAt(ms, HEAD, HERS);
      expect(Number.isInteger(now.x) && Number.isInteger(now.y), `${ms}ms`).toBe(true);
      expect(Math.hypot(now.x - was.x, now.y - was.y), `${ms}ms`).toBeLessThan(8);
      was = now;
    }
  });

  it('looks the wrong way for her first, and then at her', () => {
    const ways = [700, 900, 1200].map((ms) => pikachuAt(ms, HEAD, HERS).facing);
    expect(ways).toEqual(['down', 'left', 'right']);
    expect(pikachuAt(1200, HEAD, { x: 84, y: 90 }).facing).toBe('left');
  });

  it('has the "!" up until he lands on it', () => {
    expect([0, 200, PIKACHU_LANDS_MS - 1, PIKACHU_LANDS_MS].map(seesHimComing)).toEqual([false, true, true, false]);
  });

  it('has her stood still until he is hers', () => {
    expect(girlHops(PIKACHU_CAUGHT_MS)).toBe(0);
    expect(Math.max(...Array.from({ length: 40 }, (_each, index) => girlHops(PIKACHU_CAUGHT_MS + index * 20)))).toBeGreaterThan(2);
  });

  it('has her run to them a tile at a time, facing the way she goes', () => {
    const path = [{ x: 9, y: 5 }, { x: 8, y: 5 }, { x: 7, y: 5 }];
    expect(runsAlong(path, -500)).toMatchObject({ x: 9, y: 5, facing: 'left', there: false });
    expect(runsAlong(path, RUNS_MS * 1.5)).toMatchObject({ x: 7.5, y: 5, facing: 'left', there: false });
    expect(runsAlong(path, RUNS_MS * 9)).toMatchObject({ x: 7, y: 5, facing: 'left', there: true });
  });

  it('brings her from out of sight to beside them, across the screen if she can', () => {
    const you = { x: 20, y: 20 };
    const seen = (tile: GridPosition): boolean => Math.abs(tile.x - 20) <= 6 && Math.abs(tile.y - 20) <= 5;
    const path = wayToThem(you, () => true, seen)!;
    expect(seen(path[0])).toBe(false);
    expect(path.slice(1).every(seen)).toBe(true);
    expect(path[path.length - 1].y).toBe(20);
    expect(Math.abs(path[path.length - 1].x - 20)).toBe(1);
    path.slice(1).forEach((tile, index) => expect(Math.abs(tile.x - path[index].x) + Math.abs(tile.y - path[index].y)).toBe(1));
    // Shut in on both sides, she stands under them; shut in altogether, she does not come.
    const sides = ({ x, y }: GridPosition): boolean => y !== 20 || x > 21 || x < 19;
    expect(wayToThem(you, sides, seen)!.at(-1)).toEqual({ x: 20, y: 21 });
    expect(wayToThem(you, () => false, seen)).toBeNull();
    // And never through them.
    expect(path.some((tile) => tile.x === 20 && tile.y === 20)).toBe(false);
  });

  it('has her come in from just out of the picture, however far off she set out', () => {
    const you = { x: 20, y: 20 };
    const way = Array.from({ length: 16 }, (_each, index) => ({ x: 36 - index, y: 20 }));
    const comes = inFromTheEdge(way, you, { across: 10, down: 6 });
    // The first tile of it is out of the close view and the next is not, and it ends where the whole way does.
    expect([comes[0], comes[1], comes.at(-1)]).toEqual([{ x: 27, y: 20 }, { x: 26, y: 20 }, way.at(-1)]);
    // And the view is in close before she sets off.
    expect(GIRL_THERE_MS - (comes.length - 1) * RUNS_MS).toBeGreaterThan(COMES_IN_MS);
    // Never far enough off to be out of it, she comes all of the way there is.
    expect(inFromTheEdge(way.slice(-3), you, { across: 10, down: 6 })).toEqual(way.slice(-3));
  });

  it('has her father make room for her, where he has the only place beside them', () => {
    const [you, him] = [{ x: 20, y: 20 }, { x: 21, y: 20 }];
    const shut = (...tiles: string[]) => ({ x, y }: { x: number; y: number }): boolean => !tiles.includes(`${x},${y}`);
    // The promenade: their partner on one side, a bench under them, and him on the other side.
    const promenade = shut('19,20', '20,21', '21,21', '21,20');
    expect(wayToThem(you, promenade, ({ x }) => x < 32), 'nowhere for her').toBeNull();
    const back = stepsBack(him, you, promenade)!;
    expect(back).toEqual([him, { x: 21, y: 19 }, { x: 22, y: 19 }]);
    const way = wayToThem(you, (tile) => (tile.x === him.x && tile.y === him.y) || (promenade(tile) && !back.some(({ x, y }) => x === tile.x && y === tile.y)), ({ x }) => x < 32)!;
    expect(way.at(-1), 'and then where he was').toEqual(him);
    // Round what is there, and nowhere at all if there is nothing for it.
    expect(stepsBack(him, you, shut('21,19'))).toEqual([him, { x: 22, y: 20 }, { x: 22, y: 19 }]);
    expect(stepsBack(him, you, shut('22,19'))).toEqual([him, { x: 21, y: 19 }]);
    expect(stepsBack(him, you, shut('21,19', '22,20'))).toBeNull();
  });

  it('has everything else the player brought home held clear of his ears, where the window has room', () => {
    expect(heldClearOfHim(200, 100)).toBe(16);
    expect(heldClearOfHim(110, 100)).toBe(8);
    expect(heldClearOfHim(101, 100)).toBe(0);
    expect(heldClearOfHim(90, 100)).toBe(0);
  });

  it('puts her own hat on her, over every step of her walk', () => {
    const [width, height] = [64, 128];
    const bare = new Uint8ClampedArray(width * height * 4).fill(255);
    const hatted = inHerHat(bare, width);
    const colourAt = (x: number, y: number): number => {
      const at = (y * width + x) * 4;
      return (hatted[at] << 16) | (hatted[at + 1] << 8) | hatted[at + 2];
    };
    const band = [SUN_HAT_ART.colours.C, SUN_HAT_ART.colours.D];
    for (let row = 0; row < 4; row += 1) {
      for (let column = 0; column < 4; column += 1) {
        const middle = Array.from({ length: 9 }, (_each, y) => colourAt(column * 16 + 8, row * 32 + GIRLS_HAT_TOP + y));
        expect(middle.some((colour) => band.includes(colour)), `row ${row}, step ${column}`).toBe(true);
        // Nothing of her stands out over it.
        expect(hatted[(row * 32 * width + column * 16 + 8) * 4 + 3]).toBe(0);
      }
    }
  });
});
