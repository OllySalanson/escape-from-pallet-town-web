import { describe, expect, it } from 'vitest';

import { Bag, type ItemId } from '../items';
import { BULBASAUR, CHARMANDER, PIDGEY, Pokemon, SPECIES_BY_ID, SQUIRTLE } from '../pokemon';
import { RunManager, type ItemStack } from './RunManager';
import { buildDefeatSequence, createBeatGate, keepNamesWhole } from './defeatSequence';
import { buildExtractionReport, type ExtractionReport } from './extractionReport';
import { buildWipeSettlement } from './raidSettlement';

const DURATION_MS = 300_000;

interface WipeOptions {
  readonly secureIndex?: number;
  /** Which of the party is the partner, in its own place beside the container. */
  readonly partnerIndex?: number;
  readonly securedItems?: readonly ItemStack[];
  readonly lastStandIndex?: number;
  readonly cause?: 'defeated' | 'timer';
  /** Pokemon the raid caught before it was lost. */
  readonly caught?: readonly Pokemon[];
  /** The one still standing when it was a catch rather than the party. */
  readonly lastStand?: Pokemon;
  readonly lostTo?: 'wild' | 'trainer';
  readonly secureFilledForYou?: boolean;
  /** Whether the catches wait where the raid fell, as the haul it wrote (`run/lostHaul.ts`). */
  readonly caughtWait?: boolean;
  /** Things the raid found that wait where it fell, beside its catches. */
  readonly waitingItems?: readonly ItemStack[];
  /** What Oak's starter kit put back at base. */
  readonly restocked?: readonly { readonly itemId: string; readonly quantity: number }[];
}

