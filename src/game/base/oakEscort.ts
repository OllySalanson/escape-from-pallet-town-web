import { DIRECTION_DELTAS, type Direction, type GridPosition } from '../movement/gridMovement';
import { STEP_DURATION_MS } from '../movement/stepClock';
import { errandKeeperSaid, errandThingSaid, type Errand } from '../hub/errands';
import { FIRST_WORDS, hasHeard, namedLines, spokenLines, type FirstWordsId } from '../hub/firstWords';
import type { RaidProgress } from '../save/SaveManager';
import type { CharacterDesignId } from '../world/characterDesigns';
import { CHAPTER_MISSIONS } from './firstChapter';
import { CLOUD_BANK_COUNT, cloudBankIndex, cloudBanksEarned, cloudBanksLifted, hasLifted } from './harbourCloud';

/**
 * Home from the first raid, Oak takes the player to Nurse Joy, and her
 * healing their partner is what breathes the first cloud away (the captain,
 * 1 Dec 2026, home from his first raid as a new player: "I thought Oak was
 * going to take me to Nurse Joy to get my Charmander healed, and that's how
 * you unlock the first bit of smoke"). Out at THE RAID ARENA's door he says
 * so, and walks them down FOSSIL AVENUE to Joy at the cloud's edge, a step
 * ahead of them, their keys moving nothing (the captain, 12 Dec 2026: "Oak
 * should just walk you ... he'd take you to the place, and then you chat with
 * the person, then he takes you back"), telling his tale of THE RAID ARENA as
 * they go (`arenaTale.ts`). She sees her bag
 * in their pack, the square's cloud goes up the avenue
 * into the pit, and the square wakes from where she stands
 * (`BaseScene.walkToJoy`). She leads them in through her door, Oak waiting
 * outside it; at her counter the bag is handed over and set down beside her,
 * the team goes on her machine for FireRed's jingle, and she gives them the
 * Leftovers (`BaseScene.joyTakesHerBag`). Out again, Oak says who wants a
 * word, and they walk on with him to whoever waits at the next cloud's edge,
 * who says what they want, and its ribbon is stamped on the screen
 * (`missionStamp.ts`).
 *
 * Home with the second mission's thing, THE BOLTHOLE's key, the POLICEMAN who
 * asked for it waits at the cloud's edge, the house wakes as it is handed over,
 * and Oak walks them on to its door: the key turns and it opens. There he
 * gives the third mission himself, and goes to stand at his own lab's cloud.
 */
/** Two people talking at the shore, as BLUE and Oak are told apart at the rail. */
const says = (name: string, line: string): string => `${name}: "${line}"`;

/**
 * How many of the ladder's missions Oak walks the player round after, in full
 * (the guided-missions plan, section 7: "missions 1 and 2 are walked in
 * full"): Joy's bag, which wakes her Center, and the Bolthole's key, which
 * wakes the house. From the third on, the piece wakes as the player walks out,
 * and its keeper is at home in it.
 */
export const OAK_TOURS = 2;

/**
 * Whether Oak is to walk the player round now: a mission come home whose
 * piece has not been watched waking, while it is one of the first
 * `OAK_TOURS`. True from the raid's end until the walk has lifted the cloud,
 * so a reload part way through takes them again.
 */
export function oakTourDue(progress: Pick<RaidProgress, 'cloudEarned' | 'cloudLifted'>): boolean {
  const lifted = cloudBanksLifted(progress);
  return cloudBanksEarned(progress) > lifted && lifted < OAK_TOURS;
}

/**
 * Whether Oak's short walk is due (the guided-missions plan, section 7: "from
 * mission 3 on the walk is optional and quick"): a mission from the third on
 * come home whose piece has not been watched waking. He meets the player at
 * the rail as they come home, says "Come on, this way!", and they go with him
 * to its keeper - who takes it there, and the piece wakes from where they
 * stand - and on to whoever wants the next thing. It is quick, they run it
 * (`escortPaceMs`), and no longer optional: nothing sends him home, or the next
 * thing could be fetched with nobody having asked for it (Olly, 22 Dec 2026).
 */
export function oakShortTourDue(progress: Pick<RaidProgress, 'cloudEarned' | 'cloudLifted'>): boolean {
  const lifted = cloudBanksLifted(progress);
  return cloudBanksEarned(progress) > lifted && lifted >= OAK_TOURS && lifted < CLOUD_BANK_COUNT;
}

