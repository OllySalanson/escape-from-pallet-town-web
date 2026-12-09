import { describe, expect, it } from 'vitest';
import { BULBASAUR, CHARMANDER, CHARMELEON, PIDGEY } from '../pokemon/species';
import { Pokemon, experienceForLevel } from '../pokemon';
import { RunManager, type ItemStack, type RunSnapshot, type SecureSlot } from './RunManager';
import { buildExtractionReport, ledgerCount, type WipeCause } from './extractionReport';
import { RAID_DURATION_MS, formatRaidClock } from './raidClock';
import { Stash } from '../stash/Stash';
import { anyoneFitToRaid, fitToRaidOnceHome } from '../hub/recovery';
import type { ItemId } from '../items/items';
import { ERRANDS } from '../hub/errands';
import { DEFAULT_RAID_PROGRESS } from '../save/SaveManager';
import { missionTitle } from '../base/bankMissions';
import { KOGA_BOSS_ID, MISTY_BOSS_ID } from '../world/valeQuarters';

/**
 * Every Pokemon in this file is a starter or a Pidgey, and FireRed puts all
 * four on the medium-slow curve - which is the curve a level is read on here.
 */
const STARTER_CURVE = 'medium-slow' as const;


/**
 * A container that has been grown. A Pokemon takes four squares of it by
 * evolution stage, so the 2x2 one a save starts with holds a Pokemon *or* some
 * supplies - the squares are `RunManager`'s test, and these reports are about
 * what the screen says once both are in it.
 */
const RUN_CONFIG = {
  mapId: 'floodplain-relay',
  durationMs: RAID_DURATION_MS,
  secureGrid: { width: 6, height: 2 },
};

function startedRun(options: {
  readonly party: readonly Pokemon[];
  readonly items: readonly ItemStack[];
  readonly secure?: SecureSlot;
  readonly packItemId?: string;
}): RunManager {
  const manager = new RunManager();
  manager.startRun(
    {
      party: options.party,
      items: options.items,
      ...(options.packItemId === undefined ? {} : { packItemId: options.packItemId }),
    },
    RUN_CONFIG,
    options.secure,
  );
  return manager;
}

describe('how close a raid out was', () => {
  const manager = (): RunManager => {
    const run = new RunManager();
    run.startRun({ party: [new Pokemon(CHARMANDER, 5)], items: [] }, { mapId: 'greystone-vale', durationMs: RAID_DURATION_MS });
    run.resolveEscape();
    return run;
  };

  it('is carried for the crowd and the board, and is absent from a raid with time in hand', () => {
    const snapshot = manager().snapshot();
    const report = (closeCall?: string) =>
      buildExtractionReport({ outcome: 'ESCAPED', snapshot, durationMs: snapshot.durationMs, saved: true, ...(closeCall ? { closeCall } : {}) });
    expect(report('OUT WITH 0:05 LEFT').closeCall).toBe('OUT WITH 0:05 LEFT');
    expect(report().closeCall).toBeUndefined();
  });
});

