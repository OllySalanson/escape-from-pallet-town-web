import { errandRecord } from '../hub/errands';
import { hasHeard } from '../hub/firstWords';
import type { ItemId } from '../items';
import type { RaidProgress } from '../save/SaveManager';
import { BANK_MISSIONS } from './bankMissions';
import { BADGE_REST_HEIGHT, BADGE_RISE_MS, type BadgePose, type Firework } from './everyGymBeaten';
import { CLOUD_BANK_COUNT, cloudBanksLifted } from './harbourCloud';

/**
 * THE HARBOUR AWAKE: the end of the mission ladder.
 *
 * The fourteenth mission came home and nothing marked it. The SUN HAT was
 * handed over, the last piece of cloud woke like every other, and Oak said
 * what he had said after every walk since the third: "I'll be in my lab. Come
 * and see me!" (the later-missions hunt, 6 Dec 2026). The vale's gyms already
 * end the way the captain asked an ending to: a small animation, never a sign
 * (`everyGymBeaten.ts`). The harbour ends the same way, with what is its own:
 * the fourteen things the player carried home - Joy's bag, the key, the parcel
 * and the rest, in the order they came - rise out of the player one after
 * another and hang over their head in two rows of seven, fireworks go up over
 * the harbour they woke, and Oak says it is the last of the cloud.
 *
 * Once per save, as every first word is (`'harbourAwake'`, heard the moment it
 * starts, so a reload never plays it twice). It plays where Oak's last walk
 * ends, with him there to say it; so it does for a player who closed the game
 * on the way to it, him beside them on CONTINUE once the last cloud has gone
 * (`whatOakOwes`'s 'the-end', `comingBack.ts`); and for one who went their own
 * way off that walk, the first time they are out in the yard after the last
 * thing is handed over, with Oak on the radio.
 *
 * And it is not where the goals stop: with no gym beaten yet, Oak walks them on
 * from it to THE RAID ARENA's telescope and the first gym (`firstGym.ts`).
 *
 * Phaser-free, so `harbourAwake.test.ts` holds the timing and the layout;
 * `cheerView.ts` draws it as it draws the badges, and `BaseScene`
 * runs it.
 */

/** Whether every mission's thing is handed over and the last cloud is gone. */
const everythingIsHome = (progress: Pick<RaidProgress, 'errands' | 'cloudEarned' | 'cloudLifted'>): boolean =>
  BANK_MISSIONS.length > 0 &&
  cloudBanksLifted(progress) >= CLOUD_BANK_COUNT &&
  BANK_MISSIONS.every(({ errand }) => errandRecord(progress.errands, errand.id)?.status === 'completed');

/** Whether it is, and the save has not been shown it. */
export function harbourAwakeDue(progress: Pick<RaidProgress, 'errands' | 'cloudEarned' | 'cloudLifted' | 'firstWordsHeard'>): boolean {
  return everythingIsHome(progress) && !hasHeard(progress.firstWordsHeard, 'harbourAwake');
}

/** Whether the save has seen the last of TEAM PLANET (`film/ending.ts`): the town has its own name back on the title, and their posters are the town's. */
export const endingSeen = (progress: Pick<RaidProgress, 'filmsSeen'>): boolean => progress.filmsSeen?.includes('ending') === true;

/** Whether it is there to be seen. It comes before the things rise, or for a save that finished before there was one, the next time it is out in the yard. */
export const endingDue = (progress: Pick<RaidProgress, 'errands' | 'cloudEarned' | 'cloudLifted' | 'filmsSeen'>): boolean => everythingIsHome(progress) && !endingSeen(progress);

/** The things that rise: every mission's, in the order the ladder gave them. */
export function harbourAwakeThings(): readonly ItemId[] {
  return BANK_MISSIONS.map(({ errand }) => errand.itemId);
}

/**
 * Oak, there at the end of his last walk, to a player with a gym already beaten;
 * to anybody else he says where they are going next (`OAK_TO_THE_TELESCOPE`). He
 * said it was the last of the cloud first, to somebody who had just watched it go.
 */
