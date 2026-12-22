import type { GridPosition } from '../movement/gridMovement';
import type { RunSnapshot } from '../run/RunManager';
import type { CharacterDesignId } from './characterDesigns';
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

/**
 * Whether what is caught now walks out beside the player if the pack has no
 * room for it: a save's very first catch, and no other. A new phone player who
 * had picked things up on the way threw their first ball and was told "No room
 * in the pack!", with a list of squares to free, in the same minute as their
 * first catch (22 Dec 2026). With room it rides in the pack as every catch
 * does; the next one that does not fit is where packing is learnt. A Pokemon
 * handed over, or come back from where it fell, was not caught.
 */
export function firstCatchWalks(
  plan: { readonly catchLesson?: boolean; readonly stagedChase?: boolean } | undefined,
  carried: Pick<RunSnapshot, 'caughtPokemon' | 'giftIds' | 'returnedPokemon'>,
): boolean {
  return offersTheFirstCatch(plan) && carried.caughtPokemon.length === carried.giftIds.length + carried.returnedPokemon.length;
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
 * the one thing to do. The rest is said when it is true. Where SPACE is
 * pressed is said, eight words a box or not: "Follow the compass to PIDGEY.
 * Press SPACE!" ended a box on SPACE, which closes it, and lost the "walk up
 * to it" of the line it was cut from (the AI-stank hunt, 7 Dec 2026). Why comes
 * before who: the player has jumped after TEAM PLANET, and "Follow the compass.
 * Face PIDGEY, press SPACE!" had one ask "Who's Pidgey? I came for the first aid
 * box." (a non-gamer's playtest, 22 Dec 2026). The compass goes without being
 * named: its needle is on the PIDGEY, and the chip says `FIRST_CATCH_CUE`.
 */
export const FIRST_CATCH_LANDING_LINES: readonly string[] = [
  "OAK: You'll need help! Face PIDGEY, press SPACE!",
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
 *
 * A first raid out for a held mission (`RunPlan.guidedMission.held`, which a
 * new save's first raid is) is never chased by this: lifting the mission's
 * thing is what sends its hunter (`liftChaseDue`), so the fright is the run to
 * the ride with the thing in hand, not a fight half way to it.
 */
export function stagedChaseDue(now: {
  readonly elapsedMs: number;
  readonly spawnDelayMs: number;
  readonly stepsTaken: number;
  readonly caughtAtStep: number | undefined;
  readonly reading: boolean;
  readonly outForAHeldMission?: boolean;
}): boolean {
  if (now.reading || now.outForAHeldMission) {
    return false;
  }
  return now.caughtAtStep !== undefined
    ? now.stepsTaken >= now.caughtAtStep + FIRST_CATCH_HUNTER_STEPS
    : now.elapsedMs >= now.spawnDelayMs;
}

/**
 * When a new save's first raid is chased (the staged chase, `HunterPack.comeFor`):
 * forty seconds in, because the first five minutes of the game should hold a
 * fright and a YOU GOT OUT, and left to the patrols most first raids held
 * neither. Out for a held mission, the lift sends the chase instead, and this
 * is how long the raid waits on a player who never gets to it - from the
 * landing, or from the Pidgey's fight once it is over (`firstRaidBackstopDue`).
 */
export const FIRST_RAID_CHASE_MS = 40_000;

/**
 * Whether a new save's first raid, out for a held mission, is chased now
 * although its thing has not been lifted. The lift is what sends the chase
 * (`liftChaseDue`), so a player who never got on with the raid - stood still,
 * walked away from a window left in front, wandered off - met nobody for five
 * minutes and then, at 0:00, BLUE's best team: a Lv 8 Squirtle against a Lv 5
 * Charmander, and the very first raid lost (the distracted player of the
 * 10 Dec 2026 playtest). Now the one chase comes forty seconds of raid clock
 * after the landing, or after the Pidgey's fight if the player had that, and
 * the lift has not come first - whether or not they have taken a step,
 * because one who has not is the one it is for. A fight stops the raid clock,
 * so a player away from the keys comes back to a fair fight with one easy
 * hunter. Never while a line is read, and never twice.
 */
export function firstRaidBackstopDue(now: {
  readonly elapsedMs: number;
  readonly settledAtMs: number | undefined;
  readonly lifted: boolean;
  readonly come: boolean;
  readonly reading: boolean;
}): boolean {
  if (now.come || now.lifted || now.reading) {
    return false;
  }
  return now.elapsedMs >= (now.settledAtMs ?? 0) + FIRST_RAID_CHASE_MS;
}

/**
 * **Lifting what the raid went down for is heard.** On a raid out for one of
 * the ladder's first two missions the ride home waits at anchor for the
 * mission's thing (`WorldScene.missionRideHeld`), and picking it up calls the
 * ride; it sends a hunter for the player too, out of sight on the far side
 * from the ways out (`HunterPack.comeFor`), as taking a raid's stake does
 * (`raidStake.ts`). Both of the first raids were a calm walk out with the
 * thing in hand, 1:07 and 1:14 of a five-minute clock, and a newcomer left
 * having never felt the clock or the chase the title promises (first-session
 * critic, round 1, 7 Dec 2026): now the find is the turn of the raid, and the
 * last minute of it is getting the thing to the ride.
 *
 * Due once the lines about the find are read (the find and Oak's call of the
 * ride) and any search it was taken from is shut, never under them: a hunter
 * at the player's own pace who walked while they read would be on them before
 * they had moved. And not on the frame the last of them shuts, but
 * `LIFT_CHASE_STEPS` steps on: the bag, the crowd, the bike, Oak and BLUE were
 * six good things in six seconds, each wiping out the one before (the first ten
 * minutes watched as one film, 22 Dec 2026). They have the thing, they set off,
 * they think that is that - and then. One who does not set off is come for all
 * the same, after `LIFT_CHASE_WAITS_MS`.
 */
export function liftChaseDue(now: {
  readonly liftHeard: boolean;
  readonly come: boolean;
  readonly reading: boolean;
  /** Steps taken, and raid clock run, since the last of it was read. */
  readonly stepsSince: number;
  readonly msSince: number;
}): boolean {
  return now.liftHeard && !now.come && !now.reading && (now.stepsSince >= LIFT_CHASE_STEPS || now.msSince >= LIFT_CHASE_WAITS_MS);
}

/** Steps walked with the thing in hand before the hunter who heard it comes. */
export const LIFT_CHASE_STEPS = 4;
/** How long the hunter the lift sends waits on a player who stands where they lifted it. */
export const LIFT_CHASE_WAITS_MS = 10_000;

/**
 * The longest the hunter the lift sends holds its "!" on a player who has not
 * set off (`HunterPack.comeFor`'s head start): it comes on to the screen, four
 * to ten steps off on the far side from the ride, and runs at the player's own
 * pace a moment after their first step (`HUNTER_IN_SIGHT_SET_OFF_MS`), or after this. Sent with only the "!" a hunter was
 * on a player who took two seconds to find the compass after the boxes closed,
 * three steps from the find (first-session critic, the lift's first play, 7 Dec
 * 2026). Then it was sent out of sight with a fixed two seconds, and a quick
 * player left it twenty to thirty steps behind, never once on screen on either
 * guided raid's walk out (round 4, 9 Dec 2026). Held till the first step, the
 * gap is the same whoever is quick: a walk straight to the ride keeps it behind,
 * and stopping for things on the way is what lets it catch up - greed, not
 * reaction time, is what is paid.
 */
export const LIFT_CHASE_HEAD_START_MS = 3_000;

/**
 * Said on the way back from the fight that caught it: one box, whoever is
 * hurt - the one at the player's heel shows that itself, and what would put it
 * right (`base/partnerWear.ts`). It once said how many of the pack's squares
 * the catch took (the captain's first-hour words pass, 1 Dec 2026), and then
 * three boxes - the pack, that a faint loses it, and a choice between the way
 * out and the money - read with the clock running (the menus hunt, 2 Dec
 * 2026). The way out is what this moment needs: the compass and THE MAP's pin
 * show the way, and what a lost raid takes is the result screen's to show. It
 * said "Quick, a hunter heard that!" too, until the tutorial rule-keeper pass
 * (6 Dec 2026) counted three new things in two boxes here - the way, the
 * hunter and the Potion - with the clock running. The hunter comes six steps
 * later and announces itself (the sting, the red edge, its "!", the wireless
 * and its own line), so it is left to do that, one thing at a time.
 */
export function firstCatchCaughtLines(name: string, exitLabel: string | undefined): readonly string[] {
  const exit = exitLabel ? exitLabel.toUpperCase() : 'the nearest exit';
  return [`OAK: Got ${name.toUpperCase()}! Out by ${exit}!`];
}

/**
 * Said on the way back from the catch on a raid out for a guided mission
 * (`RunPlan.guidedMission`): no ride is waiting yet, so the next thing is the
 * mission's thing, and the compass has turned to it. "Now for X - the compass
 * points to it" told the player what the compass was doing rather than to
 * follow it (the first-missions hunt, 6 Dec 2026). Eight words a box
 * (`firstCatch.test.ts`), so the compass is left to point rather than be named.
 */
export function firstCatchCaughtForMissionLines(thing: string): readonly string[] {
  return [`OAK: Caught it! Now find ${thing}!`];
}

/** A line of a call over Oak's wireless, and whose face is on it while it is read (`ui/callerPlate.ts`). */
export interface CallLine {
  readonly text: string;
  readonly caller: CharacterDesignId;
  /** The line that gives the mission: its ribbon is stamped as it goes up. */
  readonly gives?: true;
}

/** Who rings in after the first catch, and what she wants: the ladder's first mission's keeper. */
export interface FirstMissionKeeper {
  /** As the box names her: JOY. */
  readonly name: string;
  readonly design: CharacterDesignId;
  /** Her thing in her own mouth, without "my": MEDICINE BAG. */
  readonly thing: string;
  /** Where it lies: MILLBROOK. */
  readonly place: string;
}

/**
 * Said on the way back from the first catch on a raid out for the ladder's
 * first mission, in place of "Caught it! Now find JOY's MEDICINE BAG!": Oak,
 * as he says it at home, takes the catch to JOY, and she comes on the line
 * herself, says why she cannot heal it, and gives the bag as her mission
 * (its ribbon is stamped on her last word, `WorldScene.sayFirstCatchOutcome`).
 * The captain, 8 Dec 2026: "After the first catch, the guide pops up
 * congratulating you and takes you to the healer to get it healed. The healer
 * says she needs her medicine bag and sets that mission, so the bag mission
 * has context." Until then the bag was named by Oak at the rail, by a nurse
 * nobody had met, for a reason nobody was given. Eight words a box, as every
 * box of the catch is (`firstCatch.test.ts`).
 */
export function firstCatchCallsTheKeeperLines(caught: string, keeper: FirstMissionKeeper): readonly CallLine[] {
  return [oak(`OAK: Caught it! Let's get ${caught.toUpperCase()} to ${keeper.name}!`), ...keeperGivesHerThing(keeper)];
}

/**
 * Said after a first fight that caught nothing, on a raid out for the ladder's
 * first mission, when there is no more catching to do: every ball thrown and
 * missed (`outOfBalls`), or no other PIDGEY left standing. JOY rings in and
 * gives her bag all the same, with her reason, as she does after a catch. One
 * ball-first newcomer in three missed all three at full HP and heard only "Out
 * of BALLS! Just follow the compass.", with the compass turned to a MEDICINE
 * BAG nobody had asked for, and the win card naming a mission for a nurse they
 * had never met (the whole-jobs bug hunt, 12 Dec 2026, F2).
 */
export function missedCatchCallsTheKeeperLines(keeper: FirstMissionKeeper, outOfBalls: boolean): readonly CallLine[] {
  const opener = outOfBalls ? `OAK: Out of BALLS - but ${keeper.name} needs help!` : `OAK: No catch - but ${keeper.name} needs help!`;
  return [oak(opener), ...keeperGivesHerThing(keeper)];
}

/** The first mission's keeper on the line: why she wants her thing, and where it lies, her last word giving it. */
function keeperGivesHerThing(keeper: FirstMissionKeeper): readonly CallLine[] {
  const her = (text: string): CallLine => ({ text: `${keeper.name}: ${text}`, caller: keeper.design });
  return [her(`I can't heal without my ${keeper.thing}!`), { ...her(`TEAM PLANET took it! They're in ${keeper.place}!`), gives: true }];
}

/** Oak, as his face is on a call. */
const OAK_CALLER = 'prof-oak' satisfies CharacterDesignId;

/** A line of Oak's on a call. */
const oak = (text: string): CallLine => ({ text, caller: OAK_CALLER });

/**
 * What the corner says at a ride held for a mission's thing
 * (`WorldScene.missionRideHeld`), while the ride shakes and the thing's picture
 * shakes no over it. It was a box of Oak's, "No ride without JOY's MEDICINE
 * BAG!", over the ride it was about (the game-feel audit, 22 Dec 2026); before
 * that "Not without JOY's MEDICINE
 * BAG! The ride comes once it's in your pack" named a bag nobody had mentioned
 * on the raid, with the compass and its chip still on the PIDGEY: a keen
 * newcomer who walked past the catch to the way out was told two different
 * next things, and neither said how to have the other (missions first-hour
 * playtest, 6 Dec 2026). The catch comes first, and the compass after it:
 * one thing at a time, so the PIDGEY alone is named - and pictured - before
 * the catch, and the thing alone after it.
 */
export function rideHeldWords(thing: string, catchFirst: boolean): string {
  return `${catchFirst ? 'THE PIDGEY' : thing.replace(/^the /, '').toUpperCase()} FIRST`;
}

/** Said while the catch is still the next thing to do, after a first fight the player ran from. */
export const FIRST_CATCH_STILL_OWED_LINE = 'OAK: Not yet! Catch the PIDGEY first!';

/** Said when the first Pidgey was knocked out, and the square's other one is still there. */
export const FIRST_CATCH_AGAIN_LINE = "OAK: It fainted! Another PIDGEY's close - go gently!";

/**
 * What Oak says after a first fight that caught nothing, while the square's
 * other Pidgey stands and there is a ball for it: that the first one fainted
 * only when it did. A FireRed player's first move was RUN, the fight said
 * "Got away safely!", and Oak said "It fainted!" of a bird left at full HP
 * (the launch rounds, 11 Dec 2026; `docs/screens/ran-from-pidgey/`). Run
 * from, it is the line the held ride says, and the compass turns to the
 * other one as it did.
 */
export function firstCatchAgainLine(knockedOut: boolean): string {
  return knockedOut ? FIRST_CATCH_AGAIN_LINE : FIRST_CATCH_STILL_OWED_LINE;
}

/** Said instead when the pack has no ball left to catch the other one with. */
export const FIRST_CATCH_NO_BALL_LINE = 'OAK: Out of BALLS! Just follow the compass.';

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
