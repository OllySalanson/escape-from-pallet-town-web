import { BANK_MISSIONS, missionOpen, missionTitle, type BankMission, type MissionTitle } from '../base/bankMissions';
import { CLOUD_BANK_COUNT, cloudBankIndex, cloudBanksEarned, isUnderCloud } from '../base/harbourCloud';
import { buildContractBoard } from './contractBoard';
import { errandRecord, hasAsked, type ErrandProgress } from './errands';
import { isFirstRaid } from './firstRaid';
import { PIDGEY_MISSION, pidgeyStep } from './pidgeyMission';
import { NEAR_JOBS, type StandingBoardProgress } from '../objectives/standingBoard';
import { availableInsertionIds, frontDoorFor, RUN_INSERTIONS, type RunInsertion } from '../run/runGeneration';
import { isMapOffered } from '../world/mapRoster';
import { isLandingOpen, nextGym, valeGyms, type ValeGym } from '../world/valeQuarters';
import { cloudOver, cloudOverLanding } from '../world/valeCloud';
import { BEACH_BOTTLE, CHART_PIECES, huntStage, MARLOW, NO_TREASURE_HUNT, TREASURE_GOAL, TREASURE_PLACE, type TreasureHunt } from '../treasure/treasureMap';

/**
 * The one next thing, as the screen a raid that got out opens on names it.
 *
 * The overnight critic came home from a first raid to four keepers each asking
 * a favour, a job on the rim, a cash stake, a gym arrow, two rumours and a
 * shop's loyalty points, and Oak read the whole of his cork board aloud after
 * every word (problems 8 and 9, 25 Nov 2026). Nothing said which of it came
 * first. This does: one thing at a time, in the order a newcomer meets the
 * game - the next mission while the ladder runs, then the first gym, then a
 * job, then a second, then the wider vale and a landing to walk to, then the
 * next gym. Oak used
 * to say it from his mat as well; he greets and asks after the Pokédex now, as
 * FireRed's Oak does (`hub/keeperGreetings.ts`), and the board beside him is
 * read off the wall.
 *
 * Read off the save, so nothing is stored; Phaser-free, so `nextStep.test.ts`
 * holds the order.
 */
export type NextStepProgress = StandingBoardProgress & ErrandProgress & {
  readonly raidRecord?: Readonly<Record<string, { readonly deployed: number }>>;
  readonly defeatedBosses: readonly string[];
  readonly reachedInsertions: readonly string[];
  readonly unlockedInsertions: readonly string[];
  readonly openedGates?: readonly string[];
  /** The missions home, which is how far the portal's cloud is off the vale (`world/valeCloud.ts`). */
  readonly cloudEarned?: number;
  readonly treasureHunt?: TreasureHunt;
  readonly pokedexOwned?: readonly number[];
};

/**
 * The vale's five legends, in the order Oak names them once the gyms are
 * done: the three birds, then Mew, then Mewtwo at the bottom of the Bunker,
 * the highest of them. Where each stands is the stitched map's own (`pokemon`
 * marked `legendary` in `world/maps/greystoneVale.json`), said in the words its
 * districts use; `nextStep.test.ts` holds that every one is on the map, at
 * the level given here.
 */
export const VALE_LEGENDS: readonly {
  readonly name: string;
  readonly dexId: number;
  readonly speciesId: string;
  readonly level: number;
  readonly where: string;
}[] = [
  { name: 'ZAPDOS', dexId: 145, speciesId: 'zapdos', level: 50, where: 'sleeps in the TURBINE HALL under the POWER STATION' },
  { name: 'ARTICUNO', dexId: 144, speciesId: 'articuno', level: 50, where: 'roosts on THE FROZEN LAGOON, out on FROSTREEF' },
  { name: 'MOLTRES', dexId: 146, speciesId: 'moltres', level: 50, where: 'nests in THE CRATER on EMBER ISLE' },
  { name: 'MEW', dexId: 151, speciesId: 'mew', level: 50, where: 'has been seen at THE CAIRN on top of STORMCROWN' },
  { name: 'MEWTWO', dexId: 150, speciesId: 'mewtwo', level: 70, where: 'waits four floors down THE BUNKER' },
];

