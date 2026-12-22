import { describe, expect, it } from 'vitest';

import { Bag, type ItemId } from '../items';
import { CHARMANDER, PIDGEY, Pokemon, SPECIES_BY_ID, SQUIRTLE } from '../pokemon';
import { RunManager, type ItemStack } from './RunManager';
import { LOSS_HEADLINE, LOSS_PILE_SHOWN, lossMoment, type LossMoment, type LossThing } from './lossMoment';
import { buildExtractionReport, type ExtractionReport, type WipeCause } from './extractionReport';
import { buildWipeSettlement } from './raidSettlement';

const DURATION_MS = 300_000;

interface WipeOptions {
  readonly secureIndex?: number;
  /** Which of the party is the partner, in its own place beside the container. */
  readonly partnerIndex?: number;
  readonly securedItems?: readonly ItemStack[];
  readonly cause?: WipeCause;
  /** Pokemon the raid caught before it was lost. */
  readonly caught?: readonly Pokemon[];
  readonly secureFilledForYou?: boolean;
  /** Whether the catches wait where the raid fell, as the haul it wrote (`run/lostHaul.ts`). */
  readonly caughtWait?: boolean;
  /** Things the raid found that wait where it fell, beside its catches. */
  readonly waitingItems?: readonly ItemStack[];
  /** Where it fell, as the haul it wrote says. */
  readonly fellAt?: { readonly mapId: 'greystone-vale'; readonly tile: { readonly x: number; readonly y: number } };
  /** The other side's Pokémon out as the last of the team fell. */
  readonly foe?: Pokemon;
  /** What beat the player, as `whatBeatYou` reads it off the fight. */
  readonly beatenBy?: string;
  readonly knockedOutBy?: string;
  /** What Oak's starter kit put back at base. */
  readonly restocked?: readonly { readonly itemId: string; readonly quantity: number }[];
}

/**
 * A lost raid built through the real RunManager, so the card is always
 * reading a report the game could actually have produced.
 */
function wipedReport(
  party: readonly Pokemon[],
  items: readonly ItemStack[] = [],
  options: WipeOptions = {},
): ExtractionReport {
  const manager = new RunManager();
  const secureSlot = {
    ...(options.secureIndex === undefined ? {} : { pokemon: [party[options.secureIndex]] }),
    ...(options.securedItems ? { items: options.securedItems } : {}),
    ...(options.partnerIndex === undefined ? {} : { partner: party[options.partnerIndex] }),
  };
  manager.startRun(
    { party, items },
    // A Pokemon takes four squares of the container and a supply beside it
    // takes more, so these reports are built against a container that has been
    // grown - the squares are `RunManager`'s own test, not this one's.
    {
      mapId: 'floodplain-relay',
      durationMs: DURATION_MS,
      secureGrid: { width: 6, height: 2 },
      ...(options.secureFilledForYou ? { secureFilledForYou: true } : {}),
    },
    secureSlot,
  );
  manager.tick(60_000);
  for (const catchOfTheRaid of options.caught ?? []) {
    manager.registerCaughtPokemon(catchOfTheRaid);
    catchOfTheRaid.takeDamage(catchOfTheRaid.maxHp);
  }
  for (const member of party) {
    member.takeDamage(member.maxHp);
  }
  const result = manager.resolveWipe(secureSlot);
  // The pack as the raid went down with it: nothing here is ever drunk, so it
  // is the loadout, and the loss divides the way the two wipe scenes divide it.
  const carriedOut = new Bag(
    Object.fromEntries(items.map(({ itemId, quantity }) => [itemId, quantity])),
  ).toJSON();
  const wipe = buildWipeSettlement(secureSlot.items ?? [], carriedOut);
  return buildExtractionReport({
    outcome: 'WIPED',
    cause: options.cause ?? 'defeated',
    snapshot: manager.snapshot(),
    durationMs: DURATION_MS,
    lost: { pokemon: result.lostPokemon, items: wipe.destroyedItems },
    carriedOut,
    ...(options.foe ? { foe: options.foe } : {}),
    ...(options.beatenBy ? { beatenBy: options.beatenBy } : {}),
    ...(options.knockedOutBy ? { knockedOutBy: options.knockedOutBy } : {}),
    ...(options.restocked ? { restocked: options.restocked } : {}),
    ...(options.caughtWait || options.waitingItems
      ? { waiting: { pokemon: options.caughtWait ? (options.caught ?? []) : [], items: options.waitingItems ?? [], ...(options.fellAt ? { at: options.fellAt } : {}) } }
      : {}),
    saved: true,
  });
}


