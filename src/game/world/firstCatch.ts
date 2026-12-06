import type { GridPosition } from '../movement/gridMovement';
import type { WorldEntity } from './npcs';

/**
 * A new save's first raid teaches a catch.
 *
 * The overnight critic's first raid was "a walk": 130 tiles of empty road, a
 * level 2 hunter, out at 1:10 with ₽110, and no decision of any kind. It took
 * him five raids to get the game on the box - a catch carried home against
 * the clock. His verdict: "I would send it the week somebody deletes the first
 * raid and replaces it with the fifth" (problems 4 and 6, 25 Nov 2026). And a
 * one-Pokemon team was wiped by the first wild Pokemon it met: one faint is
 * the whole raid.
 *
 * So the first raid starts with a catch. Mill Square already has Pidgey
 * walking about the landing - scenery, which say their cry and nothing else.
 * On a first raid the nearest of them is wild. The objective chip and the gold
 * arrow go to it first, Oak says to walk up and press SPACE, and the fight
 * teaches the one rule a catch needs, at the moment it is true: "It's weak!
 * Throw a BALL now" (`catchLessonMessage`). Nothing is rigged. A Pidgey
 * knocked out is gone, and the square's other Pidgey is the retry, once.
 *
 * Once it is caught, the pack, the risk and the choice are each said once,
 * while they matter: it rides in the pack, it is the player's only once they
 * are out, and the hunter who has heard it comes from the far side of the
 * player from the way out, between them and the stake (`HunterPack.comeFor`).
 * From then on it is an ordinary first raid with something to lose. And from
 * raid two the team is two, so one faint is no longer the raid.
 *
 * Level 2 is the teaching fight's measured level (`teachingEncounter.ts`): Tackle
 * only, and every starter wins it 99 times in 100.
 */
export const FIRST_CATCH_SPECIES = 'pidgey';
export const FIRST_CATCH_LEVEL = 2;

/**
 * Whether a save still owes the catch: it owns its partner and nothing else,
 * and has never owned another kind. A new save that lost its first raid -
 * BLUE first, three balls missed on the second PIDGEY, the partner down - went
 * on with the partner alone, and the square's PIDGEY never fought again: the
 * one-faint team the catch exists to end, on mission 1 and on to mission 2
 * (missions first-hour playtest, 6 Dec 2026). So every raid offers it until a
 * catch is made (`RunPlan.catchLesson`), and BLUE's forty-second chase stays
 * the first raid's alone (`RunPlan.stagedChase`). A save that caught and lost
 * its catch has made one, and is not taught again.
 */
export function owesTheFirstCatch(
  team: readonly { readonly pokemon: { readonly kindsBeen: readonly number[] } }[],
  owned: readonly number[],
): boolean {
  return team.length === 1 && owned.every((dexId) => team[0].pokemon.kindsBeen.includes(dexId));
}

/** Whether a raid's plan teaches the catch: the first raid always does, and so does any raid of a save that still owes it. */
export function offersTheFirstCatch(plan: { readonly catchLesson?: boolean; readonly stagedChase?: boolean } | undefined): boolean {
  return plan?.catchLesson === true || plan?.stagedChase === true;
}

/** How far from the landing a Pidgey may stand and still be the square's. */
export const FIRST_CATCH_REACH = 16;

/**
 * The answers already worked out, per map build's figures and landing. The
 * world asks once for every Pokemon it stands up (`WorldScene.wasMet`), each
 * a walk over every figure on the map: on Greystone Vale that was 10 to 30 ms
 * of every rebuild after a fight on a new save's first raid (6 Dec 2026).
 */
const knownFigures = new WeakMap<readonly WorldEntity[], Map<string, readonly WorldEntity[]>>();

