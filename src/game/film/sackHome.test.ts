import { describe, expect, it } from 'vitest';
import { DAY_CARE_BANK } from '../base/dayCarePen';
import { cloudBankIndex } from '../base/harbourCloud';
import { DEFAULT_RAID_PROGRESS } from '../save/SaveManager';
import type { FilmSetting } from './film';
import { HOMECOMING } from './homecoming';
import { blank, ink } from './pixels';

/** Everybody in it in a colour nothing else in the picture is, so they can be found in it. */
const COLOURS = { oddish: '#00ff00', sack: '#0000ff', diglett: '#ff0000' } as const;
const sheet: FilmSetting['sheet'] = (wanted) => {
  if (wanted.kind === 'feed-sack') return blank(96, 32, ink(COLOURS.sack));
  if (wanted.kind === 'follower' && (wanted.species === 'diglett' || wanted.species === 'oddish')) return blank(64, 128, ink(COLOURS[wanted.species]));
  return wanted.kind === 'icon' ? blank(16, 16) : blank(64, 128);
};

/** Where each of them is on the screen, or nothing. */
function found(width: number, height: number, bank: number, ms: number) {
  const screen = blank(width, height);
  HOMECOMING.open({ width, height, sheet }, { bank, progress: DEFAULT_RAID_PROGRESS, player: 'player' })(screen, ms);
  const boxes: Partial<Record<keyof typeof COLOURS, { left: number; right: number; top: number; bottom: number }>> = {};
  screen.data.forEach((pixel, at) => {
    const parts = [pixel & 0xff, (pixel >> 8) & 0xff, (pixel >> 16) & 0xff];
    if (parts.filter((part) => part > 0).length !== 1) return;
    const who = (['diglett', 'oddish', 'sack'] as const)[parts.findIndex((part) => part > 0)];
    const [x, y] = [at % width, Math.floor(at / width)];
    const box = boxes[who] ?? { left: x, right: x, top: y, bottom: y };
    boxes[who] = { left: Math.min(box.left, x), right: Math.max(box.right, x), top: Math.min(box.top, y), bottom: Math.max(box.bottom, y) };
  });
  return boxes;
}

describe('the FEED SACK coming home', () => {
  const bank = cloudBankIndex(DAY_CARE_BANK);

  // A laptop, a tall phone, a short one and the smallest: what he says is that they eat, so it is seen on every one of them.
  it.each([[400, 240], [360, 464], [374, 282], [320, 240]] as const)('has the two of them at it, whole and twice the size, on a %ix%i stage', (width, height) => {
    for (const ms of [3600, 3900, 4090]) {
      const { oddish, sack, diglett } = found(width, height, bank, ms);
      for (const box of [oddish, sack, diglett]) {
        expect(box, `${ms}ms`).toBeDefined();
        expect(box!.left).toBeGreaterThan(8);
        expect(box!.right).toBeLessThan(width - 8);
        expect(box!.top).toBeGreaterThan(24);
        expect(box!.bottom).toBeLessThan(height - 24);
      }
      // One to each side of it, and on a level.
      expect(oddish!.left).toBeLessThan(sack!.left);
      expect(diglett!.right).toBeGreaterThan(sack!.right);
      expect(diglett!.bottom - diglett!.top).toBeGreaterThan(50);
      expect(Math.abs(diglett!.bottom - oddish!.bottom)).toBeLessThanOrEqual(8);
    }
  });

  it('goes over the fence from the left, and is nobody else’s homecoming', () => {
    const [held, flown] = [found(400, 240, bank, 2860).sack!, found(400, 240, bank, 3160).sack!];
    expect(flown.left - held.left).toBeGreaterThan(50);
    for (const other of [bank - 1, bank + 2]) {
      expect(found(400, 240, other, 3700).diglett).toBeUndefined();
    }
  });
});
