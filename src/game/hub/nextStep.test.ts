import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CLOUD_BANK_COUNT } from '../base/harbourCloud';
import { BANK_MISSIONS } from '../base/bankMissions';
import { DEFAULT_RAID_PROGRESS, type RaidProgress } from '../save/SaveManager';
import { retireMapsForTests, RETIRED_MAPS } from '../world/mapRoster';
import { playerMap, registerPlayerMap, unregisterPlayerMap } from '../world/playerMaps';
import { PUBLISHED_FIXTURE_MAP_ID } from '../world/publishedMapFixture.testkit';
import { KOGA_BOSS_ID, MISTY_BOSS_ID } from '../world/valeQuarters';
import { readFileSync } from 'node:fs';
import { CHART_PIECES } from '../treasure/treasureMap';
import { Stash } from '../stash';
import { CHARMANDER, Pokemon } from '../pokemon';
import { anotherOf, chaseLine, giverInCapitals, jobsBanked, landingToWalkTo, LEGEND_REACH_LEVELS, nextStepCard, VALE_LEGENDS, vaultOf, whereSentences } from './nextStep';
import { buildContractBoard } from './contractBoard';

const raided = (raids: number, more: Partial<RaidProgress> = {}): RaidProgress => ({
  ...DEFAULT_RAID_PROGRESS,
  raidRecord: { 'greystone-vale': { deployed: raids, extracted: raids, wiped: 0 } },
  ...more,
});

/** A save past the mission ladder: every mission home, so every bank of the portal's cloud earned. */
const LADDER_DONE: Partial<RaidProgress> = { cloudEarned: CLOUD_BANK_COUNT };
/** And past the first gym, which is the next thing after it: the jobs and the landings come then. */
const FIRST_GYM_WON: Partial<RaidProgress> = { ...LADDER_DONE, defeatedBosses: [MISTY_BOSS_ID] };

/**
 * One thing at a time, in the order a newcomer meets the game: the critic came
 * home from a first raid to six goal systems at once (problem 9).
 */
