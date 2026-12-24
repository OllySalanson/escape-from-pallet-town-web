import { describe, expect, it } from 'vitest';
import { BELT_BANK, beltIsHome } from '../base/championBelt';
import { cloudBankIndex } from '../base/harbourCloud';
import { DEFAULT_RAID_PROGRESS, type RaidProgress } from '../save/SaveManager';
import type { FilmSetting } from './film';
import { HOMECOMING } from './homecoming';
import { blank, ink } from './pixels';

/** Everybody in it in a colour nothing else in the picture is, so they can be found in it. */
const COLOURS = { champion: '#ff0000', blackBelts: '#00ff00', belt: '#0000ff' } as const;
const sheet: FilmSetting['sheet'] = (wanted) => {
  if (wanted.kind === 'player') return blank(48, 128, ink(COLOURS.champion));
  if (wanted.kind === 'person' && wanted.design === 'black-belt') return blank(48, 128, ink(COLOURS.blackBelts));
  if (wanted.kind === 'icon') return wanted.name === 'champion-belt' ? blank(16, 16, ink(COLOURS.belt)) : blank(16, 16);
  return blank(64, 128);
};
const home: RaidProgress = { ...DEFAULT_RAID_PROGRESS, errands: [{ id: 'champion-belt', status: 'completed', found: 1, lossesHeard: 0 }] };

/** Where each of them is on the screen, or nothing. */
function found(width: number, height: number, bank: number, ms: number, progress = DEFAULT_RAID_PROGRESS) {
  const screen = blank(width, height);
  HOMECOMING.open({ width, height, sheet }, { bank, progress, player: 'player' })(screen, ms);
  const boxes: Partial<Record<keyof typeof COLOURS, { left: number; right: number; top: number; bottom: number }>> = {};
  screen.data.forEach((pixel, at) => {
    const parts = [pixel & 0xff, (pixel >> 8) & 0xff, (pixel >> 16) & 0xff];
    if (parts.filter((part) => part > 0).length !== 1) return;
    const who = (['champion', 'blackBelts', 'belt'] as const)[parts.findIndex((part) => part > 0)];
    const [x, y] = [at % width, Math.floor(at / width)];
    const box = boxes[who] ?? { left: x, right: x, top: y, bottom: y };
    boxes[who] = { left: Math.min(box.left, x), right: Math.max(box.right, x), top: Math.min(box.top, y), bottom: Math.max(box.bottom, y) };
  });
  return boxes;
}

describe('the CHAMPION BELT coming home', () => {
  const bank = cloudBankIndex(BELT_BANK);

  // It is what the RECEPTIONIST has just asked for, seen: so on a laptop, a tall phone, a short one and the smallest there is.
  it.each([[400, 240], [360, 464], [374, 282], [320, 240]] as const)('has them all in the picture, whole, on a %ix%i stage, up in the air and caught again', (width, height) => {
    for (const ms of [3400, 4000, 4090]) {
      const { champion, blackBelts, belt } = found(width, height, bank, ms);
      for (const box of [champion, blackBelts, belt]) {
        expect(box, `${ms}ms`).toBeDefined();
        expect(box!.left, `${ms}ms`).toBeGreaterThan(8);
        expect(box!.right, `${ms}ms`).toBeLessThan(width - 8);
        expect(box!.top, `${ms}ms`).toBeGreaterThan(24);
        expect(box!.bottom, `${ms}ms`).toBeLessThan(height - 24);
      }
    }
  });

  it('so nearly gets there the second time, and the third is left on the hook as they go over it', () => {
    const [caught, nearly, over, down] = [3230, 3405, 3885, 4090].map((ms) => found(400, 240, bank, ms));
    expect(nearly.belt!.top).toBeLessThan(caught.belt!.top - 30);
    expect(nearly.belt!.top - down.belt!.top).toBeGreaterThan(4);
    expect(nearly.belt!.top - down.belt!.top).toBeLessThan(16);
    expect(over.champion!.top).toBeLessThan(down.belt!.top);
    expect(down.champion!.top).toBeGreaterThan(down.belt!.bottom);
  });

  it('is over the door in every homecoming after its own, and in nobody else’s before it is home', () => {
    expect(beltIsHome(home)).toBe(true);
    expect(beltIsHome(DEFAULT_RAID_PROGRESS)).toBe(false);
    expect(found(400, 240, bank - 1, 3900)).toEqual({});
    // In the evening's own light by then, so it is what is different about the same picture.
    const [hung, bare] = [home, DEFAULT_RAID_PROGRESS].map((progress) => {
      const screen = blank(1200, 720);
      HOMECOMING.open({ width: 1200, height: 720, sheet }, { bank: bank + 1, progress, player: 'player' })(screen, 4000);
      return screen.data;
    });
    expect(hung.filter((pixel, at) => pixel !== bare[at]).length).toBeGreaterThanOrEqual(16 * 16);
  });
});