/**
 * Oak at the rail, home with a mission's thing from the third on: the short
 * walk. Named, as every line of his at the rail is - BLUE may have just had his
 * say there - and saying where they are off to, not "Come and see!" (the
 * first-missions hunt, 6 Dec 2026). What the player has, said to the player:
 * "Splendid, BRAM'S SUN HAT!" greeted the hat, and "Splendid, OAK'S PARCEL!"
 * had Oak call his own parcel by its label (6 Dec 2026): it is "my PARCEL"
 * now (`errandThingSaid`, by the giver).
 */
export const oakComeAndSee = (errand: Errand): string =>
  says('OAK', `You've got ${thingOakHails(errandThingSaid(errand, errand.speaker === OAK_DESIGN))}! Come on, this way!`);

/**
 * A mission's thing as Oak hails it at the rail: in capitals, as the ribbon
 * names it, but a "the" in front stays a word of the sentence - "You've got
 * the COIN CASE!", as "You handed over the COIN CASE." says it. Every letter
 * capitalised, it read "Splendid, THE COIN CASE!" (the later-missions hunt,
 * 6 Dec 2026). His own is "my PARCEL", and the "my" stays a word too.
 */
export function thingOakHails(said: string): string {
  return said.toUpperCase().replace(/^(THE|MY) /, (word) => word.toLowerCase());
}

/**
 * Oak, as he goes back to his lab from a walk round: it is out of the cloud.
 * Said as a goodbye, never an invitation: "I'll be in my lab. Come and see
 * me!" ended ten walks, and the lab had nothing waiting but "How is your
 * Pokédex coming along?" (the missions-after hunt, 7 Dec 2026). "Back to my
 * lab, then. Well done!" was heard as an order, and followed there for the same
 * nothing (a new player on a phone, 22 Dec 2026), so every one of them says who
 * is going. Four of them, in turn as the missions come home, because the one
 * line ended ten walks (a veteran, the same day). The one walk that has a
 * reason to send the player there says so (`oakGoodbye`).
 */
export const OAK_GOODBYES: readonly string[] = [
  says('OAK', "I'm off back to my lab. Well done!"),
  says('OAK', "I'm off! I left the kettle on."),
  says('OAK', "I'm off for a sit down. Keep it up!"),
  says('OAK', "I'm off to feed my POKéMON. Good work!"),
];

/** Which of them this walk ends on: the first with the lab just awake, and the next one a mission later. */
const oakIsOff = (banksLifted: number): string =>
  OAK_GOODBYES[Math.max(0, banksLifted - 1 - cloudBankIndex('lab')) % OAK_GOODBYES.length];

/**
 * What Oak says as he leaves a walk round: back to his lab once it is out of
 * the cloud, else up to the rail. As the first chapter ends, that they are free
 * to go where they like (`firstChapter.ts`). Once, with BROCK'S CRATE home, it is that
 * there is a job on his board too, and the save hears it (`hears`): a player who
 * never walked up to his board was never dealt THREE POSTS at all (the
 * later-missions hunt, 6 Dec 2026; `objectives/standingBoard.ts`). One line, and
 * said a mission later than BROCK's own: his signposts explained here were a
 * second job in the breath after the first (two testers, 22 Dec 2026;
 * `FIRST_WORDS.oaksBoard`). What a signpost is he says at the board
 * (`base/labBoard.ts`, `oakExplainsStakes`).
 */
export function oakGoodbye(
  progress: Pick<RaidProgress, 'cloudEarned' | 'cloudLifted' | 'firstWordsHeard'>,
  labAwake: boolean,
): { readonly lines: readonly string[]; readonly hears?: FirstWordsId } {
  if (!labAwake) {
    // The MEOWTH has the POLICEMAN's key: nobody has heard of it while JOY's bag is still the thing to find.
    return { lines: [cloudBanksLifted(progress) === 0 ? OAK_TO_THE_RAIL : OAK_GOES_BACK] };
  }
  // The first chapter just over, and whoever wants the next thing has said so: they go where they like from here.
  if (cloudBanksLifted(progress) === CHAPTER_MISSIONS && !hasHeard(progress.firstWordsHeard, 'freeToExplore')) {
    return { lines: [OAK_FREE_TO_EXPLORE], hears: 'freeToExplore' };
  }
  const toldOfTheBoard = hasHeard(progress.firstWordsHeard, 'stakes') || hasHeard(progress.firstWordsHeard, 'oaksBoard');
  if (toldOfTheBoard || !hasLifted('workshop', cloudBanksLifted(progress))) {
    return { lines: [oakIsOff(cloudBanksLifted(progress))] };
  }
  return { lines: spokenLines(FIRST_WORDS.oaksBoard, null), hears: 'oaksBoard' };
}

