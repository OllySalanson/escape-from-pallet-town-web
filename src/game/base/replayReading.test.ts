import { describe, expect, it } from 'vitest';
import { districtAt, districtsForMap } from '../world/districts';
import { blueReadsTheRaid, oakSeesTheChase } from './replayReading';

const VALE = 'greystone-vale';

/** A walk through the first tile of each of these districts of the vale, in order. */
function through(count: number): { readonly mapId: string; readonly points: readonly number[] } {
  const districts = districtsForMap(VALE).filter((district) => district.areas.length > 0).slice(0, count);
  const points = districts.flatMap((district) => {
    const area = district.areas[0];
    return [area.x, area.y];
  });
  return { mapId: VALE, points };
}

/**
 * BLUE reads the replay like homework (the first-hour plan: "Market,
 * fountain, south lane. Predictable."): the places the walk went through, in
 * the order it reached them, and his verdict, in one box.
 */
describe('BLUE reading the last raid', () => {
  it('names the places the walk went through, in order, and says it was predictable', () => {
    const trail = through(3);
    // Each place once, in the order it was first reached.
    const names = [...new Set([0, 2, 4].map((at) => districtAt(VALE, { x: trail.points[at], y: trail.points[at + 1] })!.name))];
    expect(blueReadsTheRaid({ marks: [], trail }, VALE)).toBe(`BLUE: "${names.join(', ')}. Predictable."`);
  });

  it('keeps to the first, one from the middle and the last of a long walk, in one box', () => {
    const trail = through(9);
    const line = blueReadsTheRaid({ marks: [], trail }, VALE)!;
    expect(line.length).toBeLessThanOrEqual(68);
    expect(line).toMatch(/^BLUE: ".+\. Predictable\."$/);
    const first = districtAt(VALE, { x: trail.points[0], y: trail.points[1] })!.name;
    const last = districtAt(VALE, { x: trail.points[16], y: trail.points[17] })!.name;
    expect(line).toContain(last);
    expect(line.includes(first) || line.split(',').length <= 2).toBe(true);
  });

  it('says nothing of a walk on another map, or none', () => {
    expect(blueReadsTheRaid({ marks: [], trail: through(3) }, 'pallet-town')).toBeNull();
    expect(blueReadsTheRaid(undefined, VALE)).toBeNull();
  });
});

/**
 * Oak names the red line, and who drew it, by name: "The red's him" and "That
 * gasp was him" left a newcomer to work out both (the first-hour tester, 7 Dec 2026).
 */
describe('Oak naming the red line', () => {
  const chase = (by: string, gasped: boolean) => ({ marks: [], trail: through(3), chase: { points: [1, 2], times: [0], by, gasped } });

  it('points at the red trail and names BLUE, gasp or none', () => {
    expect(oakSeesTheChase(chase('blue', true))).toBe(`OAK: "BLUE's red trail: right behind you."`);
    expect(oakSeesTheChase(chase('blue', false))).toBe(`OAK: "BLUE's red trail: right behind you."`);
  });

  it('names anybody else, and a hunter it cannot name as one', () => {
    expect(oakSeesTheChase(chase('lorelei', true))).toBe(`OAK: "LORELEI's red trail: right behind you."`);
    expect(oakSeesTheChase(chase('somebody', false))).toBe(`OAK: "A hunter's red trail: right behind you."`);
  });

  it('never says a hunter the player beat was behind them all the way', () => {
    // The first-hour playtest of 2 Dec 2026 beat LORELEI and was told she had been.
    const beaten = { marks: [], trail: through(3), chase: { points: [1, 2], times: [0], by: 'lorelei', gasped: true, beaten: true } };
    expect(oakSeesTheChase(beaten)).toBe(`OAK: "LORELEI's red trail: caught up, and lost!"`);
  });

  it('says nothing where nobody was after the player', () => {
    expect(oakSeesTheChase({ marks: [], trail: through(3) })).toBeNull();
    expect(oakSeesTheChase(undefined)).toBeNull();
  });
});