/**
 * A lost raid built through the real RunManager, so the sequence is always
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
    ...(options.lastStandIndex === undefined ? {} : { lastStand: party[options.lastStandIndex] }),
    ...(options.lastStand === undefined ? {} : { lastStand: options.lastStand }),
    ...(options.lostTo ? { lostTo: options.lostTo } : {}),
    ...(options.restocked ? { restocked: options.restocked } : {}),
    ...(options.caughtWait || options.waitingItems
      ? { waiting: { pokemon: options.caughtWait ? (options.caught ?? []) : [], items: options.waitingItems ?? [] } }
      : {}),
    saved: true,
  });
}

describe('the defeat sequence a lost raid opens on', () => {
  it('names the Pokemon that was actually still standing, not just the last in the list', () => {
    const party = [new Pokemon(CHARMANDER, 12), new Pokemon(BULBASAUR, 9)];
    const sequence = buildDefeatSequence(
      wipedReport(party, [], { lastStandIndex: 0 }),
    );

    expect(sequence?.beats[0].headline).toBe('CHARMANDER FAINTED.');
    expect(sequence?.beats[0].detail).toBe('The last of your 2 to fall. You went down beside it.');
  });

  it('draws the whole deployed party, at the levels the player raised them to', () => {
    const party = [new Pokemon(CHARMANDER, 12), new Pokemon(BULBASAUR, 9)];
    const sequence = buildDefeatSequence(wipedReport(party, [], { lastStandIndex: 0 }));

    expect(sequence?.figures.filter((figure) => figure.kind === 'pokemon')).toEqual([
      {
        kind: 'pokemon',
        label: 'Charmander',
        dexId: CHARMANDER.dexId,
        level: 12,
        fate: 'taken',
        lastStand: true,
      },
      {
        kind: 'pokemon',
        label: 'Bulbasaur',
        dexId: BULBASAUR.dexId,
        level: 9,
        fate: 'taken',
        lastStand: false,
      },
    ]);
  });

  it('gives a catch lost with the raid a column of its own (playtest 47)', () => {
    const charmander = new Pokemon(CHARMANDER, 5);
    const pidgey = new Pokemon(PIDGEY, 2);
    const report = wipedReport([charmander], [], { caught: [pidgey], lastStand: pidgey });
    const sequence = buildDefeatSequence(report);

    // It was named among what was stripped off you...
    expect(sequence?.beats[1].detail).toContain('PIDGEY');
    // ...so it stands in the line-up beside the partner, taken with it.
    expect(sequence?.figures.filter((figure) => figure.kind === 'pokemon')).toEqual([
      expect.objectContaining({ label: 'Charmander', fate: 'taken', lastStand: false }),
      expect.objectContaining({ label: 'Pidgey', level: 2, fate: 'taken', lastStand: true }),
    ]);
    // And it was the one still standing, sent in once the partner fell.
    expect(sequence?.beats[0].headline).toBe('PIDGEY FAINTED.');
  });

  /** The point of the whole moment: the slot's verdict has to be legible. */
  it('splits the line-up by what the secure slot held and what was taken', () => {
    const party = [new Pokemon(CHARMANDER, 12), new Pokemon(SQUIRTLE, 11)];
    const sequence = buildDefeatSequence(
      wipedReport(party, [{ itemId: 'potion', quantity: 3 }], {
        secureIndex: 1,
        securedItems: [{ itemId: 'potion', quantity: 1 }],
        lastStandIndex: 0,
      }),
    );

    expect(sequence?.figures.filter((figure) => figure.fate === 'held')).toEqual([
      expect.objectContaining({ label: 'Squirtle' }),
      expect.objectContaining({ kind: 'item', label: 'Potion', quantity: 1, itemId: 'potion' }),
    ]);
    expect(sequence?.figures.filter((figure) => figure.fate === 'taken')).toEqual([
      expect.objectContaining({ label: 'Charmander' }),
      expect.objectContaining({ kind: 'item', label: 'Potion', quantity: 2, itemId: 'potion' }),
    ]);
    expect(sequence?.beats[1].headline).toBe('THEY STRIPPED YOU.');
    expect(sequence?.beats[1].detail).toBe('They took CHARMANDER and 2 Potions for good.');
    expect(sequence?.beats[2].headline).toBe('THE LOCKER HELD.');
    expect(sequence?.beats[2].detail).toContain('SQUIRTLE and a Potion came home with you.');
  });

  /**
   * Playtest 43 B6: the container fills itself, and a player who never opened
   * it was told what it held was "the call you made before you deployed".
   */
  it('only calls the secure slot the player\'s call when the player made it', () => {
    const held = (secureFilledForYou: boolean): string | undefined => {
      const party = [new Pokemon(CHARMANDER, 12), new Pokemon(SQUIRTLE, 11)];
      return buildDefeatSequence(
        wipedReport(party, [], { secureIndex: 0, lastStandIndex: 1, secureFilledForYou }),
      )?.beats[2].detail;
    };

    expect(held(true)).toBe('CHARMANDER came home with you. THE LOCKER packed itself before you jumped in.');
    expect(held(true)).not.toContain('call you made');
    expect(held(false)).toBe('CHARMANDER came home with you. That was the call you made before you jumped in.');
  });

  /**
   * The partner has a place of its own (11 Nov 2026, option B), so the last
   * beat says it came home whether or not the container held anything, and the
   * partner stands back up in the line-up with whatever the container held.
   */
  it('says the partner came home, with the container or without it', () => {
    const lone = [new Pokemon(SPECIES_BY_ID.charmeleon, 16), new Pokemon(PIDGEY, 4)];
    const empty = buildDefeatSequence(wipedReport(lone, [], { partnerIndex: 0, lastStandIndex: 1 }));
    expect(empty?.beats[2].headline).toBe('YOUR PARTNER CAME HOME.');
    // Said as what happened, never as the rule, under a headline that has
    // already said it (the first-missions hunt, 9 Dec 2026).
    expect(empty?.beats[2].detail).toBe('THE LOCKER was empty.');
    expect(empty?.figures.filter((figure) => figure.kind === 'pokemon').map(({ label, fate }) => [label, fate])).toEqual([
      ['Charmeleon', 'held'],
      ['Pidgey', 'taken'],
    ]);

    const party = [new Pokemon(SPECIES_BY_ID.charmeleon, 16), new Pokemon(SQUIRTLE, 11)];
    const both = buildDefeatSequence(
      wipedReport(party, [], { partnerIndex: 0, secureIndex: 1, lastStandIndex: 1, secureFilledForYou: true }),
    );
    expect(both?.beats[2].headline).toBe('THE LOCKER HELD.');
    expect(both?.beats.map((beat) => beat.detail).join(' ')).not.toMatch(/never takes|your partner/);
    expect(both?.beats[2].detail).toBe(
      'SQUIRTLE came home with you. THE LOCKER packed itself before you jumped in. CHARMELEON came home too.',
    );
  });

  /**
   * Playtest 43 B6: a raid lost to a wild Pokemon read "THEY STRIPPED YOU.",
   * with no "they" anywhere in the story - a Rattata does not go through a bag.
   */
  it('blames nobody when the raid was lost to a wild Pokemon', () => {
    const party = [new Pokemon(CHARMANDER, 12)];
    const sequence = buildDefeatSequence(
      wipedReport(party, [{ itemId: 'potion', quantity: 2 }], { lastStandIndex: 0, lostTo: 'wild' }),
    );

    const taken = sequence?.beats[1];
    expect(taken?.headline).toBe('YOUR PACK IS LOST.');
    expect(taken?.detail).toBe('CHARMANDER and 2 Potions went down with you, gone for good.');
    expect(`${taken?.headline} ${taken?.detail}`).not.toMatch(/\bthey\b|stripped|lifted/i);
  });

  /**
   * Five of the overnight retest's players (23 Nov 2026) read "gone for good"
   * and then found the same Satchel and Poké Balls at base: the kit that put
   * them back was named only under the ledger, which nobody read.
   */
  it('says, with the loss, what Oak\'s starter kit puts back at base', () => {
    const party = [new Pokemon(CHARMANDER, 12)];
    const kit = [
      { itemId: 'poke-ball', quantity: 3 },
      { itemId: 'satchel', quantity: 1 },
    ];
    const wild = buildDefeatSequence(
      wipedReport(party, [{ itemId: 'poke-ball', quantity: 3 }], { lastStandIndex: 0, lostTo: 'wild', restocked: kit }),
    );
    expect(wild?.beats[1].detail).toBe(
      "CHARMANDER and 3 Poké Balls went down with you, gone for good. Oak's starter kit puts 3 Poké Balls and a Satchel back at base.",
    );
    const trainer = buildDefeatSequence(
      wipedReport(party, [{ itemId: 'poke-ball', quantity: 3 }], { lastStandIndex: 0, lostTo: 'trainer', restocked: kit }),
    );
    expect(trainer?.beats[1].detail).toBe(
      "They took CHARMANDER and 3 Poké Balls for good. Oak's starter kit puts 3 Poké Balls and a Satchel back at base.",
    );
  });

  it('still says a trainer took it when a trainer won', () => {
    const party = [new Pokemon(CHARMANDER, 12)];
    const sequence = buildDefeatSequence(
      wipedReport(party, [{ itemId: 'potion', quantity: 2 }], { lastStandIndex: 0, lostTo: 'trainer' }),
    );

    expect(sequence?.beats[1].headline).toBe('THEY STRIPPED YOU.');
  });

  it('says so plainly when the slot was empty, rather than skipping the beat', () => {
    const sequence = buildDefeatSequence(wipedReport([new Pokemon(CHARMANDER, 12)]));

    expect(sequence?.beats[2].headline).toBe('THE LOCKER WAS EMPTY.');
    expect(sequence?.beats[2].detail).toContain('nothing came back with you');
    expect(sequence?.beats[0].detail).toContain('The only one you brought.');
  });

  it('never claims a loss when the secure slot covered the whole deployment', () => {
    const party = [new Pokemon(CHARMANDER, 12)];
    const sequence = buildDefeatSequence(
      wipedReport(party, [{ itemId: 'potion', quantity: 2 }], {
        secureIndex: 0,
        securedItems: [{ itemId: 'potion', quantity: 2 }],
      }),
    );

    expect(sequence?.beats[1].headline).toBe('NOTHING LEFT TO TAKE.');
    expect(sequence?.figures.every((figure) => figure.fate === 'held')).toBe(true);
  });

  /**
   * The screen is where a raid's cost is read, so it waits for the player. That
   * makes the prompt load-bearing: a beat that holds without saying how to move
   * it on is a dead end, and it has to name the key the rest of the game names.
   */
  it('tells the player which key moves each beat on, in the words the battle dialogue uses', () => {
    const sequence = buildDefeatSequence(wipedReport([new Pokemon(CHARMANDER, 12)]))!;

    expect(sequence.beats.map((beat) => beat.prompt)).toEqual([
      'PRESS SPACE',
      'PRESS SPACE',
      'PRESS SPACE FOR THE RESULT',
    ]);
    // The glyph is the battle dialogue's, and it is the only part that blinks.
    expect(sequence.promptIndicator).toBe('\u25bc');
  });

  /**
   * The sequence carries no schedule at all any more: the lead-in is the tableau
   * arriving, and every beat after it is a press. A duration reappearing here is
   * the screen learning to move on by itself again.
   */
  it('carries no duration a beat could advance itself on', () => {
    const sequence = buildDefeatSequence(wipedReport([new Pokemon(CHARMANDER, 12)]))!;

    expect(Object.keys(sequence).sort()).toEqual([
      'beats',
      // What lost the raid, which is not a duration.
      'cause',
      'figures',
      // How long a beat stands before it listens - a floor under the player's
      // press, never a timer that moves the beat on.
      'holdMs',
      'leadInMs',
      'promptIndicator',
    ]);
    expect(sequence.beats.flatMap((beat) => Object.keys(beat)).sort()).toEqual(
      ['detail', 'headline', 'id', 'prompt', 'detail', 'headline', 'id', 'prompt', 'detail', 'headline', 'id', 'prompt'].sort(),
    );
  });

  it('stands the party up for a raid lost to the clock, and shows what the raid kept', () => {
    // A loss read off the ledger went unseen: a player came home from a raid
    // the clock ran out on sure they still had the Pidgey it took (25 Nov 2026).
    const pidgey = new Pokemon(PIDGEY, 6);
    const report = wipedReport([new Pokemon(SQUIRTLE, 9), new Pokemon(CHARMANDER, 9), pidgey], [], {
      cause: 'timer',
      partnerIndex: 0,
      secureIndex: 1,
    });

    const sequence = buildDefeatSequence(report)!;

    expect(sequence.cause).toBe('timer');
    expect(sequence.beats.map((beat) => beat.id)).toEqual(['clock', 'taken', 'held']);
    expect(sequence.beats[0].headline).toBe('THE CLOCK RAN OUT.');
    expect(sequence.beats[1].headline).toBe('THE RAID KEPT THEM.');
    expect(sequence.beats[1].detail).toContain('PIDGEY');
    // Nobody fell, so nobody stands front and centre.
    expect(sequence.figures.filter((figure) => figure.kind === 'pokemon').map(({ label, fate, lastStand }) => [label, fate, lastStand])).toEqual([
      ['Squirtle', 'held', false],
      ['Charmander', 'held', false],
      ['Pidgey', 'taken', false],
    ]);
  });

  // Missions first-hour playtest, 6 Dec 2026: the PIDGEY the raid caught was
  // said to be gone for good while it waited by the fountain (`run/lostHaul.ts`).
  it('says a catch waiting where the raid fell waits there, and is not gone for good', () => {
    const pidgey = new Pokemon(PIDGEY, 2);
    for (const lostTo of ['wild', 'trainer'] as const) {
      const report = wipedReport([new Pokemon(SQUIRTLE, 9)], [{ itemId: 'poke-ball', quantity: 2 }], {
        caught: [new Pokemon(PIDGEY, 2)],
        caughtWait: true,
        partnerIndex: 0,
        lostTo,
      });
      const taken = buildDefeatSequence(report)!.beats.find((beat) => beat.id === 'taken')!;
      expect(taken.detail).toContain('What you found waits where you fell, for one raid.');
      expect(taken.detail).not.toMatch(/Pidgey[^.]*gone for good/);
      // And the line-up stamps it WAITS, never TAKEN.
      const figures = buildDefeatSequence(report)!.figures;
      expect(figures.find((figure) => figure.label === 'Pidgey')?.fate).toBe('waits');
      expect(figures.find((figure) => figure.label === 'Poké Ball')?.fate).toBe('taken');
    }
    const clock = wipedReport([new Pokemon(SQUIRTLE, 9)], [], { caught: [pidgey], caughtWait: true, partnerIndex: 0, cause: 'timer' });
    expect(buildDefeatSequence(clock)!.beats[1].detail).toBe('PIDGEY waits where you fell, for one raid.');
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

    expect(buildDefeatSequence(report)).toBeNull();
  });
});

