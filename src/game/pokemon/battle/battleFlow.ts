import { battleCaps, withArticle } from './battleItems';

/**
 * `names` is everybody the side is sending out, in slot order: one in a single
 * battle and two in a double, joined with "and" exactly as the tutorial's own
 * send-out line joins them.
 *
 * `trainerOnField` is a trainer whose picture stands on the field while they
 * challenge (`TrainerBattle.frontPic`): their send-out is then something that
 * happens on screen - the picture goes, the Pokemon comes - so it is said in a
 * single battle too, as FireRed says it.
 */
export function battleOpeningMessages(
  trainerName: string | undefined,
  playerNames: readonly string[],
  enemyNames: readonly string[],
  trainerOnField = false,
  whose?: string,
): string[] {
  if (!trainerName) {
    // FireRed's sText_WildPkmnAppeared, which has no article.
    return [`${whose ? `${whose}'s` : 'Wild'} ${listNames(enemyNames)} appeared!`];
  }
  return [
    trainerChallengeLine(trainerName),
    // Only a double battle names what was sent out. A single battle's one foe
    // is named on the plate and in every line of the log that follows, and an
    // extra press before every trainer fight in the game is not worth saying it
    // twice - unless the trainer stood there first, and the line is the moment
    // they make way for it.
    ...(enemyNames.length > 1 || trainerOnField ? [`${trainerName} sent out ${listNames(enemyNames)}!`] : []),
    sendOutLine(playerNames),
  ];
}

/**
 * FireRed's sText_GoPkmn ("Go! X!") and sText_GoTwoPkmn ("Go! X and Y!"):
 * what the player says sending a Pokemon out, at the opening or on a switch.
 */
export const sendOutLine = (names: readonly string[]): string => `Go! ${listNames(names)}!`;

/**
 * FireRed's sText_PkmnComeBack ("X, come back!"): what the player says calling
 * a Pokemon back on a switch.
 */
export const withdrawLine = (name: string): string => `${name.toUpperCase()}, come back!`;

/** FireRed's sText_Trainer1WantsToBattle: "X would like to battle!". */
export const trainerChallengeLine = (trainerName: string): string =>
  `${trainerName} would like to battle!`;

/**
 * What a beaten trainer says, in their name as every other line they say is
 * (`BLUE: "Run, then!"`): said bare, BLUE's "What?! I was just warming up..."
 * read as nobody's (the missions tester, 6 Dec 2026).
 */
export const trainerBeatenLine = (trainerName: string, words: string): string =>
  `${trainerName.toUpperCase()}: "${words}"`;

const listNames = (names: readonly string[]): string =>
  names.map((name) => name.toUpperCase()).join(' and ');

/**
 * The authored opening fight explains the screen once. It is appended to the
 * ordinary encounter narration so the teaching fight still reads as a battle.
 */
export function teachingBattleMessages(playerName: string, enemyName: string): string[] {
  // Each line is kept short enough to fit the two text lines the battle
  // dialogue box can show without spilling past its frame.
  // Oak cheers, once. It used to say the fight was rigged ("is stronger. This
  // fight is yours to win.") and then read out the move panel ("FIGHT shows
  // each move's POWER and type matchup."), which shows itself the moment FIGHT
  // is opened (the first-hour words pass, 1 Dec 2026).
  return [`Wild ${enemyName.toUpperCase()} appeared!`, `OAK: Go on, ${playerName.toUpperCase()}! Show it what you've got!`];
}

/**
 * The first raid's catch (`world/firstCatch.ts`) explains itself on the way in:
 * what a ball is for and when to throw it. Short enough for two text lines a box.
 */
export function catchLessonOpening(enemyName: string): string[] {
  return [`Wild ${enemyName.toUpperCase()} appeared!`, 'OAK: Weaken it with FIGHT, then BALL it!'];
}

/**
 * At or under this share of its HP the first raid's Pidgey is weak enough to
 * throw at. It was a half, and a starter's next Scratch knocks out a Lv 2
 * Pidgey from just under a half: the line came one blow too late (the critic's
 * second pass, 25 Nov 2026). One Scratch, 5 to 7, takes it under this from full.
 */
export const CATCH_LESSON_SHARE = 2 / 3;

/** Oak's line at that moment (`catchLessonMessage`). */
export const CATCH_LESSON_LINE = 'OAK: BALL it now! It may break free.';

/** And on MISSION 1, whose ball holds: nobody comes home without a PIDGEY. */
export const SURE_CATCH_LINE = 'OAK: BALL it now!';

/**
 * Said once in the first raid's catch, the first turn that leaves the wild one
 * at or under `CATCH_LESSON_SHARE` of its HP and still up: the moment a ball holds, and the one rule a
 * newcomer has to know, said while it is true (the overnight critic: teach the
 * real rule, never rig the fight). Never with no ball in the pack: a newcomer
 * who threw all three at a bird still at full HP was told "Throw a BALL now"
 * and put back on BALL, and every OK after said there were no POKé BALLS in
 * the pack (missions first-hour playtest, 6 Dec 2026).
 *
 * It promises nothing the dice do not give. It said "Weak enough! BALL it
 * before it faints!", and at two thirds of its HP a Poke Ball holds a Lv 2
 * Pidgey three times in five (`getCatchChance`, FireRed's own odds):
 * a newcomer heard a promise, threw two that broke free and felt misled (the
 * usability test, 12 Dec 2026). So it says the ball can fail, in the words
 * FireRed's own line answers a failed throw with ("broke free!"), and the
 * ball list's chance and the ball's wobbles show how close each one was.
 */
export function catchLessonMessage(facts: {
  readonly enemyHp: number;
  readonly enemyMaxHp: number;
  readonly fightGoesOn: boolean;
  /** Whether the pack holds a ball to throw (`carriedBalls`). */
  readonly ballInPack: boolean;
  /** Whether it is sure to hold (MISSION 1's PIDGEY), so nobody is warned that it may not. */
  readonly holds?: boolean;
}): string | null {
  if (!facts.fightGoesOn || !facts.ballInPack || facts.enemyHp <= 0 || facts.enemyHp > facts.enemyMaxHp * CATCH_LESSON_SHARE) {
    return null;
  }
  return facts.holds ? SURE_CATCH_LINE : CATCH_LESSON_LINE;
}

/**
 * The share of its HP at or under which a Pokemon is hurt enough to be told
 * about HEAL. FireRed's own bar turns yellow here.
 */
export const ITEM_LESSON_SHARE = 1 / 2;

/**
 * The teaching fight's last lesson, said once, after the first turn that left
 * the player's Pokemon at or under half its HP (`ITEM_LESSON_SHARE`) and still
 * standing with medicine in the pack. The opening lines teach FIGHT; nothing
 * taught ITEM, and the toll on the road just past this fight is beaten by
 * drinking a Potion in the yellow, so a newcomer lost to it with Potions unused
 * (playtest 47, finding 1). Said when it is true rather than up front, because
 * a lesson about being hurt read before the first hit is a lesson about
 * nothing - and said at the first scratch it was a lesson about nothing too:
 * at 15 of 18 HP it came, and "It's weak! Throw a BALL now" two seconds later,
 * so the Potion was forgotten by the time it was needed (first-hour critic,
 * 3 Dec 2026, finding 3).
 */
export function itemLessonMessage(facts: {
  readonly currentHp: number;
  readonly maxHp: number;
  readonly fightGoesOn: boolean;
  /** The first medicine the ITEM list offers, or undefined with none packed. */
  readonly medicine: string | undefined;
  /**
   * Whether this fight's menu has HEAL (`HEAL_COMMAND`): a wild fight's has,
   * a trainer's has only ITEM. Absent is a wild fight's.
   */
  readonly healOnTheMenu?: boolean;
}): string | null {
  if (!facts.fightGoesOn || !facts.medicine || facts.currentHp <= 0 || facts.currentHp > facts.maxHp * ITEM_LESSON_SHARE) {
    return null;
  }
  const medicine = withArticle(battleCaps(facts.medicine));
  // A trainer's menu is FIGHT, POKéMON and ITEM (and a hunter's FLEE), with no
  // HEAL on it: told "HEAL gives it a POTION!" in BLUE's fight on a new save's
  // first raid, a newcomer at 4 of 19 HP looked for a button that was not
  // there (missions first-hour playtest, 6 Dec 2026). There, ITEM is the way.
  if (facts.healOnTheMenu === false) {
    return `OAK: Hurt? Open ITEM and give it ${medicine}!`;
  }
  // HEAL is the one press that does it (`HEAL_COMMAND`); the lesson once
  // pointed at ITEM, beside a HEAL button doing the same, and said nobody's
  // line about turns (the first-hour words pass, 1 Dec 2026).
  return `OAK: Hurt? HEAL gives it ${medicine}!`;
}
