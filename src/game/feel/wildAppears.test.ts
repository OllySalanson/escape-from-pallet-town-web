import { describe, expect, it } from 'vitest';
import { PokemonType } from '../pokemon/PokemonType';
import { BATTLE_PIC_COORDS } from '../pokemon/generated/battlePicCoords';
import { ALL_SPECIES } from '../pokemon/species';
import { APPEARED_MS, onTheWay, plateOff, shakesAt, wayIn, wayInBits, type WayIn } from './wildAppears';

const WAYS: readonly WayIn[] = ['springs', 'thumps', 'swoops', 'drops', 'splashes', 'digs', 'drifts', 'strides', 'marches'];
const FRAMES = Array.from({ length: Math.ceil(APPEARED_MS / 10) }, (_one, index) => index * 10);

describe('how a wild one comes on', () => {
  it.each(WAYS)('%s: is standing on its own spot, whole and in its own colours, by the time it is over', (way) => {
    const there = { x: 0, up: 0, hidden: 0, wide: 1, tall: 1, seen: 1, dark: false };
    expect(onTheWay(way, APPEARED_MS)).toEqual(there);
    const last = onTheWay(way, APPEARED_MS - 1);
    expect(Math.abs(last.x) + Math.abs(last.up)).toBeLessThanOrEqual(1);
    expect(last.hidden).toBe(0);
    expect(last.dark).toBe(false);
    expect(wayInBits(way, APPEARED_MS)).toEqual([]);
  });

  it.each(WAYS)('%s: never jumps from one place to another', (way) => {
    for (const ms of FRAMES.slice(1)) {
      const [was, is] = [onTheWay(way, ms - 10), onTheWay(way, ms)];
      expect(Math.abs(is.x - was.x)).toBeLessThanOrEqual(14);
      expect(Math.abs(is.up - was.up)).toBeLessThanOrEqual(12);
    }
  });

  it('is a dark shape first and itself before it lands', () => {
    for (const way of WAYS.filter((each) => each !== 'strides' && each !== 'marches')) {
      expect(onTheWay(way, 150).dark).toBe(true);
      expect(onTheWay(way, 400).dark).toBe(false);
    }
  });

  it('never lifts yours, whose picture is cut off flat along its foot', () => {
    expect(FRAMES.every((ms) => onTheWay('strides', ms).up <= 0)).toBe(true);
  });

  it('comes by its own kind of way', () => {
    const way = (name: string) => {
      const found = ALL_SPECIES.find((each) => each.name.toLowerCase() === name)!;
      return wayIn(found.dexId, [found.primaryType, found.secondaryType], (BATTLE_PIC_COORDS[found.dexId]?.[2] ?? 0) > 0, found.weightHg);
    };
    expect(['pidgey', 'zubat', 'butterfree', 'beedrill', 'moltres'].map(way)).toEqual(Array(5).fill('swoops'));
    expect(['caterpie', 'kakuna'].map(way)).toEqual(['drops', 'drops']);
    expect(['magikarp', 'gyarados', 'squirtle'].map(way)).toEqual(Array(3).fill('splashes'));
    expect(['diglett', 'geodude', 'onix'].map(way)).toEqual(Array(3).fill('digs'));
    expect(['gastly', 'abra', 'mewtwo', 'magnemite', 'koffing'].map(way)).toEqual(Array(5).fill('drifts'));
    expect(['rattata', 'oddish', 'doduo', 'pikachu', 'exeggcute'].map(way)).toEqual(Array(5).fill('springs'));
    expect(['snorlax', 'arcanine', 'machamp'].map(way)).toEqual(Array(3).fill('thumps'));
    expect(wayIn(0, [PokemonType.Normal, undefined], false)).toBe('springs');
  });

  it('shakes the field under a heavy one as it comes down, and under nothing that flies or is light', () => {
    expect(shakesAt('thumps', 4_600)).toBe(430);
    expect(onTheWay('thumps', 430).up).toBe(0);
    expect(shakesAt('digs', 2_100)).toBe(520);
    expect(onTheWay('digs', 520).up).toBe(0);
    expect(shakesAt('digs', 8)).toBeNull();
    expect(shakesAt('swoops', 2_100)).toBeNull();
    expect(shakesAt('springs', 35)).toBeNull();
  });

  it('slides the plates in after them, and leaves them home', () => {
    expect(plateOff(0)).toBe(1);
    expect(Math.abs(plateOff(APPEARED_MS))).toBeLessThan(0.001);
  });
});