/** Oak's one line home, out at THE RAID ARENA's door, as the tour sets off: to Joy the first time, to the key's owner the second. */
export function oakAtTheRail(progress: Pick<RaidProgress, 'cloudEarned' | 'cloudLifted'>, hurt: string | undefined): string {
  return cloudBanksLifted(progress) === 0 ? oakTakesYou(hurt) : OAK_FOUND_THE_KEY;
}

/**
 * Oak with the partner fainted, as he sets off for Joy's door
 * (`base/faintedPartner.ts`). Named, because BLUE may have just had his say at
 * the rail too.
 */
export const oakTakesYouToTheCenter = (partner: string): string => says('OAK', `${partner} needs JOY first. I'll walk you!`);

/** Oak at Joy's door, as the player goes in. */
export const oakAtJoysDoor = (partner: string): string => says('OAK', `In you go. JOY will see to ${partner}!`);

/**
 * Oak out at THE RAID ARENA's door, home from the first raid: his one line,
 * and then he walks the player to Joy (`BaseScene.walkToJoy`). "Follow me!" went with his leading them there
 * (homecoming-hub, 9 Dec 2026: he comes along, and the player goes first).
 * `hurt` is the one who needs Joy, the partner first (`BaseScene.hurtAtBase`):
 * after raid 1 he said "Let's get BULBASAUR seen to" over a Bulbasaur at 19/19
 * when only the Pidgey was hurt (first-hour critic, 3 Dec 2026). With nobody
 * hurt he still sends them, because Joy is who lifts the first cloud, and says
 * only that: she has run in and been met by then (`pidgeyFindsJoy.ts`), so not "Come meet JOY!".
 */
export const oakTakesYou = (hurt: string | undefined): string =>
  says('OAK', hurt === undefined ? "JOY's waiting. Come on!" : `Let's get ${hurt} to JOY!`);

/**
 * Joy at the shore, as she sees the bag in the player's pack: the one line on
 * the road (the captain, 6 Dec 2026: "she says something like 'Oh great,
 * thanks, you're getting the medicine bag - come with me', and then you all
 * walk together into the Pokemon Center"). Named, as every keeper's own words are.
 */
export const joyHasHerBag = (): string => says('JOY', 'Oh, thank you - my MEDICINE BAG!');

/**
 * Joy at the shore to a player whose bag was handed over long ago - a save
 * from before the cloud came in, its town clouded again and woken in the new
 * order (`docs/agents/harbour.md`): no bag to thank them for, only them.
 */
export const joyWelcomesYouBack = (): string => says('JOY', 'Oh, welcome back!');

/** Joy, her square awake, as she sets off for her door: said as she goes, not before the cloud lifts. */
export const joyComeWithMe = (): string => says('JOY', 'Come with me!');

/**
 * Brock, his crate home and his workshop out of the cloud: he leads the player
 * in as Joy does, to show them what he builds (`BaseScene.keeperLeadsYouIn`,
 * `base/brocksShow.ts`).
 */
export const brockComeAndSee = (): string => says('BROCK', "Come in. I'll show you.");

/** Joy, taking the team: in her own voice, with Oak there or not. */
export const joySeesToIt = (partner: string, withOak: boolean): string =>
  withOak ? says('JOY', `Leave ${partner} with me!`) : `Oh! Leave ${partner} with me!`;

/** Joy at her counter, the bag down, as she turns to her machine: FireRed's own words, with the partner's name. */
export const joyTakesThemForTheMachine = (partner: string): string => says('JOY', `I'll take ${partner} for a moment.`);

/**
 * Joy, as FireRed's says it when the jingle is done: FireRed's words, in the
 * house spelling. Its POKéMON stood two boxes above "A Pokémon holding them
 * heals every turn." (the first-missions hunt, 6 Dec 2026).
 */
export const joyHealed = (withOak: boolean): string =>
  withOak ? says('JOY', "We've restored your Pokémon to full health.") : "We've restored your Pokémon to full health.";

/**
 * Oak at the rail, home with the Bolthole's key: the second walk round, to the
 * POLICEMAN who asked for it, at the street's end.
 */
export const OAK_FOUND_THE_KEY = says('OAK', "The BOLTHOLE KEY! Let's give it back.");


/**
 * Oak, as Joy goes home: the walk goes on to whoever waits at the next cloud's
 * edge, by what they are called - the POLICEMAN, the SHOPKEEPER - or by
 * their name, which BROCK is known by.
 */
export const oakTakesYouOn = (keeper: Pick<Errand, 'name' | 'called'> & Partial<Pick<Errand, 'oakOnward'>>): string => {
  if (keeper.oakOnward !== undefined) {
    return says('OAK', keeper.oakOnward);
  }
  // Said first in its sentence: "the POLICEMAN" starts it as "The POLICEMAN".
  const who = errandKeeperSaid(keeper);
  return says('OAK', `${who.charAt(0).toUpperCase()}${who.slice(1)} wants a word. This way!`);
};

