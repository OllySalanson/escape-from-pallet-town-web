import { describe, expect, it } from 'vitest';
import { getBaseMapFor } from '../base/baseMap';
import { BASE_TILESET } from '../base/baseTileset';
import type { Direction } from '../movement/gridMovement';
import type { Inked } from './inks';
import { LandPainter } from './landPaint';
import { standLandUp, type LandSource } from './landStanding';
import { DockPainter, UP_MS, atTheEndOfThePier, dockCamera, dockShows, endOfThePlanks, isOpenSea, seatsAlong, type DockKit } from './theDock';
import type { Standing } from './hunterEyes';

const SCREEN = { width: 160, height: 90 };
const SIZE = 48;
const PLANKS = 24;
const layer = (value: number) => ({ tiles: Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => value)), flips: Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => false)) }) as never;
// Planks down to their feet, and sea from there on.
const LAND = standLandUp(
  {
    outdoors: { x: 0, y: 0, width: SIZE, height: SIZE }, layers: { ground: layer(1), overlay: layer(-1), detail: layer(-1) },
    terrain: Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => 'grass')), planted: [], underTheWood: 0xff204020, sea: (_x: number, y: number) => y >= PLANKS,
  } as unknown as LandSource,
  0, 0, SIZE, SIZE, () => new Uint32Array(256).fill(0xff406080),
);
const FOOT = { x: 392, y: PLANKS * 16 };
const MIDDLE = { x: 392, y: FOOT.y - 8 };
const YOU = 0xff0000ff;
const MATE = 0xff00ffff;
const standing = (ink: number, seen: Direction[] = []): Standing => {
  const picture: Inked = { width: 16, height: 24, inks: new Uint32Array(384).fill(ink) };
  return { foot: FOOT, facing: 'down', from: (facing) => { seen.push(facing); return picture; } };
};
const kit = (more: Partial<DockKit> = {}): DockKit => ({ screen: SCREEN, land: LAND, sky: 'dusk', you: standing(YOU), team: [], ...more });
const painted = (of: DockKit, ms: number, up = 0): Uint32Array => {
  const inks = new Uint32Array(SCREEN.width * SCREEN.height);
  new DockPainter(of).paint(inks, ms, MIDDLE, up);
  return inks;
};

