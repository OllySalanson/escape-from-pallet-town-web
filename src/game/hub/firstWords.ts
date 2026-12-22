import type { CharacterDesignId } from '../world/characterDesigns';
import { isMapRetired } from '../world/mapRoster';
import { landingsHeldBack, quarterOfLanding } from '../world/valeQuarters';

/**
 * What somebody says once, the first time it is true, and never again: Oak at
 * THE RAID ARENA's door home from the first raid, the news in the yard of a map put away or a
 * landing held back, the radio's word at a minute left, Oak's on his survey
 * stakes, the Gym Guide's on a gym's honour worn, Oak's when every gym is
 * beaten, and the rail's on a catch at base.
 *
 * Playtest 43 lost a newcomer at about fifty-four minutes because nothing had
 * ever said what a raid is, so the people a newcomer met first spoke a few
 * lines, once. The keepers no longer do: a keeper at a counter says one fixed
 * greeting and opens what they keep, as a FireRed clerk or nurse does
 * (`hub/keeperGreetings.ts`), because their first speeches were four to six
 * boxes of rules in front of the thing the player came in for (the harbour
 * audit, 27 Nov 2026). What those speeches explained is shown where it is true:
 * a price in the question that spends it, a greyed card, a padlock.
 *
 * Once means once per save. A set of words is recorded as heard at the moment
 * it is shown (`SaveManager.hearFirstWords`), as the opening fight's lesson is,
 * so leaving without reading it does not buy a second hearing - and the save
 * keeps only the list of ids, as it keeps every other permanent fact. An id no
 * longer said ('loadout', 'center', 'workshop', 'cottage', 'nearWork', which
 * the keepers had) is dropped from an old save as it loads (`isFirstWordsId`),
 * and nothing else about that save changes.
 */
export const FIRST_WORDS_IDS = ['lab', 'moved', 'coast', 'marsh', 'benchCatch', 'enraged', 'stakes', 'oaksBoard', 'cascadeWorn', 'soulWorn', 'gymsBeaten', 'harbourAwake', 'firstGym', 'replay', 'freeToExplore'] as const;
export type FirstWordsId = (typeof FIRST_WORDS_IDS)[number];

export interface FirstWords {
  /** Who is speaking: a named design, drawn the way the overworld draws them. */
  readonly speaker: CharacterDesignId;
  readonly name: string;
  /** A few short lines, each one fact a newcomer needs. */
  readonly lines: readonly string[];
  /**
   * How the first line is opened to the player by name, when it is: Oak met a
   * newcomer with "Ah, there you are!" seconds after they had told the game
   * what they are called (playtest 47). `spokenLines` puts the name in.
   */
  readonly greeting?: string;
  /**
   * The name each line is said under, `OAK: "..."`, where somebody else on
   * the spot speaks named too: at THE RAID ARENA's rail BLUE's lines were
   * named and Oak's beside them were not (the fresh-phone hunt, 2 Dec 2026,
   * finding 20).
   */
  readonly says?: string;
}

/** Who keeps THE RAID ARENA's great hall (`base/rooms.ts`). */
export const ARENA_KEEPER_DESIGN = 'cooltrainer-woman' satisfies CharacterDesignId;
export const ARENA_KEEPER_NAME = 'THE MARSHAL';

