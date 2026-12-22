import { describe, expect, it } from 'vitest';
import { ARRIVAL_MS, TOUCH_DOWN_MS, arrivalPose, isCleanLanding } from '../world/raidArrival';
import { washFor } from '../base/harbourLight';
import type { PropDefinition } from '../world/tileset/catalogue';
import type { Material } from '../world/tileset/materials';
import type { MapLayers } from '../world/tiles';
import { inked, type Inked } from './inks';
import { standLandUp, type LandSource, type TileInks } from './landStanding';
import { DIVE_MS, DivePainter, PARTNER_FALLS_FROM, diveCamera, diveLead, divePress, landingMs, type DiveKit } from './theDive';

const SCREEN = { width: 120, height: 80 };
const SIZE = 60;
const ACROSS = 48;

/** Every tile its own colours, so a tile a pixel out of its place is seen. */
const TILES: TileInks = (tile) => Uint32Array.from({ length: 256 }, (_, at) => 0xff000000 | ((tile * 53) % 200) | ((at % 16) << 12) | (Math.floor(at / 16) << 20));
const HOUSE: PropDefinition = { width: 3, height: 2, cells: Array.from({ length: 6 }, (_, at) => ({ tile: 100 + at, solid: true })) } as unknown as PropDefinition;
const LATTICE = { tip: [60, 61], body: [62, 63], bodyEdge: [62, 63], baseEdge: [64, 65] } as never;

function valley(cloud: LandSource['cloud'] = null): LandSource {
  const rows = <T,>(value: (x: number, y: number) => T): T[][] => Array.from({ length: SIZE }, (_, y) => Array.from({ length: SIZE }, (__, x) => value(x, y)));
  const wood = (x: number, y: number): boolean => y < 12 || x < 10;
  const layer = (value: (x: number, y: number) => number): MapLayers['ground'] => ({ tiles: rows(value), flips: rows((x) => x % 7 === 0) }) as unknown as MapLayers['ground'];
  return {
    outdoors: { x: 0, y: 0, width: SIZE, height: SIZE },
    layers: { ground: layer((x, y) => (x * 5 + y * 3) % 40), overlay: layer((x, y) => ((x + y) % 11 === 0 ? 45 : -1)), detail: layer(() => -1) },
    terrain: rows((x, y): Material => (wood(x, y) ? 'tree' : 'grass')),
    planted: [{ x: 33, y: 27, prop: HOUSE }],
    lattice: LATTICE,
    underTheWood: 0xff204020,
    cloud,
  };
}

const FOOT = { x: 30.5 * 16, y: 31 * 16 };
const MIDDLE = { x: 30.5 * 16, y: 30.5 * 16 };
const figure = (colour: number): Inked => ({ width: 16, height: 32, inks: new Uint32Array(512).fill(colour) });

function kit(more: Partial<DiveKit> = {}): DiveKit {
  return {
    screen: SCREEN, whole: true, sky: 'day', cloud: null, land: standLandUp(valley(), 30 - ACROSS / 2, 30 - ACROSS / 2, ACROSS, ACROSS, TILES),
    you: { foot: FOOT, from: () => figure(0xff0000ff) }, partner: null, cap: null, others: [], ...more,
  };
}

const painted = (dive: DivePainter, ms: number): Uint32Array => {
  const inks = new Uint32Array(SCREEN.width * SCREEN.height);
  dive.paint(inks, ms, MIDDLE);
  return inks;
};

