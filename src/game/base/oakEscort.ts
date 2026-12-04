import { DIRECTION_DELTAS, type Direction, type GridPosition } from '../movement/gridMovement';
import type { RaidProgress } from '../save/SaveManager';
import type { CharacterDesignId } from '../world/characterDesigns';
import { cloudBanksEarned, cloudBanksLifted } from './harbourCloud';

/**
 * Home from the first raid, Oak takes the player to Nurse Joy, and her
 * healing their partner is what breathes the first cloud away (the captain,
 * 1 Dec 2026, home from his first raid as a new player: "I thought Oak was
 * going to take me to Nurse Joy to get my Charmander healed, and that's how
 * you unlock the first bit of smoke"). Oak says so at the rail and they go
 * out together; down FOSSIL AVENUE he leads and they follow in his footsteps,
 * as FireRed walks a player behind somebody, to Joy waiting at the cloud's
 * edge. She heals the team, the square's cloud goes up the avenue into the
 * pit, and the square wakes from where she stands (`BaseScene.walkToJoy`).
 * Then he walks them on to whoever waits at the next cloud's edge, who says
 * what they want, and its ribbon is stamped on the screen (`missionStamp.ts`).
 *
 * Home with the second mission's thing, THE BOLTHOLE's key, he walks them to
 * the POLICEMAN who asked for it, the house wakes as it is handed over, and
 * he takes them to its door: the key turns and it opens. There he gives the
 * third mission himself, and goes to stand at his own lab's cloud.
 */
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

/** Oak at the rail, as the tour sets off: to Joy the first time, to the key's owner the second. */
export function oakAtTheRail(progress: Pick<RaidProgress, 'cloudEarned' | 'cloudLifted'>, hurt: string | undefined): string {
  return cloudBanksLifted(progress) === 0 ? oakTakesYou(hurt) : OAK_FOUND_THE_KEY;
}

/**
 * Home from a later raid with the partner fainted, Oak walks the player to
 * Joy's door, and she speaks to them as they come in (`BaseScene.walkToJoysDoor`).
 * After raid 1 he walked a newcomer to Joy. After raid 2 the partner came home
 * fainted and nobody said a word: the rim offered the jump with only the
 * Pidgey on the team (first-hour playtest, 2 Dec 2026). This is due on every
 * homecoming that brings the partner home fainted, once her Center is out of
 * the cloud. Until then the first walk, to her at the shore, is still the
 * one owed (`oakTourDue`).
 */
export function oakWalksYouToJoysDoor(
  progress: Pick<RaidProgress, 'cloudEarned' | 'cloudLifted'>,
  partnerFainted: boolean,
  centerOpen: boolean,
): boolean {
  return partnerFainted && centerOpen && !oakTourDue(progress);
}

/**
 * Oak at the rail, home with the partner fainted, as he sets off for Joy's
 * door. Named, because BLUE may have just had his say there too.
 */
export const oakTakesYouToTheCenter = (partner: string): string => says('OAK', `${partner} needs JOY first. I'll walk you!`);

/** Oak at Joy's door, as the player goes in. */
export const oakAtJoysDoor = (partner: string): string => says('OAK', `In you go. JOY will see to ${partner}!`);

/**
 * Oak at the rail, as he sets off with them: the only one talking in the hall.
 * `hurt` is the one who needs Joy, the partner first (`BaseScene.hurtAtBase`):
 * after raid 1 he said "Let's get BULBASAUR seen to" over a Bulbasaur at 19/19
 * when only the Pidgey was hurt (first-hour critic, 3 Dec 2026). With nobody
 * hurt he still takes them, because Joy is who lifts the first cloud, and says
 * only that.
 */
export const oakTakesYou = (hurt: string | undefined): string =>
  hurt === undefined ? "Come and meet JOY. She's just outside - follow me!" : `Let's get ${hurt} seen to. JOY's just outside - follow me!`;

/** Two people talking at the shore, as BLUE and Oak are told apart at the rail. */
const says = (name: string, line: string): string => `${name}: "${line}"`;