describe('the gate a press has to pass to move a beat on', () => {
  it('swallows a press until the beat has stood for its hold, and a held key for good', () => {
    const gate = createBeatGate(650);

    // Nothing has landed yet: the lead-in listens to nobody.
    expect(gate.accepts({ nowMs: 100, repeat: false })).toBe(false);

    gate.beatEntered(260);
    expect(gate.accepts({ nowMs: 400, repeat: false })).toBe(false);
    expect(gate.isListening(909)).toBe(false);
    expect(gate.isListening(910)).toBe(true);
    expect(gate.accepts({ nowMs: 910, repeat: true })).toBe(false);
    expect(gate.accepts({ nowMs: 910, repeat: false })).toBe(true);

    // Every beat holds again: the press that left the last one is not an answer to this one.
    gate.beatEntered(910);
    expect(gate.accepts({ nowMs: 1_000, repeat: false })).toBe(false);
  });
});

/**
 * Playtest 24 B1: a wipe whose party was all secured read "NOTHING LEFT TO
 * TAKE ... They went through your bag for nothing" while the Raid pack went
 * down with the raid.
 */
describe('the pack in the line-up', () => {
  it('is stripped with the raid, even when everything in it was protected', () => {
    const starter = new Pokemon(CHARMANDER, 12);
    const manager = new RunManager();
    manager.startRun(
      { party: [starter], items: [], packItemId: 'raid-pack' },
      { mapId: 'floodplain-relay', durationMs: DURATION_MS, secureGrid: { width: 6, height: 2 } },
      { pokemon: [starter] },
    );
    manager.resolveWipe({});
    const sequence = buildDefeatSequence(
      buildExtractionReport({
        outcome: 'WIPED',
        cause: 'defeated',
        snapshot: manager.snapshot(),
        durationMs: DURATION_MS,
        lost: { pokemon: [], items: [] },
        carriedOut: {},
        lastStand: starter,
        saved: true,
      }),
    );

    expect(sequence?.beats[1].headline).toBe('THEY STRIPPED YOU.');
    expect(sequence?.beats[1].detail).toBe('They took your Raid Pack for good.');
    expect(sequence?.figures).toContainEqual(
      expect.objectContaining({ kind: 'item', itemId: 'raid-pack', label: 'Raid Pack', fate: 'taken' }),
    );
  });

  // AI playtest, 22 Nov 2026: RAID PACK ×1 HELD stood beside a line saying the
  // Raid pack was gone for good - a spare in the container, the worn one taken.
  it('calls a spare of the lost pack, kept in the container, a spare', () => {
    const starter = new Pokemon(CHARMANDER, 12);
    const manager = new RunManager();
    const secured: ItemStack[] = [{ itemId: 'raid-pack', quantity: 1 }];
    manager.startRun(
      { party: [starter], items: secured, packItemId: 'raid-pack' },
      { mapId: 'floodplain-relay', durationMs: DURATION_MS, secureGrid: { width: 8, height: 8 } },
      { items: secured },
    );
    starter.takeDamage(starter.maxHp);
    manager.resolveWipe({ items: secured });
    const report = buildExtractionReport({
      outcome: 'WIPED',
      cause: 'defeated',
      snapshot: manager.snapshot(),
      durationMs: DURATION_MS,
      lost: { pokemon: [starter], items: [] },
      carriedOut: { 'raid-pack': 1 },
      lastStand: starter,
      saved: true,
    });
    const figures = buildDefeatSequence(report)?.figures ?? [];
    const packs = figures.filter((figure) => figure.itemId === 'raid-pack').map(({ label, fate }) => ({ label, fate }));
    expect(packs).toContainEqual({ label: 'Raid Pack', fate: 'taken' });
    expect(packs).toContainEqual({ label: 'Spare Raid Pack', fate: 'held' });
  });
});

