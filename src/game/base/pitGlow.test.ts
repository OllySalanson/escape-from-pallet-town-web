import { describe, expect, it } from 'vitest';
import { ARENA_CENTRE, ARENA_DOOR_STEP, ARENA_TILE, PIT_RIM, arenaCollision, fenceNearness, outsideOval } from './arenaHall';
import {
  FLOOR_DIMMEST,
  HALO_SIZES,
  MOTES_MOST,
  RIM_GLOW_CELL,
  RIM_GLOW_LEVELS,
  STONE_DIMMEST,
  floorLight,
  glowEased,
  haloSize,
  mistLeft,
  moteAt,
  moteFrom,
  motesDue,
  paintRimGlow,
  rimGlowFrame,
  rimGlowLevel,
  rimGlowShare,
  sixteenthsTint,
  stoneLight,
} from './pitGlow';
import { ringWalk, walkFrames } from './railWalk.testkit';

const FRAME_MS = 1000 / 60;
const solid = arenaCollision();

/** The glow on every frame of a walk, as `PitGlowView` works it out: the pull, eased. */
function glowAlong(path: readonly { readonly x: number; readonly y: number }[]): { pull: number[]; glow: number[] } {
  const frames = walkFrames(path);
  const pull = frames.map((frame) => fenceNearness(frame.middle));
  let glow = pull[0];
  return { pull, glow: pull.map((each) => (glow = glowEased(glow, each, FRAME_MS))) };
}

/** Up the runner from the great doors to the south rail. */
function upTheRunner(): { x: number; y: number }[] {
  const path: { x: number; y: number }[] = [];
  for (let y = ARENA_DOOR_STEP.y; solid[y]?.[ARENA_DOOR_STEP.x] === false; y -= 1) {
    path.push({ x: ARENA_DOOR_STEP.x, y });
  }
  return path;
}

/** In from the east wall to the rail, along the pit's middle row. */
function inFromTheEast(): { x: number; y: number }[] {
  const row = Math.floor(ARENA_CENTRE.y / ARENA_TILE);
  let x = solid[row].length - 1;
  while (solid[row][x] !== false) {
    x -= 1;
  }
  const path: { x: number; y: number }[] = [];
  for (; solid[row][x] === false; x -= 1) {
    path.push({ x, y: row });
  }
  return path;
}

describe("the pit's pull on somebody walking up to it", () => {
  it('rises from nought to one walking up to the rail, frame by frame, and never falls back on the way', () => {
    for (const path of [upTheRunner(), inFromTheEast()]) {
      const { pull, glow } = glowAlong(path);
      expect(pull[0]).toBe(0);
      expect(pull[pull.length - 1]).toBe(1);
      expect(glow[glow.length - 1]).toBeGreaterThan(0.99);
      for (let at = 1; at < pull.length; at += 1) {
        expect(pull[at]).toBeGreaterThanOrEqual(pull[at - 1] - 1e-9);
        expect(glow[at]).toBeGreaterThanOrEqual(glow[at - 1] - 1e-9);
        // Continuous: no frame moves it by more than a sliver.
        expect(pull[at] - pull[at - 1]).toBeLessThan(0.04);
        expect(glow[at] - glow[at - 1]).toBeLessThan(0.03);
      }
    }
  });

  it('eases in and out: it gathers slowly, quickens and slows again into the rail', () => {
    const { pull } = glowAlong(inFromTheEast());
    const rises = pull.slice(1).map((each, at) => each - pull[at]);
    const moving = rises.map((rise, at) => [rise, at] as const).filter(([rise]) => rise > 0);
    const first = moving[0][1];
    const last = moving[moving.length - 1][1];
    const steepest = Math.max(...rises);
    // The first and last frames it moves on are far gentler than its middle.
    expect(rises[first]).toBeLessThan(steepest / 10);
    expect(rises[last]).toBeLessThan(steepest / 10);
  });

  it('stays at the top all the way round the rail, so nothing in the pit flickers with the staircase', () => {
    const { pull, glow } = glowAlong(ringWalk());
    expect(Math.min(...pull)).toBe(1);
    expect(Math.min(...glow)).toBe(1);
  });

  it('is eased again over time, so a sudden change is a fade, arriving and never going past', () => {
    let glow = 0;
    let frames = 0;
    while (glow < 1 && frames < 300) {
      const next = glowEased(glow, 1, FRAME_MS);
      expect(next).toBeGreaterThan(glow);
      expect(next).toBeLessThanOrEqual(1);
      expect(next - glow).toBeLessThan(0.07);
      glow = next;
      frames += 1;
    }
    expect(glow).toBe(1);
    expect(frames).toBeGreaterThan(40);
    expect(frames).toBeLessThan(200);
  });
});

