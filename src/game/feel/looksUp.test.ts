import { describe, expect, it } from 'vitest';
import { DUCKS_AT_MS, DUCKS_MS, GRINS_AT_MS, HEAD_PIXELS, isItsTurn, looksBack, looksUp, UP_AT_MS } from './looksUp';
import { COMES_IN_MS } from './theCast';

describe('what nothing caught, come up for a look', () => {
  it('waits for the float to be back in the hand, looks, and then grins', () => {
    expect(UP_AT_MS).toBeGreaterThan(COMES_IN_MS);
    expect(looksUp(UP_AT_MS - 1, null)).toMatchObject({ shown: 0, grins: false });
    expect(looksUp(GRINS_AT_MS - 1, null)).toMatchObject({ shown: HEAD_PIXELS, grins: false });
    expect(looksUp(GRINS_AT_MS, null)).toMatchObject({ shown: HEAD_PIXELS, grins: true });
  });

  it('ducks the moment it is read about, and leaves only a ring', () => {
    const readAt = GRINS_AT_MS + 100;
    expect(looksUp(readAt, readAt)!.grins).toBe(false);
    expect(looksUp(readAt + DUCKS_MS, readAt)).toMatchObject({ shown: 0, rings: [expect.anything()] });
    expect(looksUp(readAt + 1_000, readAt)).toBeNull();
  });

  it('never comes when it is read about before it is up', () => {
    for (let ms = 0; ms < 3_000; ms += 10) {
      expect(looksUp(ms, UP_AT_MS - 50)?.shown ?? 0).toBe(0);
    }
    expect(looksUp(UP_AT_MS, UP_AT_MS - 50)).toBeNull();
  });

  it('goes on its own, left unread', () => {
    expect(looksUp(DUCKS_AT_MS - 1, null)!.shown).toBe(HEAD_PIXELS);
    expect(looksUp(DUCKS_AT_MS + 1_000, null)).toBeNull();
  });

  it('comes to the first and not to every one, and looks at whoever cast', () => {
    expect(Array.from({ length: 7 }, (_cast, missed) => isItsTurn(missed))).toEqual([true, false, false, true, false, false, true]);
    expect([looksBack('left'), looksBack('right'), looksBack('up')]).toEqual(['right', 'left', 'down']);
  });
});
