import { FIRST_WORDS, hasHeard, type FirstWordsId } from '../hub/firstWords';
import { honoursWorn, type HonourId } from '../look/gymHonours';
import { getSpeciesById } from '../pokemon/species';
import { formatElapsedClock } from '../run/raidClock';
import type { RaidLogEntry } from '../run/raidLog';
import { landingPlace, runInsertion } from '../run/runGeneration';
import { CLOSE_CALL_CLOCK_MS } from '../world/raidMemory';
import { isWorldMapId, worldMapName } from '../worldMap';

/**
 * What the Gym Guide at THE RAID ARENA's door says: one line about the raid
 * the player has just come home from, read off the raid itself.
 *
 * He was the board read aloud - the day's job, what it paid, then the next gym
 * and a tip - and the captain found he "basically reminds you of your mission
 * and it just doesn't work very well" (1 Dec 2026). Then he was offered a job
 * of his own, a bookie, an announcer or BLUE's corner man, and the captain
 * wanted none of them: "he can just be pretty simple, he doesn't need this
 * whole backstory" (2 Dec 2026). He picked WELCOME HOME
 * (`docs/screens/door-man/`): FireRed's Gym Guide cheering a badge, and Hades'
 * Hypnos with a word on every death, kept to one box.
 *
 * So every raid gets its own line, and every line names one real thing from
 * that raid - the clock, the catch, the one who beat you, the place - never
 * "nice raid". It is the same line until the next raid, as a FireRed
 * townsperson says the same thing twice. Nothing about jobs or gyms: the board
 * is Oak's, and the gym's level is on its door.
 *
 * He wears no "!" (the captain, 1 Dec 2026: "with the guys that reveal the
 * map, they shouldn't have the exclamation mark or any indication"). The one
 * hint that he has something to say is that he turns and watches the player go
 * by (`gymGuideWatches`, `BaseScene`), until they have talked to him.
 *
 * Phaser-free, so `gymGuide.test.ts` holds every line he can say to one box.
 */

/** Asked after his word, of anybody who has seen the trailer he closes. */
export const GYM_GUIDE_REEL_QUESTION = 'WATCH THE REEL AGAIN?';

/**
 * Said while no raid is written down: before the first, and on a save from
 * before raids were (26 Nov 2026) until its next. FireRed's guide's greeting,
 * and that he waits.
 */
export const BEFORE_ANY_RAID = "Yo! Champ in the making! I'll be right here when you come back out.";

/** What he reads: the raid log, the raid count, and what he has already seen and said. */
export interface GymGuideProgress {
  readonly raidLog?: readonly RaidLogEntry[];
  readonly raidRecord?: Readonly<Record<string, { readonly deployed: number }>>;
  readonly welcomedHomeFrom?: string;
  readonly defeatedBosses: readonly string[];
  readonly honoursHidden?: readonly string[];
  readonly firstWordsHeard?: readonly string[];
}

/**
 * Everything he says when spoken to: a gym honour he has not seen on the player
 * yet, which he cannot help but notice first and which is that raid's news,
 * else his line about the last raid.
 */
export function gymGuideLines(progress: GymGuideProgress): readonly string[] {
  const noticed = gymGuideHonourNews(progress);
  return noticed ? FIRST_WORDS[noticed].lines : [welcomeHomeLine(progress)];
}

/**
 * The raid he has not yet talked to the player about: the last one logged,
 * until they have spoken to him since (`SaveManager.welcomeHome`).
 */
export function raidToWelcome(progress: GymGuideProgress): RaidLogEntry | undefined {
  const raid = progress.raidLog?.at(-1);
  return raid && raid.at !== progress.welcomedHomeFrom ? raid : undefined;
}

/**
 * Whether he turns to watch the player go by: while he has a word on a raid
 * he has not yet had, or a gym honour on them he has not yet seen.
 */
export function gymGuideWatches(progress: GymGuideProgress): boolean {
  return raidToWelcome(progress) !== undefined || gymGuideHonourNews(progress) !== undefined;
}

/**
 * His line about the last raid logged, or his greeting before there is one.
 * The hundredth raid and the first are said as such; after that the ending
 * decides, and the first thing in it worth telling a friend is what he says.
 */
export function welcomeHomeLine(progress: GymGuideProgress): string {
  const log = progress.raidLog ?? [];
  const raid = log.at(-1);
  if (!raid) {
    return BEFORE_ANY_RAID;
  }
  const raids = raidsGoneOn(progress);
  if (raids === 100) {
    return "A hundred raids, champ. They'll put you on a statue.";
  }
  if (raids === 1) {
    // A pair: "You came back! First raid, and you came home!" said one thing
    // twice (the first-missions hunt, 6 Dec 2026).
    return raid.ending === 'out' ? "First raid, and you got out? You're a natural, champ!" : "First raid, and the vale won? Next one's yours, champ!";
  }
  switch (raid.ending) {
    case 'out':
      return gotOutLine(raid);
    case 'fainted':
      return beatenLine(raid, log.slice(0, -1), placeOf(raid));
    case 'clock':
      return 'Still down there at 0:00? Rough one, champ.';
    case 'walked-away':
      return "Never saw you come out last time, champ. Where'd you get to?";
  }
}