/** Oak, to the POLICEMAN, as they get there with his key. */
export const OAK_SHOWS_THE_KEY = says('OAK', 'OFFICER! Look what turned up.');

/**
 * Oak, as the Bolthole wakes: the last few steps are to its door. It says what
 * opens: "Let's see it open!" was the first line somebody coming back to the
 * game met there, and "it" was nothing they knew (a veteran, 22 Dec 2026).
 */
export const OAK_TO_THE_DOOR = says('OAK', "Well? Let's see your house open!");

/** Oak at the Bolthole's door, once the key has turned: in they go, and his own want waits for them to come out. */
export const OAK_SENDS_YOU_IN = says('OAK', "In you go - it's yours!");

/** Oak, out of THE BOLTHOLE with the house had: his own want is next, and the view goes with him to where he waits with it. */
export const OAK_COME_AND_FIND_ME = says('OAK', 'Settled in? Come and find me!');

/** Oak, the first chapter over (`firstChapter.ts`): the harbour is theirs now (`FIRST_WORDS.freeToExplore`). */
export const OAK_FREE_TO_EXPLORE = namedLines(FIRST_WORDS.freeToExplore, FIRST_WORDS.freeToExplore.lines)[0];

/** Oak at the Bolthole's door, home with the partner fainted: in, and then to Joy. */
export const oakSendsYouToJoy = (partner: string): string => says('OAK', `It's yours! Now get ${partner} to JOY.`);

/** A keeper's line said while Oak is there too, with their name on it, as Oak's and Joy's are. */
export const saidBy = (name: string, line: string): string => says(name.toUpperCase(), line);

/**
 * Oak, as he goes back up the avenue after the first walk, the POLICEMAN's
 * want just said: his lab is still under the cloud, so the rail is where he
 * waits ("I'll nap at the rail till my lab turns up!" read as a joke nobody
 * was in on, the first-missions hunt, 6 Dec 2026).
 */
export const OAK_TO_THE_RAIL = says('OAK', 'To the rail!');
export const OAK_GOES_BACK = says('OAK', 'To the rail! And mind that MEOWTH!');

/** Oak, as he is drawn at the rail. */
export const OAK_DESIGN = 'prof-oak' as const satisfies CharacterDesignId;

/** Joy's own door, which she goes home through once her Center is out of the cloud. */
export const JOY_HOME = 'pokemon-centre';
/** Brock's workshop: the room he leads the player into with his crate home. */
export const BROCK_HOME = 'brocks-workshop';

/**
 * How long Oak and Joy take over a tile, and the player beside them: the
 * player's own pace. It was an easy walk a little slower than theirs, 210ms a
 * tile, and the first homecoming's walks out to Joy and in to her counter ran
 * longer than the raid before them (first-session critic, round 2, 7 Dec 2026;
 * pace approved, every walk kept).
 */
export const ESCORT_STEP_MS = STEP_DURATION_MS;
/** Each tile at a run, twice as fast, as in FireRed: Oak after a player who has gone past him, and the two of them on every walk but the first. */
export const ESCORT_RUN_MS = ESCORT_STEP_MS / 2;

/**
 * How long each of them takes over a tile on a walk of Oak's. The first, down
 * FOSSIL AVENUE to JOY, is a walk: it is their first look at the town, and his
 * tale of it. She wakes, and from then on they run: seven walks stood for half
 * a minute of the first ten with nothing to press, and BACK, which had them
 * run, was pressed by nobody (the judge of the first ten minutes, 22 Dec 2026).
 */
export const escortPaceMs = (progress: Pick<RaidProgress, 'cloudEarned' | 'cloudLifted'>): number =>
  cloudBanksLifted(progress) > 0 ? ESCORT_RUN_MS : ESCORT_STEP_MS;

/**
 * The walk to Joy, as FireRed scripts one, a list of steps for each of them:
 * Oak straight to his place a step ahead, and the player beside him and a
 * pace behind, on tiles of their own, to the tile beside the one before her
 * and into it. So they arrive in a line along her front - the player before
 * her, their partner at their heel beside them, where Joy can see the one she
 * is healing, and Oak beyond it - with no tall thing in front of anybody.
 */