describe('the one next thing', () => {
  beforeEach(() => retireMapsForTests(RETIRED_MAPS));
  afterEach(() => retireMapsForTests([]));

  it('sends a save that has not been on a raid to the RAID ARENA', () => {
    expect(nextStepCard(DEFAULT_RAID_PROGRESS)).toEqual({ heading: 'NEXT', name: 'YOUR FIRST RAID', where: 'At the RAID ARENA, up FOSSIL AVENUE' });
  });

  it('says the same after a raid that banked nothing, never that a new job is up', () => {
    // The gyms playtest of 26 Nov 2026 heard "Next, a new LINE SURVEY is on
    // the rail." after raids that banked no job at all.
    const once = nextStepCard(raided(2, { ...FIRST_GYM_WON, standingContractsBanked: 1 }));
    const later = nextStepCard(raided(5, { ...FIRST_GYM_WON, standingContractsBanked: 1 }));
    expect(later?.heading).toBeDefined();
    expect(later).toEqual(once);
    expect(later?.heading).not.toMatch(/\bNEW\b/);
  });

  it('names a landing not yet walked to, and never one behind a gym still shut', () => {
    // Two missions home, so the portal's cloud is off the open vale (`valeCloud.ts`).
    const progress = raided(4, { standingContractsBanked: 2, cloudEarned: 2 });
    const first = landingToWalkTo(progress)!;
    const next = landingToWalkTo({ ...progress, reachedInsertions: [first.id] });
    expect(next?.id).not.toBe(first.id);
    for (const reached of [[] as string[], [first.id]]) {
      const named = landingToWalkTo({ ...progress, reachedInsertions: reached });
      expect(named?.id).not.toMatch(/old-quay|cove-steps|rest-house|salvage/);
    }
  });

  it('never names a landing still under the portal’s cloud, which a save cannot land on', () => {
    // A newcomer's raids are held to Millbrook: no landing out there is named,
    // and walking every landing named comes to an end.
    expect(landingToWalkTo(raided(4, { standingContractsBanked: 2 }))).toBeUndefined();
    const crossing = landingToWalkTo(raided(4, { standingContractsBanked: 2, cloudEarned: 1 }));
    expect(crossing?.id).toBe('greystone-vale-stepping-stones');
  });

  it('names the next gym in order, and no gym once both are beaten', () => {
    const walkedAll = (progress: RaidProgress): RaidProgress => {
      let walked = progress;
      for (let landing = landingToWalkTo(walked); landing; landing = landingToWalkTo(walked)) {
        walked = { ...walked, reachedInsertions: [...walked.reachedInsertions, landing.id] };
      }
      return walked;
    };
    expect(nextStepCard(walkedAll(raided(9, { ...LADDER_DONE, standingContractsBanked: 5, defeatedBosses: [MISTY_BOSS_ID] })))).toMatchObject({ heading: 'NEXT GYM', name: 'KOGA' });
    const all = walkedAll(raided(20, { ...LADDER_DONE, standingContractsBanked: 9, defeatedBosses: [MISTY_BOSS_ID, KOGA_BOSS_ID] }));
    expect(nextStepCard(all)?.heading).not.toBe('NEXT GYM');
  });

  it('counts both kinds of banked job', () => {
    expect(jobsBanked({ completedContracts: ['a'], standingContractsBanked: 2 })).toBe(3);
  });

  /**
   * The overnight critic's problem 17 (25 Nov 2026): "After both badges the
   * game has nothing to say." The treasure map first, then the legends.
   */
  describe('after both badges', () => {
    const done = raided(20, { ...LADDER_DONE, standingContractsBanked: 9, defeatedBosses: [MISTY_BOSS_ID, KOGA_BOSS_ID] });

    it('names the treasure map first, stage by stage', () => {
      expect(chaseLine(done)).toContain('a bottle has washed up on THE BEACH');
      expect(chaseLine(done, { held: (itemId) => (itemId === 'bottled-chart' ? 1 : 0) })).toContain('take that bottled chart to MARLOW');
      expect(chaseLine({ ...done, treasureHunt: { roomOpen: true, pinned: ['shore'], chestOpened: false } })).toContain(
        `still wants ${CHART_PIECES.length - 1} more pieces`,
      );
      const whole = { roomOpen: true, pinned: CHART_PIECES.map((piece) => piece.id), chestOpened: false };
      expect(chaseLine({ ...done, treasureHunt: whole })).toContain("SMUGGLERS' COVE");
      expect(chaseLine({ ...done, treasureHunt: whole }, { held: (itemId) => (itemId === 'sea-chest' ? 1 : 0) })).toContain('carry the SEA CHEST');
    });

    it('keeps the treasure until its beach is out from under the cloud, and names a legend meanwhile', () => {
      // Both gyms beaten on a save whose missions are not all home.
      const clouded = { ...done, cloudEarned: CLOUD_BANK_COUNT - 1 };
      expect(chaseLine(clouded)).toMatch(/^Next, a legend: /);
      expect(chaseLine({ ...clouded, cloudEarned: 0 })).toMatch(/^Next, a legend: /);
    });

    it('then the legends not yet caught, a different one each raid, and nothing once every one is caught', () => {
      const chest = { ...done, treasureHunt: { roomOpen: true, pinned: CHART_PIECES.map((piece) => piece.id), chestOpened: true } };
      expect(chaseLine(chest)).toBe('Next, a legend: ZAPDOS sleeps in the TURBINE HALL under the POWER STATION, at Lv 50. Beat it, and you get one throw.');
      expect(chaseLine({ ...chest, pokedexOwned: [145] })).toContain('ARTICUNO');
      // The next raid, the next one in turn.
      expect(chaseLine({ ...chest, raidRecord: { 'greystone-vale': { deployed: 21, extracted: 21, wiped: 0 } } })).toContain('ARTICUNO');
      expect(chaseLine({ ...chest, pokedexOwned: VALE_LEGENDS.map((legend) => legend.dexId) })).toBeUndefined();
    });

    it('and once everything is done, the job the rail deals, never nothing', () => {
      let everything: RaidProgress = {
        ...done,
        treasureHunt: { roomOpen: true, pinned: CHART_PIECES.map((piece) => piece.id), chestOpened: true },
        pokedexOwned: VALE_LEGENDS.map((legend) => legend.dexId),
      };
      for (let landing = landingToWalkTo(everything); landing; landing = landingToWalkTo(everything)) {
        everything = { ...everything, reachedInsertions: [...everything.reachedInsertions, landing.id] };
      }
      const [job] = buildContractBoard(everything).rows;
      expect(job).toBeDefined();
      const card = nextStepCard(everything);
      expect(card).toMatchObject({ heading: 'NEXT JOB', where: 'On the rail at the RAID ARENA' });
      expect([job.name.toUpperCase(), anotherOf(job.name.toUpperCase())]).toContain(card?.name);
    });

    it('names only legends the vale really holds, at the level it holds them', () => {
      const vale = JSON.parse(readFileSync('src/game/world/maps/greystoneVale.json', 'utf8')) as {
        pokemon: { species: string; level: number; legendary?: boolean }[];
      };
      const standing = vale.pokemon.filter((pokemon) => pokemon.legendary).map((pokemon) => `${pokemon.species} ${pokemon.level}`).sort();
      expect(VALE_LEGENDS.map((legend) => `${legend.speciesId} ${legend.level}`).sort()).toEqual(standing);
    });

    it('tells a team far below a legend the gap, rather than to beat it', () => {
      const chest = { ...done, treasureHunt: { roomOpen: true, pinned: CHART_PIECES.map((piece) => piece.id), chestOpened: true } };
      expect(chaseLine(chest, { bestLevel: 18 })).toBe(
        "Next, a legend: ZAPDOS sleeps in the TURBINE HALL under the POWER STATION, at Lv 50. Your best is Lv 18. Grow into it - it isn't going anywhere.",
      );
      expect(chaseLine(chest, { bestLevel: 50 - LEGEND_REACH_LEVELS })).toContain('Beat it, and you get one throw.');
    });

    it('reads the vault off a stash: what it holds, and its best level', () => {
      const stash = new Stash();
      stash.addPokemon(new Pokemon(CHARMANDER, 12));
      stash.addPokemon(new Pokemon(CHARMANDER, 23));
      stash.addItem('bottled-chart', 1);
      const vault = vaultOf(stash);
      expect(vault.bestLevel).toBe(23);
      expect(vault.held?.('bottled-chart')).toBe(1);
      expect(chaseLine(done, vault)).toContain('take that bottled chart');
    });
  });
});

