import { describe, expect, it } from 'vitest';
import type { TrainerBattle } from '../pokemon/battle/battleEngine';
import { WeatherId } from '../pokemon/battle/weather';
import { generateRunPlan } from '../run/runGeneration';
import { partyOf, trainerWinRate, type MeasuredMember, type MeasuredParty } from './trainerMeasure';
import { createRunTrainerEncounters, isChallenging } from './trainers';
import { KOGA_BOSS_ID, MISTY_BOSS_ID, valeGyms } from './valeQuarters';

/**
 * A gym is a puzzle with a best team, and that is measured, never argued
 * (firstmate's gyms-and-loadouts plan, section 2.1). Every quarter is held to
 * the same bands, over the real engine with the leader playing its combo
 * (`trainerAi.ts`) and the player playing a plan (`PartyPlan`: a setter opens
 * with its move, then everybody hits), three Potions in the pack as a raid
 * carries them:
 *
 *  - **the best team wins at least three fights in four**, at the leader's level;
 *  - **a named wrong team three levels higher wins between one in five and
 *    nearly half** - strong on paper, wrong, and struggling;
 *  - **the same wrong team eight levels higher wins most**, so grinding is
 *    always a way through, a slow one - struggle, never a wall;
 *  - **every starter with its best two catches wins more often than not**, so
 *    no starter is locked out, and every one has to catch for it.
 *
 * Seeded, so the numbers never move unless the fight does.
 */

const TRIALS = 200;
const POTIONS = 3;

const trainerOf = (id: string): TrainerBattle =>
  createRunTrainerEncounters().find((encounter) => encounter.trainer.id === id)!.trainer;

const misty = (): TrainerBattle => {
  const encounter = createRunTrainerEncounters().find((one) => one.bossId === MISTY_BOSS_ID)!;
  return encounter.trainer;
};

/** The level the Coast's reference teams are measured at: her lead's, the highest she fields. */
const LEVEL = misty().party[0].level;

/** A Pikachu as a player keeps one: Thunder Shock is not walked off the end, and it opens with Thunder Wave. */
const PIKACHU: MeasuredMember = {
  moves: ['Thunder Shock', 'Thunder Wave', 'Quick Attack', 'Growl'],
  opens: 'Thunder Wave',
};

/**
 * The Coast's answer, every member caught in ground open before the gym: a
 * Psyduck (The Crossing, Reedmere), whose Cloud Nine stills the rain while it is
 * out, so the Horsea loses its Swift Swim and the Water its boost; a Pikachu
 * (Pine Hollow), paralysing a swimmer and hitting Water twice as hard; a
 * Bellsprout; and a Poliwag, whose Water Absorb drinks what is thrown at it.
 */
const bestAt = (level: number): MeasuredParty =>
  partyOf(
    `Psyduck, Pikachu, Bellsprout, Poliwag ${level}`,
    ['psyduck', level],
    ['pikachu', level, PIKACHU],
    ['bellsprout', level],
    ['poliwag', level],
  );
const BEST = bestAt(LEVEL);

/**
 * The level the quarter past her doors is held to. It was her lead's until she
 * came down three levels for newcomers (22 Nov 2026, the first-time-friend
 * retest), and the Coast behind her did not: whoever walks it has trained on.
 */
const QUARTER_LEVEL = valeGyms().find((gym) => gym.bossId === MISTY_BOSS_ID)!.quarterLevel!;

/**
 * Strong on paper and wrong: Fire the rain halves, and Ground and Rock that
 * Water hits two and four times over. It leads with the Charmeleon and the
 * Sandshrew, as anybody would: a Geodude led into her loses at every level
 * measured, which is the lesson rather than the puzzle.
 */
const wrongAt = (level: number, up: number): MeasuredParty =>
  partyOf(
    `Charmeleon ${level + up + 1}, Sandshrew ${level + up}, Geodude ${level + up}`,
    ['charmeleon', level + up + 1],
    ['sandshrew', level + up],
    ['geodude', level + up],
  );
const wrong = (up: number): MeasuredParty => wrongAt(LEVEL, up);