describe('extraction report after a survived raid', () => {
  it('says a raid that got out with half a second on the clock took 4:59, as the HUD left 0:01', () => {
    const starter = new Pokemon(BULBASAUR, 5);
    const manager = startedRun({ party: [starter], items: [{ itemId: 'potion', quantity: 1 }] });
    manager.tick(RAID_DURATION_MS - 500);
    // The last thing the raid clock on the HUD said before the exit took the step.
    expect(formatRaidClock(RAID_DURATION_MS - manager.snapshot().elapsedMs)).toBe('0:01');
    manager.resolveEscape();

    const report = buildExtractionReport({
      outcome: 'ESCAPED',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      exitLabel: 'FERRY DOCK',
      banked: { pokemon: [], items: [] },
      carriedOut: { potion: 1 },
      saved: true,
    });

    expect(report.clockLabel).toBe('4:59 used of 5:00');
  });

  it('reports exactly what was banked, and prices the risk the player actually took', () => {
    const starter = new Pokemon(BULBASAUR, 5);
    const manager = startedRun({
      party: [starter],
      items: [
        { itemId: 'potion', quantity: 3 },
        { itemId: 'poke-ball', quantity: 3 },
      ],
      secure: { pokemon: [starter], items: [{ itemId: 'potion', quantity: 3 }] },
    });
    const caught = new Pokemon(PIDGEY, 4);
    manager.tick(137_000);
    manager.registerFoundItem('great-ball', 2);
    manager.registerCaughtPokemon(caught);
    manager.recoverFieldKit();
    manager.resolveEscape();

    const report = buildExtractionReport({
      outcome: 'ESCAPED',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      exitLabel: 'FERRY DOCK',
      banked: {
        pokemon: [caught],
        items: [
          { itemId: 'great-ball', quantity: 2 },
          { itemId: 'super-potion', quantity: 1 },
        ],
      },
      contract: {
        description: 'Recover the lost field kit at the Floodplain Relay',
        complete: true,
        reward: 'The Pallet Town insertions are permanently unlocked.',
      },
      carriedOut: { potion: 1, 'poke-ball': 2, 'great-ball': 2 },
      saved: true,
    });

    expect(report.eyebrow).toBe('Out by FERRY DOCK');
    expect(report.haulTier).toBe('loaded');
    expect(report.ledgerHeading).toBe('Brought home');
    expect(report.ledger.pokemon).toEqual([
      { name: 'Pidgey', dexId: 16, level: 4, currentHp: caught.maxHp, maxHp: caught.maxHp },
    ]);
    expect(report.ledger.items).toEqual([
      { itemId: 'great-ball', label: 'Great Ball', quantity: 2 },
      { itemId: 'super-potion', label: 'Super Potion', quantity: 1 },
    ]);
    // The secure slot and the exposed remainder are the pre-deployment choice,
    // read back as the consequence it turned out to have: two of the three
    // secured Potions were drunk and one ball was thrown, so neither is listed
    // as having come home.
    expect(report.secured.pokemon.map(({ name }) => name)).toEqual(['Bulbasaur']);
    expect(report.secured.items).toEqual([
      { itemId: 'potion', label: 'Potion', quantity: 1 },
    ]);
    expect(report.risked.pokemon).toEqual([]);
    expect(report.risked.items).toEqual([
      { itemId: 'poke-ball', label: 'Poké Ball', quantity: 2 },
    ]);
    // The verdict is everything a wipe would have taken: the catch and the
    // found Great Balls rode home outside the slot as much as the balls did.
    expect(report.gambleVerdict).toBe(
      'Had you gone down, you would have lost PIDGEY, 2 Poké Balls and 2 Great Balls.',
    );
    // Spent is measured against the bag, so found supplies used up still count.
    expect(report.spent).toEqual([
      { itemId: 'potion', label: 'Potion', quantity: 2 },
      { itemId: 'poke-ball', label: 'Poké Ball', quantity: 1 },
    ]);
    expect(report.clockLabel).toBe('2:17 used of 5:00');
    expect(report.contract?.complete).toBe(true);
  });

  /**
   * Playtest 43 B6: a Parts crate picked up and then put down to make room for
   * a catch was listed under "Supplies spent", as if the raid had used it up.
   */
  it('names what was put down for room apart from what was spent', () => {
    const starter = new Pokemon(BULBASAUR, 5);
    const manager = startedRun({
      party: [starter],
      items: [{ itemId: 'potion', quantity: 2 }],
    });
    manager.registerFoundItem('parts-crate', 1);
    manager.registerDroppedItem('parts-crate', 1);
    manager.registerDroppedItem('potion', 1);
    manager.resolveEscape();

    const report = buildExtractionReport({
      outcome: 'ESCAPED',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      exitLabel: 'FERRY DOCK',
      banked: { pokemon: [], items: [] },
      carriedOut: {},
      saved: true,
    });

    // One Potion was drunk; the other and the crate went on the ground.
    expect(report.spent).toEqual([{ itemId: 'potion', label: 'Potion', quantity: 1 }]);
    expect(report.dropped).toEqual([
      { itemId: 'parts-crate', label: 'Parts Crate', quantity: 1 },
      { itemId: 'potion', label: 'Potion', quantity: 1 },
    ]);
  });

  /**
   * Played through the Bunker: the result's footer read "Supplies spent: 1x
   * Lockpick · 1 trainer put down", which counts a beaten grunt in the words
   * the same screen uses for an item dropped from the pack.
   */
  it('counts the trainers beaten in a word of their own, never "put down"', () => {
    const manager = startedRun({ party: [new Pokemon(BULBASAUR, 5)], items: [] });
    manager.registerTrainerDefeat();
    manager.resolveEscape();
    const report = (snapshot: RunSnapshot) =>
      buildExtractionReport({
        outcome: 'ESCAPED',
        snapshot,
        durationMs: RAID_DURATION_MS,
        exitLabel: 'FERRY DOCK',
        banked: { pokemon: [], items: [] },
        carriedOut: {},
        saved: true,
      });

    const one = report(manager.snapshot());
    expect(one.pressure).toContain('1 trainer beaten');
    expect(one.pressure.join(' ')).not.toContain('put down');
    expect(report({ ...manager.snapshot(), defeatedTrainers: 3 }).pressure).toContain('3 trainers beaten');
  });

  /**
   * Playtest 3, B3: three secured Potions drunk and one of two balls thrown.
   * The screen listed "Potion x3 Protected" and "Poke Ball x2 Made it back"
   * above "Supplies spent: 3x Potion, 1x Poke Ball", under a footer saying
   * everything above was in the stash.
   */
  it('never lists a supply the raid spent as one that made it back', () => {
    const starter = new Pokemon(BULBASAUR, 5);
    const manager = startedRun({
      party: [starter],
      items: [
        { itemId: 'potion', quantity: 3 },
        { itemId: 'poke-ball', quantity: 2 },
      ],
      secure: { items: [{ itemId: 'potion', quantity: 3 }] },
    });
    manager.resolveEscape();

    const report = buildExtractionReport({
      outcome: 'ESCAPED',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      carriedOut: { 'poke-ball': 1 },
      saved: true,
    });

    // What was used up is the THIS RAID row's to say, not this line's.
    expect(report.ledgerEmptyText).toBe('Nothing new.');
    expect(report.secured.items).toEqual([]);
    expect(report.securedEmptyText).toBe('Everything you protected was used up in the field.');
    expect(report.risked.items).toEqual([{ itemId: 'poke-ball', label: 'Poké Ball', quantity: 1 }]);
    expect(report.spent).toEqual([
      { itemId: 'potion', label: 'Potion', quantity: 3 },
      { itemId: 'poke-ball', label: 'Poké Ball', quantity: 1 },
    ]);
    expect(report.gambleVerdict).toBe(
      'Had you gone down, you would have lost BULBASAUR and a Poké Ball.',
    );
  });

  /**
   * The ledger reconciles to the item: whatever the raid held - deployed or
   * found - is listed exactly once, as protected, carried at risk, banked or
   * spent. Found loot beyond the loadout is the banked ledger's, never also
   * "made it back".
   */
  it('lists every supply the raid held exactly once', () => {
    const starter = new Pokemon(BULBASAUR, 5);
    const manager = startedRun({
      party: [starter],
      items: [{ itemId: 'potion', quantity: 3 }],
      secure: { pokemon: [starter], items: [{ itemId: 'potion', quantity: 1 }] },
    });
    manager.registerFoundItem('potion', 2);
    manager.resolveEscape();

    // Five held, one drunk: the raid comes home one Potion up.
    const report = buildExtractionReport({
      outcome: 'ESCAPED',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      banked: { pokemon: [], items: [{ itemId: 'potion', quantity: 1 }] },
      carriedOut: { potion: 4 },
      saved: true,
    });

    const quantity = (items: readonly { quantity: number }[]): number =>
      items.reduce((total, item) => total + item.quantity, 0);
    expect(quantity(report.secured.items)).toBe(1);
    expect(quantity(report.risked.items)).toBe(2);
    expect(quantity(report.ledger.items)).toBe(1);
    expect(quantity(report.spent ?? [])).toBe(1);
  });

  /**
   * A contract that only banks through one exit can be carried out of the wrong
   * one. The report has to say so: the raid succeeded, the contract did not, and
   * dropping the row entirely reads as though no contract had been taken.
   */
  it('reports a carried contract that this exit did not bank', () => {
    const starter = new Pokemon(CHARMANDER, 5);
    const manager = startedRun({ party: [starter], items: [] });
    manager.registerFoundItem('great-ball', 1);
    manager.resolveEscape();

    const report = buildExtractionReport({
      outcome: 'ESCAPED',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      exitLabel: 'SOUTH GATE',
      banked: { pokemon: [], items: [{ itemId: 'great-ball', quantity: 1 }] },
      contract: {
        description: 'Carry the cordon ledger out of Pallet Town through the West Culvert',
        complete: false,
        reward: 'You had it, and SOUTH GATE is not WEST CULVERT.',
        missedGate: 'SOUTH GATE is not WEST CULVERT',
      },
      saved: true,
    });

    expect(report.contract).toMatchObject({ complete: false });
    // Said at the top, and alone: the contract's own row is the last thing in its
    // pane and was under the fold (break-it test, 23 Nov 2026), and nothing else
    // the plate used to say is missing from the panes under it (8 Dec 2026).
    expect(report.summary).toBe('Job unpaid: SOUTH GATE is not WEST CULVERT.');
    // The haul is graded on what was actually banked, so an unpaid contract
    // cannot flatter the headline.
    expect(report.summary.startsWith('Job done')).toBe(false);
  });

  /**
   * Playtest: the braid survey banked through WEST GATE read "Contract banked,
   * plus 2 Cable coils and 2 Great Balls" - and the Great Balls were the
   * contract's own reward, waiting at base, not anything the raid brought out.
   */
  it('does not call a contract\'s own reward something banked on top of it', () => {
    const starter = new Pokemon(CHARMANDER, 5);
    const caught = new Pokemon(PIDGEY, 4);
    const paid = new Pokemon(PIDGEY, 6);
    const contract = {
      description: 'Read all three survey stakes on Route 1',
      complete: true,
      reward: 'Two Great Balls are waiting at base.',
    };
    const reportFor = (found: boolean) => {
      const manager = startedRun({ party: [starter], items: [] });
      if (found) {
        manager.registerFoundItem('cable-coil', 2);
        manager.registerCaughtPokemon(caught);
      }
      manager.resolveEscape();
      const contractPaid = { pokemon: [paid], items: [{ itemId: 'great-ball', quantity: 2 }] };
      return buildExtractionReport({
        outcome: 'ESCAPED',
        snapshot: manager.snapshot(),
        durationMs: RAID_DURATION_MS,
        exitLabel: 'WEST GATE',
        banked: {
          pokemon: [...(found ? [caught] : []), paid],
          items: [...(found ? [{ itemId: 'cable-coil', quantity: 2 }] : []), ...contractPaid.items],
        },
        contractPaid,
        contract,
        carriedOut: found ? { 'cable-coil': 2 } : {},
        saved: true,
      });
    };

    const withHaul = reportFor(true);
    // The ledger still lists what the stash received, contract pay included.
    expect(withHaul.ledger.items.map(({ itemId }) => itemId)).toEqual(['cable-coil', 'great-ball']);
    expect(withHaul.ledger.pokemon).toHaveLength(2);
    // ...and tags what was found apart from what the job paid, HOME and REWARD.
    expect(withHaul.ledgerFound.items.map(({ itemId }) => itemId)).toEqual(['cable-coil']);
    expect(withHaul.ledgerPaid.items.map(({ itemId }) => itemId)).toEqual(['great-ball']);
    // A job done is its row's DONE stamp, never a sentence over it.
    expect(withHaul.summary).toBe('');

    const contractOnly = reportFor(false);
    expect(contractOnly.ledgerFound.items).toEqual([]);
    expect(contractOnly.summary).toBe('');
  });

  it('grades a pile of money as one find, not as forty', () => {
    const haulOf = (quantity: number) => {
      const manager = new RunManager();
      manager.startRun({ party: [new Pokemon(CHARMANDER, 5)], items: [] }, { mapId: 'greystone-vale', durationMs: RAID_DURATION_MS });
      manager.registerFoundItem('money', quantity);
      manager.resolveEscape();
      return buildExtractionReport({
        outcome: 'ESCAPED',
        snapshot: manager.snapshot(),
        durationMs: RAID_DURATION_MS,
        exitLabel: 'WESTWARD ROAD',
        banked: { pokemon: [], items: [{ itemId: 'money', quantity }] },
        carriedOut: { money: quantity },
        saved: true,
      });
    };

    expect(haulOf(40).haulTier).toBe('thin');
    expect(haulOf(40).headline).toBe('You got out with a little.');
    expect(haulOf(120).haulTier).toBe('solid');
    expect(haulOf(400).haulTier).toBe('loaded');
  });

  // AI playtest, 22 Nov 2026: P10 with a job banked said 'You got out with the
  // goods.' while P10 and a Parts crate with no job said 'with a little'.
  it('says the job earned the grade when little was carried home', () => {
    const withJob = (complete: boolean) => {
      const manager = new RunManager();
      manager.startRun({ party: [new Pokemon(CHARMANDER, 5)], items: [] }, { mapId: 'greystone-vale', durationMs: RAID_DURATION_MS });
      manager.registerFoundItem('money', 10);
      manager.resolveEscape();
      return buildExtractionReport({
        outcome: 'ESCAPED',
        snapshot: manager.snapshot(),
        durationMs: RAID_DURATION_MS,
        exitLabel: 'WESTWARD ROAD',
        banked: { pokemon: [], items: [{ itemId: 'money', quantity: 10 }] },
        carriedOut: { money: 10 },
        contract: { description: 'Three posts', complete, reward: 'A Linen Roll.' },
        saved: true,
      });
    };
    expect(withJob(true).haulTier).toBe('solid');
    expect(withJob(true).headline).toBe('You got out with the job done.');
    expect(withJob(false).headline).toBe('You got out with a little.');
  });

  it('headlines a relic carried home, and grades it as boss gear is graded (playtest 51, finding 2)', () => {
    const haulOf = (items: readonly { itemId: ItemId; quantity: number }[]) => {
      const manager = new RunManager();
      manager.startRun({ party: [new Pokemon(CHARMANDER, 5)], items: [] }, { mapId: 'greystone-vale', durationMs: RAID_DURATION_MS });
      for (const item of items) manager.registerFoundItem(item.itemId, item.quantity);
      manager.resolveEscape();
      return buildExtractionReport({
        outcome: 'ESCAPED',
        snapshot: manager.snapshot(),
        durationMs: RAID_DURATION_MS,
        exitLabel: 'EEL GAP',
        banked: { pokemon: [], items },
        carriedOut: Object.fromEntries(items.map((item) => [item.itemId, item.quantity])),
        saved: true,
      });
    };
    // The end of the treasure hunt: the chest and a little money, which on its own is a scrape.
    const chest = haulOf([{ itemId: 'sea-chest', quantity: 1 }, { itemId: 'money', quantity: 10 }]);
    expect(chest.headline).toBe("You dug up the smugglers' chest!");
    expect(chest.haulTier).toBe('solid');
    expect(haulOf([{ itemId: 'money', quantity: 10 }]).headline).toBe('You got out with a little.');
    expect(haulOf([{ itemId: 'chart-piece-1', quantity: 1 }]).headline).toBe('You found a piece of the old sea chart!');
    expect(haulOf([{ itemId: 'helix-fossil', quantity: 1 }]).headline).toBe('You brought a fossil home!');
    // The chest is the headline over a chart piece found on the same raid.
    expect(haulOf([{ itemId: 'chart-piece-3', quantity: 1 }, { itemId: 'sea-chest', quantity: 1 }]).headline).toBe("You dug up the smugglers' chest!");
  });

  it('reads differently after a marginal raid than after a good one', () => {
    const starter = new Pokemon(CHARMANDER, 5);
    const manager = startedRun({ party: [starter], items: [{ itemId: 'potion', quantity: 3 }] });
    manager.registerFoundItem('antidote', 1);
    manager.registerHunterFlee();
    manager.registerHunterFlee();
    manager.resolveEscape();

    const report = buildExtractionReport({
      outcome: 'ESCAPED',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      exitLabel: 'SOUTH GATE',
      banked: { pokemon: [], items: [{ itemId: 'antidote', quantity: 1 }] },
      carriedOut: { potion: 0, antidote: 1 },
      saved: true,
    });

    expect(report.haulTier).toBe('thin');
    expect(report.headline).toBe('You got out with a little.');
    // The Antidote is its row under BROUGHT HOME, not a sentence over it.
    expect(report.summary).toBe('');
    // Nothing was protected, so every entry was exposed and the screen says so -
    // but the three Potions were drunk, and a wipe cannot take what is gone.
    expect(report.secured).toEqual({ pokemon: [], items: [] });
    expect(report.securedEmptyText).toBe('You protected nothing.');
    expect(report.gambleVerdict).toBe(
      'Had you gone down, you would have lost CHARMANDER and an Antidote.',
    );
    expect(report.pressure).toContain('2 escapes from the hunter, for 1:40 off the clock');
    expect(report.spent).toEqual([{ itemId: 'potion', label: 'Potion', quantity: 3 }]);
  });

  it('never celebrates an empty extraction', () => {
    const manager = startedRun({ party: [new Pokemon(BULBASAUR, 5)], items: [] });
    manager.resolveEscape();

    const report = buildExtractionReport({
      outcome: 'ESCAPED',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      exitLabel: 'SOUTH GATE',
      banked: { pokemon: [], items: [] },
      carriedOut: {},
      saved: true,
    });

    expect(report.haulTier).toBe('empty');
    expect(report.headline).toBe('You got out clean, and empty.');
    expect(report.ledger).toEqual({ pokemon: [], items: [] });
    expect(report.ledgerEmptyText).toBe('Nothing new.');
    expect(report.spent).toEqual([]);
  });
});

