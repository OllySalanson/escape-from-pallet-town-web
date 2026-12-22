import { describe, expect, it } from 'vitest';
import { healDayOf, MAX_PENDING_RECOVERY_MS } from '../hub/recovery';
import { PIDGEY, Pokemon } from '../pokemon';
import type { RaidProgress } from '../save/SaveManager';
import { baseGame } from './baseGames.testkit';
import { joyForTheFaintedPartner } from './faintedPartner';

/** A save with this much of the harbour awake: the partner fainted, and a PIDGEY standing unless `alone`. */
function home(progress: Partial<RaidProgress>, { alone = false, partnerHp = 0 } = {}) {
  const game = baseGame();
  game.stash.listPokemon().forEach((stored) => {
    stored.pokemon.currentHp = alone ? 0 : stored.pokemon.maxHp;
  });
  if (!alone) {
    game.stash.addPokemon(new Pokemon(PIDGEY, 4));
  }
  const partner = game.stash.partner()!.pokemon;
  partner.currentHp = partnerHp;
  return { ...game, raidProgress: { ...game.raidProgress, ...progress } };
}

/** Three ways a fainted partner was met by nobody (2 and 3 Dec 2026, and 22 Dec): each is the save's to know. */
describe('where Oak takes a player whose partner is fainted', () => {
  it("is Joy's door, however they come back to it, once her Center is out of the cloud", () => {
    // The playtest's second raid: home with SQUIRTLE fainted, and nobody said a word (2 Dec 2026).
    expect(joyForTheFaintedPartner(home({ cloudEarned: 1, cloudLifted: 1 }))).toBe('center');
    expect(joyForTheFaintedPartner(home({ cloudEarned: 9, cloudLifted: 9 }))).toBe('center');
    expect(joyForTheFaintedPartner(home({ cloudEarned: 9, cloudLifted: 9 }, { alone: true }))).toBe('center');
    expect(joyForTheFaintedPartner(home({ cloudEarned: 1, cloudLifted: 1 }, { partnerHp: 1 }))).toBeNull();
  });

  it("is her at the cloud's edge while her Center is under it - and nobody, with none left standing: he brings them round himself at the rail", () => {
    expect(joyForTheFaintedPartner(home({}))).toBe('cloud-edge');
    expect(joyForTheFaintedPartner(home({}, { alone: true }))).toBeNull();
  });

  it("gives way to a tour, to her at the shore or to the key's owner, while one is owed", () => {
    expect(joyForTheFaintedPartner(home({ cloudEarned: 1 }))).toBeNull();
    expect(joyForTheFaintedPartner(home({ cloudEarned: 2, cloudLifted: 1 }))).toBeNull();
  });

  it('is nowhere while she would only turn them away until after the next raid', () => {
    const today = new Date(2026, 11, 22, 12);
    // Today's free heal had, and as much of the next raid spent as she will take.
    const spentAfter = (deployed: number) => ({
      ...home({ cloudEarned: 1, cloudLifted: 1, raidRecord: { 'greystone-vale': { deployed, extracted: deployed, wiped: 0 } } }),
      freeHealDay: healDayOf(today),
      pendingRecoveryMs: MAX_PENDING_RECOVERY_MS,
    });
    const spent = spentAfter(2);
    expect(joyForTheFaintedPartner(spent, false, today)).toBeNull();
    expect(joyForTheFaintedPartner(spent, true, today)).toBe('center');
    expect(joyForTheFaintedPartner({ ...spent, pendingRecoveryMs: 0 }, false, today)).toBe('center');
    // Before the second raid she charges nothing (`hub/firstRaid.ts` `isOpeningRaid`), so she never turns them away.
    expect(joyForTheFaintedPartner(spentAfter(1), false, today)).toBe('center');
  });
});
