import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BASE_STAGE_WIDTH } from '../display/stage';
import { trainerPicSpot } from '../scenes/battlePresentation';
import { AGATHA_SHADOW_SHEET } from '../ui/AgathaStands';
import { AgathaStanding, CELLS, STANDS_X } from './agathaStands';

const SPOTS = { yours: { x: 81, ground: 175 }, his: { x: 245, ground: 90 } };
/** Everything that is seen of her shadow over this long, a frame at a time. */
const over = (agatha: AgathaStanding, ms: number, frame = 16) => {
  const seen = [];
  for (let at = 0; at < ms; at += frame) {
    agatha.update(Math.min(frame, ms - at));
    seen.push(agatha.seen(SPOTS).shadow);
  }
  return seen;
};
const last = <T>(all: readonly T[]): T => all[all.length - 1];

describe("AGATHA's shadow", () => {
  it('is hers, at her feet, and then it opens its eyes', () => {
    const agatha = new AgathaStanding('level');
    expect(last(over(agatha, 300))).toMatchObject({ cell: CELLS.hers, x: STANDS_X, y: SPOTS.his.ground });
    expect(last(over(agatha, 1000))).toMatchObject({ cell: CELLS.wakes, x: STANDS_X });
  });

  it('is out over the grass with its teeth in it as a blow of hers lands, and goes back', () => {
    const agatha = new AgathaStanding('level');
    over(agatha, 1000);
    agatha.aims(300);
    const comes = over(agatha, 290);
    expect(comes.every((shadow) => shadow?.cell === CELLS.darts)).toBe(true);
    const lands = last(over(agatha, 32))!;
    expect(lands.cell).toBe(CELLS.bites);
    expect(lands.x).toBeLessThan(200);
    expect(lands.x).toBeGreaterThan(SPOTS.yours.x + 40);
    expect(last(over(agatha, 1000))).toMatchObject({ cell: CELLS.wakes, x: STANDS_X });
  });

  it('ducks at a blow of yours', () => {
    const agatha = new AgathaStanding('level');
    over(agatha, 1000);
    agatha.struck();
    expect(last(over(agatha, 100))!.cell).toBe(CELLS.ducks);
    expect(last(over(agatha, 400))!.cell).toBe(CELLS.wakes);
  });

  it('stays out there and grins while you are losing', () => {
    const agatha = new AgathaStanding('level');
    agatha.turned('behind');
    const seen = over(agatha, 2000);
    expect(new Set(seen.map((shadow) => shadow!.cell))).toEqual(new Set([CELLS.grins]));
    expect(last(seen)!.x).toBeLessThan(200);
  });

  it('is back with her when you are winning, and then behind her, shaking', () => {
    const agatha = new AgathaStanding('level');
    agatha.turned('ahead');
    expect(last(over(agatha, 500))).toMatchObject({ cell: CELLS.worries });
    agatha.turned('nearly');
    agatha.struck();
    const hides = over(agatha, 600);
    expect(hides.every((shadow) => shadow!.cell === CELLS.peeps && STANDS_X - shadow!.x < 20)).toBe(true);
    expect(new Set(hides.map((shadow) => shadow!.x)).size).toBe(2);
  });

  it('is behind her from the start in a fight come back to after that', () => {
    expect(over(new AgathaStanding('ahead', false, true), 600).every((shadow) => shadow!.cell === CELLS.peeps)).toBe(true);
  });

  it('is on its feet at the last blow, and off over the whole field without her, with one look back', () => {
    const agatha = new AgathaStanding('level');
    agatha.turned('last');
    expect(last(over(agatha, 1500))).toMatchObject({ cell: CELLS.frights, hop: 0 });
    agatha.shoos();
    // And nothing has it back.
    agatha.turned('level');
    agatha.aims(300);
    const goes = over(agatha, 5000);
    const seen = goes.filter((shadow) => shadow !== null);
    expect(new Set(seen.map(({ cell }) => cell))).toEqual(new Set([CELLS.tiptoes, CELLS.tiptoed, CELLS.looksBack]));
    expect(seen.every(({ x }, at) => at === 0 || x <= seen[at - 1].x)).toBe(true);
    expect(last(goes)).toBeNull();
    expect(seen.length * 16).toBeLessThan(4200);
  });

  it('with less motion asked for is where it is, and then it is not', () => {
    const agatha = new AgathaStanding('level', true);
    agatha.turned('nearly');
    expect(new Set(over(agatha, 600).map((shadow) => shadow!.x)).size).toBe(1);
    // It is behind her until her blow lands, and out there when it has.
    agatha.aims(320);
    expect(over(agatha, 304).every((shadow) => shadow!.cell === CELLS.peeps)).toBe(true);
    expect(last(over(agatha, 32))).toMatchObject({ cell: CELLS.bites });
    agatha.turned('last');
    expect(over(agatha, 600).every((shadow) => shadow!.hop === 0)).toBe(true);
    agatha.shoos();
    expect(last(over(agatha, 16))).toBeNull();
  });

  it('ships a picture for each of them, and she is whole on the narrowest screen', () => {
    expect(STANDS_X + 18 * trainerPicSpot().scale).toBeLessThanOrEqual(BASE_STAGE_WIDTH);
    const file = readFileSync(join(process.cwd(), 'public', AGATHA_SHADOW_SHEET.path));
    expect([file.readUInt32BE(16), file.readUInt32BE(20)]).toEqual([AGATHA_SHADOW_SHEET.width * Object.keys(CELLS).length, AGATHA_SHADOW_SHEET.height]);
  });
});