describe('sat on the end of the pier', () => {
  it('is the end of the harbour’s own pier, with nothing but sea past it', () => {
    const map = getBaseMapFor({ workshopUpgrades: [], fixturePlaces: {} });
    const ends = map.terrain.flatMap((row, y) => row.flatMap((_each, x) => (atTheEndOfThePier({ x, y }) ? [{ x, y }] : [])));
    expect(ends.length).toBeGreaterThan(0);
    for (const { x, y } of ends) {
      expect(map.collision[y][x], `${x},${y}`).toBe(false);
      for (let out = y + 1; out < map.height; out += 1) {
        expect(map.terrain[out][x], `${x},${out}`).toBe('water');
        expect(map.collision[out][x], `${x},${out}`).toBe(true);
      }
    }
  });

  it('has the harbour’s own planks under them, lying on the water, with the gate they went through still up', () => {
    const map = getBaseMapFor({ workshopUpgrades: [], fixturePlaces: {} });
    const land = standLandUp(
      { outdoors: { x: 0, y: 0, width: map.width, height: map.height }, layers: map.layers, terrain: map.terrain, planted: map.planted.map(({ x, y, name }) => ({ x, y, prop: BASE_TILESET.props[name] })), underTheWood: 1, sea: (x, y) => isOpenSea(map, x, y) },
      8, 30, 40, 40, () => new Uint32Array(256).fill(0xff406080),
    );
    const { floor, things } = land;
    const bare = (x: number, y: number): boolean => floor.atlas[floor.cells[(y - 30) * 40 + x - 8] * 256] === 0;
    for (let y = 48; y < 52; y += 1) {
      expect([26, 27, 28, 29, 30].map((x) => bare(x, y)), `row ${y}`).toEqual([true, false, false, false, true]);
    }
    expect([27, 28, 29].map((x) => bare(x, 52))).toEqual([true, true, true]);
    const over = things.filter((thing) => Math.abs(thing.x - 28.5 * 16) < thing.wide / 2 && thing.y + thing.deep / 2 > 44 * 16);
    expect(over.map((thing) => (thing.y + thing.deep / 2) / 16)).toEqual([48]);
    // Wherever on the end of it they stood, there is planks under every one of them.
    for (const x of [27, 28, 29]) {
      const foot = { x: x * 16 + 8, y: 52 * 16 };
      const end = endOfThePlanks(land, foot);
      expect(end).toEqual({ y: 52 * 16, left: 27 * 16, right: 30 * 16 });
      for (const team of [0, 1, 2, 5]) {
        const { seats } = seatsAlong(end, foot, team);
        expect(seats).toHaveLength(Math.min(4, team + 1));
        for (const seat of seats) {
          expect(seat.y).toBeLessThan(end.y);
          expect(Math.min(seat.x - end.left, end.right - seat.x), `${team} beside ${x}`).toBeGreaterThanOrEqual(5);
        }
      }
    }
  });

  it('comes in over the harbour and goes out over it, while the view is the harbour as it is drawn', () => {
    expect([dockShows(0, 0), dockShows(2_000, 0), dockShows(2_000, 1)]).toEqual([0, 1, 0]);
    for (let ms = 0; ms < 2_000; ms += 10) {
      expect(dockShows(ms, 0) === 1 || dockCamera(ms, 0, MIDDLE, FOOT, SCREEN).down === 0, `${ms}ms`).toBe(true);
      const up = Math.min(1, ms / UP_MS);
      expect(dockShows(9_000, up) === 1 || dockCamera(9_000, up, MIDDLE, FOOT, SCREEN).down === 0, `${ms}ms up`).toBe(true);
    }
  });

  it('looks out to sea, with them in front of it and the sky over it', () => {
    const { camera, down } = dockCamera(2_000, 0, MIDDLE, FOOT, SCREEN);
    expect(down).toBe(1);
    expect(Math.abs(camera.yaw)).toBeCloseTo(Math.PI);
    expect(camera.horizon).toBeGreaterThan(10);
    const painter = new LandPainter(SCREEN, LAND, 'dusk');
    painter.paint(new Uint32Array(SCREEN.width * SCREEN.height), camera, [], { sea: 0 });
    expect(painter.isSea(80, Math.round(camera.horizon) + 4)).toBe(true);
    expect(painter.isSea(80, SCREEN.height - 1)).toBe(false);
  });

  it('starts from the harbour as it is drawn, and ends there', () => {
    for (const inks of [painted(kit(), 0), painted(kit(), 9_000, 1)]) {
      expect(inks.filter((each) => each === YOU).length).toBeGreaterThan(16 * 18);
      expect(inks[(45 + 8 - 1) * SCREEN.width + 80]).toBe(YOU);
    }
  });

  it('has the team sat along the edge, all of them looking out', () => {
    const seen: Direction[] = [];
    const inks = painted(kit({ team: [1, 2, 3, 4, 5].map(() => standing(MATE, seen)) }), 2_000);
    expect(new Set(seen)).toEqual(new Set(['up']));
    // Whoever is fifth has no edge left to sit on.
    expect(seen).toHaveLength(3);
    const row = Array.from({ length: SCREEN.width }, (_, x) => inks[60 * SCREEN.width + x]);
    expect(row.indexOf(MATE)).toBeLessThan(row.indexOf(YOU));
    expect(row.lastIndexOf(MATE)).toBeGreaterThan(row.lastIndexOf(YOU));
  });

  it('never stays still, for as long as they sit there', () => {
    const [soon, later] = [painted(kit({ sky: 'night' }), 60_000), painted(kit({ sky: 'night' }), 60_500)];
    expect(soon.some((ink, at) => ink !== later[at])).toBe(true);
  });
});