export interface EscortPlan {
  /** Oak's tiles, the first where he stands. */
  readonly oak: readonly GridPosition[];
  /** The player's tiles to step, from where they stand: into `front` from `beside`. */
  readonly player: readonly GridPosition[];
  /** Before Joy, where the player stops. */
  readonly front: GridPosition;
  /** Where the player's partner stops: the last tile they step off. */
  readonly beside: GridPosition;
  /** Beyond the partner, where Oak stops. */
  readonly aside: GridPosition;
  /** The way the player faces on `front`: at whoever they came to, or into the door. */
  readonly face: Direction;
}

const plus = (tile: GridPosition, delta: GridPosition, times = 1): GridPosition => ({
  x: tile.x + delta.x * times,
  y: tile.y + delta.y * times,
});

const same = (a: GridPosition, b: GridPosition): boolean => a.x === b.x && a.y === b.y;

/** Which way is a quarter turn from this one: the two sides of a line walked along it. */
const SIDES: Readonly<Record<Direction, readonly [Direction, Direction]>> = {
  up: ['right', 'left'],
  down: ['left', 'right'],
  left: ['up', 'down'],
  right: ['down', 'up'],
};

const OPPOSITE: Readonly<Record<Direction, Direction>> = { up: 'down', down: 'up', left: 'right', right: 'left' };

/**
 * The way Oak takes them to Joy, or null when there is none (somebody standing
 * on the tiles before her). Joy is spoken to from her open side: behind her,
 * else beside her, never from the cloud she looks out over; the line before
 * her runs out to whichever side is the shorter walk; and `tall` - a tile
 * something drawn taller than a tile would hide a person on - is stood on by
 * nobody. Where the ground before a keeper is a path one tile wide - Bill's
 * quay, the promenade's - there is no room for a line across it: the partner
 * stands behind the player along the path, and Oak as near them as leaves the
 * way in clear - up to `OAK_STANDS_OFF` steps, where the path is a long one.
 */
export function planEscort(
  player: GridPosition,
  oakFrom: GridPosition,
  joy: GridPosition,
  joyFacing: Direction,
  blocked: (tile: GridPosition) => boolean,
  tall: (tile: GridPosition) => boolean = () => false,
): EscortPlan | null {
  const sides = [OPPOSITE[joyFacing], ...SIDES[joyFacing]];
  // A line across her open side; else, on a path one tile wide, the partner along it and Oak near.
  // Faced from beside her, a line across her side would run up the screen, the
  // partner on the player's head or over their feet: there they queue out
  // from her instead, the player first, as people wait at a counter.
  const across = (side: Direction): [GridPosition, GridPosition][] => {
    const front = plus(joy, DIRECTION_DELTAS[side]);
    const line = SIDES[side].map((along): [GridPosition, GridPosition] => [plus(front, DIRECTION_DELTAS[along]), plus(front, DIRECTION_DELTAS[along], 2)]);
    return side === 'left' || side === 'right' ? [[plus(front, DIRECTION_DELTAS[side]), plus(front, DIRECTION_DELTAS[side], 2)], ...line] : line;
  };
  const alongThePath = (side: Direction): [GridPosition, GridPosition][] => {
    const beside = plus(joy, DIRECTION_DELTAS[side], 2);
    const near: [GridPosition, GridPosition][] = [];
    for (let dy = -OAK_STANDS_OFF; dy <= OAK_STANDS_OFF; dy += 1) {
      for (let dx = -OAK_STANDS_OFF; dx <= OAK_STANDS_OFF; dx += 1) {
        const aside = { x: beside.x + dx, y: beside.y + dy };
        const away = Math.abs(dx) + Math.abs(dy);
        if (away >= 1 && away <= OAK_STANDS_OFF && !same(aside, plus(joy, DIRECTION_DELTAS[side])) && !same(aside, joy)) {
          near.push([beside, aside]);
        }
      }
    }
    return near;
  };
  // A line that covers nobody, across her side or along the path; only then one that does.
  const line = standBefore(across);
  if (line && over(line.beside, line.front) === 0) {
    return line;
  }
  const path = standBefore(alongThePath);
  return (path && over(path.beside, path.front) === 0 ? path : line) ?? path;

  /**
   * The shortest way to the first open side on which one of these stands, for
   * the partner and Oak, is clear - and on which the partner covers nobody,
   * while any side has such a line.
   */
  function standBefore(stands: (side: Direction) => [GridPosition, GridPosition][]): EscortPlan | null {
    let tangled: EscortPlan | null = null;
    for (const side of sides) {
      const front = plus(joy, DIRECTION_DELTAS[side]);
      if (blocked(front) || tall(front)) {
        continue;
      }
      const ways = stands(side).flatMap(([beside, aside]): EscortPlan[] => {
        if ([beside, aside].some((tile) => blocked(tile) || tall(tile))) {
          return [];
        }
        const oak = straightestPath(oakFrom, 'down', aside, (tile) => blocked(tile) || same(tile, front) || same(tile, beside));
        if (!oak) {
          return [];
        }
        // Beside him rather than behind him where there is room, so neither walks into the other.
        const off = (tile: GridPosition): boolean => blocked(tile) || same(tile, front) || same(tile, aside);
        const walk =
          straightestPath(player, 'down', beside, (tile) => off(tile) || oak.some((step) => same(step, tile))) ??
          straightestPath(player, 'down', beside, off);
        return walk ? [{ oak, player: [...walk.slice(1), front], front, beside, aside, face: OPPOSITE[side] }] : [];
      });
      // The partner never stands over the player: on the tile above it is a
      // hat on their head (the POLICEMAN's line, faced from the side: missions
      // first-hour playtest, 6 Dec 2026), and below it hides their feet. Then
      // Oak as near them as he can stand, then the shorter walk.
      const cost = (way: EscortPlan): number =>
        over(way.beside, way.front) * 1_000_000 + apart(way.aside, way.beside) * 1000 + way.oak.length + way.player.length;
      const shortest = ways.sort((a, b) => cost(a) - cost(b))[0];
      if (shortest && over(shortest.beside, shortest.front) === 0) {
        return shortest;
      }
      if (shortest && (!tangled || over(shortest.beside, shortest.front) < over(tangled.beside, tangled.front))) {
        tangled = shortest;
      }
    }
    return tangled;
  }
}

