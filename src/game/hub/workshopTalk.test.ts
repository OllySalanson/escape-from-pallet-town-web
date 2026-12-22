import { describe, expect, it } from 'vitest';
import { CHARMANDER } from '../pokemon';
import { createStartingStash } from '../stash';
import { WORKSHOP_UPGRADES } from './workshop';
import { LADDER_BUILT_LINE, brockFromTheMat, brockQuoteFor } from './workshopTalk';

const vaultHolding = (items: Readonly<Record<string, number>>) => {
  const stash = createStartingStash(CHARMANDER);
  for (const [itemId, quantity] of Object.entries(items)) {
    stash.addItem(itemId, quantity);
  }
  return { stash };
};

describe('Brock on a rung', () => {
  it('says what it does and what it takes, and names the build his screen opens on', () => {
    const quote = brockQuoteFor(vaultHolding({ 'parts-crate': 4 }), [], 'secure-locker-1');
    expect(quote.lines[0]).toBe('RESCUE I. RESCUE can keep a POKéMON that has evolved once.');
    expect(quote.lines[1]).toBe("That takes 4 PARTS CRATES, and you've got it.");
    expect(quote.upgradeId).toBe('secure-locker-1');
    expect(Object.keys(quote)).toEqual(['lines', 'upgradeId']);
  });

  it('says what is short', () => {
    const quote = brockQuoteFor(vaultHolding({ 'parts-crate': 1 }), [], 'secure-locker-1');
    expect(quote.lines[1]).toBe("That takes 4 PARTS CRATES. You're short 3 PARTS CRATES.");
    expect(quote.upgradeId).toBe('secure-locker-1');
  });

  it('says where materials come from when none of the price is held, rather than reading the price back', () => {
    const quote = brockQuoteFor(vaultHolding({}), [], 'secure-locker-1');
    expect(quote.lines[1]).toBe("That takes 4 PARTS CRATES. Raids turn them up, and Oak's jobs pay in them.");
  });

  it('says which rung has to go in first', () => {
    const quote = brockQuoteFor(vaultHolding({ 'parts-crate': 9, 'mooring-rope': 9 }), [], 'secure-locker-2');
    expect(quote.lines[1]).toContain('after RESCUE I');
  });
});

describe('Brock from the mat', () => {
  it('quotes what this vault can pay for before what comes first on the ladder', () => {
    const quote = brockFromTheMat(vaultHolding({ 'linen-roll': 4 }), []);
    expect(quote.upgradeId).toBe('recovery-bay-1');
  });

  it('with nothing payable, says what the one the player is nearest to wants: four of one part before four of two', () => {
    const quote = brockFromTheMat(vaultHolding({}), []);
    expect(quote.upgradeId).toBe('secure-locker-1');
    expect(quote.lines[0]).toContain('RESCUE I');
    // Two of RADIO MAST's four in hand, and it is the nearest.
    expect(brockFromTheMat(vaultHolding({ 'radio-valve': 2 }), []).upgradeId).toBe('radio-mast');
    // One that waits on another is never the next.
    expect(brockFromTheMat(vaultHolding({}), ['secure-locker-1']).upgradeId).toBe('recovery-bay-1');
  });

  it('has nothing to quote with the whole ladder standing', () => {
    const quote = brockFromTheMat(vaultHolding({}), WORKSHOP_UPGRADES.map((upgrade) => upgrade.id));
    expect(quote.lines).toEqual([LADDER_BUILT_LINE]);
    expect(quote.upgradeId).toBeUndefined();
  });
});