/**
 * How far below a legend a team can stand and still be told to go for it.
 * Further than this and Oak says the gap instead: a two-badge team stalls
 * near Lv 18, and sending it at a Lv 50 bird with "Beat it" was a wall with a
 * signpost on it (the fresh critic, 25 Nov 2026).
 */
export const LEGEND_REACH_LEVELS = 10;

/** What Oak reads off the vault, besides the save's progress. */
export interface NextStepVault {
  /** What the vault holds of an item, which the treasure map's stage reads. */
  readonly held?: (itemId: string) => number;
  /** The highest level of any Pokémon the player keeps. */
  readonly bestLevel?: number;
}

/** The vault as `nextStepCard` reads it, from a stash. */
export function vaultOf(stash: {
  itemCount(itemId: string): number;
  listPokemon(): readonly { readonly pokemon: { readonly level: number } }[];
}): NextStepVault {
  return {
    held: (itemId) => stash.itemCount(itemId),
    bestLevel: Math.max(0, ...stash.listPokemon().map((stored) => stored.pokemon.level)),
  };
}

/**
 * The named thing to chase once both gyms are beaten (the overnight critic's
 * problem 17, 25 Nov 2026: "After both badges the game has nothing to say", and
 * the arrow turned round to point at ₽75). First the treasure map, which a
 * two-badge team can finish in an evening; then the legends not yet caught,
 * a different one each raid, which it has to grow into. Undefined once there is nothing left to name.
 */
export function chaseLine(progress: NextStepProgress, vault: NextStepVault = {}): string | undefined {
  const hunt = progress.treasureHunt ?? NO_TREASURE_HUNT;
  switch (huntStage(hunt, vault.held ?? (() => 0))) {
    case 'no-chart':
      // The beach is the last bank of the harbour's cloud to lift, and both
      // gyms can be beaten long before: Oak's cheer sent a player to a bottle
      // that was not on the sand yet, under cloud nobody can walk into (the
      // later-missions hunt, 7 Dec 2026). The legends are out in the vale.
      if (!isUnderCloud(BEACH_BOTTLE, cloudBanksEarned(progress))) {
        return 'Next, a treasure: a bottle has washed up on THE BEACH, past the pier.';
      }
      break;
    case 'first-chart':
      return `Next, a treasure: take that bottled chart to ${MARLOW.name} at THE GREAT LIBRARY.`;
    case 'pinning': {
      const left = CHART_PIECES.length - hunt.pinned.length;
      return `Next, the treasure: ${MARLOW.name}'s chart still wants ${left} more piece${left === 1 ? '' : 's'}. Ask him where.`;
    }
    case 'whole':
      return `Next, the treasure: the X is in ${TREASURE_PLACE}. Dig up the ${TREASURE_GOAL.prize}!`;
    case 'chest':
      return `Next, the treasure: carry the ${TREASURE_GOAL.prize} to ${MARLOW.name}.`;
    case 'done':
      break;
  }
  const owned = new Set(progress.pokedexOwned ?? []);
  const left = VALE_LEGENDS.filter((each) => !owned.has(each.dexId));
  // One a raid, in turn: a legend's one throw is about 1 in 80 in a Poké Ball,
  // and the same name raid after raid while it kept missing read as a wall with
  // a signpost on it (the fresh critic, 25 Nov 2026).
  const raids = Object.values(progress.raidRecord ?? {}).reduce((total, record) => total + record.deployed, 0);
  const legend = left[raids % Math.max(1, left.length)];
  if (!legend) {
    return undefined;
  }
  const best = vault.bestLevel;
  return best !== undefined && best > 0 && best < legend.level - LEGEND_REACH_LEVELS
    ? `Next, a legend: ${legend.name} ${legend.where}, at Lv ${legend.level}. Your best is Lv ${best}. Grow into it - it isn't going anywhere.`
    : `Next, a legend: ${legend.name} ${legend.where}, at Lv ${legend.level}. Beat it, and you get one throw.`;
}