export const OAK_AT_THE_END = 'OAK: "Every one of them has you to thank. I\'ll be in my lab!"';

/** A thing's icon, in screen pixels: the icon set's own 16, at 1x. */
export const THING_SIZE = 16;
/** The gap between two things side by side, and between the rows. */
export const THING_GAP = 2;
/** How many things stand in a row. */
export const THINGS_PER_ROW = 7;
/** From the top of the player's head to the top of the higher row. */
export const THINGS_UP = BADGE_REST_HEIGHT + THING_SIZE * 2 + THING_GAP;
/** How long after one thing the next starts to rise: fourteen at the badges' pace took four seconds. */
export const THING_STAGGER_MS = 140;
/** When Oak speaks, if no key has cut to him first: after the last thing is up and the fireworks have burst. */
export const HARBOUR_CHEER_MS = 3_600;

/**
 * Where thing `index` of `count` rests, relative to the top of the player's
 * head: `x` its middle, `y` its bottom. The first seven are the row nearer the
 * head, the rest the row over it, each row centred on the player.
 */
export function thingRest(index: number, count: number): { readonly x: number; readonly y: number } {
  const row = Math.floor(index / THINGS_PER_ROW);
  const inRow = Math.min(THINGS_PER_ROW, count - row * THINGS_PER_ROW);
  const column = index % THINGS_PER_ROW;
  const width = inRow * THING_SIZE + (inRow - 1) * THING_GAP;
  return {
    x: Math.round(-width / 2 + column * (THING_SIZE + THING_GAP) + THING_SIZE / 2),
    y: -BADGE_REST_HEIGHT - row * (THING_SIZE + THING_GAP),
  };
}

/**
 * Thing `index` of `count`, `elapsedMs` in: up out of the player's chest to its
 * rest, eased so it slows as it arrives, swelling a little and settling, as a
 * badge does (`badgePose`). `still` (reduced motion) is every thing at rest
 * from the first frame.
 */
export function thingPose(index: number, count: number, elapsedMs: number, still = false): BadgePose {
  const rest = thingRest(index, count);
  if (still) {
    return { x: rest.x, y: rest.y, alpha: 1, scale: 1, glint: false };
  }
  const local = elapsedMs - index * THING_STAGGER_MS;
  if (local <= 0) {
    return { x: 0, y: 12, alpha: 0, scale: 0.5, glint: false };
  }
  const t = Math.min(1, local / BADGE_RISE_MS);
  const eased = 1 - (1 - t) ** 3;
  const settle = Math.max(0, local - BADGE_RISE_MS);
  const scale = t < 1 ? 0.5 + 0.5 * eased : 1 + 0.25 * Math.max(0, 1 - settle / 180);
  // A glint runs along the rows once they are all up, a thing at a time.
  const glint = t >= 1 && (local - BADGE_RISE_MS + (count - index) * 90) % 1_600 < 90;
  return { x: Math.round(rest.x * eased), y: Math.round(12 + (rest.y - 12) * eased), alpha: Math.min(1, t * 2), scale, glint };
}

/**
 * Five fireworks over the harbour, left and right of the player and wider than
 * the gyms' three, in the colours of the cloud it came out of and the gold of
 * Oak's ribbon, the last over them all.
 */
export function harbourFireworks(): readonly Firework[] {
  const sky = ['#58a8f8', '#b8d8f8', '#ffffff'];
  const rose = ['#f878b8', '#f8c8e0', '#ffffff'];
  const leaf = ['#78d850', '#c8f0a0', '#ffffff'];
  const ribbon = ['#e83030', '#f8d030', '#fff2a8'];
  const gold = ['#f8d030', '#fff2a8', '#ffffff'];
  return [
    { atMs: 600, x: -112, y: 74, colours: sky },
    { atMs: 1_000, x: 108, y: 64, colours: rose },
    { atMs: 1_400, x: -60, y: 46, colours: leaf },
    { atMs: 1_800, x: 70, y: 40, colours: ribbon },
    { atMs: 2_300, x: -4, y: 30, colours: gold },
  ];
}