/**
 * Each starter with the two catches that suit it here. A Charmander at her
 * lead's level brings an Oddish, the Grass her guide names: at Lv 12 the Fire
 * starter has too little to bring a Psyduck's stilled rain to bear (46%).
 */
const startersAt = (level: number, charmanderGrass: boolean): readonly MeasuredParty[] => [
  partyOf(`Bulbasaur, Pikachu, Psyduck ${level}`, ['bulbasaur', level], ['pikachu', level, PIKACHU], ['psyduck', level]),
  charmanderGrass
    ? partyOf(`Charmander, Pikachu, Oddish ${level}`, ['charmander', level], ['pikachu', level, PIKACHU], ['oddish', level])
    : partyOf(`Charmander, Pikachu, Psyduck ${level}`, ['charmander', level], ['pikachu', level, PIKACHU], ['psyduck', level]),
  partyOf(`Squirtle, Pikachu, Bellsprout ${level}`, ['squirtle', level], ['pikachu', level, PIKACHU], ['bellsprout', level]),
];
const STARTERS = startersAt(LEVEL, true);
/** The quarter's reference parties, at its own level (`QUARTER_LEVEL`). */
const QUARTER_BEST = bestAt(QUARTER_LEVEL);
const QUARTER_STARTERS = startersAt(QUARTER_LEVEL, false);

const rate = (party: MeasuredParty, trainer: TrainerBattle = misty(), weather: WeatherId | null = null): number =>
  trainerWinRate(party, trainer, TRIALS, 0x51ede, weather, POTIONS);

/** Every reference party the Coast is measured against, the best team first, at the quarter's level. */
const COAST_PARTIES: readonly MeasuredParty[] = [
  QUARTER_BEST,
  ...QUARTER_STARTERS,
  wrongAt(QUARTER_LEVEL, 3),
  wrongAt(QUARTER_LEVEL, 8),
];
const meanRate = (trainer: TrainerBattle, weather: WeatherId | null): number =>
  COAST_PARTIES.reduce((total, party) => total + rate(party, trainer, weather), 0) / COAST_PARTIES.length;

/** The trainers past Misty's doors (`coastQuarter.test.ts` stands them off its roads, `quarterEdges.test.ts` finds no other). */
const COAST_QUARTER_TRAINERS = [
  'vale-coast-fisherman-hal',
  'vale-coast-swimmer-nell',
  'vale-coast-diver-coral',
  'vale-coast-rates-man-odd',
  'vale-coast-cove-grunt',
  'vale-coast-carter-mags',
  'vale-coast-wrecker-tobin',
] as const;

