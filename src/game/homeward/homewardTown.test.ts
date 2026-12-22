import { describe, expect, it } from 'vitest';
import { getBaseMap } from '../base/baseMap';
import { BASE_TILESET, type BasePropName } from '../base/baseTileset';
import { CLOUD_BANK_COUNT, cloudBankIndex } from '../base/harbourCloud';
import { homeLights, homeTown, type Pixels } from './homewardTown';

const size = (name: string) => BASE_TILESET.props[name as BasePropName];

/** Every building as a grey block with one pane of FireRed's window glass in it; a tree with none. */
function drawn(name: string): Pixels {
  const width = size(name).width * 16;
  const height = size(name).height * 16;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let at = 0; at < width * height; at += 1) {
    const x = at % width;
    const y = Math.floor(at / width);
    const glass = name !== 'tree' && x >= 6 && x < 14 && y >= height - 12 && y < height - 5;
    data.set(glass ? [120, 184, 248, 255] : [96, 96, 96, 255], at * 4);
  }
  return { width, height, data };
}

const town = (awake: number) => homeTown(getBaseMap([]), awake, size, drawn);
const names = (awake: number) => new Set(town(awake).things.map(({ name }) => name));

describe('the town ridden home to', () => {
  it("is the player's own harbour, THE RAID ARENA in the middle of it, furthest first", () => {
    const { things } = town(CLOUD_BANK_COUNT);
    const arena = things.find(({ name }) => name === 'raidArena')!;
    expect(Math.abs(arena.x)).toBeLessThan(8);
    expect(things.map(({ back }) => back)).toEqual([...things.map(({ back }) => back)].sort((a, b) => b - a));
    for (const name of ['pokemonCentre', 'bolthole', 'ssAnne']) {
      expect(names(CLOUD_BANK_COUNT)).toContain(name);
    }
  });

  it('has a build in it once Brock has put it up', () => {
    const mast = homeTown(getBaseMap(['radio-mast']), CLOUD_BANK_COUNT, size, drawn);
    expect(mast.things.length).toBeGreaterThanOrEqual(town(CLOUD_BANK_COUNT).things.length);
  });

  it('lies under its cloud until it wakes, roofs through it and nothing smaller', () => {
    expect(town(CLOUD_BANK_COUNT).cloud).toEqual([]);
    expect(town(0).cloud.length).toBeGreaterThan(town(3).cloud.length);
    const shut = town(0).things.filter(({ bank }) => bank !== null);
    expect(shut.length).toBeGreaterThan(0);
    expect(shut.every(({ name }) => size(name).height >= 3 && name !== 'tree' && name !== 'ssAnne')).toBe(true);
  });

  it('stands the colosseum on ground, with no sky under its wall', () => {
    const { pixels } = town(0).things.find(({ name }) => name === 'raidArena')!;
    const clear = (x: number, y: number): boolean => pixels.data[(y * pixels.width + x) * 4 + 3] < 128;
    const middle = pixels.width / 2;
    expect(clear(middle, pixels.height - 1)).toBe(false);
    expect(clear(middle - 90, pixels.height - 1)).toBe(false);
  });
});

describe('the lights that come on for what is brought home', () => {
  const seen = () => true;

  it('are in the place that wakes next before any other, and nothing there was lit before', () => {
    const here = town(1);
    const { on, comes } = homeLights(here, 1, 1, seen);
    expect(here.things[comes[0].thing].bank).toBe(1);
    expect(on.every(({ thing }) => (here.things[thing].bank ?? -1) < 1)).toBe(true);
  });

  it("are the town's own once all of it is awake: dark until they come on", () => {
    const here = town(CLOUD_BANK_COUNT);
    const { on, comes } = homeLights(here, CLOUD_BANK_COUNT, 4, seen);
    expect(comes).toHaveLength(4);
    const key = ({ thing, window }: { thing: number; window: number }) => `${thing}:${window}`;
    expect(on.map(key).some((each) => comes.map(key).includes(each))).toBe(false);
  });

  it('come on across the town, one to a building before any building has a second', () => {
    const here = town(1);
    const buildings = homeLights(here, 1, 4, seen).comes.map(({ thing }) => thing);
    expect(new Set(buildings).size).toBe(4);
  });

  it('are only ever windows that can be seen as it ends', () => {
    const here = town(0);
    const center = cloudBankIndex('center');
    const { comes } = homeLights(here, 0, 6, ({ bank }) => bank === center);
    expect(comes.length).toBeGreaterThan(0);
    expect(comes.every(({ thing }) => here.things[thing].bank === center)).toBe(true);
    expect(homeLights(here, 0, 6, () => false).comes).toEqual([]);
  });
});