describe('extraction report after a lost raid', () => {
  it('names the permanent losses and what the secure slot held back', () => {
    const starter = new Pokemon(BULBASAUR, 7);
    const partner = new Pokemon(PIDGEY, 5);
    const manager = startedRun({
      party: [starter, partner],
      items: [
        { itemId: 'potion', quantity: 3 },
        { itemId: 'poke-ball', quantity: 3 },
      ],
      secure: { pokemon: [partner], items: [{ itemId: 'potion', quantity: 3 }] },
    });
    manager.tick(RAID_DURATION_MS);
    const result = manager.resolveWipe();

    const report = buildExtractionReport({
      outcome: 'WIPED',
      cause: 'timer',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      lost: { pokemon: result.lostPokemon, items: result.lostItems },
      carriedOut: { potion: 1, 'poke-ball': 3 },
      saved: true,
    });

    expect(report.eyebrow).toBe('Raid lost');
    expect(report.headline).toBe('The clock ran out with you still inside.');
    expect(report.ledgerHeading).toBe('Gone for good');
    expect(report.ledger.pokemon.map(({ name }) => name)).toEqual(['Bulbasaur']);
    expect(report.ledger.items).toEqual([
      { itemId: 'poke-ball', label: 'Poké Ball', quantity: 3 },
    ]);
    expect(report.secured.pokemon.map(({ name }) => name)).toEqual(['Pidgey']);
    // Three Potions were secured and only one was still in the pack, so only
    // one came home. Claiming all three while the panel beside this one said
    // two were spent was the screen contradicting itself.
    expect(report.secured.items).toEqual([{ itemId: 'potion', label: 'Potion', quantity: 1 }]);
    expect(report.spent).toEqual([{ itemId: 'potion', label: 'Potion', quantity: 2 }]);
    expect(report.gambleVerdict).toBe(
      'THE LOCKER brought PIDGEY and a Potion home. The raid kept the rest.',
    );
    // A loss is never graded as a haul, whatever the secure slot rescued.
    expect(report.haulTier).toBe('empty');
    expect(report.clockLabel).toBe('5:00 used of 5:00');
  });

  /**
   * The hunt of 11 Nov 2026, finding 1: "You lost Charmeleon ... The secure
   * slot held Rattata." The partner has a place of its own now, so a lost raid
   * says it came home, apart from the container and never in the losses.
   */
  it('brings the partner home from a lost raid in its own place, and says so apart from the container', () => {
    const partner = new Pokemon(CHARMELEON, 16);
    const catchOne = new Pokemon(PIDGEY, 6);
    const exposed = new Pokemon(PIDGEY, 4);
    partner.giveHeldItem('quick-claw');
    const manager = startedRun({
      party: [partner, catchOne, exposed],
      items: [{ itemId: 'poke-ball', quantity: 2 }],
      secure: { pokemon: [catchOne], items: [], partner },
    });
    const result = manager.resolveWipe();

    const report = buildExtractionReport({
      outcome: 'WIPED',
      cause: 'defeated',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      lost: { pokemon: result.lostPokemon, items: result.lostItems },
      lastStand: exposed,
      saved: true,
    });

    expect(report.partner?.name).toBe('Charmeleon');
    expect(report.ledger.pokemon.map(({ name }) => name)).toEqual(['Pidgey']);
    expect(report.ledger.pokemon[0].level).toBe(4);
    expect(report.secured.pokemon.map(({ level }) => level)).toEqual([6]);
    expect(report.summary).toBe(
      'The raid ended where you fell. You lost PIDGEY and 2 Poké Balls. CHARMELEON, your partner, came home with you. THE LOCKER held PIDGEY.',
    );
    // The gear on the partner came home on it, so it is no loss.
    expect(report.gear.find((piece) => piece.holder === 'Charmeleon')?.fate).toBe('kept');
    // And the line-up stands the partner back up with the container's own.
    expect(report.fallen?.map(({ name, level, secured }) => [name, level, secured])).toEqual([
      ['Charmeleon', 16, true],
      ['Pidgey', 6, true],
      ['Pidgey', 4, false],
    ]);
  });

  /**
   * The playtest of PRs 490-508 (11 Nov 2026): after a wipe the GEAR line read
   * "Charizard's Charcoal came home in the secure slot." Charizard was the
   * partner, home in its own place; the secure slot held Haunter.
   */
  it('says gear on the partner came home in the partner\'s place, and gear in the container in the secure slot', () => {
    const partner = new Pokemon(CHARMELEON, 16);
    const secured = new Pokemon(PIDGEY, 6);
    partner.giveHeldItem('charcoal');
    secured.giveHeldItem('quick-claw');
    const report = (secure: SecureSlot, party: readonly Pokemon[]) => {
      const manager = startedRun({ party, items: [], secure });
      const result = manager.resolveWipe();
      return buildExtractionReport({
        outcome: 'WIPED',
        cause: 'defeated',
        snapshot: manager.snapshot(),
        durationMs: RAID_DURATION_MS,
        lost: { pokemon: result.lostPokemon, items: result.lostItems },
        saved: true,
      }).gearSummary;
    };

    expect(report({ partner }, [partner])).toBe("CHARMELEON's Charcoal came home with your partner, in its own place.");
    expect(report({ pokemon: [secured] }, [secured])).toBe("PIDGEY's Quick Claw came home in THE LOCKER.");
    expect(report({ pokemon: [secured], partner }, [partner, secured])).toBe(
      "CHARMELEON's Charcoal came home with your partner, in its own place. PIDGEY's Quick Claw came home in THE LOCKER.",
    );
  });

  it('names gear that came home beside gear that went down', () => {
    const partner = new Pokemon(CHARMELEON, 16);
    const exposed = new Pokemon(PIDGEY, 4);
    partner.giveHeldItem('charcoal');
    exposed.giveHeldItem('life-orb');
    const manager = startedRun({ party: [partner, exposed], items: [], secure: { partner } });
    const result = manager.resolveWipe();
    const report = buildExtractionReport({
      outcome: 'WIPED',
      cause: 'defeated',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      lost: { pokemon: result.lostPokemon, items: result.lostItems },
      saved: true,
    });

    expect(report.gearSummary).toBe(
      "PIDGEY's Life Orb went down with the raid. Gear is carried by the trainers holding the gates, and each of them has it once. CHARMELEON's Charcoal came home with your partner, in its own place.",
    );
  });

  it('says the partner came home even when the container went out empty', () => {
    const partner = new Pokemon(CHARMANDER, 5);
    const manager = startedRun({ party: [partner], items: [{ itemId: 'poke-ball', quantity: 2 }], secure: { partner } });
    const result = manager.resolveWipe();

    const report = buildExtractionReport({
      outcome: 'WIPED',
      cause: 'defeated',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      lost: { pokemon: result.lostPokemon, items: result.lostItems },
      saved: true,
    });

    expect(result.lostPokemon).toEqual([]);
    expect(report.headline).toBe('You went down.');
    expect(report.summary).toBe('The raid ended where you fell. You lost 2 Poké Balls. CHARMANDER, your partner, came home with you.');
    expect(report.securedEmptyText).toBe('You put nothing in THE LOCKER.');
  });

  it('says a fainted partner was carried home, never that it came home with you', () => {
    // "BULBASAUR, your partner, came home with you." sat over its fainted card
    // (the AI-stank hunt, 7 Dec 2026).
    const partner = new Pokemon(CHARMANDER, 5);
    const manager = startedRun({ party: [partner], items: [{ itemId: 'poke-ball', quantity: 2 }], secure: { partner } });
    partner.currentHp = 0;
    const result = manager.resolveWipe();

    const report = buildExtractionReport({
      outcome: 'WIPED',
      cause: 'defeated',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      lost: { pokemon: result.lostPokemon, items: result.lostItems },
      saved: true,
    });

    expect(report.summary).toBe('The raid ended where you fell. You lost 2 Poké Balls. CHARMANDER, your partner, was carried home.');
  });

  it('never counts the partner as carried at risk on a raid that got out', () => {
    const partner = new Pokemon(CHARMELEON, 16);
    const other = new Pokemon(PIDGEY, 5);
    const manager = startedRun({ party: [partner, other], items: [], secure: { partner } });
    manager.resolveEscape();

    const report = buildExtractionReport({
      outcome: 'ESCAPED',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      carriedOut: {},
      saved: true,
    });

    expect(report.partner?.name).toBe('Charmeleon');
    expect(report.risked.pokemon.map(({ name }) => name)).toEqual(['Pidgey']);
    expect(report.gambleVerdict).toBe('Had you gone down, you would have lost PIDGEY.');
  });

  it('distinguishes being beaten from running out of time, and says when nothing was protected', () => {
    const starter = new Pokemon(CHARMANDER, 5);
    const manager = startedRun({ party: [starter], items: [{ itemId: 'poke-ball', quantity: 2 }] });
    const result = manager.resolveWipe();

    const report = buildExtractionReport({
      outcome: 'WIPED',
      cause: 'defeated',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      lost: { pokemon: result.lostPokemon, items: result.lostItems },
      saved: true,
    });

    expect(report.headline).toBe('You went down with everything on you.');
    expect(report.summary).toContain('The raid ended where you fell.');
    expect(report.summary).toContain('Nothing was protected.');
    expect(report.gambleVerdict).toBe(
      'THE LOCKER was empty, so CHARMANDER and 2 Poké Balls went with the raid.',
    );
    // No bag was available to the losing scene, which is not the same claim as
    // "nothing was spent", so the screen is given nothing to print.
    expect(report.spent).toBeUndefined();
  });

  it('says what beat you in the fight a raid was lost in, and only then', () => {
    const report = (cause: 'defeated' | 'timer') => {
      const manager = startedRun({ party: [new Pokemon(CHARMANDER, 5)], items: [] });
      const result = manager.resolveWipe();
      return buildExtractionReport({
        outcome: 'WIPED',
        cause,
        snapshot: manager.snapshot(),
        durationMs: RAID_DURATION_MS,
        lost: { pokemon: result.lostPokemon, items: result.lostItems },
        beatenBy: 'Rain and Swift Swim: HORSEA moved first 6 times.',
        saved: true,
      });
    };
    expect(report('defeated').beatenBy).toBe('Rain and Swift Swim: HORSEA moved first 6 times.');
    expect(report('timer').beatenBy).toBeUndefined();
  });

  // First-hour critic, 3 Dec 2026, finding 3: every wipe of the evening fell
  // with Potions in the pack, and the report never put the two together.
  it('names the medicine a raid lost in a fight never drank', () => {
    const report = (carriedOut: Record<string, number>, beatenBy?: string, cause: 'defeated' | 'timer' = 'defeated') => {
      const manager = startedRun({ party: [new Pokemon(CHARMANDER, 5)], items: [{ itemId: 'potion', quantity: 3 }, { itemId: 'antidote', quantity: 1 }] });
      const result = manager.resolveWipe();
      return buildExtractionReport({
        outcome: 'WIPED',
        cause,
        snapshot: manager.snapshot(),
        durationMs: RAID_DURATION_MS,
        lost: { pokemon: result.lostPokemon, items: result.lostItems },
        carriedOut,
        ...(beatenBy ? { beatenBy } : {}),
        saved: true,
      });
    };
    expect(report({ potion: 3, antidote: 1 }, "Knocked out by PIDGEY's TACKLE.").beatenBy).toBe(
      "Knocked out by PIDGEY's TACKLE. You never used your 3 Potions.",
    );
    // Said on its own when nothing in the fight stood out.
    expect(report({ potion: 3, antidote: 1 }).beatenBy).toBe('You never used your 3 Potions.');
    // One found in the raid is counted with the rest.
    expect(report({ potion: 3, antidote: 1, 'super-potion': 1 }).beatenBy).toBe('You never used your 3 Potions or your Super Potion.');
    // A raid that drank a Potion was healing; an Antidote is no answer to a knockout.
    expect(report({ potion: 2, antidote: 1 }).beatenBy).toBeUndefined();
    expect(report({ antidote: 1 }).beatenBy).toBeUndefined();
    // The clock is not a fight.
    expect(report({ potion: 3, antidote: 1 }, undefined, 'timer').beatenBy).toBeUndefined();
  });

  /**
   * A lone Bulbasaur, secured by default and beaten in the Floodplain, came
   * home on 0/17 HP - and the result screen's last word was "a loadout you can
   * deploy with", over a lab that refused to send anyone out.
   */
  it('says what the restock put back at base, rather than restocking in silence', () => {
    // 'Your Satchel ... gone for good', and a Satchel and three balls in the
    // vault at base with nothing said (AI playtest, 22 Nov 2026, eight times).
    const report = (fitToRaid: boolean, restocked: { itemId: string; quantity: number }[]) => {
      const partner = new Pokemon(BULBASAUR, 5);
      const manager = startedRun({ party: [partner], items: [], secure: { pokemon: [partner] } });
      const result = manager.resolveWipe();
      return buildExtractionReport({
        outcome: 'WIPED',
        cause: 'defeated',
        snapshot: manager.snapshot(),
        durationMs: RAID_DURATION_MS,
        lost: { pokemon: result.lostPokemon, items: result.lostItems },
        fitToRaid,
        restocked,
        saved: true,
      }).baseNote;
    };
    const kit = [
      { itemId: 'poke-ball', quantity: 3 },
      { itemId: 'satchel', quantity: 1 },
    ];
    expect(report(true, kit)).toMatch(
      /^What you lost stays lost, but Oak keeps a starter kit for this: 3 Poké Balls and a Satchel are waiting at base\.$/,
    );
    expect(report(false, kit)).toBe("Oak's starter kit is at base: 3 Poké Balls and a Satchel. Joy must revive somebody before you can raid.");
    expect(report(true, [])).toBe('You still have what you need to raid again.');
  });

  // Missions first-hour playtest, 6 Dec 2026: a first raid lost to the clock
  // with JOY's bag and a PIDGEY said all of it was GONE FOR GOOD and "What you
  // lost stays lost", while both waited where the player fell (`run/lostHaul.ts`).
  it('says what waits where a lost raid fell apart from what is gone for good', () => {
    const partner = new Pokemon(BULBASAUR, 5);
    const pidgey = new Pokemon(PIDGEY, 2);
    const manager = startedRun({ party: [partner], items: [{ itemId: 'poke-ball', quantity: 2 }], secure: { pokemon: [partner] } });
    manager.registerCaughtPokemon(pidgey);
    const result = manager.resolveWipe();
    const lostItems = [
      { itemId: 'poke-ball', quantity: 2 },
      { itemId: 'money', quantity: 32 },
      { itemId: 'medicine-bag', quantity: 1 },
    ];
    const built = (waits: boolean, cause: WipeCause = 'timer') =>
      buildExtractionReport({
        outcome: 'WIPED',
        cause,
        snapshot: manager.snapshot(),
        durationMs: RAID_DURATION_MS,
        lost: { pokemon: result.lostPokemon, items: lostItems },
        ...(waits ? { waiting: { pokemon: [pidgey], items: [{ itemId: 'money', quantity: 32 }, { itemId: 'medicine-bag', quantity: 1 }] } } : {}),
        restocked: [{ itemId: 'satchel', quantity: 1 }],
        saved: true,
      });
    const report = built(true);
    expect(report.ledgerHeading).toBe('Where you fell');
    expect(report.waiting?.pokemon.map((mon) => mon.name)).toEqual(['Pidgey']);
    expect(report.waiting?.items.map((item) => item.itemId)).toEqual(['money', 'medicine-bag']);
    // What is gone for good is the kit, and only the kit.
    expect(report.ledger.pokemon).toEqual([]);
    expect(report.ledger.items.map((item) => item.itemId)).toEqual(['poke-ball']);
    expect(report.summary).toContain("PIDGEY, ₽32 and JOY's MEDICINE BAG wait where you fell, for one raid.");
    // Gone down rather than out of time, the summary opens "The raid ended
    // where you fell." and does not say the place again (the first session's
    // look, 9 Dec 2026: "IVY's WATERING CAN waits where you fell").
    const fell = built(true, 'defeated').summary;
    expect(fell).toContain("The raid ended where you fell. PIDGEY, ₽32 and JOY's MEDICINE BAG wait there for one raid.");
    expect(fell.match(/where you fell/g)).toHaveLength(1);
    expect(report.summary).toContain('You lost 2 Poké Balls');
    expect(report.baseNote).toBe('Oak keeps a starter kit for this: a Satchel is waiting at base.');
    expect(report.pressure).toContain('MEDICINE BAG waits where you fell - get it next raid');
    expect(report.pressure.join(' ')).not.toMatch(/went down with the pack/);
    // The pane's lid counts what is under WHERE YOU FELL: the PIDGEY, the money
    // and the bag, never the Poké Balls under GONE FOR GOOD beside them.
    expect(ledgerCount(report)).toBe(3);
    // A raid whose haul was not written (another tab settled it) says it all went, as before.
    const unwritten = built(false);
    expect(unwritten.ledgerHeading).toBe('Gone for good');
    expect(unwritten.waiting).toBeUndefined();
    expect(unwritten.baseNote).toMatch(/^What you lost stays lost/);
    // All of it GONE FOR GOOD, all of it counted: the PIDGEY and the three stacks.
    expect(ledgerCount(unwritten)).toBe(4);
  });

  it('marks a Pokemon brought back from where the last raid fell as come back, not caught', () => {
    const partner = new Pokemon(BULBASAUR, 5);
    const returned = new Pokemon(PIDGEY, 2);
    const caught = new Pokemon(PIDGEY, 3);
    const manager = startedRun({ party: [partner], items: [] });
    manager.registerReturnedPokemon(returned);
    manager.registerCaughtPokemon(caught);
    const report = buildExtractionReport({
      outcome: 'ESCAPED',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      banked: { pokemon: [returned, caught], items: [] },
      saved: true,
    });
    expect(report.ledgerFound.pokemon.map((mon) => [mon.level, mon.cameBack ?? false])).toEqual([
      [2, true],
      [3, false],
    ]);
  });

  it('never promises a deployable loadout when the wipe left nobody fit to raid', () => {
    const report = (fitToRaid: boolean) => {
      const partner = new Pokemon(BULBASAUR, 5);
      const manager = startedRun({ party: [partner], items: [], secure: { pokemon: [partner] } });
      const result = manager.resolveWipe();
      return buildExtractionReport({
        outcome: 'WIPED',
        cause: 'defeated',
        snapshot: manager.snapshot(),
        durationMs: RAID_DURATION_MS,
        lost: { pokemon: result.lostPokemon, items: result.lostItems },
        fitToRaid,
        saved: true,
      });
    };

    expect(report(false).baseNote).toBe(
      'You have the supplies to raid again. Joy must revive somebody before you can raid.',
    );
    expect(report(true).baseNote).toBe(
      'You still have what you need to raid again.',
    );

    // Read off the stash the wipe wrote: a fainted partner is nobody fit, and
    // one standing Pokemon anywhere in the vault is somebody.
    const stash = new Stash();
    stash.addPokemon(new Pokemon(BULBASAUR, 5));
    stash.listPokemon()[0].pokemon.currentHp = 0;
    expect(anyoneFitToRaid(stash)).toBe(false);
    stash.addPokemon(new Pokemon(PIDGEY, 3));
    expect(anyoneFitToRaid(stash)).toBe(true);
    expect(anyoneFitToRaid(undefined)).toBeUndefined();
  });

  // Missions first-hour playtest, 6 Dec 2026: a new save's first lost raid
  // said Nurse Joy must revive somebody, and Oak brought the partner round
  // in the hall (`SaveManager.reviveWhileTheCenterIsShut`).
  it('counts Oak bringing the team round while Joy\'s is under the cloud, and only then', () => {
    const stash = new Stash();
    stash.addPokemon(new Pokemon(CHARMANDER, 5));
    stash.listPokemon()[0].pokemon.currentHp = 0;
    const shut = { ...DEFAULT_RAID_PROGRESS };
    const open = { ...DEFAULT_RAID_PROGRESS, cloudEarned: 1, cloudLifted: 1 };

    expect(fitToRaidOnceHome({ stash, raidProgress: shut })).toBe(true);
    expect(fitToRaidOnceHome({ stash, raidProgress: open })).toBe(false);
    expect(fitToRaidOnceHome({ stash: new Stash(), raidProgress: shut })).toBe(false);
    expect(fitToRaidOnceHome(undefined)).toBeUndefined();
    stash.addPokemon(new Pokemon(PIDGEY, 3));
    expect(fitToRaidOnceHome({ stash, raidProgress: open })).toBe(true);
  });

  /**
   * The wipe restock adds only what the kit is short of, so a stocked vault is
   * given nothing, and the note was telling a veteran it had been topped up.
   */
  it('does not claim a top-up the wipe never gave a stocked vault', () => {
    const stash = new Stash();
    stash.addPokemon(new Pokemon(BULBASAUR, 5));
    for (const [itemId, quantity] of Object.entries({ 'super-potion': 4, antidote: 2, 'poke-ball': 10, 'raid-pack': 1 })) {
      stash.addItem(itemId, quantity);
    }
    expect(stash.restockMinimumSupplies()).toBe(false);

    const partner = new Pokemon(BULBASAUR, 5);
    const manager = startedRun({ party: [partner], items: [], secure: { pokemon: [partner] } });
    const result = manager.resolveWipe();
    const note = buildExtractionReport({
      outcome: 'WIPED',
      cause: 'defeated',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      lost: { pokemon: result.lostPokemon, items: result.lostItems },
      fitToRaid: anyoneFitToRaid(stash),
      saved: true,
    }).baseNote;
    expect(note).not.toMatch(/topped/i);
  });

  /**
   * A raid out too soon pays for no healing, and the overnight playtest of 20
   * Nov 2026 read the next short clock as the heal charged twice.
   */
  it('says when a raid came home too soon to pay for its healing', () => {
    const escaped = (recoveryStillOwedMs?: number) => {
      const manager = startedRun({ party: [new Pokemon(BULBASAUR, 5)], items: [] });
      manager.resolveEscape();
      return buildExtractionReport({
        outcome: 'ESCAPED',
        snapshot: manager.snapshot(),
        durationMs: RAID_DURATION_MS,
        ...(recoveryStillOwedMs === undefined ? {} : { recoveryStillOwedMs }),
        saved: true,
      }).recoveryStillOwed;
    };

    expect(escaped(45_000)).toBe("Out too soon to pay for Joy's healing (a raid has to last 0:55): your next raid still runs 4:15.");
    expect(escaped(0)).toBeUndefined();
    expect(escaped()).toBeUndefined();
  });

  it('says nothing about the base after a survived raid', () => {
    const manager = startedRun({ party: [new Pokemon(BULBASAUR, 5)], items: [] });
    manager.resolveEscape();

    expect(
      buildExtractionReport({
        outcome: 'ESCAPED',
        snapshot: manager.snapshot(),
        durationMs: RAID_DURATION_MS,
        banked: { pokemon: [], items: [] },
        fitToRaid: false,
        saved: true,
      }).baseNote,
    ).toBeNull();
  });

  it('reports a failed save rather than promising a stash that was not written', () => {
    const manager = startedRun({ party: [new Pokemon(BULBASAUR, 5)], items: [] });
    manager.resolveEscape();

    expect(
      buildExtractionReport({
        outcome: 'ESCAPED',
        snapshot: manager.snapshot(),
        durationMs: RAID_DURATION_MS,
        banked: { pokemon: [], items: [] },
        saved: false,
      }).saved,
    ).toBe(false);
  });
});