describe('a line-up with more than it can stand', () => {
  // AI playtest, 22 Nov 2026: the sentence under the line-up named a Lamp oil
  // that had no tile, because the line-up was cut at eight without a word.
  it('says how many more there are in its last place, rather than leaving them out', () => {
    const party = [new Pokemon(CHARMANDER, 12), new Pokemon(BULBASAUR, 10), new Pokemon(SQUIRTLE, 9)];
    const items: ItemStack[] = ['potion', 'poke-ball', 'antidote', 'parts-crate', 'lamp-oil', 'radio-valve', 'cable-coil'].map((itemId) => ({ itemId: itemId as ItemId, quantity: 1 }));
    const sequence = buildDefeatSequence(wipedReport(party, items, { lastStandIndex: 0 }));
    const figures = sequence?.figures ?? [];
    expect(figures).toHaveLength(8);
    const last = figures[figures.length - 1];
    expect(last).toMatchObject({ kind: 'item', label: 'More', fate: 'taken' });
    const standing = figures.filter((figure) => figure.kind === 'item' && figure.label !== 'More').length;
    expect(standing + (last.quantity ?? 0)).toBe(items.length);
  });

  it("stands a mission's thing waiting where the raid fell, ahead of the supplies it lost", () => {
    // Missions first-hour playtest, 6 Dec 2026: the clock ran out with the
    // BOLTHOLE KEY in the pack, and the line-up stood five Potions and Balls
    // TAKEN and the key as part of MORE x2 WAITS.
    const party = [new Pokemon(CHARMANDER, 6), new Pokemon(PIDGEY, 5)];
    const items: ItemStack[] = ['potion', 'poke-ball', 'antidote', 'super-potion', 'repel'].map((itemId) => ({ itemId: itemId as ItemId, quantity: 1 }));
    const report = wipedReport(party, items, {
      cause: 'timer',
      partnerIndex: 0,
      waitingItems: [
        { itemId: 'money', quantity: 90 },
        { itemId: 'bolthole-key', quantity: 1 },
      ],
    });
    const figures = buildDefeatSequence(report)?.figures ?? [];
    expect(figures.map((figure) => figure.label)).toContain('More');
    const key = figures.find((figure) => figure.itemId === 'bolthole-key');
    expect(key).toMatchObject({ fate: 'waits', quantity: 1 });
    // Right after the party, before anything the raid took.
    expect(figures.indexOf(key!)).toBe(party.length);
  });

  it('stands everything when it fits', () => {
    const party = [new Pokemon(CHARMANDER, 12)];
    const items: ItemStack[] = ['potion', 'poke-ball'].map((itemId) => ({ itemId: itemId as ItemId, quantity: 2 }));
    const figures = buildDefeatSequence(wipedReport(party, items, { lastStandIndex: 0 }))?.figures ?? [];
    expect(figures.map((figure) => figure.label)).not.toContain('More');
    expect(figures.filter((figure) => figure.kind === 'item')).toHaveLength(2);
  });
});

describe('the caption', () => {
  it('keeps every name on one line, and breaks only between things', () => {
    const nb = '\u00a0';
    expect(keepNamesWhole('They took Pidgey, 2 Potions, 2 Poké Balls and your Raid Pack for good.')).toBe(
      `They took Pidgey, 2${nb}Potions, 2${nb}Poké${nb}Balls and your Raid${nb}Pack for good.`,
    );
    expect(keepNamesWhole('Charmander is your partner, and a wipe never takes your partner. THE LOCKER was empty.')).toBe(
      `Charmander is your partner, and a wipe never takes your partner. THE${nb}LOCKER was empty.`,
    );
    expect(keepNamesWhole('The only one you brought. You went down beside it.')).toBe('The only one you brought. You went down beside it.');
  });
});