describe('THE COAST: Misty, two on two in the rain', () => {
  it('fields two at once and plays her combo', () => {
    const trainer = misty();
    expect(trainer.unitCount).toBe(2);
    expect(trainer.ai).toBe('gym');
    expect(trainer.party[0].moves.map((move) => move.base.name)).toContain('Rain Dance');
    expect(trainer.party[1].base.abilityId).toBe('swift-swim');
  });

  it('keeps her taught moves in a raid, not the ones her levels would leave her', () => {
    // A raid's trainers are rebuilt fresh from the authored ones; rebuilt from
    // species and level alone, her Staryu forgot Rain Dance in every real fight.
    const plan = generateRunPlan(1, undefined, 'greystone-vale-the-strand');
    const raidMisty = plan.trainers.find((trainer) => trainer.bossId === MISTY_BOSS_ID)!;
    expect(raidMisty.trainer.party.map((pokemon) => pokemon.moves.map((move) => move.base.name))).toEqual(
      misty().party.map((pokemon) => pokemon.moves.map((move) => move.base.name)),
    );
  });

  it('is beaten by the best team at least three fights in four', () => {
    expect(rate(BEST)).toBeGreaterThanOrEqual(0.75);
  });

  it('makes a wrong team three levels up struggle, and lets one eight levels up through', () => {
    // Up to 0.75, from 0.45, since she came down three levels for newcomers
    // (22 Nov 2026): a lone starter still loses to her, and a team of the
    // wrong types three up is a coin flip rather than a wall.
    const three = rate(wrong(3));
    expect(three).toBeGreaterThanOrEqual(0.2);
    expect(three).toBeLessThanOrEqual(0.75);
    expect(rate(wrong(8))).toBeGreaterThanOrEqual(0.65);
  });

  it('locks no starter out once it has caught for her', () => {
    const failing = STARTERS.map((party) => ({ party: party.name, rate: rate(party) })).filter(
      (result) => result.rate < 0.55,
    );
    expect(failing).toEqual([]);
  });

  /**
   * Her two trainers show the combo first, a few levels under her: the rain
   * and a swimmer, then sleep and a hit. They are the gym teaching itself, so
   * the best team walks through them and the wrong team finds them easier than
   * Misty - a lesson, not a second wall.
   */
  it('has two trainers who show the combo and are easier than she is', () => {
    for (const id of ['vale-gym-misty-diana', 'vale-gym-misty-luis']) {
      const trainer = trainerOf(id);
      expect(`${trainer.name} ${trainer.ai}`).toBe(`${trainer.name} gym`);
      expect(rate(BEST, trainer)).toBeGreaterThanOrEqual(0.9);
      expect(rate(wrong(3), trainer)).toBeGreaterThan(rate(wrong(3)));
    }
  });

  /**
   * Past her doors the quarter fights the way her gym does (the plan's step
   * 3). Its trainers stand off its roads (`coastQuarter.test.ts`), each a pair
   * that plays a combo in the rain THE COAST is always in: a Tentacool's
   * Supersonic and a Goldeen swimming first, a Horsea's Smokescreen and a
   * Krabby behind it, and the five who stood on the drowned streets and in
   * the cove with toll teams until the coast hunt of 11 Nov 2026. They are its tolls, held to the quarter's band rather
   * than the toll band (`TOLL_BAND.heldElsewhere`): every starter with the two
   * catches that suit the Coast pays them, no starter is more than the toll
   * band's spread behind another, the best team walks through, and the wrong
   * team finds them easier than Misty - the lesson again, never a second wall.
   */
  it('has two trainers past her doors who fight her way and are a toll at its band', () => {
    for (const id of COAST_QUARTER_TRAINERS) {
      const trainer = trainerOf(id);
      expect(`${trainer.name} ${trainer.ai} ${trainer.unitCount}`).toBe(`${trainer.name} gym 2`);
      expect(rate(QUARTER_BEST, trainer, WeatherId.Rain)).toBeGreaterThanOrEqual(0.9);
      const starters = QUARTER_STARTERS.map((party) => rate(party, trainer, WeatherId.Rain));
      expect(Math.min(...starters), trainer.name).toBeGreaterThanOrEqual(0.6);
      expect(Math.max(...starters) - Math.min(...starters), trainer.name).toBeLessThanOrEqual(0.35);
      expect(rate(wrongAt(QUARTER_LEVEL, 3), trainer, WeatherId.Rain)).toBeGreaterThan(rate(wrong(3)));
    }
  });

  /**
   * Boatswain Cragg holds the drowned town, inside her quarter, so whoever
   * meets him has beaten her: he sits above her over the same reference
   * parties, fought where he stands - in the Coast's rain - while staying a
   * fight every one of them can win, and one more levels still get through.
   */
  it('puts Boatswain Cragg above her, fought in the Coast’s rain', () => {
    const cragg = trainerOf('vale-quay-keeper-cragg');
    expect(meanRate(cragg, WeatherId.Rain)).toBeLessThan(meanRate(misty(), null));
    expect(rate(QUARTER_BEST, cragg, WeatherId.Rain)).toBeGreaterThanOrEqual(0.6);
    for (const party of QUARTER_STARTERS) {
      expect(`${party.name} ${rate(party, cragg, WeatherId.Rain) >= 0.45}`).toBe(`${party.name} true`);
    }
    expect(rate(wrongAt(QUARTER_LEVEL, 8), cragg, WeatherId.Rain)).toBeGreaterThanOrEqual(0.65);
  });
});

// -- THE MARSH: Koga ------------------------------------------------------------

const koga = (): TrainerBattle => createRunTrainerEncounters().find((one) => one.bossId === KOGA_BOSS_ID)!.trainer;

/** The level the Marsh's reference teams are measured at: his lead's, the highest he fields. */
const KOGA_LEVEL = Math.max(...koga().party.map((pokemon) => pokemon.level));