describe('what the party earned', () => {
  /** A raid that fought: one starter, one win, nothing picked up. */
  function raidThatWon(gained: number, secure?: SecureSlot): {
    manager: RunManager;
    starter: Pokemon;
  } {
    const starter = new Pokemon(BULBASAUR, 5);
    const manager = startedRun({ party: [starter], items: [], secure });
    manager.tick(90_000);
    starter.gainExperience(gained);
    return { manager, starter };
  }

  it('names the level a Pokemon came home at instead of calling the raid empty', () => {
    const { manager } = raidThatWon(experienceForLevel(7, STARTER_CURVE) - experienceForLevel(5, STARTER_CURVE));
    manager.resolveEscape();

    const report = buildExtractionReport({
      outcome: 'ESCAPED',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      carriedOut: {},
      saved: true,
    });

    expect(report.progress).toEqual([
      expect.objectContaining({ name: 'Bulbasaur', fromLevel: 5, toLevel: 7 }),
    ]);
    expect(report.progressSummary).toBe('BULBASAUR at level 7 came home.');
    // The screen used to grade this "You got out clean, and empty."
    expect(report.haulTier).not.toBe('empty');
    // ...and nothing was banked, so it is not "with the goods" either (veteran playtest, 20 Nov 2026).
    expect(report.headline).toBe('You got out empty-handed, but stronger.');
    // Said once, by the Field experience rows: the plate over them is silent.
    expect(report.summary).toBe('');
  });

  it('marks a shiny on its experience row as the party row marks it', () => {
    const { manager, starter } = raidThatWon(20);
    starter.shiny = true;
    manager.resolveEscape();

    const report = buildExtractionReport({
      outcome: 'ESCAPED',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      carriedOut: {},
      saved: true,
    });

    expect(report.progress[0]).toMatchObject({ name: 'Bulbasaur', shiny: true });
  });

  it('says how close the next level is when the raid did not deliver one', () => {
    const { manager, starter } = raidThatWon(20);
    manager.resolveEscape();

    const report = buildExtractionReport({
      outcome: 'ESCAPED',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      carriedOut: {},
      saved: true,
    });

    expect(report.progress[0]).toMatchObject({ fromLevel: 5, toLevel: 5, experienceGained: 20 });
    expect(report.progressSummary).toBe(
      `Nobody levelled. BULBASAUR came out ${experienceForLevel(6, STARTER_CURVE) - starter.experience} experience short of level 6.`,
    );
    expect(report.haulTier).toBe('thin');
    expect(report.summary).toBe('');
    // Not 'stronger' over 'Nobody levelled.' (AI playtest, 22 Nov 2026).
    expect(report.headline).toBe('You got out with nothing but experience.');
  });

  it('says nothing at all about a raid that taught nobody anything', () => {
    const manager = startedRun({ party: [new Pokemon(CHARMANDER, 5)], items: [] });
    manager.tick(40_000);
    manager.resolveEscape();

    const report = buildExtractionReport({
      outcome: 'ESCAPED',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      carriedOut: {},
      saved: true,
    });

    expect(report.progress).toEqual([]);
    expect(report.progressSummary).toBeNull();
    expect(report.ledgerEmptyText).toBe('Nothing new.');
  });

  it('never reports a level on a Pokemon the same screen says is gone for good', () => {
    const secured = new Pokemon(CHARMANDER, 5);
    const lost = new Pokemon(BULBASAUR, 5);
    const manager = new RunManager();
    manager.startRun({ party: [secured, lost], items: [] }, RUN_CONFIG, { pokemon: [secured] });
    manager.tick(120_000);
    secured.gainExperience(experienceForLevel(7, STARTER_CURVE) - experienceForLevel(5, STARTER_CURVE));
    lost.gainExperience(experienceForLevel(8, STARTER_CURVE) - experienceForLevel(5, STARTER_CURVE));
    manager.resolveWipe();

    const report = buildExtractionReport({
      outcome: 'WIPED',
      cause: 'defeated',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      lost: { pokemon: [lost], items: [] },
      saved: true,
    });

    expect(report.progress.map((entry) => entry.name)).toEqual(['Charmander']);
  });

  it('names the team that walked out in the order it went in, with how far each bar moved', () => {
    const grew = new Pokemon(BULBASAUR, 5);
    const earned = new Pokemon(CHARMANDER, 5);
    const idle = new Pokemon(CHARMANDER, 8);
    const manager = startedRun({ party: [grew, earned, idle], items: [] });
    manager.tick(90_000);
    const levelSix = experienceForLevel(6, STARTER_CURVE);
    const levelSeven = experienceForLevel(7, STARTER_CURVE);
    // Into level 6 and a quarter of the way through it; and half way through level 5.
    grew.gainExperience(levelSix - experienceForLevel(5, STARTER_CURVE) + Math.round((levelSeven - levelSix) / 4));
    earned.gainExperience(Math.round((levelSix - experienceForLevel(5, STARTER_CURVE)) / 2));
    manager.resolveEscape();

    const report = buildExtractionReport({ outcome: 'ESCAPED', snapshot: manager.snapshot(), durationMs: RAID_DURATION_MS, carriedOut: {}, saved: true });

    // Every one of them, the one that earned nothing too: `progress` lists only who earned.
    expect(report.team?.map((mate) => [mate.name, mate.fromLevel, mate.level])).toEqual([
      ['Bulbasaur', 5, 6],
      ['Charmander', 5, 5],
      ['Charmander', 8, 8],
    ]);
    const [first, second, third] = report.team ?? [];
    // A bar that crossed a level starts again from empty.
    expect(first.barFrom).toBe(0);
    expect(first.barTo).toBeCloseTo(0.25, 1);
    expect(second.barFrom).toBe(0);
    expect(second.barTo).toBeCloseTo(0.5, 1);
    // One that earned nothing stands where it stood.
    expect(third.barTo).toBe(third.barFrom);
    for (const mate of report.team ?? []) {
      expect(mate.barFrom).toBeGreaterThanOrEqual(0);
      expect(mate.barTo).toBeLessThanOrEqual(1);
    }
  });

  it('names no team on a raid that was lost: its own sequence stands the fallen', () => {
    const manager = startedRun({ party: [new Pokemon(BULBASAUR, 5)], items: [] });
    manager.tick(40_000);
    manager.resolveWipe();

    const report = buildExtractionReport({ outcome: 'WIPED', cause: 'defeated', snapshot: manager.snapshot(), durationMs: RAID_DURATION_MS, saved: true });

    expect(report.team).toBeUndefined();
  });

  it('says a protected material never turned up, rather than that it was used up', () => {
    const manager = startedRun({
      party: [new Pokemon(BULBASAUR, 5)],
      items: [{ itemId: 'potion', quantity: 1 }],
      secure: { items: [{ itemId: 'radio-valve', quantity: 1 }] },
    });
    manager.resolveEscape();

    const report = buildExtractionReport({
      outcome: 'ESCAPED',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      carriedOut: { potion: 1 },
      saved: true,
    });

    expect(report.securedEmptyText).toBe('None of what you protected turned up in the raid.');
  });
});

