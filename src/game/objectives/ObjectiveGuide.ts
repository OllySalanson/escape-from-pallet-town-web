import { contractStopsDone, remainingMarkers, type RaidContract } from './contracts';
import { formatStacks, type RunObjective } from './RunObjectives';
import type { ActiveRunSession } from '../run/RunSession';
import type { GridPosition } from '../movement/gridMovement';
import { compassBearing, compassWord } from '../world/bearing';
import { type WorldMapId, worldMapName } from '../worldMap';
import { poisForMap, type WorldPoi } from '../world/pois';
import { fileMap } from '../world/playerMaps';
import { isLandmarkWorked } from '../world/workedLandmarks';
import { errandForItem, errandIt, errandThingSaid, errandWhereSaid, thingHandedOver } from '../hub/errands';
import { isDugExit, itemThatOpens } from '../world/extractionPoints';
import { ITEMS } from '../items/items';
import { createRunTrainerEncounters } from '../world/trainers';
import { districtAt, districtsForMap } from '../world/districts';
import { OMEN_ROOSTS, omenLine } from '../world/omens';
import { CHEST_ITEM_ID, COAST_SHUT_LINE, MARLOW, TREASURE_GOAL, TREASURE_PLACE, TREASURE_SECRET_ID } from '../treasure/treasureMap';
import { compassPoint } from '../world/raidCompass';
import { ITEM_ICONS, WORLD_ICONS, itemIconName } from '../ui/icons';
import type { CastCharacterDesignId } from '../world/characterDesigns';

export interface ObjectiveGuideContext {
  readonly currentMapId: WorldMapId;
  readonly currentPosition: GridPosition;
  /**
   * Where to head for a tile from here, when the map's places are joined by
   * doors and a straight line would point at the wall of a room
   * (`areaRoutes.ts`). Absent is straight at it.
   */
  readonly towards?: (target: GridPosition) => GridPosition;
  readonly activatedPoiIds: ReadonlySet<string>;
  /** The favours asked and not yet done (`hub/errands.ts` `favoursInHand`); absent reads as every laid errand in hand. */
  readonly favoursInHand?: readonly string[];
  /**
   * How many of an item the raid's pack holds now. A thing picked up can be
   * put down again for good, so what was found is not what is carried.
   */
  readonly carried?: (itemId: string) => number;
  /**
   * The open exit the fewest walking steps from here (`../world/nearestExit`),
   * named by the guide in place of the first in the map's list. Absent when
   * the scene did not measure one, or none is open and in reach.
   */
  readonly nearestOpenExit?: { readonly label: string; readonly position: GridPosition };
  /**
   * Walking steps from here to a tile, or undefined when it cannot be reached
   * now (`../world/nearestExit`'s `walkingStepsFrom`). Absent is a straight
   * line: the scene did not measure.
   */
  readonly stepsTo?: (target: GridPosition) => number | undefined;
  /** The trainers beaten this raid. A toll stands up again next raid, but not in this one. */
  readonly defeatedTrainerIds?: ReadonlySet<string>;
  /**
   * Which of a job's stops to name next: the one the compass is after
   * (`WorldScene.contractTarget`, the nearest by the walk). Absent is the job's
   * own order. Oak named the first stop in the list while the arrow led to the
   * nearest, and a new player was sent two ways at once on their first job
   * (AI playtest, 20 Nov 2026).
   */
  readonly nextStop?: <Stop extends { readonly position: GridPosition }>(stops: readonly Stop[]) => Stop | undefined;
  /**
   * The next gym this save has still to beat (`../world/valeQuarters`'s
   * `nextGym`) and a tile inside it, for the line that says which way it is.
   * Absent when every gym is beaten, when this map has no room of that name,
   * or when the player is already inside it.
   */
  readonly nextGym?: NextGymHere;
  /**
   * GIOVANNI, the one hard hunter, while he keeps a patch of this map and is
   * not beaten (`hunters.ts`): where he stands. Oak warns of him by name and
   * bearing, because he is the one hunter a player should go round.
   */
  readonly hardHunter?: { readonly name: string; readonly position: GridPosition; readonly design?: CastCharacterDesignId };
  /**
   * The raid's stake while the compass points to it (`WorldScene.raidWay`),
   * in its caption's words ('₽75'). Absent when the compass is after a job, a
   * gym or a way out, or the stake is taken.
   */
  readonly stake?: StakeHere;
  /**
   * Whether the compass points to the next gym (`WorldScene.raidWay`): a raid
   * with no job is out for it, and the radio then leads with it rather than
   * ending on it.
   */
  readonly gymLeads?: boolean;
  /**
   * What the radio says of the hunter (`scenes/raidHud.ts` `hunterRadioLines`):
   * where it is and, with the radio mast, its team and the next. Said straight
   * after the way and the way out, after GIOVANNI's warning when he is out.
   * Absent or empty on a raid with no hunter left in it.
   */
  readonly hunter?: readonly string[];
  /**
   * Who the hunter in those lines is, for the field notes' picture of them,
   * and where they stand when the raid knows (absent before one has landed).
   */
  readonly hunterWho?: { readonly name: string; readonly design: CastCharacterDesignId; readonly position?: GridPosition };
  /**
   * Whether the base has the radio mast. Without it the full list says once
   * what it would have heard: the mast is what makes the hunter's team known.
   */
  readonly mast?: boolean;
}

/** The stake as the guide names it, and where it lies. */
export interface StakeHere {
  readonly words: string;
  readonly position: GridPosition;
}