/** Jobs banked, of either kind: the authored chain's and the standing board's. */
export function jobsBanked(progress: Pick<StandingBoardProgress, 'completedContracts' | 'standingContractsBanked'>): number {
  return (progress.completedContracts?.length ?? 0) + (progress.standingContractsBanked ?? 0);
}

/**
 * A landing this save has not yet walked to and could, for Oak to name once
 * the near jobs are done: the critic started fourteen raids on the same square
 * because nothing said a landing is a place you walk onto (problem 13).
 */
export function landingToWalkTo(progress: NextStepProgress): RunInsertion | undefined {
  const offered = new Set(availableInsertionIds(progress));
  const opened = [...progress.defeatedBosses, ...(progress.openedGates ?? [])];
  const clouded = cloudOver(progress.cloudEarned ?? 0);
  return (Object.values(RUN_INSERTIONS) as RunInsertion[]).find(
    (landing) =>
      isMapOffered(landing.mapId) &&
      !offered.has(landing.id) &&
      // Not one behind a gym's doors this save has not opened, nor one still
      // under the portal's cloud (`world/valeCloud.ts`).
      isLandingOpen(landing.id, opened) &&
      !clouded.includes(cloudOverLanding(landing.id) ?? '') &&
      frontDoorFor(landing.mapId)?.id !== landing.id,
  );
}

/**
 * Oak's next thing as a card, for the screen a raid that got out opens on: a
 * heading saying what kind of thing it is, its name, and where it is. The
 * captain, 26 Nov 2026, of that screen's sentence "Next, a job: SEALED
 * DISPATCH. Pick it at the RAID ARENA, before you jump.": "Next job is okay,
 * but this is just terribly formatted, and it should be way more exciting."
 */
export interface NextStepCard {
  /** What kind of thing is next, as the card's heading: NEXT JOB, NEXT GYM. */
  readonly heading: string;
  /** Its name, the card's one big line; empty when the kind is all there is to name. */
  readonly name: string;
  /** Where it is, or what to do about it. */
  readonly where: string;
  /** The mission it is, drawn on Oak's red ribbon in place of the name (`ui/missionRibbon.ts`). */
  readonly mission?: MissionTitle;
}

/**
 * A card's where-line as its sentences, each to be kept whole on a line of
 * its own where it fits. Evened out over two lines on a phone, the slip read
 * "For the POLICEMAN. Jump / in at the RAID ARENA.", a sentence broken across
 * the full stop's line (the first session's look, 8 Dec 2026); a line breaks
 * between its sentences first. A sentence is cut after its stop, so "Lv 50."
 * or "Beat it, and you get one throw." each stays one.
 */
export function whereSentences(where: string): string[] {
  return where
    .split(/(?<=[.!?])\s+(?=[A-Z])/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 0);
}

/**
 * The mission the rail will offer next: the first whose bank of cloud is not
 * yet earned, since a mission's piece is earned the moment its thing is home
 * (`withMissionPiecesEarned`). None once the ladder is done.
 */
export function nextMission(progress: NextStepProgress): BankMission | undefined {
  const earned = cloudBanksEarned(progress);
  return BANK_MISSIONS.find(
    (mission) => cloudBankIndex(mission.bank) >= earned && errandRecord(progress.errands, mission.errand.id)?.status !== 'completed',
  );
}

/**
 * Whether the board dealt a job of this name in the round just banked, so the
 * card says it is another: "YOUR SECOND JOB: SEALED DISPATCH" straight after a
 * sealed dispatch was banked read as the same job again (fresh-player
 * playtest, 2 Dec 2026), and still did with "Another one" under it, at the
 * moment of a win (first-hour playtest, 2 Dec 2026). It is "NEXT JOB:
 * ANOTHER SEALED DISPATCH" now. The standing board deals the same few kinds of
 * job round after round, each one new.
 */