/**
 * Gear is the only thing a raid holds that is neither in the pack nor a Pokemon
 * in its own right, so it has its own lines - and, because a piece comes off a
 * boss once per save, the loss it can report is the one the screen must never
 * round off.
 */
describe('what the result screen says about gear', () => {
  it('names a piece that came out of the field and a piece that was already held', () => {
    const carrier = new Pokemon(BULBASAUR, 5);
    carrier.giveHeldItem('leftovers');
    const finder = new Pokemon(CHARMANDER, 5);
    const manager = startedRun({ party: [carrier, finder], items: [] });
    // Found in the raid and given out on the spot, so the slot changed hands
    // between deploy and extraction.
    finder.giveHeldItem('quick-claw');
    manager.tick(60_000);
    manager.resolveEscape();

    const report = buildExtractionReport({
      outcome: 'ESCAPED',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      banked: { pokemon: [], items: [] },
      carriedOut: {},
      saved: true,
    });

    expect(report.gear).toEqual([
      { itemId: 'leftovers', label: 'Leftovers', holder: 'Bulbasaur', fate: 'kept' },
      { itemId: 'quick-claw', label: 'Quick Claw', holder: 'Charmander', fate: 'found' },
    ]);
    expect(report.gearSummary).toContain("CHARMANDER's Quick Claw");
  });

  it('says a lost piece is gone, and that the way to another is a boss', () => {
    const secured = new Pokemon(BULBASAUR, 5);
    const risked = new Pokemon(CHARMANDER, 5);
    secured.giveHeldItem('focus-band');
    risked.giveHeldItem('life-orb');
    const manager = startedRun({
      party: [secured, risked],
      items: [],
      secure: { pokemon: [secured] },
    });
    manager.tick(60_000);
    manager.resolveWipe();

    const report = buildExtractionReport({
      outcome: 'WIPED',
      cause: 'defeated',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      lost: { pokemon: [risked], items: [] },
      carriedOut: {},
      saved: true,
    });

    expect(report.gear).toEqual([
      { itemId: 'focus-band', label: 'Focus Band', holder: 'Bulbasaur', fate: 'kept' },
      { itemId: 'life-orb', label: 'Life Orb', holder: 'Charmander', fate: 'lost' },
    ]);
    expect(report.gearSummary).toContain("CHARMANDER's Life Orb went down with the raid");
    expect(report.gearSummary).toContain('trainers holding the gates');
  });

  it('says nothing at all about gear when none was carried', () => {
    const manager = startedRun({ party: [new Pokemon(BULBASAUR, 5)], items: [] });
    manager.tick(1_000);
    manager.resolveEscape();

    const report = buildExtractionReport({
      outcome: 'ESCAPED',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      banked: { pokemon: [], items: [] },
      carriedOut: {},
      saved: true,
    });

    expect(report.gear).toEqual([]);
    expect(report.gearSummary).toBeNull();
  });
});