/** The next gym as the guide names it, and somewhere inside it to head for. */
export interface NextGymHere {
  /** Its building's name, as the wall map gives it: 'Cerulean Gym'. */
  readonly building: string;
  /** The district it stands in, in the map's capitals: 'GULL STRAND'. */
  readonly standsIn: string;
  readonly leader: string;
  /** How the leader is drawn, for the field notes' picture of them. */
  readonly design?: CastCharacterDesignId;
  readonly inside: GridPosition;
  /**
   * The level the leader's team leads at, and the highest of the player's
   * standing team, in the rim's words for a hunter ('lead Lv 12 to your Lv
   * 6'). Absent, the line says neither.
   */
  readonly levels?: { readonly leads: number; readonly yours?: number };
}

export interface ObjectiveGuideObjective {
  readonly description: string;
  readonly progress: string;
  readonly complete: boolean;
  readonly reward: string;
}

/**
 * One thing out here as the field notes draw it: a picture of it, its name,
 * the compass's needle towards it and how many steps, and what Oak says of it
 * when the cursor is on it. Ten numbered sentences was what the notes were,
 * and a new player read them as a wall (fresh-player playtest, 2 Dec 2026).
 */
export interface FieldNote {
  /** An icon file (`ui/icons.ts`) to draw it with. */
  readonly icon?: string;
  /** Somebody to draw, rather than an icon: a hunter, a leader. */
  readonly figure?: CastCharacterDesignId;
  /** What it is called, in the capitals every place and thing in a raid is named in. */
  readonly name: string;
  /**
   * Which way it is, on the raid compass's sixteen points (`compassPoint`,
   * null when it is right here), and how many walking steps, when measured.
   * Absent for a thing with no place: something carried, the hunter before
   * one has landed.
   */
  readonly way?: { readonly point: number | null; readonly steps?: number };
  /** A way out, drawn in the compass's green rather than its gold. */
  readonly out?: boolean;
  /** Oak's words about it, in the order the list used to say them. */
  readonly says: readonly string[];
}

export interface ObjectiveGuideModel {
  readonly isFirstContract: boolean;
  readonly contractLabel: string;
  readonly objectives: readonly ObjectiveGuideObjective[];
  /**
   * Everything Oak can say, as sentences in order: what the notes say between
   * them, and where the radio's lines are taken from.
   */
  readonly hints: readonly string[];
  /**
   * The field notes: one card a thing, what the compass is after first, then
   * the way out, the hunters, and whatever else is out here.
   */
  readonly notes: readonly FieldNote[];
  /**
   * What Professor Oak says on the radio: where to go next, and how to get out,
   * then which way a favour still lying out here is, and which way the next gym
   * is while there is one to beat. The things a
   * raid asks of the key, in the box; `hints` is everything, for the full list.
   */
  readonly radio: readonly string[];
}

/**
 * Builds the field guide from the live raid session so its text cannot drift
 * from objective progress, the chosen insertion, or this run's exits.
 *
 * A contract carries its own briefing, so the guide reads the contract rather
 * than holding a script per contract: a new contract writes its own lines in
 * `contracts.ts` and appears here without touching this file.
 */
export function buildObjectiveGuide(
  session: ActiveRunSession,
  context: ObjectiveGuideContext,
): ObjectiveGuideModel {
  const snapshot = session.manager.snapshot();
  const contract = session.plan?.contract;
  const objectives = session.objectives.map((objective) => objectiveModel(objective, contract, snapshot));
  const isFirstContract = contract?.id === 'recover-lost-field-kit';
  const currentExit = session.plan?.extractionPoints.find((point) => point.mapId === context.currentMapId);
  const safeExit = session.plan?.extractionPoints.find(
    (point) => point.mapId === session.plan?.insertion.mapId,
  );
  const routeNotes = contract
    ? contractNotes(contract, session, context, snapshot.contractSteps, safeExit, currentExit)
    : laterRunNotes(session, context, currentExit);
  // Said in the order the list always said it: on a raid with no job the
  // cards group the lines by what they are about instead.
  const route = contract ? routeNotes.flatMap((note) => note.says) : laterRunHints(session, context, currentExit?.label);
  const treasure = treasureHints(session, context, snapshot.foundItems);
  const gym = nextGymHint(context);
  const errands = errandHints(session, context, snapshot.foundItems);
  const hardHunter = hardHunterHint(context);
  // A raid with no job and no chart is out for its stake, and the compass
  // says so: the radio said the nearest landmark instead, so a newcomer's first
  // raid had the arrow pointing east at ₽75 and Oak sending them west to a pump
  // (persona playtest, 23 Nov 2026).
  const stake = contract || treasure ? undefined : stakeHint(context);
  // The compass after the gym is the radio's first line, said once.
  const gymFirst = gym !== undefined && context.gymLeads === true && !contract && !treasure;
  const [first, last] = radioLines(contract !== undefined, route, session, context, treasure?.radio ?? (gymFirst ? gym : stake));
  const hunter = context.hunter ?? [];
  const noMast = hunter.length > 0 && context.mast === false ? [NO_MAST_LINE] : [];
  const barred = barredExitNotes(session, context);
  const locked = lockedCacheNotes(session, context);
  const shimmer = shimmerNotes(session, context);
  const omen = omenNotes(session, context);
  const shiny = shinyNotes(snapshot.caughtPokemon);
  const gymNote = gym && context.nextGym ? nextGymNote(context.nextGym, gym, context) : undefined;
  const stakeNote = stake && context.stake ? stakeFieldNote(context.stake, stake, context) : undefined;
  const hunterNote: FieldNote | undefined =
    hunter.length > 0
      ? {
          ...(context.hunterWho ? { figure: context.hunterWho.design } : { icon: WORLD_ICONS.radioMast }),
          name: context.hunterWho?.name ?? 'HUNTER',
          ...(context.hunterWho?.position ? { way: wayTo(context, context.hunterWho.position) } : {}),
          says: [...hunter, ...noMast],
        }
      : undefined;
  const hardHunterNote: FieldNote | undefined =
    hardHunter && context.hardHunter
      ? {
          ...(context.hardHunter.design ? { figure: context.hardHunter.design } : {}),
          name: context.hardHunter.name,
          way: wayTo(context, context.hardHunter.position),
          says: [hardHunter],
        }
      : undefined;
  // What the compass is after comes first, as it does on the radio: a whole
  // chart's X, else the job, else the gym or the stake a raid with no job is
  // out for. Then the way out, and then who is after the player.
  const leading = treasure ? [treasure.note] : gymFirst && gymNote ? [gymNote] : stakeNote ? [stakeNote] : [];
  const notes: FieldNote[] = [
    ...leading,
    ...routeNotes,
    ...(hardHunterNote ? [hardHunterNote] : []),
    ...(hunterNote ? [hunterNote] : []),
    ...barred,
    ...locked,
    ...errands.map((errand) => errand.note),
    ...shimmer,
    ...omen,
    ...shiny,
    ...(gymNote && !gymFirst ? [gymNote] : []),
  ];

  return {
    isFirstContract,
    // Never the screen's own name: the guide's eyebrow already says that, and
    // a heading that repeats the line above it is a rank of nothing.
    contractLabel: contract ? contractLabel(contract, isFirstContract) : 'No job on this raid',
    objectives,
    radio: [
      first,
      last,
      // The one hunter worth going round, said straight after the way.
      ...(hardHunter ? [hardHunter] : []),
      // The hunter, where the hunter chip under the clock used to say it
      // (the captain, 28 Nov 2026): straight after the way and the way out.
      ...hunter,
      // A favour still lying out here, by its bearing: 'somewhere in MILLBROOK'
      // and a way that only follows the job lost nineteen favours in the
      // 22 Nov AI playtest, and the radio is where players asked.
      ...errands.filter((errand) => !errand.found).map((errand) => errand.line),
      ...(gym && !gymFirst ? [gym] : []),
    ],
    hints: [
      // First, because a raid that set out with the whole chart set out for this.
      ...(treasure ? [treasure.hint] : []),
      ...(gymFirst ? [gym] : stake ? [stake] : []),
      ...(hardHunter ? [hardHunter] : []),
      ...hunter,
      ...noMast,
      ...route,
      ...[...barred, ...locked].flatMap((note) => note.says),
      ...errands.map((errand) => errand.line),
      ...[...shimmer, ...omen, ...shiny].flatMap((note) => note.says),
      ...(gym && !gymFirst ? [gym] : []),
    ],
    notes,
  };
}