function againOnTheRail(progress: NextStepProgress, name: string): boolean {
  const round = progress.standingContractsBanked ?? 0;
  return round > 0 && buildContractBoard({ ...progress, standingContractsBanked: round - 1 }).rows.some((row) => row.name === name);
}

/**
 * A job of a kind just banked, said as another of it: ANOTHER CASE for THE
 * CASE, THREE MORE POSTS for THREE POSTS, ANOTHER POTION RUN - and BEHIND THE
 * GATE, AGAIN for a name that is where rather than what.
 */
export function anotherOf(name: string): string {
  const counted = /^(TWO|THREE|FOUR|FIVE) (.+)$/.exec(name);
  if (counted) {
    return `${counted[1]} MORE ${counted[2]}`;
  }
  if (name.startsWith('THE ')) {
    return `ANOTHER ${name.slice(4)}`;
  }
  return /^(BEHIND|PAST|UNDER|OVER) /.test(name) ? `${name}, AGAIN` : `ANOTHER ${name}`;
}

/** A giver as a line names them: the POLICEMAN, NURSE JOY, the DAY-CARE MAN. */
export function giverInCapitals(name: string): string {
  const [, the = '', who] = /^(the )?(.*)$/i.exec(name) ?? [];
  return `${the.toLowerCase()}${who.toUpperCase()}`;
}