/**
 * The captain, 26 Nov 2026, of the result screen's next-job sentence: "Next job
 * is okay, but this is just terribly formatted." The same next thing as a card.
 */
describe("Oak's next thing as a card", () => {
  beforeEach(() => retireMapsForTests(RETIRED_MAPS));
  afterEach(() => retireMapsForTests([]));

  it('names the next mission on the rail while the ladder runs, before any job', () => {
    // Home with JOY'S MEDICINE BAG, the card said NEXT JOB: THE CASE and the
    // rim opened on the POLICEMAN's KEY (newcomer bug hunt, 6 Dec 2026).
    const [first, second] = BANK_MISSIONS;
    const given = (id: string) => ({ id, status: 'started' as const, found: 0, lossesHeard: 0, told: true as const });
    // Home without the PIDGEY: that is the one thing anybody wants. Home with it, JOY has still to say what is next.
    expect(nextStepCard(raided(1, {}))).toMatchObject({ heading: 'NEXT MISSION', mission: { number: 1, title: 'A PIDGEY' } });
    expect(nextStepCard(raided(1, { pokedexOwned: [4, 16] }))).toBeUndefined();
    expect(nextStepCard(raided(2, { errands: [given(first.errand.id)] }))).toMatchObject({ heading: 'NEXT MISSION', mission: { number: 2 } });
    const card = nextStepCard(
      raided(1, { cloudEarned: 1, errands: [{ id: first.errand.id, status: 'completed', found: 1, lossesHeard: 0 }, given(second.errand.id)] }),
    );
    expect(card).toMatchObject({ heading: 'NEXT MISSION', mission: { number: 3 } });
    expect(card?.where).toBe(`For ${giverInCapitals(second.errand.name)}. Jump in at the RAID ARENA.`);
    // Never that Oak has it: under the mission's ribbon "it" is the thing, out in the vale (the non-gamer pass, 6 Dec 2026).
    expect(card?.where).not.toMatch(/has it/);
    expect(giverInCapitals('the Policeman')).toBe('the POLICEMAN');
    expect(giverInCapitals('Nurse Joy')).toBe('NURSE JOY');
    // Oak's own favour is his, not one he holds for himself (missions first-hour playtest, 6 Dec 2026).
    const [third] = BANK_MISSIONS.filter((rung) => rung.errand.speaker === 'prof-oak');
    const home = BANK_MISSIONS.slice(0, BANK_MISSIONS.indexOf(third));
    const oaks = nextStepCard(
      raided(home.length, {
        cloudEarned: home.length,
        errands: [...home.map((rung) => ({ id: rung.errand.id, status: 'completed' as const, found: 1, lossesHeard: 0 })), given(third.errand.id)],
      }),
    );
    expect(oaks?.mission?.number).toBe(home.length + 2);
    expect(oaks?.where).toBe('For PROFESSOR OAK himself, at the RAID ARENA.');
    // The last one home, the jobs come back.
    expect(nextStepCard(raided(30, LADDER_DONE))?.mission).toBeUndefined();
  });

  it("names no mission before its keeper has given it: home with JOY's bag, the POLICEMAN's is his to say", () => {
    // The result card said NEXT MISSION: THE BOLTHOLE KEY, For the POLICEMAN.
    // Jump in at the RAID ARENA. over JOY'S MEDICINE BAG HOME, and then Oak
    // walked the player away from the rail to Joy and on to him, who said it
    // again under its ribbon (missions first-hour playtest, 8 Dec 2026).
    const [first, second] = BANK_MISSIONS;
    const homeWithTheBag = raided(1, { cloudEarned: 1, cloudLifted: 0, errands: [{ id: first.errand.id, status: 'started', found: 1, lossesHeard: 0 }] });
    expect(nextStepCard(homeWithTheBag)).toBeUndefined();
    // Not the board's job either, which is what the card said before the ladder had a card (#1282).
    expect(nextStepCard({ ...homeWithTheBag, standingContractsBanked: 0 })?.heading).not.toBe('NEXT JOB');
    // Once he has said it, a raid home without the key is told it again.
    const given = { ...homeWithTheBag, cloudLifted: 1, errands: [{ id: first.errand.id, status: 'completed' as const, found: 1, lossesHeard: 0 }, { id: second.errand.id, status: 'started' as const, found: 0, lossesHeard: 0, told: true as const }] };
    expect(nextStepCard(raided(2, given))).toMatchObject({ heading: 'NEXT MISSION', mission: { number: 3 } });
    // Stood at his shore and walked past, he has not said it, and nor does the card (Olly's rule, 22 Dec 2026).
    const unasked = { ...given, errands: [given.errands[0], { id: second.errand.id, status: 'started' as const, found: 0, lossesHeard: 0 }] };
    expect(nextStepCard(raided(2, unasked))).toBeUndefined();
  });

  it('names the first gym once the ladder is done, before any job: Oak has just shown it to them', () => {
    // Olly, 22 Dec 2026: "Oak should take the player to the first or should
    // point at the first gym." The card said NEXT JOB: THE CASE.
    const errands = BANK_MISSIONS.map(({ errand }) => ({ id: errand.id, status: 'completed' as const, found: 1, lossesHeard: 0 }));
    const awake = raided(16, { ...LADDER_DONE, errands });
    expect(nextStepCard(awake)).toEqual({ heading: 'NEXT GYM', name: 'MISTY', where: 'At CERULEAN GYM in GULL STRAND' });
    // A raid that did not beat her says it again.
    expect(nextStepCard({ ...awake, standingContractsBanked: 3 })).toMatchObject({ heading: 'NEXT GYM', name: 'MISTY' });
    expect(nextStepCard({ ...awake, defeatedBosses: [MISTY_BOSS_ID] })?.heading).toBe('NEXT JOB');
    // Home with the last thing and it still in hand: Oak's walk, and the harbour's ending, are next.
    const last = errands[errands.length - 1];
    expect(nextStepCard({ ...awake, errands: [...errands.slice(0, -1), { ...last, status: 'started' }] })).toBeUndefined();
  });

  it('names the job on the rail after the first raid, and says it waits there rather than asking for a pick', () => {
    const card = nextStepCard(raided(1, FIRST_GYM_WON));
    expect(card?.heading).toBe('NEXT JOB');
    expect(card?.name).toMatch(/^[A-Z' ,.!-]+$/);
    expect(card?.where).toBe('It waits on the rail at the RAID ARENA');
  });

  it('counts the job after a banked one, when it is a new kind', () => {
    // The suite's published map deals the second round's first job: a kind the first round did not.
    expect(nextStepCard(raided(2, FIRST_GYM_WON))?.name).toBe('THE CASE');
    expect(nextStepCard(raided(3, { ...FIRST_GYM_WON, standingContractsBanked: 1 }))).toEqual({
      heading: 'YOUR SECOND JOB',
      name: 'BEHIND THE GATE',
      where: 'On the rail at the RAID ARENA',
    });
  });

  it('says a job of the kind just banked is another one, never "YOUR SECOND JOB" over the same name', () => {
    // The fresh-player playtest of 2 Dec 2026 banked a SEALED DISPATCH (THE
    // CASE's name then) and was shown "YOUR SECOND JOB: SEALED DISPATCH"; the
    // first-hour playtest the
    // same day read it, at the moment of a win, as "you did not finish it".
    // Without the suite's published map, as a new save plays it, the first two
    // rounds both deal one.
    const fixture = playerMap(PUBLISHED_FIXTURE_MAP_ID)!;
    unregisterPlayerMap(PUBLISHED_FIXTURE_MAP_ID);
    try {
      expect(nextStepCard(raided(2, FIRST_GYM_WON))?.name).toBe('THE CASE');
      expect(nextStepCard(raided(3, { ...FIRST_GYM_WON, standingContractsBanked: 1 }))).toEqual({
        heading: 'NEXT JOB',
        name: 'ANOTHER CASE',
        where: 'On the rail at the RAID ARENA',
      });
    } finally {
      registerPlayerMap(fixture, { published: true });
    }
  });



  it('then a landing to walk to, then the next gym, as the lines do', () => {
    const progress = raided(4, { ...FIRST_GYM_WON, standingContractsBanked: 2 });
    expect(nextStepCard(progress)).toEqual({
      heading: 'NEW LANDING',
      name: landingToWalkTo(progress)!.label.toUpperCase(),
      where: 'Stand on its mark in a raid to land there',
    });
    let walked = progress;
    for (let landing = landingToWalkTo(walked); landing; landing = landingToWalkTo(walked)) {
      walked = { ...walked, reachedInsertions: [...(walked.reachedInsertions ?? []), landing.id] };
    }
    expect(nextStepCard(walked)).toMatchObject({ heading: 'NEXT GYM', name: 'KOGA' });
  });

  it('heads a treasure or a legend by its kind, once both badges are won', () => {
    const done = raided(20, { ...LADDER_DONE, standingContractsBanked: 9, defeatedBosses: [MISTY_BOSS_ID, KOGA_BOSS_ID] });
    let walked = done;
    for (let landing = landingToWalkTo(walked); landing; landing = landingToWalkTo(walked)) {
      walked = { ...walked, reachedInsertions: [...(walked.reachedInsertions ?? []), landing.id] };
    }
    const card = nextStepCard(walked);
    expect(card?.heading).toBe('NEXT TREASURE');
    expect(card?.where).toMatch(/^a bottle has washed up/);
  });
});

describe("the card's where-line, a sentence at a time", () => {
  it('cuts a line after each sentence, so a slip breaks between them before it breaks one', () => {
    expect(whereSentences('For the POLICEMAN. Jump in at the RAID ARENA.')).toEqual(['For the POLICEMAN.', 'Jump in at the RAID ARENA.']);
    expect(whereSentences('For PROFESSOR OAK himself, at the RAID ARENA.')).toEqual(['For PROFESSOR OAK himself, at the RAID ARENA.']);
    expect(whereSentences('At the RAID ARENA, up FOSSIL AVENUE')).toEqual(['At the RAID ARENA, up FOSSIL AVENUE']);
  });

  it("keeps a legend's level with its sentence, and every word of the line", () => {
    const legend = VALE_LEGENDS[0];
    const line = `${legend.name} ${legend.where}, at Lv ${legend.level}. Your best is Lv 30. Grow into it - it isn't going anywhere.`;
    const sentences = whereSentences(line);
    expect(sentences).toEqual([`${legend.name} ${legend.where}, at Lv ${legend.level}.`, 'Your best is Lv 30.', "Grow into it - it isn't going anywhere."]);
    expect(sentences.join(' ')).toBe(line);
  });
});