/** How close a raid that got out cut it, in his words: past 0:00, the last seconds, or a hunter behind. */
function gotOutLine(raid: RaidLogEntry): string {
  // Past 0:00 is the hunters' grace, and said as the raid's chip said it:
  // "Out AFTER the clock ran out?!" read as out by no exit at all (16 Dec 2026).
  if (raid.leftMs !== undefined && raid.leftMs <= 0) {
    return "Out with the hunters ENRAGED?! I couldn't look, champ!";
  }
  if (raid.leftMs !== undefined && raid.leftMs <= CLOSE_CALL_CLOCK_MS) {
    // As the raid's clock read it: a part second counts as a whole one (`formatRaidClock`).
    const seconds = Math.ceil(raid.leftMs / 1_000);
    return seconds <= 20
      ? `Out with ${numberWord(seconds)} ${seconds === 1 ? 'second' : 'seconds'} on the clock?! Ice in your veins, champ!`
      : 'Out with half a minute to spare? You like it close, champ!';
  }
  if (raid.onTail) {
    return `${raid.onTail.toUpperCase()} right on your heels, and you still got out? Ha!`;
  }
  const caught = catchesOf(raid);
  if (caught.length === 1) {
    return `Is that ${withArticle(caught[0])}?! Where'd you find that?`;
  }
  if (caught.length === 2) {
    return `Is that ${withArticle(caught[0])} and ${withArticle(caught[1])}?! Where'd you find them?`;
  }
  if (caught.length > 2) {
    return `${capitalise(withArticle(caught[0]))} and ${numberWord(caught.length - 1)} more?! Where'd you find them all?`;
  }
  if (raid.elapsedMs !== undefined && raid.elapsedMs <= QUICK_RAID_MS) {
    return `In and out in ${formatElapsedClock(raid.elapsedMs)}? Quick work, champ!`;
  }
  return `Home from ${placeOf(raid)} in one piece? Good going, champ.`;
}

/** A raid out in no more than this is quick enough for him to say so: well under a third of the clock. */
export const QUICK_RAID_MS = 90_000;

/** Who beat the player, if the raid knew, and a hunter met before is "again"; else where it went in. */
function beatenLine(raid: RaidLogEntry, before: readonly RaidLogEntry[], place: string): string {
  const foe = raid.beatenBy;
  if (!foe) {
    return `Went in at ${place} and lost the lot? Shake it off, champ.`;
  }
  if (foe.kind === 'wild') {
    return `${capitalise(withArticle(speciesName(foe.species)))} got the lot? I won't tell a soul, champ.`;
  }
  const name = foe.name.toUpperCase();
  if (foe.kind === 'trainer') {
    return `${name} beat you? Shake it off, champ.`;
  }
  const again = before.some((earlier) => earlier.beatenBy?.kind === 'hunter' && earlier.beatenBy.name.toUpperCase() === name);
  return again ? `${name} again?! Got your number, that one.` : `${name} caught you? Shake it off, champ.`;
}

/** The kinds a raid brought home that did not go out with it: its catches, and anything given on it. */
function catchesOf(raid: RaidLogEntry): readonly string[] {
  const went = new Set(raid.took.pokemon.map(({ id }) => id));
  return raid.home.pokemon.filter(({ id }) => !went.has(id)).map(({ species }) => speciesName(species));
}

/** Where the raid went in: the place its landing drops you, else its map. */
function placeOf(raid: RaidLogEntry): string {
  const landing = raid.insertionId === undefined ? undefined : runInsertion(raid.insertionId);
  if (landing) {
    return landingPlace(landing).toUpperCase();
  }
  return isWorldMapId(raid.mapId) ? worldMapName(raid.mapId).toUpperCase() : 'THE VALE';
}

const speciesName = (speciesId: string): string => (getSpeciesById(speciesId)?.name ?? speciesId).toUpperCase();

/** "a PIKACHU", "an EEVEE". */
const withArticle = (name: string): string => `${/^[AEIOU]/.test(name) ? 'an' : 'a'} ${name}`;

const capitalise = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

const NUMBER_WORDS = [
  'NO', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'TEN',
  'ELEVEN', 'TWELVE', 'THIRTEEN', 'FOURTEEN', 'FIFTEEN', 'SIXTEEN', 'SEVENTEEN', 'EIGHTEEN', 'NINETEEN', 'TWENTY',
] as const;

/** A count as he says it, in capitals as FireRed stresses a word; past twenty, in figures. */
const numberWord = (count: number): string => NUMBER_WORDS[count] ?? String(count);

function raidsGoneOn(progress: GymGuideProgress): number {
  return Object.values(progress.raidRecord ?? {}).reduce((sum, record) => sum + record.deployed, 0);
}

/** The words the Gym Guide says on first seeing each gym honour (`look/gymHonours.ts`). */
export const HONOUR_NOTICED: Readonly<Record<HonourId, FirstWordsId>> = { cascade: 'cascadeWorn', soul: 'soulWorn' };

/**
 * A gym honour the player wears that the Gym Guide has not yet seen on them,
 * as the words he says about it: the first, in the order they are won. He says
 * it first when spoken to, and the next honour the time after. One taken off
 * is not seen, and is noticed the day it is put back on.
 */
export function gymGuideHonourNews(progress: {
  readonly defeatedBosses: readonly string[];
  readonly honoursHidden?: readonly string[];
  readonly firstWordsHeard?: readonly string[];
}): FirstWordsId | undefined {
  return honoursWorn(progress)
    .map((id) => HONOUR_NOTICED[id])
    .find((id) => !hasHeard(progress.firstWordsHeard, id));
}
