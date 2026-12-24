import { describe, expect, it } from 'vitest';
import { cloudBankIndex } from '../base/harbourCloud';
import { DEFAULT_RAID_PROGRESS } from '../save/SaveManager';
import type { FilmSetting } from './film';
import { HOMECOMING } from './homecoming';
import { bar, blank, ink } from './pixels';

/** As much of its cell as MEOWTH is in, from the side. */
const BODY = { x: 5, y: 11, width: 22, height: 18 };
/** MEOWTH in a colour nothing else in the picture is, so it can be found in it. */
const cat = blank(64, 128);
for (const cell of [0, 1, 2, 3, 4, 5, 6, 7]) {
  bar(cat, (cell % 2) * 32 + BODY.x, Math.floor(cell / 2) * 32 + BODY.y, BODY.width, BODY.height, ink('#ff0000'));
}
const sheet: FilmSetting['sheet'] = (wanted) => (wanted.kind === 'follower' && wanted.species === 'meowth' ? cat : wanted.kind === 'icon' ? blank(16, 16) : blank(64, 128));

function meowth(width: number, height: number, bank: number, ms: number) {
  const screen = blank(width, height);
  HOMECOMING.open({ width, height, sheet }, { bank, progress: DEFAULT_RAID_PROGRESS, player: 'player' })(screen, ms);
  const at = [...screen.data].flatMap((pixel, index) => ((pixel & 0xff) > 0 && (pixel & 0xffff00) === 0 ? [{ x: index % width, y: Math.floor(index / width) }] : []));
  return { seen: at.length, left: Math.min(...at.map(({ x }) => x)), right: Math.max(...at.map(({ x }) => x)), top: Math.min(...at.map(({ y }) => y)), bottom: Math.max(...at.map(({ y }) => y)) };
}

describe('the COIN CASE coming home', () => {
  const bank = cloudBankIndex('game-corner');

  // It is what the ATTENDANT has just said, seen: so on a laptop, a tall phone, a short one and the smallest there is.
  it.each([[400, 240], [360, 464], [374, 282], [320, 240]] as const)('has MEOWTH there to see it, whole, on a %ix%i stage, and then flat on its back', (width, height) => {
    for (const ms of [3600, 4050]) {
      const { left, right, top, bottom, seen } = meowth(width, height, bank, ms);
      expect(left, `${ms}ms`).toBeGreaterThan(8);
      expect(right, `${ms}ms`).toBeLessThan(width - 8);
      expect(top, `${ms}ms`).toBeGreaterThan(24);
      expect(bottom, `${ms}ms`).toBeLessThan(height - 24);
      // Twice the size, so four times the pixels, and only the lights' own sparkle over it.
      expect(seen, `${ms}ms`).toBeGreaterThan(BODY.width * BODY.height * 4 * 0.8);
    }
  });

  it('is nobody else’s homecoming', () => {
    expect(meowth(400, 240, bank - 1, 3600).seen).toBe(0);
  });
});