/** Oak, to Joy, as they get there. */
export const oakAsksJoy = (partner: string): string => says('OAK', `JOY! ${partner}'s had quite a day.`);

/** Joy, taking the team: in her own voice, with Oak there or not. */
export const joySeesToIt = (partner: string, withOak: boolean): string =>
  withOak ? says('JOY', `Leave ${partner} with me!`) : `Oh! Leave ${partner} with me!`;

/** Joy, as FireRed's says it when the jingle is done. */
export const joyHealed = (withOak: boolean): string =>
  withOak ? says('JOY', "We've restored your POKéMON to full health.") : "We've restored your POKéMON to full health.";

/** Joy, with her Center out of the cloud, as she goes home to it. */
export const joyGoesHome = (withOak: boolean): string =>
  withOak ? says('JOY', 'My CENTER! Come and see me any time.') : 'My CENTER! Come and see me any time.';

/**
 * Oak at the rail, home with the Bolthole's key: the second walk round, to the
 * POLICEMAN who asked for it, at the street's end.
 */
export const OAK_FOUND_THE_KEY = 'You found the KEY! Come on!';


/** Oak, as Joy goes home: the walk goes on to whoever waits at the next cloud's edge. */
export const oakTakesYouOn = (keeper: string): string => says('OAK', `Now - the ${keeper} wants a word. This way!`);

/** Oak, to the POLICEMAN, as they get there with his key. */
export const OAK_SHOWS_THE_KEY = says('OAK', 'OFFICER! Look what turned up.');

/** Oak, as the Bolthole wakes: the last few steps are to its door. */
export const OAK_TO_THE_DOOR = says('OAK', "Well? Let's see it open!");

/** Oak at the Bolthole's door, once the key has turned and his own want is said: in they go. */
export const OAK_SENDS_YOU_IN = says('OAK', "In you go - it's yours!");

/** Oak at the Bolthole's door, home with the partner fainted: in, and then to Joy. */
export const oakSendsYouToJoy = (partner: string): string => says('OAK', `It's yours! Now get ${partner} to JOY.`);

/** A keeper's line said while Oak is there too, with their name on it, as Oak's and Joy's are. */
export const saidBy = (name: string, line: string): string => says(name.toUpperCase(), line);

/** Oak, as he goes back up the avenue: his lab is still under the cloud. */
export const OAK_GOES_BACK = says('OAK', "I'll nap at the rail till my lab turns up!");

/** Oak, as he is drawn at the rail. */
export const OAK_DESIGN = 'prof-oak' as const satisfies CharacterDesignId;

/** Joy's own door, which she goes home through once her Center is out of the cloud. */
export const JOY_HOME = 'pokemon-centre';

/** How long Oak and Joy take over a tile, and the player beside them: an easy walk, a little slower than the player's own. */
export const ESCORT_STEP_MS = 210;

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
 * nobody.
 */
export function planEscort(
  player: GridPosition,
  oakFrom: GridPosition,
  joy: GridPosition,
  joyFacing: Direction,
  blocked: (tile: GridPosition) => boolean,
  tall: (tile: GridPosition) => boolean = () => false,
): EscortPlan | null {
  for (const side of [OPPOSITE[joyFacing], ...SIDES[joyFacing]]) {
    const front = plus(joy, DIRECTION_DELTAS[side]);
    if (blocked(front) || tall(front)) {
      continue;
    }
    const ways = SIDES[side].flatMap((along): EscortPlan[] => {
      const beside = plus(front, DIRECTION_DELTAS[along]);
      const aside = plus(beside, DIRECTION_DELTAS[along]);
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
      return walk ? [{ oak, player: [...walk.slice(1), front], front, beside, aside }] : [];
    });
    const shortest = ways.sort((a, b) => a.oak.length + a.player.length - (b.oak.length + b.player.length))[0];
    if (shortest) {
      return shortest;
    }
  }
  return null;
}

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