/** Steps from `start` to every open tile, out to `limit`. */
function stepsFrom(start: GridPosition, open: (tile: GridPosition) => boolean, limit: number): Map<string, number> {
  const distance = new Map<string, number>([[`${start.x},${start.y}`, 0]]);
  const queue: GridPosition[] = [start];
  for (let head = 0; head < queue.length; head += 1) {
    const at = queue[head];
    const steps = distance.get(`${at.x},${at.y}`)!;
    if (steps >= limit) {
      break;
    }
    for (const delta of Object.values(DIRECTION_DELTAS)) {
      const next = plus(at, delta);
      const key = `${next.x},${next.y}`;
      if (!distance.has(key) && open(next)) {
        distance.set(key, steps + 1);
        queue.push(next);
      }
    }
  }
  return distance;
}

/**
 * Every tile on some shortest walk from `from` to `to` - or, `straight`, on
 * some shortest walk in as few straight runs as there are: the ways a person
 * walks to the floor arrow, a key held and then another. Empty when there is
 * no way. `from` and `to` are never counted blocked.
 */
export function waysIn(
  from: GridPosition,
  to: GridPosition,
  blocked: (tile: GridPosition) => boolean,
  { straight = false, limit = 200 }: { readonly straight?: boolean; readonly limit?: number } = {},
): Set<string> {
  const key = (tile: GridPosition): string => `${tile.x},${tile.y}`;
  const open = (tile: GridPosition): boolean => same(tile, from) || same(tile, to) || !blocked(tile);
  const fromStart = stepsFrom(from, open, limit);
  const toEnd = stepsFrom(to, open, limit);
  const length = fromStart.get(key(to));
  if (length === undefined) {
    return new Set();
  }
  const shortest = [...fromStart].filter(([tile, steps]) => steps + (toEnd.get(tile) ?? Infinity) === length);
  if (!straight) {
    return new Set(shortest.map(([tile]) => tile));
  }
  // Along the shortest ways only, in step order: the fewest turns to each tile
  // moving each way, and from it on to the end.
  const tiles = shortest.map(([tile, steps]) => {
    const [x, y] = tile.split(',').map(Number);
    return { tile, at: { x, y }, steps };
  });
  const onAWay = new Set(tiles.map(({ tile }) => tile));
  const ways = Object.entries(DIRECTION_DELTAS) as [Direction, GridPosition][];
  const turnsIn = new Map<string, number>();
  const turnsOn = new Map<string, number>();
  const state = (tile: string, way: Direction): string => `${tile}:${way}`;
  const byStep = [...tiles].sort((a, b) => a.steps - b.steps);
  for (const [way] of ways) {
    turnsIn.set(state(key(from), way), 0);
    turnsOn.set(state(key(to), way), 0);
  }
  for (const { tile, at, steps } of byStep) {
    for (const [way, delta] of ways) {
      const next = key(plus(at, delta));
      if (!onAWay.has(next) || fromStart.get(next) !== steps + 1) {
        continue;
      }
      for (const [came] of ways) {
        const here = turnsIn.get(state(tile, came));
        if (here === undefined) {
          continue;
        }
        const turns = here + (came === way || tile === key(from) ? 0 : 1);
        if (turns < (turnsIn.get(state(next, way)) ?? Infinity)) {
          turnsIn.set(state(next, way), turns);
        }
      }
    }
  }
  for (const { tile, at, steps } of [...byStep].reverse()) {
    for (const [came] of ways) {
      for (const [way, delta] of ways) {
        const next = key(plus(at, delta));
        const after = turnsOn.get(state(next, way));
        if (!onAWay.has(next) || fromStart.get(next) !== steps + 1 || after === undefined) {
          continue;
        }
        const turns = after + (came === way || tile === key(from) ? 0 : 1);
        if (turns < (turnsOn.get(state(tile, came)) ?? Infinity)) {
          turnsOn.set(state(tile, came), turns);
        }
      }
    }
  }
  const through = (tile: string): number =>
    Math.min(...ways.map(([way]) => (turnsIn.get(state(tile, way)) ?? Infinity) + (turnsOn.get(state(tile, way)) ?? Infinity)));
  const fewest = through(key(to));
  return new Set(tiles.filter(({ tile }) => through(tile) === fewest).map(({ tile }) => tile));
}