describe('the pit waking up', () => {
  it('lights the floor and dims the stone in whole sixteenths, a step at a time, as the GBA fades a screen', () => {
    expect(floorLight(0)).toBe(FLOOR_DIMMEST);
    expect(floorLight(1)).toBe(16);
    expect(stoneLight(0)).toBe(16);
    expect(stoneLight(1)).toBe(STONE_DIMMEST);
    const { glow } = glowAlong(upTheRunner());
    for (let at = 1; at < glow.length; at += 1) {
      expect(Math.abs(floorLight(glow[at]) - floorLight(glow[at - 1]))).toBeLessThanOrEqual(1);
      expect(Math.abs(stoneLight(glow[at]) - stoneLight(glow[at - 1]))).toBeLessThanOrEqual(1);
      expect(Number.isInteger(floorLight(glow[at]))).toBe(true);
    }
    expect(sixteenthsTint(16)).toBe(0xffffff);
    expect(sixteenthsTint(8)).toBe(0x808080);
    expect(mistLeft(0)).toBe(1);
    expect(mistLeft(1)).toBe(0.5);
  });

  it('brings the light up over the kerb only near the rail, strongest where the player stands', () => {
    expect(rimGlowLevel(0, 1, 1)).toBe(0);
    expect(rimGlowLevel(0.1, 0, 0)).toBe(0);
    expect(rimGlowLevel(1, 2, 2)).toBe(RIM_GLOW_LEVELS);
    expect(rimGlowLevel(1, 2 + Math.PI, 2)).toBe(1);
    let before = RIM_GLOW_LEVELS;
    for (let turn = 0; turn <= Math.PI; turn += 0.05) {
      const level = rimGlowLevel(1, -1 + turn, -1);
      expect(level).toBeLessThanOrEqual(before);
      expect(rimGlowLevel(1, -1 - turn, -1)).toBe(level);
      before = level;
    }
  });

  it('paints that light as whole pixels on an ordered dither, each strength lighting more of the same pixels, on the kerb and the fence alone', () => {
    const { picture, cells } = paintRimGlow();
    expect(cells.length).toBeGreaterThan(40);
    // Few enough squares that drawing them costs nothing: the band round the rim and none of the hole.
    expect(cells.length).toBeLessThan(260);
    const lit = (index: number, level: number, x: number, y: number): boolean => {
      const frame = rimGlowFrame(index, level);
      return picture.data[((frame.y + y) * picture.width + frame.x + x) * 4 + 3] !== 0;
    };
    cells.forEach((cell, index) => {
      expect(cell.x % RIM_GLOW_CELL).toBe(0);
      expect(cell.y % RIM_GLOW_CELL).toBe(0);
      for (let y = 0; y < RIM_GLOW_CELL; y += 1) {
        for (let x = 0; x < RIM_GLOW_CELL; x += 1) {
          for (let level = 1; level <= RIM_GLOW_LEVELS; level += 1) {
            const alpha = picture.data[((rimGlowFrame(index, level).y + y) * picture.width + rimGlowFrame(index, level).x + x) * 4 + 3];
            expect(alpha === 0 || alpha === 255).toBe(true);
            if (level > 1 && lit(index, level - 1, x, y)) {
              expect(lit(index, level, x, y)).toBe(true);
            }
          }
          if (lit(index, RIM_GLOW_LEVELS, x, y)) {
            const out = outsideOval(PIT_RIM, { x: cell.x + x + 0.5, y: cell.y + y + 0.5 });
            expect(out).toBeGreaterThanOrEqual(-14);
            expect(out).toBeLessThan(38);
          }
        }
      }
    });
  });

  it('keeps a square for every pixel round the rim that has any light in it', () => {
    const { cells } = paintRimGlow();
    const kept = new Set(cells.map((cell) => `${cell.x},${cell.y}`));
    const missed: string[] = [];
    const reach = 60;
    for (let y = PIT_RIM.y - PIT_RIM.ry - reach; y < PIT_RIM.y + PIT_RIM.ry + reach; y += 1) {
      for (let x = PIT_RIM.x - PIT_RIM.rx - reach; x < PIT_RIM.x + PIT_RIM.rx + reach; x += 1) {
        const corner = `${Math.floor(x / RIM_GLOW_CELL) * RIM_GLOW_CELL},${Math.floor(y / RIM_GLOW_CELL) * RIM_GLOW_CELL}`;
        if (rimGlowShare(outsideOval(PIT_RIM, { x: x + 0.5, y: y + 0.5 })) > 0 && !kept.has(corner)) {
          missed.push(`${x},${y}`);
        }
      }
    }
    expect(missed.slice(0, 5)).toEqual([]);
  });

  it('swells the ways in with the breath, and holds them still for reduced motion', () => {
    expect(haloSize(0, 2800, false)).toBe(0);
    const sizes = new Set<number>();
    const still = new Set<number>();
    for (let ms = 0; ms < 5600; ms += 100) {
      sizes.add(haloSize(1, ms, false));
      still.add(haloSize(1, ms, true));
    }
    expect(Math.max(...sizes)).toBe(HALO_SIZES);
    expect(sizes.size).toBeGreaterThan(1);
    expect(still.size).toBe(1);
  });
});