/** Which way a tile is from here, as the compass would point, and how far on foot. */
function wayTo(context: ObjectiveGuideContext, target: GridPosition): NonNullable<FieldNote['way']> {
  const steps = context.stepsTo?.(target);
  return {
    point: compassPoint(context.currentPosition, context.towards?.(target) ?? target),
    ...(steps === undefined || steps === 0 ? {} : { steps }),
  };
}

/** The next gym as a card: its leader, its building, and which way. */
function nextGymNote(gym: NextGymHere, line: string, context: ObjectiveGuideContext): FieldNote {
  return {
    ...(gym.design ? { figure: gym.design } : { icon: WORLD_ICONS.signPost }),
    name: gym.building.toUpperCase(),
    way: wayTo(context, gym.inside),
    says: [line],
  };
}

/** The raid's stake as a card: money is drawn as money. */
function stakeFieldNote(stake: StakeHere, line: string, context: ObjectiveGuideContext): FieldNote {
  return {
    icon: stake.words.startsWith('₽') ? itemIconName('money') : WORLD_ICONS.supplyCache,
    name: stake.words.toUpperCase(),
    way: wayTo(context, stake.position),
    says: [line],
  };
}

/**
 * Which way the next gym is, from here. The wall map in Oak's Lab named the
 * gym and its district, and nothing in the raid did: the 22 Nov AI playtest's
 * newcomers walked GULL STRAND for raid after raid reading every sign, pressed
 * O and heard only the job, and seven of them quit there. So the radio says it,
 * by the same bearing every other line uses, and says what to look for.
 */
function nextGymHint(context: ObjectiveGuideContext): string | undefined {
  const gym = context.nextGym;
  if (!gym) {
    return undefined;
  }
  const where = `${directionTo(context.currentPosition, context.towards?.(gym.inside) ?? gym.inside)}${stepsAway(context.stepsTo?.(gym.inside))}`;
  // The leader's level, said before the door: a newcomer
  // was sent at MISTY on a first raid at Lv 6, against a team leading at Lv 12,
  // with nothing said until the CHALLENGE (persona playtest and an AI veteran,
  // 23 Nov 2026).
  const levels = gym.levels
    ? `, leading at Lv ${gym.levels.leads}${gym.levels.yours === undefined ? '' : ` to your Lv ${gym.levels.yours}`}`
    : '';
  return `The next gym is ${gym.building.toUpperCase()}, ${where}, on ${gym.standsIn}: the big building with GYM on its front. ${gym.leader.toUpperCase()} is inside${levels}.`;
}

/**
 * Oak's warning of GIOVANNI (`hunters.ts`): which way he is and how far, and
 * what to do about it. The one hard hunter is a choice to make before he is
 * close, so the radio says it every time it is asked while he is out here.
 */
function hardHunterHint(context: ObjectiveGuideContext): string | undefined {
  const hard = context.hardHunter;
  if (!hard) {
    return undefined;
  }
  const where = `${directionTo(context.currentPosition, context.towards?.(hard.position) ?? hard.position)}${stepsAway(context.stepsTo?.(hard.position))}`;
  return `Careful: ${hard.name} of TEAM ROCKET is out, ${where}. His POKéMON stand above yours. Go round him, and run if he catches you.`;
}

/**
 * What the full list says once on a raid with a hunter and no radio mast: the
 * mast is the build that makes the hunter's team known (`hub/workshop.ts`), and
 * the radio is where it would be heard.
 */
export const NO_MAST_LINE = "I can't hear what the hunter is carrying from here. Build Brock's radio mast at base and I'll tell you their team, and when the next one lands.";

