import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { decodePng } from '../testing/pngPixels';
import { CLOUD_BANKS, cloudBankIndexAt } from './harbourCloud';
import { FLAG_FALL_MS, FLAG_LANDS_MS, FLAG_PICTURE, flagFallingAt, flagPicture, PLANET_FLAGS } from './planetFlags';
import { PLANET_THINGS_PATH } from './planetHeist';

const PUBLIC_ROOT = join(__dirname, '../../../public');

describe("TEAM PLANET's flags over the harbour's cloud (the captain, 22 Dec 2026)", () => {
  it('stands one on every shut place, its foot in that place’s own cloud', () => {
    CLOUD_BANKS.forEach((bank, index) => {
      const foot = PLANET_FLAGS[bank.id];
      expect(cloudBankIndexAt({ x: Math.floor(foot.x), y: Math.floor(foot.y) }), bank.id).toBe(index);
    });
  });

  it('keeps every flag clear of the next one, so each reads as its own', () => {
    const feet = Object.entries(PLANET_FLAGS);
    for (const [name, a] of feet) {
      for (const [other, b] of feet) {
        if (name === other) continue;
        const apart = Math.abs(a.x - b.x) * 16 >= FLAG_PICTURE.width || Math.abs(a.y - b.y) * 16 >= FLAG_PICTURE.height;
        expect(apart, `${name} and ${other}`).toBe(true);
      }
    }
  });

  it('flies through all four pictures of the wind, neighbours out of step', () => {
    const seen = new Set(Array.from({ length: 40 }, (_, beat) => flagPicture(0, beat * 50)));
    expect([...seen].sort()).toEqual([0, 1, 2, 3]);
    expect(flagPicture(0, 0)).not.toBe(flagPicture(1, 0));
  });

  it('shakes, goes over to flat, and is gone within a second and a quarter', () => {
    expect(flagFallingAt(0)?.angle).toBe(0);
    let last = 0;
    for (let ms = 0; ms < FLAG_LANDS_MS; ms += 16) {
      const angle = flagFallingAt(ms)!.angle;
      expect(angle).toBeGreaterThanOrEqual(last);
      last = angle;
    }
    expect(flagFallingAt(FLAG_LANDS_MS)?.angle).toBe(90);
    expect(flagFallingAt(FLAG_FALL_MS)).toBeNull();
    expect(FLAG_FALL_MS).toBeLessThanOrEqual(1250);
  });

  it('cuts four drawn flags off the sheet, each with its pole at the foot', () => {
    const png = decodePng(readFileSync(join(PUBLIC_ROOT, PLANET_THINGS_PATH)));
    for (let picture = 0; picture < FLAG_PICTURE.count; picture += 1) {
      const left = FLAG_PICTURE.x + picture * FLAG_PICTURE.width;
      expect(png.at(left + Math.floor(FLAG_PICTURE.poleX), FLAG_PICTURE.y + FLAG_PICTURE.height - 1)[3], `foot of picture ${picture}`).toBe(255);
    }
  });
});