export const FIRST_WORDS: Readonly<Record<FirstWordsId, FirstWords>> = {
  lab: {
    speaker: 'prof-oak',
    name: 'Professor Oak',
    greeting: 'there you are!',
    says: 'OAK',
    lines: [
      // The premise: whose the cloud over the town is, and what is done about
      // it (what comes home lifts it, a piece a mission: `base/harbourCloud.ts`).
      // The player has seen who TEAM PLANET are, at the rail and going down the
      // pit (`base/planetHeist.ts`), so the cloud is something they did, and
      // "After them!" is the next raid. Said at the cloud's own edge after the
      // first raid, a beat before JOY's bag rolls it off the P.C.
      // (`BaseScene.oakSaysWhoseCloud`): said at the rail before the
      // first jump, ten fresh players in two tests read it as a figure of
      // speech, even with the view gliding over the pit's cloud as it was said
      // (usability tests, 12 and 15 Dec 2026), and at THE RAID ARENA's door
      // there was no cloud in sight to be anybody's (22 Dec 2026). The first mission is
      // not said here: JOY gives it herself, ringing in after the first catch
      // with why she wants her bag (the captain, 8 Dec 2026;
      // `world/firstCatch.ts`), where Oak's "Bring JOY's MEDICINE BAG home
      // from MILLBROOK!" was a nurse nobody had met. It named nobody and said
      // the town was to be grabbed until 22 Dec 2026: the captain never wants
      // those words again, on any screen. "Raiding? Grab what you
      // can, get out!" said what a raid was and never why (the first-session
      // critic's item 7, 7 Dec 2026); before it, "On a raid, grab what you can
      // and walk out through an exit." read as a rulebook's line (6 Dec 2026).
      "That's TEAM PLANET's cloud. After them!",
      // Fainting and 0:00 are said where they are true, not here, before the
      // player has a pack, a hunter or a clock (the critic's problem 7): the
      // first catch says what a faint costs (`world/firstCatch.ts`), and the
      // first raid to reach 1:00 left says what 0:00 does (`FIRST_WORDS.enraged`).
      // And no third box: "GREYSTONE VALE's below. Over the rail!" was said
      // with the player already at the rail, facing the pit, where the keys
      // chip says SPACE LOOK DOWN, the look down asks only JUMP IN and the
      // landing's card names MILLBROOK (the AI-stank hunt's box cut, 7 Dec 2026).
    ],
  },
  // Said in the yard, once, to somebody back from before the old maps were put
  // away: cloud over one map and nothing to say why read as a lost save.
  moved: {
    speaker: 'prof-oak',
    name: 'Professor Oak',
    lines: [
      'Oak on the radio: welcome back! A lot has moved while you were gone.',
      'The Floodplain, Route 1 and the rest are shut for now.',
      'Every raid goes into GREYSTONE VALE, from the RAID ARENA as ever.',
      'Your team and everything you banked are all still here.',
    ],
  },
  // Said in the yard, once, to somebody who walked to the Old Quay or the Cove
  // Steps before Misty's gym held the Coast: the landing went off the rim, and
  // one line says why and what brings it back (`world/valeQuarters.ts`).
  coast: {
    speaker: 'prof-oak',
    name: 'Professor Oak',
    lines: [
      'Oak on the radio: MISTY holds THE COAST now. Beat her at GULL STRAND, and you can land there again.',
    ],
  },
  // The same news for the Marsh, once Koga's gym in Tanglewood held it: the
  // Rest House and the Salvage Camp went off the rim for anybody who had
  // walked to them before.
  marsh: {
    speaker: 'prof-oak',
    name: 'Professor Oak',
    lines: [
      'Oak on the radio: KOGA holds THE MARSH now. Beat him in TANGLEWOOD, and you can land there again.',
    ],
  },
  // Said by the Gym Guide the first time he is spoken to wearing a gym's
  // honour (`base/gymGuide.ts`, `look/gymHonours.ts`): the brag, noticed, and
  // the one thing to know about it - everybody sees it.
  cascadeWorn: {
    speaker: 'gym-guide',
    name: 'The Gym Guide',
    lines: [
      "Whoa! Is that MISTY's CASCADE NECKERCHIEF? You beat her!",
      'Everybody in the harbour can see it, and her badge on your name plate!',
      'Rather keep it quiet? YOUR WARDROBE in THE BOLTHOLE takes it off.',
    ],
  },
  soulWorn: {
    speaker: 'gym-guide',
    name: 'The Gym Guide',
    lines: [
      "No way... KOGA's SOUL BAND! You beat the ninja himself!",
      "His badge is on your name plate now. Folk can't miss it!",
    ],
  },
  // Said on the radio, once, after the yard's fireworks for every gym in the
  // vale beaten (`base/everyGymBeaten.ts`): the game's ending, for now, and
  // the next thing to chase said straight after it.
  gymsBeaten: {
    speaker: 'prof-oak',
    name: 'Professor Oak',
    // Said with the harbour still under its cloud as often as not, so it
    // claims nobody watched (the veteran hunt, 2 Dec 2026).
    lines: ['Oak on the radio: every gym in the vale, beaten! Wait till the harbour hears!'],
  },
  // Said on the radio, once, after the yard's fireworks for the last of the
  // harbour's cloud (`base/harbourAwake.ts`), to a player who went their own
  // way off Oak's last walk: with him there, he says it himself
  // (`HARBOUR_AWAKE_LINES`).
  harbourAwake: {
    speaker: 'prof-oak',
    name: 'Professor Oak',
    lines: ['Oak on the radio: that was the last of the cloud! The whole harbour is awake!'],
  },
  // Said at the rail, once, before a lone Pokemon goes over with a catch at
  // base (`hub/benchOffer.ts`): the reason to take it, before the question.
  // Oak's, named, because he is the one at the rail: it was THE MARSHAL's,
  // who is nowhere in the hall, so the box had nobody saying it, and told a
  // player standing at base that their catch was "waiting at base" (missions
  // first-hour playtest, 6 Dec 2026). Two what, he says too: "Bring two" was
  // read as a riddle by somebody who had never played (22 Dec 2026).
  benchCatch: {
    speaker: 'prof-oak',
    name: 'Professor Oak',
    says: 'OAK',
    lines: ["Bring two POKéMON, in case one faints!"],
  },
  // Stood beside the clock for a few seconds, once, the first time any raid
  // reaches a minute left (`WorldScene.strikeTheMinute`): the one thing the
  // clock's thump and the compass's swing to the way out cannot say. Four AI
  // newcomers waited out the clock expecting 0:00 to take them home (22 Nov
  // 2026). It was a box of Oak's over the game with every rule of the ENRAGE
  // in it, read with the minute running (the captain, 25 Nov 2026: "show with
  // animation, not text"); at 0:00 the clock itself turns red, says GET OUT
  // and counts the fifteen seconds down.
  enraged: {
    speaker: 'prof-oak',
    name: 'Professor Oak',
    lines: ['OUT BY 0:00!'],
  },
  // Said by Oak as his board is walked up to, the first time it would pin up
  // a survey job (`base/labBoard.ts`, `oakExplainsStakes`), and the job is on
  // the board he shows straight after. Until then no survey job is dealt (`objectives/standingBoard.ts`):
  // the captain was offered "read all 3 survey stakes" from his second raid
  // and was only told what one was on his fifth (25 Nov 2026). The Gym Guide
  // said it after any raid until he stopped reading the board out (2 Dec 2026).
  stakes: {
    speaker: 'prof-oak',
    name: 'Professor Oak',
    says: 'OAK',
    lines: [
      'My SIGNPOSTS! I put them up all over the vale.',
      "Touch each one, then come home. That's THREE POSTS!",
    ],
  },
  // Said by Oak as he leaves the walk round with BROCK'S CRATE home, once
  // (`base/oakEscort.ts`, `oakGoodbye`): that his board has work on it too. It
  // was his signposts explained on the spot and where the job was pinned, three
  // boxes in the breath after the next mission was given, and a tester asked
  // "Is that instead of the tools, or as well?" and the next "Fishing box, or
  // signposts, or the lab?" (22 Dec 2026). "Whenever you like" is the answer,
  // and what a signpost is waits for his board, where the job is there to see.
  oaksBoard: {
    speaker: 'prof-oak',
    name: 'Professor Oak',
    says: 'OAK',
    lines: ["There's a job on my board too, whenever you like."],
  },
  // Said by Oak on the hall's mat to a player who walked in without him, the
  // harbour awake and no gym beaten: he leads them up to the telescope, and it
  // shows them the first gym (`base/firstGym.ts`). Heard as the glass opens,
  // not as he says it. Walked there by him, he said it in the yard
  // (`OAK_TO_THE_TELESCOPE`).
  firstGym: {
    speaker: 'prof-oak',
    name: 'Professor Oak',
    says: 'OAK',
    lines: ['There you are! Up to the telescope!'],
  },
  // Said in THE RAID ARENA's hall, once, as the pit finishes playing back the
  // first raid a save comes home from: BLUE reads the walk like homework. The
  // places are the raid's own (`base/replayReading.ts`), so the line is built
  // there and only the verdict is kept here.
  replay: {
    speaker: 'blue',
    name: 'BLUE',
    lines: ['Predictable.'],
  },
  // Said by Oak as the first chapter ends, his parcel home and THE BOSS seen
  // (`base/firstChapter.ts`): the harbour is theirs now, and the two ways on
  // from here (the captain's homecoming, 10 Dec 2026: "Oak says, You're now
  // free to explore ... it should also be clear that you can just free play and
  // raid if you want to, or do missions to unlock more of the harbour"). Said
  // out of THE BOLTHOLE, a mission sooner, it sent Olly into the pit past the
  // very person with the next one to ask (22 Dec 2026). One box
  // (`base/oakEscort.ts`, `oakGoodbye`). The words are the captain's to
  // set; these are his, cut to a box, and with what a raid is in place of the
  // word: nobody had said it (a player who does not play games, 22 Dec 2026).
  freeToExplore: {
    speaker: 'prof-oak',
    name: 'Professor Oak',
    says: 'OAK',
    lines: ["You're free to explore now! Jump in any time. Missions open up more of the harbour."],
  },
};