/** The square's Pidgey, nearest the landing first: the one to catch, then the one to try again on. */
export function firstCatchFigures(entities: readonly WorldEntity[], landing: GridPosition): readonly WorldEntity[] {
  const known = knownFigures.get(entities) ?? new Map<string, readonly WorldEntity[]>();
  knownFigures.set(entities, known);
  const key = `${landing.x},${landing.y}`;
  const found = known.get(key) ?? findFirstCatchFigures(entities, landing);
  known.set(key, found);
  return found;
}

function findFirstCatchFigures(entities: readonly WorldEntity[], landing: GridPosition): readonly WorldEntity[] {
  const away = (entity: WorldEntity): number =>
    Math.abs(entity.position.x - landing.x) + Math.abs(entity.position.y - landing.y);
  return entities
    .filter(
      (entity) =>
        entity.pokemon === FIRST_CATCH_SPECIES &&
        entity.wildLevel === undefined &&
        entity.secret === undefined &&
        away(entity) <= FIRST_CATCH_REACH,
    )
    .sort((one, other) => away(one) - away(other))
    .slice(0, 2);
}

/** The way in words while the catch is the next thing (`WorldScene.raidWay`'s cue). */
export const FIRST_CATCH_CUE = 'CATCH THE PIDGEY';

/**
 * What Oak says as the first raid lands, in place of the two dense boxes it
 * opened with ("Faint, or run out of time, and the pack is lost. And keep
 * moving: a hunter is coming." - words before meanings, problem 7). One box:
 * the one thing to do. The rest is said when it is true.
 */
export const FIRST_CATCH_LANDING_LINES: readonly string[] = [
  "OAK: You're in! The compass by the clock points to a PIDGEY. Walk up to it and press SPACE.",
];

/** Steps walked after Oak's last word about the catch before the hunter who heard it comes. */
export const FIRST_CATCH_HUNTER_STEPS = 6;

/**
 * Whether a new save's first raid's one staged hunter comes now: forty
 * seconds in (`spawnDelayMs`), or once the first catch is made, a few steps
 * after Oak's last word about it - and then never by the clock, because the
 * clock runs while those words are read, and a slow reader had BLUE walk up
 * and start the fight in the middle of them (the fresh-phone hunt, 2 Dec
 * 2026, finding 2). Never while a line is being read at all.
 */
export function stagedChaseDue(now: {
  readonly elapsedMs: number;
  readonly spawnDelayMs: number;
  readonly stepsTaken: number;
  readonly caughtAtStep: number | undefined;
  readonly reading: boolean;
}): boolean {
  if (now.reading) {
    return false;
  }
  return now.caughtAtStep !== undefined
    ? now.stepsTaken >= now.caughtAtStep + FIRST_CATCH_HUNTER_STEPS
    : now.elapsedMs >= now.spawnDelayMs;
}

/**
 * Said on the way back from the fight that caught it: one box, and the Potion
 * after it when somebody is hurt. It once said how many of the pack's squares
 * the catch took (the captain's first-hour words pass, 1 Dec 2026), and then
 * three boxes - the pack, that a faint loses it, and a choice between the way
 * out and the money - read with the clock running (the menus hunt, 2 Dec
 * 2026). The way out, and that a hunter is coming, are what this moment needs:
 * the compass and THE MAP's pin show the way, the hunter shows itself, and
 * what a lost raid takes is the result screen's to show. "Got it! ... A hunter
 * heard that fight!" was the find's own "Got it!" a minute early, and a
 * report of a hunter rather than a word to hurry (the first-missions hunt,
 * 6 Dec 2026).
 */
export function firstCatchCaughtLines(name: string, exitLabel: string | undefined, after: AfterTheCatch = HUNTER_HEARD): readonly string[] {
  const exit = exitLabel ? exitLabel.toUpperCase() : 'the nearest exit';
  return [`OAK: Caught it! Get ${name.toUpperCase()} out by ${exit}.${hunterWords(after)}`, ...(after.heal ? [after.heal] : [])];
}