const card = (report: ExtractionReport): LossMoment => {
  const loss = lossMoment(report);
  if (!loss) throw new Error('no loss card');
  return loss;
};

/** What a pile draws, as `kind:name ×n`, for a pile that may be absent. */
const drawn = (things: readonly LossThing[] | undefined): string[] =>
  (things ?? []).map((thing) => (thing.kind === 'item' ? `${thing.itemId} x${thing.quantity}` : `pokemon:${thing.label}`));

describe('the card a lost raid opens on', () => {
  // The launch morning's MISSING 2 (11 Dec 2026): four screens of words for a
  // loss a friend closes the tab on. One card, built like the win card.
  it('says it was lost in a few big words, and who beat them and one thing to try beside the foe, with no sums', () => {
    const foe = new Pokemon(SQUIRTLE, 6);
    const loss = card(
      wipedReport([new Pokemon(CHARMANDER, 5)], [{ itemId: 'potion', quantity: 3 }], {
        partnerIndex: 0,
        foe,
        beatenBy: 'Damage: SQUIRTLE hit for about 7 a turn, you for about 2.',
        knockedOutBy: "Knocked out by LORELEI's SQUIRTLE.",
      }),
    );
    expect(loss.headline).toBe(LOSS_HEADLINE.defeated);
    expect(loss.timer).toBe(false);
    expect(loss.foe).toMatchObject({ name: 'Squirtle', dexId: SQUIRTLE.dexId });
    // A player who does not play games, 22 Dec 2026: "Seven what?", and told off for the Potions.
    expect(loss.line).toBe("Knocked out by LORELEI's SQUIRTLE. Next time, try a POTION!");
  });

  it('still says who was out for a card kept from before it said who beat them', () => {
    expect(card(wipedReport([new Pokemon(CHARMANDER, 5)], [], { foe: new Pokemon(PIDGEY, 3), beatenBy: 'x' })).line).toBe('Knocked out by PIDGEY.');
  });

  it('stands nobody over a raid lost to the clock: the clock is what beat them', () => {
    const loss = card(wipedReport([new Pokemon(SQUIRTLE, 9)], [], { cause: 'timer', partnerIndex: 0, foe: new Pokemon(PIDGEY, 3), beatenBy: 'x', knockedOutBy: 'x' }));
    expect(loss.headline).toBe(LOSS_HEADLINE.timer);
    expect(loss.timer).toBe(true);
    // Given up from the title, nothing beat them and the clock was not out.
    const givenUp = card(wipedReport([new Pokemon(SQUIRTLE, 9)], [], { cause: 'given-up', partnerIndex: 0 }));
    expect(givenUp.headline).toBe('YOU GAVE IT UP.');
    expect(givenUp.line).toBe('');
    expect(givenUp.timer).toBe(false);
    expect(givenUp.foe).toBeUndefined();
    expect(loss.foe).toBeUndefined();
    expect(loss.line).toBe('');
  });

  it('says nothing under the headline when nothing about the fight stands out', () => {
    expect(card(wipedReport([new Pokemon(CHARMANDER, 12)], [])).line).toBe('');
  });

  /** The point of the whole moment: what THE LOCKER held is seen coming home, and what it did not, going. */
  it('sends what THE LOCKER held home, and what it did not, gone', () => {
    const party = [new Pokemon(CHARMANDER, 12), new Pokemon(SQUIRTLE, 11)];
    const loss = card(
      wipedReport(party, [{ itemId: 'potion', quantity: 3 }], {
        partnerIndex: 0,
        secureIndex: 1,
        securedItems: [{ itemId: 'potion', quantity: 1 }],
      }),
    );
    // The team that came home stands beside the chest: the partner first, then who THE LOCKER held.
    expect(loss.team.map((mate) => mate.name)).toEqual(['Charmander', 'Squirtle']);
    expect(drawn(loss.home?.things)).toEqual(['potion x1']);
    expect(drawn(loss.gone?.things)).toEqual(['potion x2']);
    expect(loss.waits).toBeNull();
  });

  it('names the mission whose thing came home, and none for a raid that kept only its own', () => {
    const partner = new Pokemon(CHARMANDER, 8);
    const kept = lossMoment(wipedReport([partner], [{ itemId: 'medicine-bag', quantity: 1 }], { partnerIndex: 0, securedItems: [{ itemId: 'medicine-bag', quantity: 1 }] }));
    expect(kept?.mission).toEqual({ number: 1, title: "JOY'S MEDICINE BAG", itemId: 'medicine-bag' });
    const own = lossMoment(wipedReport([new Pokemon(CHARMANDER, 8)], [{ itemId: 'potion', quantity: 1 }], { partnerIndex: 0, securedItems: [{ itemId: 'potion', quantity: 1 }] }));
    expect(own?.mission).toBeUndefined();
  });

  it('draws a Pokémon the raid lost among what is gone, and one THE LOCKER held in the team', () => {
    const lone = [new Pokemon(SPECIES_BY_ID.charmeleon, 16), new Pokemon(PIDGEY, 4)];
    const loss = card(wipedReport(lone, [], { partnerIndex: 0 }));
    expect(loss.team.map((mate) => mate.name)).toEqual(['Charmeleon']);
    expect(drawn(loss.gone?.things)).toEqual(['pokemon:Pidgey']);
    // Carried home as the fight left it.
    expect(loss.team[0].currentHp).toBe(0);
  });

  // Missions first-hour playtest, 6 Dec 2026: the PIDGEY the raid caught was
  // said to be gone for good while it waited by the fountain (`run/lostHaul.ts`).
  it('drops what the raid found where the player fell, never among what is gone', () => {
    const report = wipedReport([new Pokemon(SQUIRTLE, 9)], [{ itemId: 'poke-ball', quantity: 2 }], {
      caught: [new Pokemon(PIDGEY, 2)],
      caughtWait: true,
      partnerIndex: 0,
      waitingItems: [{ itemId: 'medicine-bag', quantity: 1 }],
    });
    const loss = card(report);
    // The errand's thing first, then the catch, then the rest.
    expect(drawn(loss.waits?.things)).toEqual(['medicine-bag x1', 'pokemon:Pidgey']);
    expect(drawn(loss.gone?.things)).toEqual(['poke-ball x2']);
  });

  it('greys the pack where it stands, gone whatever THE LOCKER held', () => {
    const starter = new Pokemon(CHARMANDER, 12);
    const manager = new RunManager();
    manager.startRun(
      { party: [starter], items: [], packItemId: 'raid-pack' },
      { mapId: 'floodplain-relay', durationMs: DURATION_MS, secureGrid: { width: 6, height: 2 } },
      { pokemon: [starter] },
    );
    manager.resolveWipe({});
    const loss = card(
      buildExtractionReport({
        outcome: 'WIPED',
        cause: 'defeated',
        snapshot: manager.snapshot(),
        durationMs: DURATION_MS,
        lost: { pokemon: [], items: [] },
        carriedOut: {},
        saved: true,
      }),
    );
    expect(loss.packItemId).toBe('raid-pack');
    expect(loss.packLost).toBe(true);
    // The pack is its own picture, never a second thing falling out of itself.
    expect(loss.gone).toBeNull();
    expect(loss.home).toBeNull();
  });

  it('draws nothing going anywhere when nothing went', () => {
    const loss = card(wipedReport([new Pokemon(CHARMANDER, 12)], [], { partnerIndex: 0 }));
    expect([loss.home, loss.waits, loss.gone]).toEqual([null, null, null]);
  });

  it('is not offered for a raid that was survived', () => {
    const manager = new RunManager();
    const party = [new Pokemon(CHARMANDER, 12)];
    manager.startRun({ party, items: [] }, { mapId: 'floodplain-relay', durationMs: DURATION_MS });
    const result = manager.resolveEscape();

    const report = buildExtractionReport({
      outcome: 'ESCAPED',
      snapshot: manager.snapshot(),
      durationMs: DURATION_MS,
      banked: { pokemon: result.bankedPokemon, items: result.bankedItems },
      saved: true,
    });

    expect(lossMoment(report)).toBeNull();
  });
});