describe("the pit's motes", () => {
  it('come up only near the rail, more the nearer', () => {
    expect(motesDue(0, 1000, 0).due).toBe(0);
    let carried = 0;
    let due = 0;
    for (let frame = 0; frame < 60; frame += 1) {
      const step = motesDue(1, FRAME_MS, carried);
      carried = step.carried;
      due += step.due;
    }
    expect(due).toBeGreaterThan(3);
    expect(due).toBeLessThan(MOTES_MOST);
    expect(motesDue(0.5, 1000, 0).due).toBeLessThan(motesDue(1, 1000, 0).due);
  });

  it('rise out of the hole by whole pixels, sway a pixel or so, and go out', () => {
    for (const rolls of [
      [0, 0, 0, 0, 0],
      [0.5, 0.5, 0.5, 0.5, 0.5],
      [0.99, 0.99, 0.99, 0.99, 0.99],
    ] as const) {
      for (const angle of [-Math.PI / 2, 0, Math.PI / 2, 2.5]) {
        const mote = moteFrom(rolls, angle);
        // From inside the kerb: up out of the pit.
        expect(outsideOval(PIT_RIM, mote)).toBeLessThan(0);
        let highest = mote.y;
        for (let ms = 0; ms < mote.lifeMs; ms += FRAME_MS) {
          const at = moteAt(mote, ms)!;
          expect(Number.isInteger(at.x) && Number.isInteger(at.y)).toBe(true);
          expect(at.y).toBeLessThanOrEqual(highest);
          expect(Math.abs(at.x - mote.x)).toBeLessThanOrEqual(2);
          highest = at.y;
        }
        expect(mote.y - highest).toBeGreaterThan(20);
        expect(moteAt(mote, mote.lifeMs)).toBeNull();
      }
    }
  });
});