describe('the dive', () => {
  it('is a second and a half before the thump for the first few, and after that costs a landing nothing', () => {
    expect(diveLead(true) + TOUCH_DOWN_MS).toBe(DIVE_MS);
    expect(landingMs(true)).toBeLessThanOrEqual(3_000);
    expect(landingMs(false)).toBe(ARRIVAL_MS);
  });

  it('ends on any press, and leaves OK to stick the landing once the ring is out', () => {
    expect(divePress(-diveLead(true) + 10, true)).toBe('ends');
    expect(divePress(-diveLead(true) + 10, false)).toBe('ends');
    expect(divePress(TOUCH_DOWN_MS - 100, true)).toBe('landing');
    expect(isCleanLanding(TOUCH_DOWN_MS - 100)).toBe(true);
    expect(divePress(TOUCH_DOWN_MS - 100, false)).toBe('ends');
    expect(divePress(TOUCH_DOWN_MS, true)).toBeNull();
  });

  it('ends as the raid’s own map, to the pixel, with everybody where the raid stands them', () => {
    const you = figure(0xff0000ff);
    const mate = { ...figure(0xff00ff00), width: 16 };
    const partnerFoot = { x: FOOT.x + 32, y: FOOT.y };
    const seen = painted(new DivePainter(kit({ partner: { foot: partnerFoot, from: () => mate } })), TOUCH_DOWN_MS);
    const source = valley();
    const flat = (px: number, py: number): number => {
      const x = Math.floor(px / 16);
      const y = Math.floor(py / 16);
      const inkOf = (tile: number, flip: boolean): number => TILES(tile)![(py % 16) * 16 + (flip ? 15 - (px % 16) : px % 16)];
      const over = source.layers.overlay.tiles[y][x];
      const [house] = source.planted;
      if (x >= house.x && y >= house.y && x < house.x + 3 && y < house.y + 2) {
        return inkOf(house.prop.cells[(y - house.y) * 3 + x - house.x].tile, false);
      }
      return over >= 0 ? inkOf(over, source.layers.overlay.flips[y][x]) : inkOf(source.layers.ground.tiles[y][x], source.layers.ground.flips[y][x]);
    };
    // Out of the partner's own fall, which the raid's landing goes on with from here.
    const partnerUp = arrivalPose(TOUCH_DOWN_MS, false, PARTNER_FALLS_FROM).partnerHeight;
    const wrong: string[] = [];
    for (let sy = 0; sy < SCREEN.height; sy += 1) {
      for (let sx = 0; sx < SCREEN.width; sx += 1) {
        const px = MIDDLE.x - SCREEN.width / 2 + sx;
        const py = MIDDLE.y - SCREEN.height / 2 + sy;
        const on = (foot: { x: number; y: number }): boolean => px >= foot.x - 8 && px < foot.x + 8 && py >= foot.y - 32 && py < foot.y;
        const want = on(FOOT) ? you.inks[0] : on({ ...partnerFoot, y: partnerFoot.y - partnerUp }) ? mate.inks[0] : flat(px, py);
        if (seen[sy * SCREEN.width + sx] !== want >>> 0) {
          wrong.push(`${sx},${sy}`);
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it('opens as nothing but cloud, and opens higher over the valley than it ends', () => {
    const cloud: Inked = { width: 4, height: 4, inks: Uint32Array.from({ length: 16 }, (_, at) => 0xff000000 + at) };
    const first = painted(new DivePainter(kit({ cloud })), -diveLead(true));
    expect([...first.subarray(0, 8)]).toEqual([...cloud.inks.subarray(0, 4), ...cloud.inks.subarray(0, 4)]);
    expect(first.every((each) => cloud.inks.includes(each))).toBe(true);
    const high = diveCamera(0, MIDDLE, SCREEN);
    expect(high.focal / high.back).toBeLessThan(0.5);
  });

  it('opens looking at what the last raid left behind, between the two of them, and is on the raid’s own map all the same', () => {
    const screen = { width: 320, height: 180 };
    const BAG = 0xff00fefe;
    const picture = (dive: DivePainter, ms: number): Uint32Array => {
      const inks = new Uint32Array(screen.width * screen.height);
      dive.paint(inks, ms, MIDDLE);
      return inks;
    };
    const partner = { foot: { x: FOOT.x + 16, y: FOOT.y }, from: () => figure(0xff00ff00) };
    for (const [across, down] of [[0, -9], [9, 0], [-9, 3], [2, 9]]) {
      const all = { screen, partner, cloud: null };
      const dive = new DivePainter(kit({ ...all, left: { x: FOOT.x + across * 16, y: FOOT.y + down * 16, bag: figure(BAG) } }));
      const bagAt = (ms: number): { x: number; y: number } => {
        const all = [...picture(dive, ms).entries()].filter(([, each]) => each === BAG).map(([at]) => at);
        const mean = (of: (at: number) => number): number => all.reduce((sum, at) => sum + of(at), 0) / all.length;
        return { x: mean((at) => at % screen.width), y: mean((at) => Math.floor(at / screen.width)) };
      };
      expect(Math.abs(bagAt(-300).x - screen.width / 2), `${across},${down}`).toBeLessThan(18);
      // Low down it is off to its own side of them.
      const { x, y } = bagAt(420);
      const [far, along] = Math.abs(across) > Math.abs(down) ? [across, x - screen.width / 2] : [down, y - screen.height / 2];
      expect(Math.sign(along), `${across},${down}`).toBe(Math.sign(far));
      expect([...picture(dive, TOUCH_DOWN_MS)]).toEqual([...picture(new DivePainter(kit(all)), TOUCH_DOWN_MS)]);
    }
  });
});

describe('a stretch of the map stood up', () => {
  it('keeps no tree nor house under the portal’s cloud, and lays the cloud there', () => {
    const sheet: Inked = { width: 16, height: 16, inks: new Uint32Array(256).fill(0xffffffff) };
    const lump = figure(0xffeeeeee);
    const all = standLandUp(valley({ over: () => true, sheet, lump }), 0, 0, SIZE, SIZE, TILES);
    expect(all.things.every(({ picture }) => picture === lump)).toBe(true);
    expect(all.floor.cells.every((cell) => all.floor.atlas[cell * 256] === 0xffffffff)).toBe(true);
  });

  it('stands a wood’s trees on every other tile of it and nowhere else', () => {
    const { things } = standLandUp(valley(), 0, 0, SIZE, SIZE, TILES);
    const trees = things.filter(({ picture }) => picture.height === 48);
    expect(trees.length).toBe(30 * 6 + 5 * 24);
    expect(trees.every(({ x, y }) => x <= 160 || y <= 192)).toBe(true);
  });

  it('is in the raid’s own shade', () => {
    const { colour, alpha } = washFor('night')!;
    const [ink] = inked({ width: 1, height: 1, data: Uint8ClampedArray.of(200, 100, 50, 255) }, washFor('night')).inks;
    expect(ink & 255).toBeCloseTo(200 * (1 - alpha) + (colour >> 16) * alpha, -0.5);
  });
});
