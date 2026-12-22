import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BASE_STAGE_WIDTH } from '../display/stage';
import { trainerPicSpot } from '../scenes/battlePresentation';
import { SOUND_EFFECTS, soundEffectLength } from '../audio/soundEffects';
import { BLUE_POKEDEX_SHEET, BLUE_WATCHING_SHEET } from '../ui/BlueWatches';
import { BlueWatching, CELLS, DROPPED_CELL, FUMBLE_MS, STANDS_X, type FieldPlaces } from './blueWatches';

const PLACES: FieldPlaces = {
  yours: { x: 81, y: 141, wide: 44, tall: 30, ground: 171 },
  his: { x: 245, y: 63, wide: 27, tall: 31, ground: 96 },
};
/** What is seen of him at the end of this many frames. */
const after = (blue: BlueWatching, ms: number, frame = 16) => {
  for (let at = 0; at < ms; at += frame) {
    blue.update(Math.min(frame, ms - at));
  }
  return blue.seen(PLACES);
};

describe('BLUE behind his Pokemon', () => {
  it('reads, with his finder round yours, and an ordinary hit does not make him look up', () => {
    const blue = new BlueWatching('level');
    expect(after(blue, 1000)).toMatchObject({ cell: CELLS.reads, mark: false, loose: null, red: false, finder: PLACES.yours });
    blue.struck();
    expect(after(blue, 60)).toMatchObject({ cell: CELLS.reads, mark: false });
    expect(blue.seen(PLACES).finder!.x).toBeLessThan(PLACES.yours.x);
    expect(after(blue, 400).finder).toEqual(PLACES.yours);
  });

  it('closes on yours as his hit comes, is tightest and red as it lands, and lets go', () => {
    const blue = new BlueWatching('level');
    after(blue, 1000);
    blue.aims(300);
    const lands = after(blue, 300);
    expect(lands.red).toBe(true);
    expect(lands.finder!.wide).toBeLessThan(PLACES.yours.wide * 0.8);
    expect(after(blue, 400)).toMatchObject({ red: false, finder: PLACES.yours });
  });

  it('looks up at the hit that puts you in front, and stops reading', () => {
    const blue = new BlueWatching('level');
    blue.turned('ahead');
    expect(after(blue, 80)).toMatchObject({ cell: CELLS.looks, mark: true, finder: null });
    expect(after(blue, 900)).toMatchObject({ cell: CELLS.looks, mark: false, hop: 0, finder: null });
  });

  it('jumps at an ordinary hit from there and looks it up again, and keeps going back to it by himself', () => {
    const blue = new BlueWatching('level');
    blue.turned('ahead');
    after(blue, 900);
    blue.struck();
    expect(after(blue, 50).hop).toBeGreaterThan(0);
    expect(after(blue, 200)).toMatchObject({ cell: CELLS.reads, hop: 0, mark: false, finder: null });
    expect(after(blue, 400).cell).toBe(CELLS.looks);
    const cells = new Set(Array.from({ length: 40 }, () => after(blue, 100).cell));
    expect(cells).toEqual(new Set([CELLS.reads, CELLS.looks]));
  });

  it('fumbles it at the one that nearly does it, and ends up reading his own', () => {
    const blue = new BlueWatching('level');
    blue.turned('ahead');
    after(blue, 1000);
    blue.turned('nearly');
    const hands = new Set<number>();
    for (let at = 0; at < FUMBLE_MS - 20; at += 20) {
      const seen = after(blue, 20);
      hands.add(seen.cell);
      expect(seen.loose).not.toBeNull();
      expect(seen.finder).not.toBeNull();
    }
    expect(hands).toEqual(new Set([CELLS.handUp, CELLS.handDown]));
    expect(after(blue, 1000)).toMatchObject({ cell: CELLS.looks, loose: null, finder: PLACES.his, red: false });
  });

  it('drops it at the last one, and it stays on the ground while he pretends', () => {
    const blue = new BlueWatching('ahead');
    blue.turned('last');
    expect(after(blue, 100).cell).toBe(CELLS.beaten);
    expect(after(blue, 1000)).toMatchObject({ cell: CELLS.beaten, finder: null, loose: { cell: DROPPED_CELL } });
    blue.pretends();
    expect(after(blue, 500)).toMatchObject({ cell: CELLS.pretends, loose: { cell: DROPPED_CELL } });
    // And nothing else in the fight can pick it up.
    blue.turned('level');
    expect(after(blue, 500).cell).toBe(CELLS.pretends);
  });

  it('puts it away when he is winning, and gets it out again when he is not', () => {
    const blue = new BlueWatching('level');
    blue.turned('behind');
    expect(after(blue, 1000)).toMatchObject({ cell: CELLS.gloats, finder: null });
    blue.turned('level');
    expect(after(blue, 1000)).toMatchObject({ finder: PLACES.yours });
  });

  it('with less motion asked for changes his face and nothing moves', () => {
    const blue = new BlueWatching('level', true);
    blue.turned('nearly');
    for (let at = 0; at < 1000; at += 50) {
      expect(after(blue, 50)).toMatchObject({ cell: CELLS.looks, hop: 0, loose: null, finder: PLACES.his });
    }
    blue.turned('last');
    expect(after(blue, 16)).toMatchObject({ cell: CELLS.beaten, hop: 0, loose: { cell: DROPPED_CELL } });
  });

  it('is whole on the narrowest screen, whatever his hands are doing', () => {
    const { scale } = trainerPicSpot();
    // The reading one's hand is 19 pixels from his middle, and his elbow the other way is 10.
    expect(STANDS_X + 10 * scale).toBeLessThanOrEqual(BASE_STAGE_WIDTH);
    expect(STANDS_X - 19 * scale).toBeGreaterThan(245);
    // And the finder round his own does not reach what is in his hand.
    expect(PLACES.his.x + PLACES.his.wide).toBeLessThan(STANDS_X - 19 * scale);
  });

  it('ships a picture for each of them, and his fumble sounds as long as it lasts', () => {
    const size = (path: string) => {
      const file = readFileSync(join(process.cwd(), 'public', path));
      return [file.readUInt32BE(16), file.readUInt32BE(20)];
    };
    expect(size(BLUE_WATCHING_SHEET.path)).toEqual([BLUE_WATCHING_SHEET.size * Object.keys(CELLS).length, BLUE_WATCHING_SHEET.size]);
    expect(size(BLUE_POKEDEX_SHEET.path)).toEqual([BLUE_POKEDEX_SHEET.size * (DROPPED_CELL + 1), BLUE_POKEDEX_SHEET.size]);
    expect(Math.abs(soundEffectLength(SOUND_EFFECTS.blueFumbles) * 1000 - FUMBLE_MS)).toBeLessThan(400);
  });
});