/** Where the stake the compass is after lies, and what taking it brings. */
function stakeHint(context: ObjectiveGuideContext): string | undefined {
  const stake = context.stake;
  if (!stake) {
    return undefined;
  }
  const where = `${directionTo(context.currentPosition, context.towards?.(stake.position) ?? stake.position)}${stepsAway(context.stepsTo?.(stake.position))}`;
  return `This raid's prize is ${stake.words}, ${where}: the compass points to it. Taking it brings a hunter, so grab it and head for a way out.`;
}

/**
 * Two lines over the radio, from the route the guide already works out: the
 * first thing it says and the last, which on every kind of raid is what to do
 * next and how to bank it. With no contract the first is the nearest landmark,
 * without the sentence about what it is: that is the full list's. On a raid
 * that set out with the whole chart, the first is where the X is.
 */
function radioLines(
  hasContract: boolean,
  route: readonly string[],
  session: ActiveRunSession,
  context: ObjectiveGuideContext,
  /**
   * What the raid is for, when it is not the route's: the treasure's X while its
   * chest is still under it (a whole chart outranks a board job), or on a raid
   * with no job whatever the compass is after - the next gym or the stake.
   */
  first?: string,
): readonly [string, string] {
  const landmark = hasContract || first ? undefined : nearestLandmarkToWork(session, context);
  const next = first ?? (landmark ? landmarkWhere(landmark, context) : route[0]);
  return [`Oak here! ${next}`, route[route.length - 1]];
}

/**
 * THE TREASURE MAP's goal (`../treasure/treasureMap.ts`), on a raid that set
 * out with the whole chart on MARLOW's board: where the X is and which way,
 * until the chest is dug up, and then that it is only MARLOW's to open if it is
 * carried out. Nothing once the chest has been home: the spot holds a berry.
 */
function treasureHints(
  session: ActiveRunSession,
  context: ObjectiveGuideContext,
  foundItems: readonly { readonly itemId: string }[],
): { readonly hint: string; readonly radio?: string; readonly note: FieldNote } | undefined {
  const found = treasureLines(session, context, foundItems);
  if (!found) {
    return undefined;
  }
  return {
    ...found,
    note: {
      icon: itemIconName(CHEST_ITEM_ID),
      name: TREASURE_GOAL.prize.toUpperCase(),
      ...(found.at ? { way: wayTo(context, found.at) } : {}),
      says: [found.hint],
    },
  };
}

function treasureLines(
  session: ActiveRunSession,
  context: ObjectiveGuideContext,
  found: readonly { readonly itemId: string }[],
): { readonly hint: string; readonly radio?: string; readonly at?: GridPosition } | undefined {
  const open = session.plan?.secrets?.find((secret) => secret.id === TREASURE_SECRET_ID);
  if (!open || open.reward?.kind !== 'item' || open.reward.itemId !== CHEST_ITEM_ID) {
    return undefined;
  }
  if (found.some((stack) => stack.itemId === CHEST_ITEM_ID)) {
    return {
      hint:
        (context.carried?.(CHEST_ITEM_ID) ?? 1) > 0
          ? `You are carrying the ${TREASURE_GOAL.prize}. Walk out with it and ${MARLOW.name} opens it; wipe and it is lost with the pack.`
          : `You put the ${TREASURE_GOAL.prize} down. It will be under the X again next raid.`,
    };
  }
  const spot = (session.plan?.loot[context.currentMapId] ?? []).find((piece) => piece.secret === TREASURE_SECRET_ID);
  if (!spot) {
    // A raid lays the chest only where it can be walked to: not laid, the cove is still MISTY's.
    return {
      hint: `${TREASURE_GOAL.title}: the ${TREASURE_GOAL.prize} is in ${TREASURE_PLACE}, ${TREASURE_GOAL.spot}. ${COAST_SHUT_LINE}`,
      radio: `${TREASURE_GOAL.title}, in ${TREASURE_PLACE}. ${COAST_SHUT_LINE}`,
    };
  }
  const where = directionTo(context.currentPosition, context.towards?.(spot.position) ?? spot.position);
  const steps = context.stepsTo?.(spot.position);
  const away = stepsAway(steps);
  // A spot nobody can walk to from here is behind MISTY: say so rather than point at a wall.
  const shut = context.stepsTo !== undefined && steps === undefined;
  return {
    ...(shut ? {} : { at: spot.position }),
    hint: `${TREASURE_GOAL.title}: dig up the ${TREASURE_GOAL.prize} in ${TREASURE_PLACE}, ${where}${away}, ${TREASURE_GOAL.spot}.${shut ? ` ${COAST_SHUT_LINE}` : ''}`,
    radio: shut
      ? `${TREASURE_GOAL.title}, in ${TREASURE_PLACE}. ${COAST_SHUT_LINE}`
      : `${TREASURE_GOAL.title}: ${TREASURE_PLACE}, ${where}${away}.`,
  };
}

/**
 * Somebody's errand lying on this map this raid (`../hub/errands`): where, and
 * which way - it is drawn with a light on it, so this says nothing the map will
 * not - and once it is in the pack, that it is only theirs if you walk out.
 */
function errandHints(
  session: ActiveRunSession,
  context: ObjectiveGuideContext,
  found: readonly { readonly itemId: string }[],
): { readonly line: string; readonly found: boolean; readonly note: FieldNote }[] {
  return (session.plan?.loot[context.currentMapId] ?? []).flatMap((piece) =>
    errandLines(piece, context, found).map((said) => ({
      ...said,
      note: {
        icon: itemIconName(piece.itemId),
        name: (ITEMS[piece.itemId]?.displayName ?? piece.itemId).toUpperCase(),
        // Found, it is in the pack: nothing to point at.
        ...(said.found ? {} : { way: wayTo(context, piece.position) }),
        says: [said.line],
      },
    })),
  );
}

