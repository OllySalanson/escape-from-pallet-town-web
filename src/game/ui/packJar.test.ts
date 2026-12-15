import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PACK_ITEM_IDS } from '../items/items';
import { decodePng } from '../testing/pngPixels';
import { flightPoint, jarLevel, jarRowsFilled, JAR_RISE_MS, PACK_JAR_ROWS, packFill, packJarIcon, wornPackId } from './packJar';

describe('the pack jar (usability re-test, 15 Dec 2026)', () => {
  it.each(PACK_ITEM_IDS)('fills %s between the rows of its own icon that have paint in them', (pack) => {
    const art = decodePng(readFileSync(`public/assets/icons/${packJarIcon(pack)}.png`));
    const painted = Array.from({ length: art.height }, (_, y) => y).filter((y) =>
      Array.from({ length: art.width }, (_, x) => x).some((x) => art.at(x, y)[3] > 0),
    );
    expect(PACK_JAR_ROWS[pack]).toEqual({ top: painted[0], bottom: painted.at(-1) });
  });

  it('shows a Potion in an empty pack, and never a pack a square short of full as full', () => {
    expect(jarRowsFilled(0, 13)).toBe(0);
    expect(jarRowsFilled(1 / 18, 13)).toBe(1);
    expect(jarRowsFilled(17 / 18, 13)).toBe(12);
    expect(jarRowsFilled(1, 13)).toBe(13);
    expect(jarRowsFilled(packFill(9, 18), 13)).toBe(7);
  });

  it('holds the old level while the find is in the air, and rises to the new one once it lands', () => {
    const fill = { before: 0.25, after: 0.5 };
    expect(jarLevel(fill, 0, 380)).toBe(0.25);
    expect(jarLevel(fill, 379, 380)).toBe(0.25);
    const rising = jarLevel(fill, 380 + JAR_RISE_MS / 2, 380);
    expect(rising).toBeGreaterThan(0.25);
    expect(rising).toBeLessThan(0.5);
    expect(jarLevel(fill, 380 + JAR_RISE_MS, 380)).toBe(0.5);
  });

  it('throws a find from the head to the pack along an arc, in whole pixels', () => {
    const from = { x: 120, y: 80 };
    const to = { x: 10, y: 10 };
    expect(flightPoint(from, to, 0)).toEqual(from);
    expect(flightPoint(from, to, 1)).toEqual(to);
    const mid = flightPoint(from, to, 0.5);
    expect(Number.isInteger(mid.x) && Number.isInteger(mid.y)).toBe(true);
    // Above the straight line between the two at the same x.
    const straightY = from.y + ((to.y - from.y) * (mid.x - from.x)) / (to.x - from.x);
    expect(mid.y).toBeLessThan(straightY);
  });

  it('never throws a thing higher than the higher end of its flight, so one thrown to the top of the screen stays on it', () => {
    const from = { x: 400, y: 200 };
    const to = { x: 600, y: 4 };
    const path = Array.from({ length: 101 }, (_, step) => flightPoint(from, to, step / 100));
    expect(Math.min(...path.map((point) => point.y))).toBe(to.y);
    expect(path.at(-1)).toEqual(to);
    // Between level ends there is no room above either, so it goes straight across.
    expect(flightPoint({ x: 0, y: 100 }, { x: 200, y: 100 }, 0.5).y).toBe(100);
  });

  it('wears the starting pack when the raid names none', () => {
    expect(wornPackId(undefined)).toBe('raid-pack');
    expect(wornPackId('hauler-frame')).toBe('hauler-frame');
    expect(wornPackId('potion')).toBe('raid-pack');
  });
});