/**
 * The pack is its own line because it is not part of the haul: it is the thing
 * the haul was in, and a lost raid takes it whatever the secure container held.
 */
describe('what the result screen says about the pack', () => {
  const reportWearing = (packItemId: string | undefined, outcome: 'ESCAPED' | 'WIPED') => {
    const manager = startedRun({
      party: [new Pokemon(BULBASAUR, 5)],
      items: [],
      ...(packItemId === undefined ? {} : { packItemId }),
    });
    manager.tick(60_000);
    if (outcome === 'ESCAPED') {
      manager.resolveEscape();
    } else {
      manager.resolveWipe({});
    }
    return buildExtractionReport({
      outcome,
      ...(outcome === 'WIPED' ? { cause: 'timer' as const } : {}),
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      carriedOut: {},
      saved: true,
    });
  };

  it('names the pack and its squares when the raid came home', () => {
    const report = reportWearing('ranger-pack', 'ESCAPED');
    expect(report.pack).toEqual({
      itemId: 'ranger-pack',
      name: 'Ranger Pack',
      squares: 24,
      fate: 'kept',
    });
    // Its row says CAME HOME; a sentence under it named the pack twice.
    expect(report.packSummary).toBeNull();
  });

  it('says the pack went down with the raid, and how much of it', () => {
    const report = reportWearing('hauler-frame', 'WIPED');
    expect(report.pack).toMatchObject({ itemId: 'hauler-frame', fate: 'lost', squares: 30 });
    expect(report.packSummary).toContain('30 squares, gone');
    // And it is never in the ledger: the ledger is the haul, not the thing the
    // haul was in.
    expect(report.ledger.items.map((item) => item.itemId)).not.toContain('hauler-frame');
  });

  it('says nothing at all about a raid that named no pack', () => {
    expect(reportWearing(undefined, 'WIPED').pack).toBeNull();
    expect(reportWearing(undefined, 'WIPED').packSummary).toBeNull();
  });
});

/**
 * The other half of greed, and the cheaper half: the screen asking once more,
 * after it is too late, about the thing the raid was for.
 */