function errandLines(
  piece: { readonly itemId: string; readonly position: GridPosition },
  context: ObjectiveGuideContext,
  found: readonly { readonly itemId: string }[],
): { readonly line: string; readonly found: boolean }[] {
  const errand = errandForItem(piece.itemId);
  if (!errand) {
    return [];
  }
  const said = errandThingSaid(errand);
  const it = errandIt(errand);
  // A favour already done is nobody's errand: what lies out here is laid
  // again for what it is (Old Amber, for Oak's machine), and called Bill's
  // errand after he had his it read as a job never handed in (AI playtest,
  // 22 Nov 2026).
  const done = context.favoursInHand !== undefined && !context.favoursInHand.includes(errand.id);
  if (done) {
    if (found.some((stack) => stack.itemId === piece.itemId)) {
      return [];
    }
    const heading = context.towards?.(piece.position) ?? piece.position;
    return [
      {
        found: false,
        line: `${capitalised(thingHandedOver(errand))} ${it === 'them' ? 'are' : 'is'} ${errandWhereSaid(errand)}, ${directionTo(context.currentPosition, heading)}${stepsAway(context.stepsTo?.(piece.position))}.`,
      },
    ];
  }
  if (found.some((stack) => stack.itemId === piece.itemId)) {
    // Found is not carried: the pack can put it down for good to make room,
    // and then it is not out here this raid any more.
    return [
      {
        found: true,
        line:
          (context.carried?.(piece.itemId) ?? 1) > 0
            ? `You've got ${said}! Get ${it} home.`
            : `You put ${said} down. ${capitalised(it)}'ll be back here next raid.`,
      },
    ];
  }
  const heading = context.towards?.(piece.position) ?? piece.position;
  // Whose and where, as Oak says it at home (`oakRemindsOf`), and which way:
  // what it takes of the pack is the favours list's to show (the captain,
  // 1 Dec 2026: "two squares of your pack ... not very human").
  return [
    {
      found: false,
      line: `${capitalised(said)} ${it === 'them' ? 'are' : 'is'} ${errandWhereSaid(errand)}, ${directionTo(context.currentPosition, heading)}${stepsAway(context.stepsTo?.(piece.position))}.`,
    },
  ];
}

/**
 * A barred exit on this map that what is in the pack can open - a locked gate
 * and its own key, or rubble and a Pickaxe - and which way it is. The nearest
 * open exit never counts one (`isBarredExit`), so without this a player who
 * carried a key in at the risk of losing it was never told where its gate is.
 * Said only while it is still barred: opened, it is an ordinary way out.
 */
function barredExitNotes(session: ActiveRunSession, context: ObjectiveGuideContext): FieldNote[] {
  const opened = session.exitsOpened ?? [];
  return (session.plan?.extractionPoints ?? []).flatMap((point) => {
    const opener = itemThatOpens(point);
    if (
      point.mapId !== context.currentMapId ||
      !opener ||
      opened.includes(point.label) ||
      (context.carried?.(opener) ?? 0) === 0
    ) {
      return [];
    }
    const where = directionTo(context.currentPosition, context.towards?.(point.position) ?? point.position);
    const dug = isDugExit(point);
    return [
      {
        icon: dug ? WORLD_ICONS.rubble : WORLD_ICONS.lockedGate,
        name: point.label,
        way: wayTo(context, point.position),
        out: true,
        says: [
          dug
            ? `Your ${ITEMS[opener].displayName} can dig out ${point.label}, ${where}, as a way out for this raid.`
            : `You carry the ${ITEMS[opener].displayName}: it opens ${point.label}, ${where}, as a way out for this raid.`,
        ],
      },
    ];
  });
}

/**
 * The nearest locked cache still to open, for a pack with a Lockpick in it -
 * the one thing that opens it. Never named as the landmark to work otherwise
 * (`nearestLandmarkToWork`), because a pack with no pick is only refused at it.
 */
function lockedCacheNotes(session: ActiveRunSession, context: ObjectiveGuideContext): FieldNote[] {
  if ((context.carried?.('lockpick') ?? 0) === 0) {
    return [];
  }
  const cache = nearestLandmarkToWork(session, context, (poi) => poi.locked === true, true);
  if (!cache) {
    return [];
  }
  const where = directionTo(context.currentPosition, context.towards?.(cache.position) ?? cache.position);
  return [
    {
      icon: WORLD_ICONS.lockedCrate,
      name: cache.label,
      way: wayTo(context, cache.position),
      says: [`You carry a Lockpick: ${cache.label}, ${where}, is locked and pays more than the open caches round it.`],
    },
  ];
}

/**
 * This raid's shimmering grass (`../world/shimmer`), for as long as nothing has
 * been through it: the place and the way, and that what moves in it is rare.
 * Never what it is - the glitter says go and look, and so does this.
 */
function shimmerNotes(session: ActiveRunSession, context: ObjectiveGuideContext): FieldNote[] {
  const shimmer = session.plan?.shimmer;
  if (!shimmer || session.shimmerMet || session.plan?.insertion.mapId !== context.currentMapId) {
    return [];
  }
  const place = districtAt(context.currentMapId, shimmer.position)?.name;
  const heading = context.towards?.(shimmer.position) ?? shimmer.position;
  return [
    {
      icon: ITEM_ICONS['glitter-mat'],
      name: place ?? 'TALL GRASS',
      way: wayTo(context, shimmer.position),
      says: [`Something rare is moving in the tall grass${place ? ` in ${place}` : ''}, ${directionTo(context.currentPosition, heading)}. Look for the glitter.`],
    },
  ];
}

/**
 * This raid's omen (`../world/omens`), once its shadow has crossed: which way
 * the bird went, what it was, and where they say it roosts. Nothing before -
 * an omen foretold is no omen.
 */
