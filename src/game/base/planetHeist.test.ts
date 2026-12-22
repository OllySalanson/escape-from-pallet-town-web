import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { decodePng } from '../testing/pngPixels';
import { ICON_NAMES } from '../ui/icons';
import { getCharacterDesign } from '../world/characterDesigns';
import { ladderErrand } from '../world/missionWalk';
import { podiumHole } from './arenaHall';
import { CLOUD_BANK_COUNT } from './harbourCloud';
import { OPENING_MS, openingFrame } from './hallOpening';
import { FOLLOWER_SPECIES } from './partner';
import {
  HEIST_MS,
  PIKACHU_TAKEN,
  PLANET_SACK,
  PLANET_SHIP,
  PLANET_SHIP_PATH,
  PLANET_THINGS_PATH,
  RIDING,
  RING_STARTS_MS,
  robberAt,
  ROBBERS,
  shipAt,
  SHIP_RESTS_AT,
  shipIsDown,
  stillTaken,
  THINGS_TAKEN,
  thingOnRing,
} from './planetHeist';
import { OAK_AT_THE_RAIL, RAIL_BALLS } from './starterTable';

const PUBLIC_ROOT = join(__dirname, '../../../public');
/** The hall's view at rest on the smallest window a laptop or a phone gives it: 240 pixels of the game tall. */
const VIEW_HEIGHT = 240;
const rest = { view: { x: 568, y: 836 }, eye: { x: 568, y: 904 } };

describe("TEAM PLANET's getaway, before Oak says a word", () => {
  it('has their ship on the screen from the first look down to the rail, going away all the way', () => {
    let last = shipAt(0);
    expect(last).toMatchObject({ size: 'near', scale: 1 });
    for (let ms = 0; ms <= OPENING_MS + 500; ms += 1000 / 60) {
      const ship = shipAt(ms);
      const { view } = openingFrame(ms, rest);
      const { height } = PLANET_SHIP[ship.size].hull;
      expect(Math.abs(ship.y - view.y) + (height * ship.scale) / 2, `${ms}ms`).toBeLessThanOrEqual(VIEW_HEIGHT / 2);
      expect(ship.y).toBeGreaterThanOrEqual(last.y);
      expect(PLANET_SHIP[ship.size].hull.height * ship.scale).toBeLessThanOrEqual(PLANET_SHIP[last.size].hull.height * last.scale + 0.001);
      last = ship;
    }
    // Down there from then on, and for anybody who comes back to the rail before the first jump.
    expect(last).toEqual({ ...SHIP_RESTS_AT, size: 'far', scale: 1 });
    expect(shipAt(null)).toEqual(last);
  });

  it('hangs in the pit, whole, clear of the wall round it', () => {
    const hole = podiumHole();
    const { width, height } = PLANET_SHIP.far.back;
    for (const [dx, dy] of [[-width / 2, height / 2], [width / 2, height / 2], [0, PLANET_SHIP.far.hull.height / 2]]) {
      const from = { x: (SHIP_RESTS_AT.x + dx - hole.x) / hole.rx, y: (SHIP_RESTS_AT.y + dy - hole.y) / hole.ry };
      expect(Math.hypot(from.x, from.y)).toBeLessThan(1);
    }
  });

  it("carries the town's own things round its ring, never off it", () => {
    for (const { icon } of THINGS_TAKEN) {
      expect(ICON_NAMES, icon).toContain(icon);
    }
    for (const size of ['near', 'far'] as const) {
      const { width, height } = PLANET_SHIP[size].back;
      const sides = new Set<boolean>();
      for (let ms = 0; ms < 9000; ms += 50) {
        RIDING.forEach(({ place }) => {
          const at = thingOnRing(place, ms, size);
          sides.add(at.front);
          expect(Math.abs(at.x)).toBeLessThanOrEqual(width / 2);
          expect(Math.abs(at.y)).toBeLessThanOrEqual(height / 2);
        });
      }
      // In front of the hull and behind it, both: a ring, not a row.
      expect(sides.size).toBe(2);
    }
  });

  it('has the two who did it at the rail as the view gets there, looking at the player, and over it while Oak talks', () => {
    for (const robber of ROBBERS) {
      expect(getCharacterDesign(robber.design).description).toMatch(/Team Planet/);
      // On the rail's own row, in nobody's place and off every ball.
      expect(robber.tile.y).toBe(RAIL_BALLS.y);
      expect(robber.tile.x < RAIL_BALLS.x || robber.tile.x >= RAIL_BALLS.x + RAIL_BALLS.width).toBe(true);
      expect(robber.tile.x).not.toBe(OAK_AT_THE_RAIL.x);
      expect(robberAt(robber, OPENING_MS)).toMatchObject({ facing: 'down', alpha: 1 });
      // Long enough to be seen, and gone before anybody could have walked up to them.
      expect(robber.goesAtMs).toBeGreaterThanOrEqual(OPENING_MS + 500);
      expect(robberAt(robber, robber.goesAtMs + 100)).toMatchObject({ facing: 'up', step: true });
      expect(robberAt(robber, HEIST_MS)).toBeNull();
    }
    expect(HEIST_MS).toBeLessThanOrEqual(OPENING_MS + 2000);
  });

  // The film takes PIKACHU last and up close, and a newcomer asked whether they
  // were getting him back: he was nowhere on the ship in the pit (22 Dec 2026).
  it("has the little girl's PIKACHU on its ring from the first look to the last mission, clear of what rides beside him", () => {
    expect(FOLLOWER_SPECIES).toContain(PIKACHU_TAKEN.species);
    const on = (missionsHome: number): string[] => RIDING.filter((thing) => stillTaken(thing, missionsHome)).map(({ name }) => name);
    expect(on(0)).toContain('pikachu');
    expect(on(CLOUD_BANK_COUNT - 1)).toEqual(['pikachu']);
    expect(on(CLOUD_BANK_COUNT)).toEqual([]);
    for (const { place, name } of RIDING) {
      expect(name === 'pikachu' || Math.abs(place - PIKACHU_TAKEN.place) >= 1 / 13, name).toBe(true);
    }
  });

  it("shows JOY's bag and PIKACHU from the first frame of it, neither behind the hull, and him in front of everything", () => {
    for (const size of ['near', 'far'] as const) {
      for (const name of ['medicine-bag', 'pikachu']) {
        const at = thingOnRing(RIDING.find((thing) => thing.name === name)!.place, RING_STARTS_MS, size);
        expect(at.front || Math.abs(at.x) - 4 >= PLANET_SHIP[size].hull.width / 2, `${name}, ${size}`).toBe(true);
      }
      // Far enough round that he is neither out at the ring's tip, where it bunches, nor across the hull's P.
      const him = thingOnRing(PIKACHU_TAKEN.place, RING_STARTS_MS, size);
      expect(him.front).toBe(true);
      expect(Math.abs(him.x) / (PLANET_SHIP[size].back.width / 2)).toBeGreaterThan(0.45);
      expect(Math.abs(him.x) / (PLANET_SHIP[size].back.width / 2)).toBeLessThan(0.85);
    }
  });

  it('has one the fewer on its ring for each of the first missions home, and is gone with the last of what they took', () => {
    const on = (missionsHome: number): string[] => RIDING.filter((thing) => stillTaken(thing, missionsHome)).map(({ name }) => name);
    expect(on(0)).toHaveLength(RIDING.length);
    [1, 2, 3, 4].forEach((home) => {
      expect(on(home)).toHaveLength(RIDING.length - home);
      expect(on(home)).not.toContain(ladderErrand(home).itemId);
    });
    for (let home = 1; home <= CLOUD_BANK_COUNT; home += 1) {
      expect(on(home).length).toBeLessThanOrEqual(on(home - 1).length);
      // A ship in the pit has something of the town's on it, and one with nothing is not there.
      expect(shipIsDown(home)).toBe(on(home).length > 0);
    }
  });

  it('goes over the rail and down, not up and back', () => {
    const [robber] = ROBBERS;
    let last = 0;
    for (let ms = robber.goesAtMs; ; ms += 1000 / 60) {
      const pose = robberAt(robber, ms);
      if (!pose) {
        break;
      }
      expect(pose.rise).toBeGreaterThanOrEqual(last);
      last = pose.rise;
    }
    expect(last).toBeGreaterThan(20);
  });
});