/** A Gastly as a player keeps one, opening with Hypnosis on whatever is not already asleep. */
const GASTLY: MeasuredMember = { opens: 'Hypnosis' };
/** A Sandshrew taught TM28 Dig in the Greystone Caves, which is where it lives. */
const DIGGER: MeasuredMember = { moves: ['Dig', 'Scratch', 'Defense Curl', 'Sand Attack'] };

/**
 * The Marsh's answer, every member caught in ground open before his gym: a
 * Gastly from the Moor Chapel's churchyard on a night raid - a Ghost, so his
 * Tackle, Pound and Self-Destruct pass through it, and Ghost and Poison, so
 * his Poison does a quarter - opening with Hypnosis; a Ponyta (the Peaks)
 * whose Ember never touches; a Pidgeotto whose Gust does not either; and a
 * Sandshrew with Dig for the Grimer, which the Koffing floats over.
 */
const MARSH_BEST = partyOf(
  `Gastly, Ponyta, Pidgeotto, Sandshrew ${KOGA_LEVEL}`,
  ['gastly', KOGA_LEVEL, GASTLY],
  ['ponyta', KOGA_LEVEL],
  ['pidgeotto', KOGA_LEVEL],
  ['sandshrew', KOGA_LEVEL, DIGGER],
);

/**
 * Strong on paper and wrong: the Grass the Coast was won with, Bellsprout
 * leading. Poison halves Grass and hits it twice as hard, and a Vine Whip
 * touches. (The plan's other guess, a team all of Ground, is no trap here:
 * Poison does half to Ground and Rock, and only the Koffing floats.)
 */
const marshWrong = (up: number): MeasuredParty =>
  partyOf(
    `Bellsprout ${KOGA_LEVEL + up + 1}, Oddish ${KOGA_LEVEL + up}, Poliwag ${KOGA_LEVEL + up}`,
    ['bellsprout', KOGA_LEVEL + up + 1],
    ['oddish', KOGA_LEVEL + up],
    ['poliwag', KOGA_LEVEL + up],
  );

/** Each starter with a Gastly and the non-touching hitter that suits it. */
const MARSH_STARTERS: readonly MeasuredParty[] = [
  partyOf(`Bulbasaur, Gastly, Ponyta ${KOGA_LEVEL}`, ['bulbasaur', KOGA_LEVEL], ['gastly', KOGA_LEVEL, GASTLY], ['ponyta', KOGA_LEVEL]),
  partyOf(`Charmander, Gastly, Pidgeotto ${KOGA_LEVEL}`, ['charmander', KOGA_LEVEL], ['gastly', KOGA_LEVEL, GASTLY], ['pidgeotto', KOGA_LEVEL]),
  partyOf(`Squirtle, Gastly, Ponyta ${KOGA_LEVEL}`, ['squirtle', KOGA_LEVEL], ['gastly', KOGA_LEVEL, GASTLY], ['ponyta', KOGA_LEVEL]),
];

const kogaRate = (party: MeasuredParty, trainer: TrainerBattle = koga()): number =>
  trainerWinRate(party, trainer, TRIALS, 0x51ede, null, POTIONS);

/** The trainers past Koga's doors (`marshQuarter.test.ts` stands them off its roads, `quarterEdges.test.ts` finds no other). */
const MARSH_QUARTER_TRAINERS = [
  'vale-marsh-poacher-vince',
  'vale-marsh-ranger-moss',
  'vale-marsh-salvager-ned',
  'vale-marsh-wrecker-bess',
] as const;