function omenNotes(session: ActiveRunSession, context: ObjectiveGuideContext): FieldNote[] {
  const omen = session.plan?.omen;
  if (!omen || !session.omenSeen || session.plan?.insertion.mapId !== context.currentMapId) {
    return [];
  }
  const roost = omenRoost(context.currentMapId, omen.speciesId);
  const bearing = roost ? compassBearing(context.currentPosition, roost) : undefined;
  return [
    {
      name: omen.speciesId.toUpperCase(),
      ...(roost ? { way: { point: compassPoint(context.currentPosition, roost) } } : {}),
      says: [omenLine(omen, bearing ? compassWord(bearing) : undefined)],
    },
  ];
}

/** The middle of the district a bird roosts in, on this map. */
export function omenRoost(mapId: WorldMapId, speciesId: keyof typeof OMEN_ROOSTS): GridPosition | undefined {
  const area = districtsForMap(mapId).find((district) => district.name === OMEN_ROOSTS[speciesId].district)?.areas[0];
  return area ? { x: area.x + Math.floor(area.width / 2), y: area.y + Math.floor(area.height / 2) } : undefined;
}

/**
 * A shiny caught this raid, named in the field notes for as long as it is
 * being carried: it is the rarest thing a raid can hold, and like every catch
 * it is only the player's once they walk out with it.
 */
function shinyNotes(caught: readonly { readonly shiny: boolean; readonly base: { readonly name: string } }[]): FieldNote[] {
  return caught
    .filter((pokemon) => pokemon.shiny)
    .map((pokemon) => ({
      name: `SHINY ${pokemon.base.name.toUpperCase()}`,
      says: [`You are carrying a shiny ${pokemon.base.name}. It is only yours once you extract.`],
    }));
}

function contractLabel(contract: RaidContract, isFirstContract: boolean): string {
  return isFirstContract ? 'Recovery job' : `${contract.name} job`;
}

function objectiveModel(
  objective: RunObjective,
  contract: RaidContract | undefined,
  snapshot: Parameters<RunObjective['progress']>[0],
): ObjectiveGuideObjective {
  const progress = objective.progress(snapshot);
  return {
    description: objective.description,
    progress: `${progress.current}/${progress.target}`,
    complete: progress.complete,
    // A contract pays once, permanently, so the guide prints the contract's own
    // promise rather than a per-raid item list that would always be empty.
    reward:
      contract && contract.id === objective.id
        ? contract.reward.summary
        : formatStacks(objective.reward.items),
  };
}

/**
 * What to do next, in the contract's own words, followed by how to bank it.
 *
 * The order is deliberate: where you are, what the contract asks, then the exit.
 * A contract that only banks through one exit says so before the guide names
 * any other gate, because that is the fact a player leaves the wrong way for.
 */
function contractNotes(
  contract: RaidContract,
  session: ActiveRunSession,
  context: ObjectiveGuideContext,
  contractSteps: readonly string[],
  safeExit: ExitHere | undefined,
  currentExit: ExitHere | undefined,
): readonly FieldNote[] {
  const outstanding = remainingMarkers(contract, contractSteps);
  const ready = outstanding.length === 0;
  const extractionHint = bankingHint(contract, session, context, safeExit?.label, currentExit?.label, ready);
  const exit = bankingExit(contract, session, context, safeExit, currentExit);
  const exitNote: FieldNote = {
    icon: WORLD_ICONS.extractionOpen,
    name: exit?.label ?? 'WAY OUT',
    ...(exit && exit.mapId === context.currentMapId ? { way: wayTo(context, exit.position) } : {}),
    out: true,
    says: [extractionHint],
  };
  const name = contract.name.toUpperCase();

  if (ready) {
    return [{ icon: WORLD_ICONS.fieldKit, name, says: [`${contract.name} is ready. It only banks when you extract.`] }, exitNote];
  }

  const stop = (context.nextStop?.(outstanding) ?? outstanding[0]).position;
  // Unnumbered: the field guide renders these in an ordered list, and hints
  // that numbered themselves as well came out as "1. 1. You are in ...".
  return [
    {
      icon: WORLD_ICONS.fieldKit,
      name,
      ...(context.currentMapId === contract.mapId ? { way: wayTo(context, stop) } : {}),
      says: [
        `You are in ${locationHint(contract, session, context, stop)}.`,
        ...(contract.markers.length > 1
          ? [`${contractStopsDone(contract, contractSteps)} of ${contract.markers.length} stops made.`]
          : []),
        ...contract.briefing,
      ],
    },
    exitNote,
  ];
}

/** An exit on the raid's plan, as far as the notes need it. */
interface ExitHere {
  readonly label: string;
  readonly mapId: WorldMapId;
  readonly position: GridPosition;
}

/**
 * The exit `bankingHint` names, for the card that points at it: the one exit
 * that banks the job when it has one, else the nearest open, else the landing's
 * safe exit, else this map's.
 */
function bankingExit(
  contract: RaidContract,
  session: ActiveRunSession,
  context: ObjectiveGuideContext,
  safeExit: ExitHere | undefined,
  currentExit: ExitHere | undefined,
): ExitHere | undefined {
  if (contract.requiredExitLabel) {
    return session.plan?.extractionPoints.find(
      (point) => point.mapId === context.currentMapId && point.label === contract.requiredExitLabel,
    ) ?? undefined;
  }
  const nearest = context.nearestOpenExit;
  return nearest ? { ...nearest, mapId: context.currentMapId } : (safeExit ?? currentExit);
}

