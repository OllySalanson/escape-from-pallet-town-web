import { describe, expect, it } from 'vitest';
import { FAR_PLACE_NAMES, FAR_PLACES, farPlaceAt } from '../world/farPlaces';
import { districtsForMap } from '../world/districts';
import { bitNow, FIRST_SIGHT_MS, firstSightOver, NAME_GOES_MS, NAME_STANDS_MS, nameAside, NAMES_MADE_OF, nameStands, nameTop } from './firstSight';

const ALONG = [0, 0.3, 0.7, 1];

describe("a far place's name, the first time", () => {
  it('is all there while it stands, and all gone at the end', () => {
    for (const place of FAR_PLACES) {
      const { after } = NAMES_MADE_OF[place];
      for (const along of ALONG) {
        for (const loose of ALONG) {
          expect(bitNow(place, after - 1, along, loose, false)).toBeNull();
          expect(bitNow(place, after + NAME_STANDS_MS, along, loose, false)).toEqual({ x: 0, y: 0, alpha: 1 });
          expect(bitNow(place, after + NAME_GOES_MS - 1, along, loose, false)).toEqual({ x: 0, y: 0, alpha: 1 });
          expect(bitNow(place, after + FIRST_SIGHT_MS, along, loose, false)).toBeNull();
        }
      }
      expect(nameStands(place, after + NAME_STANDS_MS)).toBe(true);
      expect(firstSightOver(place, after + FIRST_SIGHT_MS)).toBe(true);
      expect(after + FIRST_SIGHT_MS).toBeLessThan(5_200);
    }
  });

  it('does not move for somebody who asked for less motion', () => {
    for (let ms = 0; ms < 5_000; ms += 50) {
      const bit = bitNow('frostreef', ms, 0.5, 0.5, true);
      expect(bit === null || (bit.x === 0 && bit.y === 0)).toBe(true);
    }
  });
});

describe('where the name goes', () => {
  const corner = [{ x: 290, y: 8, width: 77, height: 33 }, { x: 290, y: 46, width: 77, height: 40 }];

  it('is where it likes to be, unless the corner is in its way', () => {
    expect(nameTop({ x: 90, y: 50, width: 190, height: 36 }, corner, 6)).toBe(50);
    expect(nameTop({ x: 31, y: 50, width: 312, height: 36 }, corner, 6)).toBe(92);
    expect(nameTop({ x: 31, y: 92, width: 312, height: 36 }, corner, 6)).toBe(92);
  });

  it('goes over beside the corner, clear of what is on its own rows and no more', () => {
    const [clock, compass] = [{ x: 262, y: 8, width: 105, height: 33 }, { x: 290, y: 46, width: 77, height: 40 }];
    expect(nameAside({ x: 65, y: 50, width: 245, height: 36 }, [clock, compass], 6)).toBe(39);
    expect(nameAside({ x: 65, y: 100, width: 245, height: 36 }, [clock, compass], 6)).toBe(65);
  });
});

describe('the far places', () => {
  it('are each on a map by the name they are known by, and are the whole of their square', () => {
    for (const place of FAR_PLACES) {
      const [area] = districtsForMap('greystone-vale').find(({ name }) => name === FAR_PLACE_NAMES[place])?.areas ?? [];
      expect(area, place).toBeDefined();
      expect(farPlaceAt('greystone-vale', { x: area.x + 1, y: area.y + 1 })).toBe(place);
      expect(farPlaceAt('greystone-vale', { x: area.x + area.width - 1, y: area.y + area.height - 1 })).toBe(place);
    }
    expect(farPlaceAt('greystone-vale', { x: 90, y: 150 })).toBeNull();
  });
});