describe("TEAM PLANET's art", () => {
  it('has a picture under every cut, and nothing cut off its sheet', () => {
    const ship = decodePng(readFileSync(join(PUBLIC_ROOT, PLANET_SHIP_PATH)));
    const things = decodePng(readFileSync(join(PUBLIC_ROOT, PLANET_THINGS_PATH)));
    const cuts = [
      ...[PLANET_SHIP.near, PLANET_SHIP.far].flatMap(({ back, hull, front }) => [back, hull, front].map((cut) => ({ sheet: ship, cut }))),
      ...[PLANET_SACK, ...RIDING.map(({ small }) => small)].map((cut) => ({ sheet: things, cut })),
    ];
    for (const { sheet, cut } of cuts) {
      expect(cut.x + cut.width).toBeLessThanOrEqual(sheet.width);
      expect(cut.y + cut.height).toBeLessThanOrEqual(sheet.height);
      let inked = 0;
      for (let y = cut.y; y < cut.y + cut.height; y += 1) {
        for (let x = cut.x; x < cut.x + cut.width; x += 1) {
          inked += sheet.at(x, y)[3] > 0 ? 1 : 0;
        }
      }
      expect(inked, JSON.stringify(cut)).toBeGreaterThan(8);
    }
  });

  it('is recorded in the provenance file', () => {
    const provenance = readFileSync(join(PUBLIC_ROOT, 'assets/ASSET_PROVENANCE.md'), 'utf8');
    for (const file of ['characters/planet-grunt.png', 'characters/planet-grunt-woman.png', 'planet-ship.png', 'team-planet.png']) {
      expect(provenance).toContain(file);
    }
  });
});