function locationHint(
  contract: RaidContract,
  session: ActiveRunSession,
  context: ObjectiveGuideContext,
  nextStop: GridPosition,
): string {
  if (!session.plan) {
    return worldMapName(context.currentMapId);
  }
  if (context.currentMapId !== contract.mapId) {
    return `${worldMapName(context.currentMapId)}. Travel to ${worldMapName(contract.mapId)}`;
  }

  const heading = context.towards?.(nextStop) ?? nextStop;
  const direction = directionTo(context.currentPosition, heading);
  // Measured from here, by the walk: a job is dealt before the landing is
  // chosen, so the briefing cannot say how far it is from wherever this is.
  const away = stepsAway(context.stepsTo?.(nextStop));
  return `${worldMapName(contract.mapId)}. The next stop is ${direction}${away}`;
}

/** ', 63 steps away' by the walk, or nothing when the scene did not measure one. */
function stepsAway(steps: number | undefined): string {
  return steps === undefined || steps === 0 ? '' : `, ${steps} ${steps === 1 ? 'step' : 'steps'} away`;
}

function directionTo(from: GridPosition, to: GridPosition): string {
  const bearing = compassBearing(from, to);
  return bearing ? `to the ${compassWord(bearing)}` : 'right here';
}

/** The Floodplain's toll on the shore road (`../world/trainers`). */
const MAYA_ID = 'floodplain-checkpoint-maya';

function laterRunNotes(
  session: ActiveRunSession,
  context: ObjectiveGuideContext,
  currentExit: ExitHere | undefined,
): readonly FieldNote[] {
  const lines = laterRunHints(session, context, currentExit?.label);
  const landmark = nearestLandmarkToWork(
    session,
    context,
    context.currentMapId === 'floodplain-relay' ? (poi) => poi.effect === undefined : undefined,
  );
  const exit = context.nearestOpenExit ?? (currentExit && currentExit.mapId === context.currentMapId ? currentExit : undefined);
  const exitLine = lines[lines.length - 1];
  const landmarkLine = landmark ? lines.find((line) => line.startsWith(landmarkWhere(landmark, context))) : undefined;
  // The rest of what the list says here - the Floodplain's toll and its
  // station, or that nothing is left to search - is said under the landmark,
  // or under the way out when there is no landmark.
  const rest = lines.filter((line) => line !== exitLine && line !== landmarkLine);
  const exitNote: FieldNote = {
    icon: WORLD_ICONS.extractionOpen,
    name: exit?.label ?? 'WAY OUT',
    ...(exit ? { way: wayTo(context, exit.position) } : {}),
    out: true,
    says: [exitLine],
  };
  if (!landmark || !landmarkLine) {
    return [{ ...exitNote, says: [...rest, exitLine] }];
  }
  return [
    { icon: WORLD_ICONS.supplyCache, name: landmark.label, way: wayTo(context, landmark.position), says: [...rest, landmarkLine] },
    exitNote,
  ];
}

function laterRunHints(
  session: ActiveRunSession,
  context: ObjectiveGuideContext,
  currentExit: string | undefined,
): readonly string[] {
  const nearest = nearestExitHint(context);
  if (context.currentMapId === 'floodplain-relay') {
    const radioActive = context.activatedPoiIds.has('floodplain-ranger-radio');
    // Banking the first contract finishes the station for good: it refuses to
    // be worked again and the Radio Exit is open from the first second.
    const radioKept = isLandmarkWorked('floodplain-ranger-radio', session.plan?.completedContracts ?? []);
    // The landmark and the exit are the nearest ones, as on every other map:
    // the Floodplain is 128 tiles across and has ten landings, and the first
    // cache in its list and a gate named by hand were a hundred tiles off from
    // most of them. The station keeps a line of its own, because its radio is
    // the one landmark that changes the map's ways out.
    const landmark = nearestLandmarkToWork(session, context, (poi) => poi.effect === undefined);
    // Named as the map names them, in the capitals every other line of the
    // guide prints a place in: typed by hand, the station's line said "Radio
    // Exit" straight above a line saying "RADIO EXIT".
    const station = poisForMap('floodplain-relay').find((poi) => poi.id === 'floodplain-ranger-radio');
    const stationName = station?.label ?? 'RANGER STATION';
    const radioExit = station?.unlockedExtractionLabel ?? 'RADIO EXIT';
    // Maya stands up again every raid, but not in the one that beat her.
    const mayaBeaten = context.defeatedTrainerIds?.has(MAYA_ID) ?? false;
    // Her road is the front door's: from six of the map's ten landings it is
    // behind a shut door, and a first line about a toll nobody can walk to
    // sent a raid dropped at the Quarry or the Light looking for her.
    const maya = createRunTrainerEncounters().find((encounter) => encounter.trainer.id === MAYA_ID);
    const mayaInReach = maya !== undefined && (!context.stepsTo || context.stepsTo(maya.position) !== undefined);
    return [
      ...(mayaBeaten
        ? ['You beat Maya this raid: the shore road is clear past her checkpoint. She will be back on it next raid.']
        : mayaInReach
          ? ['Floodplain Relay: the shore road narrows to one tile where Maya is watching it, and walking that means fighting her. The reeds go round - straight on where the road turns at the hut - and come back to the road below her, but the flooded cut makes them the long way.']
          : []),
      landmark
        ? landmarkHint(landmark, context)
        : 'No marked cache in reach is left to work this raid.',
      radioKept
        ? `The ${stationName} stays switched on: the ${radioExit} is open from the first second of every raid.`
        : radioActive
          ? `The ${radioExit} is active at the ${stationName}.`
          : `The ${stationName} gives a hunter forecast and activates the ${radioExit}.`,
      nearest
        ? `The nearest open exit is ${nearest}. Use it to bank your haul.`
        : 'The SOUTH GATE is always open; the FERRY DOCK opens on its signal.',
    ];
  }
  // Named and explained by the landmark itself. Every map has its own, and more
  // than one on some, so a sentence that wrote a landmark's name or what it does
  // as a literal would be right on one map and misdirecting on the other three.
  // The nearest one still to work, and which way: the vast maps hold a dozen,
  // and the first in authored order was the Green's pump whichever end of the
  // valley the player stood in.
  const landmark = nearestLandmarkToWork(session, context);
  return [
    landmark
      ? landmarkHint(landmark, context)
      : 'Search marked caches and loose supplies, then leave before the raid turns against you.',
    nearest
      ? `The nearest open exit is ${nearest}. Use it to bank your haul.`
      : currentExit
        ? `Use ${currentExit} on this map to bank your haul.`
        : 'Return to a marked extraction gate to bank your haul.',
  ];
}

