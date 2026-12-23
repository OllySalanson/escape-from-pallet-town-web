import { describe, expect, it } from 'vitest';
import { STEP_DURATION_MS } from '../movement/stepClock';
import { getWorldMap } from '../worldMap';
import {
  ACROSS_AT_MS,
  CURTAIN_AT_MS,
  DOWN_AT_MS,
  HERMIT_HUT_ERRAND,
  HERMIT_SAYS,
  HUT_FRAMES,
  SEES_YOU_AT_MS,
  dustAt,
  hutAt,
  hutSeat,
  hutTiles,
  landsAcross,
  soapAt,
} from './hermitHut';
import { fileMap } from './playerMaps';
import { ladderErrand, missionRaid, straightLandings } from './missionWalk';
import { planetSightingFor } from './planetSightings';
import { planetStandoffFor } from './planetStandoff';

const TILE = 16;
const { dropped, comingAway, open, sees, curtain, falling, singing } = HUT_FRAMES;

describe("HERMIT BRACKEN's hut, stood on the LIBRARY BOOK (23 Dec 2026)", () => {
  it('is the ninth mission, with nobody of TEAM PLANET in it', () => {
    expect(ladderErrand(9).id).toBe(HERMIT_HUT_ERRAND);
    expect(planetStandoffFor(HERMIT_HUT_ERRAND)).toBeUndefined();
    expect(planetSightingFor(HERMIT_HUT_ERRAND)).toBeUndefined();
  });

  it('is a real hut, and he is the hermit', () => {
    const map = getWorldMap(ladderErrand(9).mapId);
    const hut = hutSeat(map, { x: 0, y: 0 }, { open: () => true })!;
    const file = fileMap(map.id)!.file;
    expect(file.buildings?.filter(({ kind }) => kind === 'hut').map(({ x, y }) => ({ x, y }))).toContainEqual(hut.position);
    expect(file.people?.filter(({ lines }) => lines[0]?.startsWith(HERMIT_SAYS)).map(({ name }) => name)).toEqual(['Hermit Bracken']);
    expect(map.entities.find(({ id }) => id === hut.hermit)?.dialogLines[0]).toContain(HERMIT_SAYS);
    // Its own two tiles by three are the hut's and nothing else's.
    expect(hutTiles(hut.position).every(({ x, y }) => map.layers.detail.tiles[y][x] >= 0 && map.layers.canopy.tiles[y][x] < 0)).toBe(true);
    expect(hutSeat(map, { x: 0, y: 0 }, { open: () => false })).toBeUndefined();
    expect(hutSeat({ ...map, entities: [] }, { x: 0, y: 0 }, { open: () => true })).toBeUndefined();
  });

  it('is stood on the book on every raid out for it, whichever way they come', () => {
    const faults: string[] = [];
    let raids = 0;
    for (const landing of straightLandings(9)) {
      for (let seed = 1; seed <= 12; seed += 1) {
        const raid = missionRaid(9, landing, seed);
        if (!raid) continue;
        raids += 1;
        const { map, thing, plan } = raid;
        const hut = plan.hermitHut;
        const where = `${landing} ${seed}`;
        if (!hut) {
          faults.push(`${where}: no hut`);
          continue;
        }
        if (thing.x !== hut.start.x || thing.y !== hut.start.y) faults.push(`${where}: the book is somewhere else`);
        // Down the length of the front, and to both sides of the door.
        const under = [0, 1].flatMap((down) => [-1, 0].map((across) => ({ x: hut.start.x + across, y: hut.start.y + down })));
        if (!under.every(({ x, y }) => map.collision[y]?.[x] === false)) faults.push(`${where}: it comes down on something`);
        if (plan.trainers.some(({ position }) => under.some(({ x, y }) => position.x === x && position.y === y))) faults.push(`${where}: it comes down on somebody`);
      }
    }
    expect(raids).toBeGreaterThan(12);
    expect(faults).toEqual([]);
  }, 60_000);

  it('drops, has its front come away, and has it down in less time than five steps take', () => {
    expect(hutAt(0, null)).toEqual({ hut: HUT_FRAMES.stood, within: HUT_FRAMES.lamp.stood, front: null });
    expect(hutAt(100, null).hut).toBe(dropped);
    expect(hutAt(300, null).hut).toBe(comingAway);
    expect(hutAt(DOWN_AT_MS, null)).toMatchObject({ hut: open, front: falling.down });
    expect(DOWN_AT_MS).toBeLessThan(STEP_DURATION_MS * 5);
    const seen = Array.from({ length: DOWN_AT_MS }, (_each, ms) => hutAt(ms, null));
    expect(new Set(seen.map(({ front }) => front))).toEqual(new Set([null, falling.edge, falling.over]));
    // The front is on the hut or on its way over, and never both.
    expect(seen.every(({ hut, front }) => (hut === open) === (front !== null))).toBe(true);
  });

  it('has him sing on for a moment with no wall, see you, and go on looking until the curtain', () => {
    expect(singing).toContain(hutAt(DOWN_AT_MS + 10, null).within);
    expect(singing).toContain(hutAt(SEES_YOU_AT_MS - 1, null).within);
    expect(hutAt(SEES_YOU_AT_MS, null).within).toBe(sees);
    expect(hutAt(60_000, null).within).toBe(sees);
    expect(CURTAIN_AT_MS - SEES_YOU_AT_MS).toBeGreaterThanOrEqual(700);
    expect([0, ACROSS_AT_MS / 2, ACROSS_AT_MS, Number.POSITIVE_INFINITY].map((ms) => hutAt(Number.POSITIVE_INFINITY, ms).within)).toEqual([curtain[0], curtain[1], curtain[2], curtain[2]]);
  });

  it('comes down with its doorway on whoever is stood before it, and clear of anybody at the side', () => {
    const position = { x: 10, y: 10 };
    const middle = (position.x + 1) * TILE;
    for (const y of [13, 14]) {
      for (const x of [10, 11]) {
        expect(middle + landsAcross({ position }, { x, y }, TILE)).toBe((x + 0.5) * TILE);
      }
    }
    // Half of it is nineteen pixels, and half of somebody is seven.
    for (const x of [9, 12]) {
      expect(Math.abs(middle + landsAcross({ position }, { x, y: 13 }, TILE) - (x + 0.5) * TILE)).toBeGreaterThanOrEqual(19 + 7);
    }
  });

  it('throws its dust out and has it gone, and has soap in the air as long as he is in there', () => {
    expect(dustAt(-1)).toEqual([]);
    expect(dustAt(1).length).toBeGreaterThan(8);
    expect(dustAt(1_000)).toEqual([]);
    for (let ms = 0; ms < 6_000; ms += 90) {
      const soap = soapAt(ms);
      expect(soap.length).toBeGreaterThan(2);
      expect(soap.every(({ x, y }) => Number.isInteger(x) && Number.isInteger(y) && Math.abs(x) <= 24 && y <= -8)).toBe(true);
    }
  });
});