/** How far from his place in the line Oak may wait while the player walks in, in steps (`oakStandsAside`). */
export const OAK_WAITS_OFF = 3;

/**
 * Where Oak waits while the player walks in to the spot, when his own place in
 * the line lies on their way there (the missions 8-14 phone run, 10 Dec 2026:
 * faced from the side, or with the row beside walled, the line ran out along
 * the row the player walked in on, and Oak, nearer, got to his place first and
 * stood in their lane, 1 to 3 tiles short of the arrow, on five of the last
 * six hand-overs). He waits off every straight way in (`waysIn`) - off every
 * way in at all, where he can - as near his place as there is such a tile, no
 * more than `OAK_WAITS_OFF` steps from it, and steps into it once they are on
 * the spot. Where every tile near is on some straight way, as between two rows
 * that both run to the spot, he waits off the straightest walk from where they
 * stand, the way they face (`straightestPath`). Null when his place is off
 * their way, or there is nowhere near to wait: then he goes straight to it.
 */
export function oakStandsAside(
  plan: EscortPlan,
  player: GridPosition,
  blocked: (tile: GridPosition) => boolean,
  tall: (tile: GridPosition) => boolean = () => false,
  facing: Direction = 'down',
): { readonly wait: GridPosition; readonly oak: readonly GridPosition[]; readonly stepIn: readonly GridPosition[] } | null {
  const key = (tile: GridPosition): string => `${tile.x},${tile.y}`;
  const straight = waysIn(player, plan.front, blocked, { straight: true });
  if (!straight.has(key(plan.aside))) {
    return null;
  }
  const every = waysIn(player, plan.front, blocked);
  const walk = new Set((straightestPath(player, facing, plan.front, blocked) ?? []).map(key));
  // Nobody steps into the spot or the partner's place, waiting or stepping in.
  const inTheLine = (tile: GridPosition): boolean => same(tile, plan.front) || same(tile, plan.beside) || same(tile, player);
  const near = stepsFrom(plan.aside, (tile) => !blocked(tile) && !inTheLine(tile), OAK_WAITS_OFF);
  const from = plan.oak[0];
  const waits = [...near]
    .map(([tile, steps]) => {
      const [x, y] = tile.split(',').map(Number);
      return { wait: { x, y }, steps, tile };
    })
    .filter(({ wait, tile }) => !tall(wait) && !walk.has(tile))
    .flatMap(({ wait, steps, tile }) => {
      const oak = same(from, wait) ? [wait] : straightestPath(from, 'down', wait, (each) => blocked(each) || inTheLine(each));
      const stepIn = straightestPath(wait, 'down', plan.aside, (each) => blocked(each) || inTheLine(each));
      if (!oak || !stepIn) {
        return [];
      }
      // Off every straight way first, then off every way at all, then nearest his place, then his shortest walk there.
      const cost = (straight.has(tile) ? 100_000 : 0) + (every.has(tile) ? 10_000 : 0) + steps * 100 + oak.length;
      return [{ wait, oak, stepIn, cost }];
    })
    .sort((a, b) => a.cost - b.cost);
  const best = waits[0];
  return best ? { wait: best.wait, oak: best.oak, stepIn: best.stepIn } : null;
}