/**
 * What Oak's word after the catch hangs on: the Potion line when somebody is
 * hurt, and whether the catch is what sends the raid's one staged hunter. A
 * player who looked round the square for forty seconds met BLUE before the
 * PIDGEY, beat him, and was then told "Quick, a hunter heard that!" with
 * nobody left to come (missions first-hour playtest, 6 Dec 2026).
 */
export interface AfterTheCatch {
  readonly heal?: string | null;
  readonly hunterComes: boolean;
}

const HUNTER_HEARD: AfterTheCatch = { hunterComes: true };

/**
 * Whether the catch sends a hunter, so Oak says one heard it: only on the
 * first raid's staged chase, while its hunter has not already come and been
 * met. A raid that teaches the catch again (`RunPlan.catchLesson`) has no
 * staged chase, and "a hunter heard that" would be a hunter nobody sends.
 */
export function catchSendsTheHunter(plan: { readonly stagedChase?: boolean } | undefined, chaseCome: boolean | undefined): boolean {
  return plan?.stagedChase === true && chaseCome !== true;
}

function hunterWords(after: AfterTheCatch): string {
  return after.hunterComes ? ' Quick, a hunter heard that!' : '';
}

/**
 * Said on the way back from the catch on a raid out for a guided mission
 * (`RunPlan.guidedMission`): no ride is waiting yet, so the next thing is the
 * mission's thing, and the compass has turned to it. "Now for X - the compass
 * points to it" told the player what the compass was doing rather than to
 * follow it (the first-missions hunt, 6 Dec 2026).
 */
export function firstCatchCaughtForMissionLines(thing: string, after: AfterTheCatch = HUNTER_HEARD): readonly string[] {
  return [`OAK: Caught it! Now find ${thing} - follow the compass.${hunterWords(after)}`, ...(after.heal ? [after.heal] : [])];
}

/**
 * What Oak says at a ride held for a mission's thing (`WorldScene.missionRideHeld`)
 * while the catch is still the next thing to do. "Not without JOY's MEDICINE
 * BAG! The ride comes once it's in your pack" named a bag nobody had mentioned
 * on the raid, with the compass and its chip still on the PIDGEY: a keen
 * newcomer who walked past the catch to the way out was told two different
 * next things, and neither said how to have the other (missions first-hour
 * playtest, 6 Dec 2026). The catch comes first, and the compass after it.
 */
export function rideHeldLine(thing: string, catchFirst: boolean): string {
  return catchFirst
    ? `OAK: Not without ${thing}! Catch the PIDGEY first - then the compass points to it.`
    : `OAK: Not without ${thing}! The ride comes once it's in your pack.`;
}

/** Said when the first Pidgey was knocked out or left, and the square's other one is still there. */
export const FIRST_CATCH_AGAIN_LINE = "OAK: Knocked out, it's gone. There's another PIDGEY on the square. Gentler this time!";

/** Said instead when the pack has no ball left to catch the other one with. */
export const FIRST_CATCH_NO_BALL_LINE = 'OAK: No BALLS left, so no catch this time. Follow the compass!';

/**
 * What comes after a first fight that caught nothing: the square's other
 * Pidgey while it stands and there is a ball to throw at it, else nothing
 * more of the catch. A ball is the whole of a catch: three thrown at a bird
 * still at full HP missed (one in three holds there), and "Gentler this
 * time!" sent a newcomer with an empty pack walking to a Pidgey they could
 * only knock out again, its fight opening on "throw a BALL!" (missions
 * first-hour playtest, 6 Dec 2026). Without one the compass goes on to the
 * raid's own way.
 */
export function afterAMissedCatch(facts: { readonly anotherStands: boolean; readonly ballInPack: boolean }): 'again' | 'no-ball' | 'done' {
  if (!facts.anotherStands) {
    return 'done';
  }
  return facts.ballInPack ? 'again' : 'no-ball';
}