describe('a pile with more than its row holds', () => {
  // AI playtest, 22 Nov 2026: a line-up cut at eight without a word named a
  // Lamp Oil that had no picture. A pile says how many more in its last cell.
  it('says how many more in its last cell, rather than leaving them out', () => {
    const items: ItemStack[] = ['potion', 'poke-ball', 'antidote', 'parts-crate', 'lamp-oil'].map((itemId) => ({ itemId: itemId as ItemId, quantity: 1 }));
    const gone = card(wipedReport([new Pokemon(CHARMANDER, 12)], items, { partnerIndex: 0 })).gone!;
    expect(gone.things).toHaveLength(LOSS_PILE_SHOWN - 1);
    expect(gone.things.length + gone.more).toBe(items.length);
  });

  it('draws them all when they fit', () => {
    const items: ItemStack[] = ['potion', 'poke-ball', 'antidote'].map((itemId) => ({ itemId: itemId as ItemId, quantity: 1 }));
    const gone = card(wipedReport([new Pokemon(CHARMANDER, 12)], items, { partnerIndex: 0 })).gone!;
    expect(gone.things).toHaveLength(3);
    expect(gone.more).toBe(0);
  });

  it("draws a mission's thing waiting where the raid fell first, ahead of everything else there", () => {
    // Missions first-hour playtest, 6 Dec 2026: the clock ran out with the
    // BOLTHOLE KEY in the pack, and it was folded into MORE x2 WAITS.
    const report = wipedReport([new Pokemon(CHARMANDER, 6)], [], {
      cause: 'timer',
      partnerIndex: 0,
      waitingItems: [
        { itemId: 'money', quantity: 90 },
        { itemId: 'potion', quantity: 1 },
        { itemId: 'antidote', quantity: 1 },
        { itemId: 'bolthole-key', quantity: 1 },
      ],
    });
    const waits = card(report).waits!;
    expect(drawn(waits.things)[0]).toBe('bolthole-key x1');
    expect(waits.more).toBe(2);
  });
});

describe('the ground the bag lies on', () => {
  const fellAt = { mapId: 'greystone-vale', tile: { x: 94, y: 163 } } as const;

  it('is the place the raid fell, while anything waits there', () => {
    const report = wipedReport([new Pokemon(CHARMANDER, 5)], [], { waitingItems: [{ itemId: 'money', quantity: 32 }], fellAt });
    expect(lossMoment(report)?.fell).toEqual(fellAt);
  });

  it('is not drawn when nothing waits', () => {
    expect(lossMoment(wipedReport([new Pokemon(CHARMANDER, 5)]))?.fell).toBeUndefined();
  });

  it('says whose it was when a hunter beat the raid, and nobody’s when the clock did', () => {
    const report = wipedReport([new Pokemon(CHARMANDER, 5)], [], { foe: new Pokemon(SPECIES_BY_ID.shellder, 6), beatenBy: "Knocked out by SHELLDER's ICE BEAM." });
    expect(lossMoment(report)?.hunter).toBeUndefined();
    expect(lossMoment({ ...report, hunter: 'lorelei' })?.hunter).toBe('lorelei');
    expect(lossMoment({ ...report, cause: 'timer', hunter: 'lorelei' })?.hunter).toBeUndefined();
  });
});