/** The news a quarter's held-back landings are told with, by the quarter's id (`world/valeQuarters.ts`). */
const HELD_LANDING_NEWS: Readonly<Record<string, FirstWordsId>> = { 'the-coast': 'coast', 'the-marsh': 'marsh' };

/** Whether this save raided the maps since put away (`world/mapRoster.ts`) and has not yet been told. */
export function mapsMovedNews(progress: {
  readonly firstWordsHeard?: readonly string[];
  readonly raidRecord?: Readonly<Record<string, { readonly deployed: number }>>;
}): boolean {
  return (
    !hasHeard(progress.firstWordsHeard, 'moved') &&
    Object.entries(progress.raidRecord ?? {}).some(([mapId, record]) => isMapRetired(mapId) && record.deployed > 0)
  );
}

/**
 * The news this save is owed about a landing its badges do not open - walked to
 * before the gym held the quarter - one quarter at a time:
 * the words for the first quarter it has a landing held back in and has not yet
 * been told about, or nothing.
 */
export function heldLandingNews(progress: {
  readonly firstWordsHeard?: readonly string[];
  readonly reachedInsertions: readonly string[];
  readonly unlockedInsertions?: readonly string[];
  readonly defeatedBosses: readonly string[];
  readonly openedGates?: readonly string[];
}): FirstWordsId | undefined {
  return landingsHeldBack(progress)
    .map((landing) => HELD_LANDING_NEWS[quarterOfLanding(landing)?.id ?? ''])
    .find((id) => id !== undefined && !hasHeard(progress.firstWordsHeard, id));
}

/** The lines as said to this player: the greeting by name, else without one. */
/** Lines said in the speaker's name, where the words are (`FirstWords.says`): `OAK: "..."`. */
export function namedLines(words: FirstWords, lines: readonly string[]): readonly string[] {
  return words.says === undefined ? lines : lines.map((line) => `${words.says}: "${line}"`);
}

export function spokenLines(words: FirstWords, playerName: string | null): readonly string[] {
  const named = (lines: readonly string[]): readonly string[] => namedLines(words, lines);
  if (words.greeting === undefined) {
    return named(words.lines);
  }
  const [first = '', ...rest] = words.lines;
  const ah = playerName ? `Ah, ${playerName}, ${words.greeting}` : `Ah, ${words.greeting}`;
  return named([`${ah} ${first}`.trim(), ...rest]);
}

/** Whether a save has already heard these words. */
export function hasHeard(heard: readonly string[] | undefined, id: FirstWordsId): boolean {
  return (heard ?? []).includes(id);
}

export function isFirstWordsId(value: unknown): value is FirstWordsId {
  return typeof value === 'string' && (FIRST_WORDS_IDS as readonly string[]).includes(value);
}