/** The one next thing as a card, or undefined when there is nothing next to name. */
export function nextStepCard(progress: NextStepProgress, vault: NextStepVault = {}): NextStepCard | undefined {
  if (isFirstRaid(progress)) {
    return { heading: 'NEXT', name: 'YOUR FIRST RAID', where: 'At the RAID ARENA, up FOSSIL AVENUE' };
  }
  // MISSION 1 by itself: gone home from without one it is next again, and home
  // with one JOY is about to run in with what is (`hub/pidgeyMission.ts`).
  const pidgey = pidgeyStep(progress);
  if (pidgey !== null) {
    return pidgey === 'joy' ? undefined : { heading: 'NEXT MISSION', name: PIDGEY_MISSION.title, where: 'For PROFESSOR OAK. Jump in at the RAID ARENA.', mission: PIDGEY_MISSION };
  }
  // While the ladder runs the rail offers its next mission before any job
  // (`hub/raidAim.ts`), and the card said NEXT JOB: THE CASE home from every
  // one of them, the rim then opening on MISSION 2 (newcomer bug hunt, 6 Dec 2026).
  // Who it is for in the capitals every line names a person in, beside the
  // ribbon's: "For the Policeman. It waits on the rail at the RAID ARENA" put a
  // sentence-case name by a capital one, and ran ARENA alone on to a line of
  // its own (the first-missions hunt, 6 Dec 2026).
  const mission = nextMission(progress);
  // A mission nobody has given yet is not named: home with a mission's thing,
  // the next one is given on Oak's walk after this screen, its keeper saying
  // it and its ribbon stamped down (`base/missionStamp.ts`). The card said
  // "NEXT MISSION: THE BOLTHOLE KEY. For the POLICEMAN. Jump in at the RAID
  // ARENA." over JOY'S MEDICINE BAG HOME - his line and his ribbon given away
  // before he was met, and a jump Oak then led the player away from
  // (missions first-hour playtest, 8 Dec 2026). The walk is the next thing.
  const record = mission && errandRecord(progress.errands, mission.errand.id);
  if (mission && (record?.status !== 'started' || !hasAsked(mission.errand, record))) {
    return undefined;
  }
  const title = mission && missionTitle(mission.errand);
  if (mission && title) {
    // Oak's own favour is said as his: "For PROFESSOR OAK. Oak has it at the
    // RAID ARENA." home from mission 2 had him holding a favour for himself
    // (missions first-hour playtest, 6 Dec 2026). And it is gone for from the
    // pit, never held by Oak: under THE BOLTHOLE KEY, "Oak has it at the RAID
    // ARENA" said Oak had the key, which is in a MEOWTH's hoard in the vale
    // (the non-gamer pass, 6 Dec 2026). Jumping in is what is done there, and
    // the rim offers it, so the line names it; on one line, as before.
    const where =
      mission.errand.speaker === 'prof-oak'
        ? `For ${giverInCapitals(mission.errand.name)} himself, at the RAID ARENA.`
        : `For ${giverInCapitals(mission.errand.name)}. Jump in at the RAID ARENA.`;
    return { heading: 'NEXT MISSION', name: title.title, where, mission: title };
  }
  // The last mission's thing is home and still to hand over: Oak's walk to its
  // keeper, and the harbour's ending, are the next thing, as after any other.
  if (cloudBanksEarned(progress) >= CLOUD_BANK_COUNT && missionOpen(progress)) {
    return undefined;
  }
  // The ladder done and no gym beaten: the first gym, which Oak has just shown
  // them through the telescope (`base/firstGym.ts`; Olly, 22 Dec 2026). The
  // card went back to NEXT JOB: THE CASE here, and the goals went quiet at the
  // moment the player was strongest.
  const [first] = valeGyms();
  if (cloudBanksEarned(progress) >= CLOUD_BANK_COUNT && first && nextGym(progress.defeatedBosses)?.bossId === first.bossId) {
    return gymCard(first);
  }
  const banked = jobsBanked(progress);
  const [job] = buildContractBoard(progress).rows;
  if (banked < NEAR_JOBS) {
    if (!job) {
      return banked === 0 ? { heading: 'NEXT', name: 'ANOTHER RAID', where: 'Every raid starts at the RAID ARENA' } : undefined;
    }
    if (banked === 0) {
      // Said as where it waits, not as a thing to do there: the rail has the job
      // ready, so "Pick it" sent a newcomer looking for a choice that was
      // never offered (the non-gamer playtest, 3 Dec 2026).
      return { heading: 'NEXT JOB', name: job.name.toUpperCase(), where: 'It waits on the rail at the RAID ARENA' };
    }
    return railJobCard(progress, job, `YOUR ${(['FIRST', 'SECOND', 'THIRD', 'FOURTH'][banked] ?? 'NEXT')} JOB`);
  }
  // Said as the thing to do: "you can land there next time" was read as a
  // promise by a player who never stood on it (the veteran hunt, 2 Dec 2026).
  const landing = landingToWalkTo(progress);
  if (landing) {
    return { heading: 'NEW LANDING', name: landing.label.toUpperCase(), where: 'Stand on its mark in a raid to land there' };
  }
  const gym = nextGym(progress.defeatedBosses);
  if (gym) {
    return gymCard(gym);
  }
  // "Next, a treasure: ..." and "Next, a legend: ...": the kind is the heading.
  const chase = chaseLine(progress, vault);
  const said = chase ? /^Next, (?:an? |the )?([^:]+): (.+)$/.exec(chase) : null;
  if (said) {
    return { heading: `NEXT ${said[1].toUpperCase()}`, name: '', where: said[2] };
  }
  // Everything done, and the rail still deals the standing board's jobs: the
  // card names the one it offers rather than nothing at all (the captain's
  // call, 7 Dec 2026: a save with every gym, the treasure and every legend
  // came home to a screen with no next thing on it).
  return job ? railJobCard(progress, job, 'NEXT JOB') : undefined;
}

/** A gym as the card says it: its leader, and where they are. */
function gymCard(gym: ValeGym): NextStepCard {
  return { heading: 'NEXT GYM', name: gym.leader.toUpperCase(), where: `At ${gym.building.toUpperCase()} in ${gym.standsIn.toUpperCase()}` };
}

/** The rail's job as the card says it: ANOTHER CASE once THE CASE was the last one banked. */
function railJobCard(progress: NextStepProgress, job: { readonly name: string }, heading: string): NextStepCard {
  const another = againOnTheRail(progress, job.name);
  return {
    heading: another ? 'NEXT JOB' : heading,
    name: another ? anotherOf(job.name.toUpperCase()) : job.name.toUpperCase(),
    where: 'On the rail at the RAID ARENA',
  };
}
