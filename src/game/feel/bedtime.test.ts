import { describe, expect, it } from 'vitest';
import { awakeAt, CAUGHT_UP_MS, dreamAt, HOP_MS, hopAt, inBedAt, NODS_OFF_MS, ONE_STEP_BEHIND, PARTNER_AFTER_MS, POPS_MS, PUFFS, smallZedsAt, TUCKED_MS, UP_AFTER_MS, WORDS_AT_MS } from './bedtime';

/** How long the black was, before a word was said. */
const THE_DARK_WAS_MS = 1050;

describe('bedtime', () => {
  it('has the words up sooner than the dark did, with the player and their partner both in', () => {
    expect(WORDS_AT_MS).toBeLessThan(THE_DARK_WAS_MS);
    const { player, partner, covers } = inBedAt(WORDS_AT_MS);
    expect(player).toEqual({ share: 1, lift: 0 });
    expect(partner).toEqual({ share: 1, lift: 0 });
    expect(covers).toBe(1);
  });

  it('hops from the floor to the pillow, never through it', () => {
    expect(hopAt(-1)).toEqual({ share: 0, lift: 0 });
    expect(hopAt(HOP_MS / 2).lift).toBeGreaterThan(10);
    expect(hopAt(HOP_MS)).toEqual({ share: 1, lift: 0 });
    expect(inBedAt(PARTNER_AFTER_MS).partner.share).toBe(0);
  });

  it('brings the covers up once they are in, and then their eyes shut and the Zs begin', () => {
    expect(inBedAt(HOP_MS).covers).toBe(0);
    expect(inBedAt(TUCKED_MS)).toMatchObject({ covers: 1, eyesShut: false, asleepMs: null });
    expect(inBedAt(NODS_OFF_MS).eyesShut).toBe(true);
    const sizes = new Set<number>();
    for (let ms = 0; ms < 8000; ms += 50) smallZedsAt(ms).forEach(({ size }) => sizes.add(size));
    expect([...sizes].sort()).toEqual([0, 1]);
  });

  it('opens the dream after its little bubbles, and has whoever it is close to one step behind and no nearer', () => {
    expect(dreamAt(0)).toMatchObject({ puffs: 1, open: 0 });
    expect(dreamAt(CAUGHT_UP_MS)).toMatchObject({ puffs: PUFFS, open: 1, behind: ONE_STEP_BEHIND });
    let was = Infinity;
    for (let ms = 0; ms < CAUGHT_UP_MS * 2; ms += 30) {
      const { behind } = dreamAt(ms);
      expect(behind).toBeLessThanOrEqual(was);
      expect(behind).toBeGreaterThanOrEqual(ONE_STEP_BEHIND);
      was = behind;
    }
  });

  it('is wide awake and back on the bed, with the lights up, before they get out of it', () => {
    expect(awakeAt(0)).toMatchObject({ popped: 0, night: 1 });
    expect(awakeAt(POPS_MS).popped).toBe(1);
    expect(awakeAt(UP_AFTER_MS)).toEqual({ popped: 1, night: 0, startle: 0 });
  });
});