describe('what the raid left on the ground', () => {
  // A prize walked past, in the map's own words (`prizesLeftBehind`): money as a sum, anything else as a Fire Stone.
  const prize = (label: string) => ({ itemId: label.startsWith('₽') ? 'money' : 'fire-stone', quantity: label.startsWith('₽') ? Number(label.slice(1)) : 1, label });
  const raid = (leftBehind: readonly string[], outcome: 'ESCAPED' | 'WIPED' = 'ESCAPED') => {
    const manager = startedRun({ party: [new Pokemon(BULBASAUR, 5)], items: [] });
    const snapshot = outcome === 'ESCAPED' ? manager.resolveEscape() : manager.resolveWipe();
    return buildExtractionReport({
      outcome,
      ...(outcome === 'WIPED' ? { cause: 'timer' as const } : {}),
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      leftBehind: leftBehind.map(prize),
      saved: true,
      ...(outcome === 'ESCAPED' ? { banked: { pokemon: [], items: snapshot.bankedItems } } : {}),
    });
  };

  it('names what was seen and walked past, in the words the map used', () => {
    expect(raid(['Fire Stone']).pressure[0]).toBe(
      'Left behind: FIRE STONE',
    );
  });

  it('names each one once, however many were in view of the same clearing', () => {
    expect(raid(['Fire Stone', 'Fire Stone', 'Ranger Pack']).pressure[0]).toBe(
      'Left behind: FIRE STONE, RANGER PACK',
    );
  });

  it('says "them" of more than one thing walked past, and "it" of one', () => {
    expect(raid(['Water Stone', 'Raid Pack', 'TM09 Bullet Seed']).pressure[0]).toBe(
      'Left behind: WATER STONE, RAID PACK, TM09 BULLET SEED',
    );
    expect(raid(['Fire Stone', 'Fire Stone']).pressure[0]).toBe(
      'Left behind: FIRE STONE',
    );
  });

  it('says "them" of one prize that is several things, and "it" of one sum of money', () => {
    expect(raid(['2 Parts Crates']).pressure[0]).toBe('Left behind: 2 PARTS CRATES');
    expect(raid(['₽40']).pressure[0]).toBe('Left behind: ₽40');
  });

  it('says it of a raid that was lost too, without the walking out', () => {
    expect(raid(['Moon Stone'], 'WIPED').pressure[0]).toBe('Left behind: MOON STONE');
  });

  it('says nothing at all on the raids that saw nothing, which is most of them', () => {
    expect(raid([]).pressure.some((line) => line.startsWith('Left behind'))).toBe(false);
    expect(raid([]).leftBehind).toBeUndefined();
  });

  // The first-session critic's round 5, 9 Dec 2026: the first raid's ₽75 past
  // JOY's bag was named only in the full report's last line, which a
  // newcomer never opened, so nothing on the screen they did see said there
  // had been anything worth stopping for.
  it('hands a raid that got out the things it walked past, each once, for the result card to show', () => {
    expect(raid(['₽75', 'Fire Stone', 'Fire Stone']).leftBehind).toEqual([prize('₽75'), prize('Fire Stone')]);
  });

  it('hands a lost raid none: its sequence is about what it cost', () => {
    expect(raid(['₽75'], 'WIPED').leftBehind).toBeUndefined();
  });
});

/** Somebody's errand (`hub/errands.ts`), said plainly whichever way the raid went. */
describe('what became of an errand', () => {
  const report = (outcome: 'ESCAPED' | 'WIPED') => {
    const manager = startedRun({ party: [new Pokemon(BULBASAUR, 5)], items: [] });
    manager.resolveEscape();
    const crate = [{ itemId: 'brocks-crate', quantity: 1 }];
    return buildExtractionReport({
      outcome,
      ...(outcome === 'WIPED' ? { cause: 'timer' as const, lost: { pokemon: [], items: crate } } : { banked: { pokemon: [], items: crate } }),
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      saved: true,
    });
  };

  // Brock's crate is one of the harbour's missions: home, it is a row of its
  // own on Oak's red ribbon rather than a line among the raid's pressures.
  it('sends a mission that came home to the person waiting on it, as a row of its own', () => {
    const home = report('ESCAPED');
    expect(home.missionsHome).toEqual([{ number: missionTitle({ id: 'brocks-crate' })!.number, title: "BROCK'S CRATE", itemId: 'brocks-crate' }]);
    expect(home.pressure.some((line) => line.includes("BROCK'S CRATE"))).toBe(false);
  });

  it('says a mission that came home on its ribbon row alone, and nowhere over it', () => {
    expect(report('ESCAPED').summary).toBe('');
  });

  it('has no mission row for a thing that went down with the pack', () => {
    expect(report('WIPED').missionsHome).toBeUndefined();
  });

  it('owns up to a thing that went down with the pack', () => {
    expect(report('WIPED').pressure[0]).toBe("BROCK'S CRATE went down with the pack - BROCK will want to hear");
  });

  it('sends nobody an amber found once Bill has his: it is a fossil for Oak', () => {
    const amberHome = (favoursInHand: readonly string[]) => {
      const manager = startedRun({ party: [new Pokemon(BULBASAUR, 5)], items: [] });
      manager.resolveEscape();
      return buildExtractionReport({
        outcome: 'ESCAPED',
        banked: { pokemon: [], items: [{ itemId: 'old-amber', quantity: 1 }] },
        snapshot: manager.snapshot(),
        durationMs: RAID_DURATION_MS,
        saved: true,
        favoursInHand,
      });
    };
    // In hand, it is Bill's mission come home: a row of its own, never a line.
    const wanted = amberHome(['old-amber']);
    expect(wanted.missionsHome?.map((mission) => mission.itemId)).toEqual(['old-amber']);
    expect(wanted.pressure.some((line) => line.includes('OLD AMBER'))).toBe(false);
    const after = amberHome([]);
    expect(after.missionsHome).toBeUndefined();
    expect(after.pressure.some((line) => line.includes('OLD AMBER'))).toBe(false);
    expect(after.headline).toBe('You brought a fossil home!');
  });

  // Found, then put down for good from the pack ("Drop one", or the room a
  // catch needed) and the raid walked out without it. The screen said nothing,
  // and Brock then told the player the raid had gone down with it.
  it('owns up to a thing that was picked up and dropped, whichever way the raid ended', () => {
    for (const outcome of ['ESCAPED', 'WIPED'] as const) {
      const manager = startedRun({ party: [new Pokemon(BULBASAUR, 5)], items: [] });
      manager.registerFoundItem('brocks-crate');
      manager.resolveEscape();
      const dropped = buildExtractionReport({
        outcome,
        ...(outcome === 'WIPED' ? { cause: 'timer' as const, lost: { pokemon: [], items: [] } } : { banked: { pokemon: [], items: [] } }),
        snapshot: manager.snapshot(),
        durationMs: RAID_DURATION_MS,
        saved: true,
      });
      expect(dropped.pressure[0], outcome).toBe("BROCK'S CRATE was left behind - BROCK will want to hear");
    }
  });

  it('says nothing of a thing found and carried home, beyond where to take it', () => {
    const manager = startedRun({ party: [new Pokemon(BULBASAUR, 5)], items: [] });
    manager.registerFoundItem('brocks-crate');
    manager.resolveEscape();
    const home = buildExtractionReport({
      outcome: 'ESCAPED',
      banked: { pokemon: [], items: [{ itemId: 'brocks-crate', quantity: 1 }] },
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      saved: true,
    });
    expect(home.pressure.filter((line) => line.includes("BROCK'S CRATE"))).toEqual([]);
    expect(home.missionsHome?.map((mission) => mission.title)).toEqual(["BROCK'S CRATE"]);
  });

  // What the giver says next is the same whichever way it was lost, so it may
  // not claim the pack went down: after a drop, the raid walked out.
  it('has every giver ask after a lost thing in words true of a drop as well as a wipe', () => {
    for (const errand of ERRANDS) {
      const words = errand.lost.join(' ').toLowerCase();
      expect(words, errand.id).not.toMatch(/pack|went down|wipe/);
    }
  });
});

/**
 * Playtests 24 B1, 25 G2 and 34 #5: the screen's account of what was at stake
 * left out the three things a raid carries that are not supplies - the pack,
 * the catches and the gear on a Pokemon.
 */