/**
 * Oak's way when he leads the player to the spot (the captain's homecoming, 10
 * Dec 2026: "Oak should lead you to the policeman", a step ahead of them as
 * firstmate picked). Beside them he cannot get ahead at their own pace, so he
 * steps out in front while they stand, as he says where they are off to: onto
 * the walk they will take to the spot (`straightestPath` from where they
 * stand, the way they face), round them and never through where they stand or
 * further along it, to its second tile (`toTheFront`). Then on along it ahead
 * of them, and off it to where he is to stand (`to`: his place in the line, or
 * where he waits off their way) from the tile of it nearest there, as late as
 * there is one, never onto the spot or the tile they step into it from, nor
 * onto the walk after the tile he leaves it at (`on`). Null where their walk
 * is too short to lead along, or there is no way in front of them or off it:
 * then he goes straight to `to`.
 */
export function leadWay(
  player: GridPosition,
  facing: Direction,
  front: GridPosition,
  oakFrom: GridPosition,
  to: GridPosition,
  blocked: (tile: GridPosition) => boolean,
  inTheWay: (tile: GridPosition) => boolean = () => false,
): { readonly toTheFront: readonly GridPosition[]; readonly on: readonly GridPosition[] } | null {
  const walk = straightestPath(player, facing, front, blocked);
  if (!walk || walk.length < LEAD_FROM) {
    return null;
  }
  const onTheWalk = (tile: GridPosition, from: number): boolean => walk.slice(from).some((step) => same(step, tile));
  const join = same(oakFrom, walk[1])
    ? [walk[1]]
    : straightestPath(oakFrom, 'down', walk[1], (tile) => blocked(tile) || inTheWay(tile) || same(tile, player) || onTheWalk(tile, 2));
  if (!join) {
    return null;
  }
  const leaves = walk
    .map((tile, index) => ({ tile, index }))
    .slice(2, walk.length - 2)
    .sort((a, b) => apart(a.tile, to) - apart(b.tile, to) || b.index - a.index);
  for (const { tile, index } of leaves) {
    const off = same(tile, to) ? [to] : straightestPath(tile, 'down', to, (each) => blocked(each) || inTheWay(each) || onTheWalk(each, index + 1));
    if (off) {
      return { toTheFront: [...join, walk[2]], on: [...walk.slice(2, index + 1), ...off.slice(1)] };
    }
  }
  return null;
}

/**
 * The fewest tiles a walk to the spot is led along, where they stand and the
 * spot among them (`leadWay`): two in front of them, one to walk ahead of
 * them on, and the two they walk into the spot along.
 */
const LEAD_FROM = 5;

/** How far off the partner Oak may stand, in steps, where the ground before a keeper is a path one tile wide. */
const OAK_STANDS_OFF = 4;

const apart = (a: GridPosition, b: GridPosition): number => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

/** How badly the partner at `partner` covers the player at `player`: 2 on their head, 1 over their feet, 0 clear. */
const over = (partner: GridPosition, player: GridPosition): number =>
  partner.x !== player.x ? 0 : partner.y === player.y - 1 ? 2 : partner.y === player.y + 1 ? 1 : 0;

/**
 * The shortest walk between two tiles that goes straight on for as long as it
 * can, as somebody walking across a town does - not the staircase a plain
 * search finds. Null when there is none, or it is longer than `limit` tiles.
 * The first tile is `from`.
 */
export function straightestPath(
  from: GridPosition,
  facing: Direction,
  to: GridPosition,
  blocked: (tile: GridPosition) => boolean,
  limit = 200,
): GridPosition[] | null {
  // How far every tile is from the end, searched back from it.
  const key = (tile: GridPosition): string => `${tile.x},${tile.y}`;
  const distance = new Map<string, number>([[key(to), 0]]);
  const queue: GridPosition[] = [to];
  for (let head = 0; head < queue.length && !distance.has(key(from)); head += 1) {
    const at = queue[head];
    const steps = distance.get(key(at))!;
    if (steps >= limit) {
      break;
    }
    for (const delta of Object.values(DIRECTION_DELTAS)) {
      const next = plus(at, delta);
      if (distance.has(key(next)) || (blocked(next) && !same(next, from))) {
        continue;
      }
      distance.set(key(next), steps + 1);
      queue.push(next);
    }
  }
  if (!distance.has(key(from))) {
    return null;
  }
  // Down the slope from the start, straight on wherever straight on is downhill.
  const path: GridPosition[] = [from];
  let at = from;
  let heading = facing;
  while (!same(at, to)) {
    const steps = distance.get(key(at))!;
    const order: readonly Direction[] = [heading, ...SIDES[heading], OPPOSITE[heading]];
    const way = order.find((direction) => distance.get(key(plus(at, DIRECTION_DELTAS[direction]))) === steps - 1)!;
    at = plus(at, DIRECTION_DELTAS[way]);
    heading = way;
    path.push(at);
  }
  return path;
}