/**
 * The one exit that banks this contract, which way it is from here, and - while
 * a landmark still seals it - which landmark and which way that is: the ledger
 * in hand and a shut culvert is exactly when a player walks the wrong way.
 */
function requiredExitHint(
  label: string,
  session: ActiveRunSession,
  context: ObjectiveGuideContext,
): string {
  const unpaid = 'Any other gate ends the raid and leaves it unpaid.';
  const exit = session.plan?.extractionPoints.find(
    (point) => point.mapId === context.currentMapId && point.label === label,
  );
  if (!exit) {
    return `Only ${label} banks this job. ${unpaid}`;
  }
  const way = (target: GridPosition): string =>
    directionTo(context.currentPosition, context.towards?.(target) ?? target);
  const seal = exit.requirement;
  const sealedBy =
    seal?.kind === 'poi-activated' && !context.activatedPoiIds.has(seal.poiId)
      ? poisForMap(context.currentMapId).find((poi) => poi.id === seal.poiId)
      : undefined;
  const sealed = sealedBy
    ? ` It stays sealed until ${sealedBy.label} is worked, ${way(sealedBy.position)}.`
    : '';
  return `Only ${label}, ${way(exit.position)}, banks this job.${sealed} ${unpaid}`;
}

/** The nearest open exit and which way it is, as a sentence names it. */
function nearestExitHint(context: ObjectiveGuideContext): string | undefined {
  const exit = context.nearestOpenExit;
  if (!exit) {
    return undefined;
  }
  return `${exit.label}, ${directionTo(context.currentPosition, context.towards?.(exit.position) ?? exit.position)}`;
}

function landmarkWhere(landmark: WorldPoi, context: ObjectiveGuideContext): string {
  return `The nearest landmark still to work is ${landmark.label}, ${directionTo(context.currentPosition, context.towards?.(landmark.position) ?? landmark.position)}.`;
}

function landmarkHint(landmark: WorldPoi, context: ObjectiveGuideContext): string {
  return `${landmarkWhere(landmark, context)} ${landmark.description}`;
}

/**
 * The landmark on this map closest to the player that this raid can still work:
 * not worked this raid, and not finished with for good by a banked contract
 * (`../world/workedLandmarks`), which still stands but hands out nothing.
 * A locked cache is asked for only by name (`locked`): to a pack with no
 * Lockpick it is a crate that refuses, never the next place to go.
 * Closest on foot when the scene measured the walk, so one behind a shut gate
 * or across the river is never named over one down the lane; in a straight
 * line otherwise.
 */
function nearestLandmarkToWork(
  session: ActiveRunSession,
  context: ObjectiveGuideContext,
  kind: (poi: WorldPoi) => boolean = () => true,
  locked = false,
): WorldPoi | undefined {
  const completed = session.plan?.completedContracts ?? [];
  const here = context.currentPosition;
  const distanceTo = (poi: WorldPoi): number | undefined =>
    context.stepsTo
      ? context.stepsTo(poi.position)
      : Math.abs(poi.position.x - here.x) + Math.abs(poi.position.y - here.y);
  let best: { readonly poi: WorldPoi; readonly distance: number } | undefined;
  // A landmark a guard still sits on is a fight first (`world/guards.ts`), and
  // Oak sends nobody into one unasked: its caption says who guards it.
  const met = session.pokemonMet ?? [];
  const guarded = new Set(
    (fileMap(context.currentMapId)?.entities ?? []).flatMap((entity) =>
      entity.guards && !met.includes(entity.id) ? [entity.guards.poiId] : [],
    ),
  );
  for (const poi of poisForMap(context.currentMapId)) {
    if (!kind(poi) || (poi.locked === true) !== locked || context.activatedPoiIds.has(poi.id) || isLandmarkWorked(poi.id, completed) || guarded.has(poi.id)) {
      continue;
    }
    const distance = distanceTo(poi);
    if (distance !== undefined && (!best || distance < best.distance)) {
      best = { poi, distance };
    }
  }
  return best?.poi;
}

/** How this contract gets banked, which is not always "any exit will do". */
function bankingHint(
  contract: RaidContract,
  session: ActiveRunSession,
  context: ObjectiveGuideContext,
  safeExit: string | undefined,
  currentExit: string | undefined,
  /** Every stop made, so getting out now banks it. */
  ready: boolean,
): string {
  if (contract.requiredExitLabel) {
    return requiredExitHint(contract.requiredExitLabel, session, context);
  }
  const nearest = nearestExitHint(context);
  // With stops still to make, an exit is where the job is banked later, never
  // a reason to leave now: "Extract there to bank the contract" with none of
  // three survey stakes read told a player the job was done (veteran
  // playtest, 20 Nov 2026).
  if (!ready) {
    const exit = nearest ?? safeExit ?? currentExit;
    return exit
      ? `Once every stop is made, get out to bank the job: the nearest open exit is ${exit}.`
      : 'Once every stop is made, get out through a marked exit to bank the job.';
  }
  if (nearest) {
    return `The nearest open exit is ${nearest}. Get out there to bank the job and your haul.`;
  }
  if (safeExit) {
    return `Get out by the known safe exit, ${safeExit}, to bank the job and your haul.`;
  }
  if (currentExit) {
    return `Get out by ${currentExit} on this map to bank the job and your haul.`;
  }
  return 'Head for a marked exit to bank the job and your haul.';
}

function capitalised(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