describe('THE MARSH: Koga, two on two in the poison', () => {
  it('fields two at once and plays his combo: smoke, poison, and a Koffing that floats and blows up', () => {
    const trainer = koga();
    expect(trainer.unitCount).toBe(2);
    expect(trainer.ai).toBe('gym');
    const lead = trainer.party[0];
    expect(lead.base.abilityId).toBe('levitate');
    expect(lead.moves.map((move) => move.base.name)).toEqual(expect.arrayContaining(['Smokescreen', 'Self-Destruct']));
    expect(trainer.party[1].moves.map((move) => move.base.name)).toContain('Minimize');
  });

  it('stands in a raid only for a holder of the CASCADE BADGE, knowing his taught moves', () => {
    // He is in every raid, his tile held, because the badge can be won in it
    // (`scenes/kogaAfterMisty.test.ts`); he only stands once it is held.
    const before = generateRunPlan(1, undefined, 'greystone-vale-the-strand');
    const waiting = before.trainers.find((trainer) => trainer.bossId === KOGA_BOSS_ID)!;
    expect(isChallenging(waiting, [])).toBe(false);
    expect(isChallenging(waiting, [MISTY_BOSS_ID])).toBe(true);
    const after = generateRunPlan(1, undefined, 'greystone-vale-the-strand', undefined, undefined, [MISTY_BOSS_ID]);
    const raidKoga = after.trainers.find((trainer) => trainer.bossId === KOGA_BOSS_ID)!;
    expect(raidKoga.trainer.party.map((pokemon) => pokemon.moves.map((move) => move.base.name))).toEqual(
      koga().party.map((pokemon) => pokemon.moves.map((move) => move.base.name)),
    );
  });

  it('sits above Misty, the next gym in the order', () => {
    expect(KOGA_LEVEL).toBeGreaterThan(LEVEL);
  });

  it('is beaten by the best team at least three fights in four', () => {
    expect(kogaRate(MARSH_BEST)).toBeGreaterThanOrEqual(0.75);
  });

  it('makes a wrong team three levels up struggle, and lets one eight levels up through', () => {
    const three = kogaRate(marshWrong(3));
    expect(three).toBeGreaterThanOrEqual(0.2);
    expect(three).toBeLessThanOrEqual(0.45);
    expect(kogaRate(marshWrong(8))).toBeGreaterThanOrEqual(0.65);
  });

  it('locks no starter out once it has caught for him', () => {
    const failing = MARSH_STARTERS.map((party) => ({ party: party.name, rate: kogaRate(party) })).filter(
      (result) => result.rate < 0.55,
    );
    expect(failing).toEqual([]);
  });

  /**
   * His two trainers show the combo first, three levels under him and before
   * he will fight: smoke and poison powder, then a Grimer that will not be hit
   * beside a Koffing that goes out with a bang. A free look, not a second wall.
   */
  it('has two trainers who show the combo and are easier than he is', () => {
    for (const id of ['vale-gym-koga-nate', 'vale-gym-koga-phil']) {
      const trainer = trainerOf(id);
      expect(`${trainer.name} ${trainer.ai} ${trainer.unitCount}`).toBe(`${trainer.name} gym 2`);
      expect(kogaRate(MARSH_BEST, trainer)).toBeGreaterThanOrEqual(0.9);
      expect(kogaRate(marshWrong(3), trainer)).toBeGreaterThan(kogaRate(marshWrong(3)));
    }
  });

  /**
   * Past his doors the quarter fights the way his gym does, as the Coast does
   * past Misty's: a pair each that plays a combo - stun or poison and a hit,
   * smoke and a sting, a Grimer that Minimizes - held to the Marsh's band
   * (`TOLL_BAND.heldElsewhere`): every starter with its Gastly and its hitter
   * pays them, none more than the toll band's spread behind another, the best
   * team walks through, and the wrong team finds them easier than Koga.
   */
  it('has trainers past his doors who fight his way and are a toll at its band', () => {
    for (const id of MARSH_QUARTER_TRAINERS) {
      const trainer = trainerOf(id);
      expect(`${trainer.name} ${trainer.ai} ${trainer.unitCount}`).toBe(`${trainer.name} gym 2`);
      expect(kogaRate(MARSH_BEST, trainer)).toBeGreaterThanOrEqual(0.9);
      const starters = MARSH_STARTERS.map((party) => kogaRate(party, trainer));
      expect(Math.min(...starters), trainer.name).toBeGreaterThanOrEqual(0.6);
      expect(Math.max(...starters) - Math.min(...starters), trainer.name).toBeLessThanOrEqual(0.35);
      expect(kogaRate(marshWrong(3), trainer)).toBeGreaterThan(kogaRate(marshWrong(3)));
    }
  });
});