describe('what the raid had at stake', () => {
  it('never calls a raid that carried catches home "never a gamble"', () => {
    const starter = new Pokemon(BULBASAUR, 5);
    const manager = startedRun({
      party: [starter],
      items: [{ itemId: 'potion', quantity: 1 }],
      secure: { pokemon: [starter], items: [{ itemId: 'potion', quantity: 1 }] },
    });
    const caught = new Pokemon(PIDGEY, 4);
    manager.registerCaughtPokemon(caught);
    manager.resolveEscape();

    const report = buildExtractionReport({
      outcome: 'ESCAPED',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      banked: { pokemon: [caught], items: [] },
      carriedOut: { potion: 1 },
      saved: true,
    });

    expect(report.gambleVerdict).toBe('Had you gone down, you would have lost PIDGEY.');
  });

  it('counts the gear on an unprotected Pokemon and the pack it all rode in', () => {
    const starter = new Pokemon(BULBASAUR, 5);
    starter.giveHeldItem('leftovers');
    const manager = startedRun({ party: [starter], items: [], packItemId: 'raid-pack' });
    manager.resolveEscape();

    const report = buildExtractionReport({
      outcome: 'ESCAPED',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      banked: { pokemon: [], items: [] },
      carriedOut: {},
      saved: true,
    });

    expect(report.gambleVerdict).toBe(
      "Had you gone down, you would have lost BULBASAUR, BULBASAUR's Leftovers and your Raid Pack.",
    );
  });

  it('leaves what rode out at risk and what THE LOCKER held to their own panes', () => {
    // The plate over them read both out: "5 Poké Balls and your Raid Pack were
    // at risk, and came home safe. 2 Potions came home in THE LOCKER." beside
    // AT RISK and THE LOCKER showing each with a picture (8 Dec 2026).
    const starter = new Pokemon(BULBASAUR, 5);
    const manager = startedRun({
      party: [starter],
      items: [
        { itemId: 'poke-ball', quantity: 5 },
        { itemId: 'potion', quantity: 2 },
      ],
      secure: { items: [{ itemId: 'potion', quantity: 2 }] },
      packItemId: 'raid-pack',
    });
    manager.resolveEscape();
    const report = buildExtractionReport({
      outcome: 'ESCAPED',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      banked: { pokemon: [], items: [] },
      carriedOut: { 'poke-ball': 5, potion: 2 },
      saved: true,
    });
    expect(report.risked.items).toEqual([expect.objectContaining({ itemId: 'poke-ball', quantity: 5 })]);
    expect(report.secured.items).toEqual([expect.objectContaining({ itemId: 'potion', quantity: 2 })]);
    expect(report.summary).toBe('');
  });

  it('names the pack beside what else rode out unprotected, in what going down would have cost', () => {
    const starter = new Pokemon(BULBASAUR, 5);
    const manager = startedRun({
      party: [starter],
      items: [{ itemId: 'potion', quantity: 3 }],
      secure: { pokemon: [starter] },
      packItemId: 'raid-pack',
    });
    manager.resolveEscape();

    const report = buildExtractionReport({
      outcome: 'ESCAPED',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      banked: { pokemon: [], items: [] },
      carriedOut: { potion: 3 },
      saved: true,
    });

    // Named, never counted: "One entry" was the ledger's word, and the player
    // could see three Potions under CARRIED AT RISK beside it.
    expect(report.gambleVerdict).toBe('Had you gone down, you would have lost 3 Potions and your Raid Pack.');
  });

  it('names an unprotected Pokemon and every kind of supply that rode out', () => {
    const starter = new Pokemon(BULBASAUR, 5);
    const second = new Pokemon(BULBASAUR, 4);
    const manager = startedRun({
      party: [starter, second],
      items: [
        { itemId: 'potion', quantity: 2 },
        { itemId: 'poke-ball', quantity: 1 },
      ],
      secure: { pokemon: [starter] },
    });
    manager.resolveEscape();

    const report = buildExtractionReport({
      outcome: 'ESCAPED',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      banked: { pokemon: [], items: [] },
      carriedOut: { potion: 2, 'poke-ball': 1 },
      saved: true,
    });

    expect(report.gambleVerdict).toBe('Had you gone down, you would have lost BULBASAUR, 2 Potions and a Poké Ball.');
  });

  // Break-it test, 23 Nov 2026: 'Banked Pidgey and ₽25. Pidgey, Rattata ...
  // rode out unprotected' - a catch of a kind already in the team. That line
  // is gone (8 Dec 2026); the pane's "PIDGEY and PIDGEY" was the same fault.
  it('tells a catch apart by level from one of its kind that rode out with it', () => {
    const starter = new Pokemon(CHARMANDER, 5);
    const pidgey = new Pokemon(PIDGEY, 6);
    const manager = startedRun({ party: [starter, pidgey], items: [], secure: { pokemon: [starter] } });
    const caught = new Pokemon(PIDGEY, 4);
    manager.registerCaughtPokemon(caught);
    manager.resolveEscape();

    const report = buildExtractionReport({
      outcome: 'ESCAPED',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      banked: { pokemon: [caught], items: [] },
      carriedOut: {},
      saved: true,
    });

    expect(report.gambleVerdict).toBe('Had you gone down, you would have lost PIDGEY Lv 6 and PIDGEY Lv 4.');
  });

  it('says a protected party was still a gamble on the pack', () => {
    const starter = new Pokemon(BULBASAUR, 5);
    const manager = startedRun({
      party: [starter],
      items: [],
      secure: { pokemon: [starter] },
      packItemId: 'raid-pack',
    });
    manager.resolveEscape();

    const report = buildExtractionReport({
      outcome: 'ESCAPED',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      banked: { pokemon: [], items: [] },
      carriedOut: {},
      saved: true,
    });

    expect(report.gambleVerdict).toBe('Had you gone down, you would have lost your Raid Pack.');
  });

  it('calls a pack found on the raid a spare, never the same name twice beside the worn one', () => {
    const starter = new Pokemon(BULBASAUR, 14);
    const manager = startedRun({
      party: [starter],
      items: [{ itemId: 'potion', quantity: 3 }],
      secure: { pokemon: [starter] },
      packItemId: 'raid-pack',
    });
    manager.resolveEscape();

    const escaped = buildExtractionReport({
      outcome: 'ESCAPED',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      banked: { pokemon: [], items: [{ itemId: 'raid-pack', quantity: 1 }] },
      carriedOut: { potion: 3, 'raid-pack': 1 },
      saved: true,
    });
    // Seen on a Pallet Town raid: "3 Potions, 1 Raid pack and your Raid pack".
    expect(escaped.gambleVerdict).toBe(
      'Had you gone down, you would have lost 3 Potions, a spare Raid Pack and your Raid Pack.',
    );

    const lost = buildExtractionReport({
      outcome: 'WIPED',
      cause: 'defeated',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      lost: { pokemon: [], items: [{ itemId: 'raid-pack', quantity: 2 }] },
      carriedOut: { 'raid-pack': 2 },
      lastStand: starter,
      saved: true,
    });
    expect(lost.summary).toContain('You lost 2 spare Raid Packs and your Raid Pack.');
  });

  it('names berries picked on the raid as berries, never "Berrys"', () => {
    const starter = new Pokemon(BULBASAUR, 14);
    const manager = startedRun({
      party: [starter],
      items: [{ itemId: 'potion', quantity: 2 }],
      secure: { pokemon: [starter] },
      packItemId: 'raid-pack',
    });
    manager.resolveEscape();

    const escaped = buildExtractionReport({
      outcome: 'ESCAPED',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      banked: { pokemon: [], items: [{ itemId: 'oran-berry', quantity: 3 }] },
      carriedOut: { potion: 2, 'oran-berry': 3 },
      saved: true,
    });
    expect(escaped.gambleVerdict).toContain('3 Oran Berries');
    expect(escaped.gambleVerdict).not.toContain('Berrys');
  });

  it('never says nothing was taken from a wipe that took the pack', () => {
    const starter = new Pokemon(BULBASAUR, 5);
    const manager = startedRun({
      party: [starter],
      items: [],
      secure: { pokemon: [starter] },
      packItemId: 'raid-pack',
    });
    manager.resolveWipe({});

    const report = buildExtractionReport({
      outcome: 'WIPED',
      cause: 'defeated',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      lost: { pokemon: [], items: [] },
      carriedOut: {},
      lastStand: starter,
      saved: true,
    });

    expect(report.summary).toBe('The raid ended where you fell. You lost your Raid Pack. THE LOCKER held BULBASAUR.');
    expect(report.summary).not.toContain('Nothing was taken');
    expect(report.ledgerEmptyText).toBe('Only your Raid Pack went down outside THE LOCKER.');
    expect(report.gambleVerdict).toBe('THE LOCKER brought BULBASAUR home. The raid kept the rest.');
  });

  it('names the gear that went down with an unprotected Pokemon in the loss', () => {
    const starter = new Pokemon(BULBASAUR, 5);
    starter.giveHeldItem('leftovers');
    const manager = startedRun({ party: [starter], items: [] });
    manager.resolveWipe({});

    const report = buildExtractionReport({
      outcome: 'WIPED',
      cause: 'timer',
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      lost: { pokemon: [starter], items: [] },
      carriedOut: {},
      saved: true,
    });

    // The headline says the clock ran out, and the summary under it does not say it again.
    expect(report.headline).toBe('The clock ran out with you still inside.');
    expect(report.summary).toBe(
      "You lost BULBASAUR and BULBASAUR's Leftovers. Nothing was protected.",
    );
  });
});

/**
 * The playtest of PRs 490-508 (11 Nov 2026): a raid that won the SOUL BADGE
 * ended on "1 trainer beaten" and nothing else. Beating a gym leader is the
 * biggest thing a raid can do, so the screen that sums the raid up names it.
 */
describe('a badge won on the raid', () => {
  const ended = (outcome: 'ESCAPED' | 'WIPED', bossesBeaten?: readonly string[]) => {
    const manager = startedRun({ party: [new Pokemon(CHARMANDER, 5)], items: [] });
    manager.registerTrainerDefeat();
    if (outcome === 'ESCAPED') {
      manager.resolveEscape();
    } else {
      manager.resolveWipe();
    }
    return buildExtractionReport({
      outcome,
      ...(outcome === 'WIPED' ? { cause: 'defeated' as const } : {}),
      snapshot: manager.snapshot(),
      durationMs: RAID_DURATION_MS,
      ...(bossesBeaten ? { bossesBeaten } : {}),
      saved: true,
    });
  };

  it('is named, with what its keeper no longer holds', () => {
    expect(ended('ESCAPED', [KOGA_BOSS_ID]).badgesWon).toEqual([
      'You won the SOUL BADGE! Koga no longer holds every road into the Marsh.',
    ]);
  });

  it('is named on a lost raid too, because the badge was won when the leader fell', () => {
    expect(ended('WIPED', [MISTY_BOSS_ID]).badgesWon).toEqual([
      'You won the CASCADE BADGE! Misty no longer holds the jetty and the reed trail into the Coast.',
    ]);
  });

  it('says nothing about badges on a raid that won none', () => {
    expect(ended('ESCAPED').badgesWon).toBeUndefined();
    expect(ended('ESCAPED', []).badgesWon).toBeUndefined();
  });
});
