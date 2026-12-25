import { contractStopsDone, remainingMarkers, type RaidContract } from './contracts';
import type { ActiveRunSession } from '../run/RunSession';
import type { GridPosition } from '../movement/gridMovement';
import { compassBearing, compassWord } from '../world/bearing';
import type { WorldMapId } from '../worldMap';
import { missionTitle } from '../base/bankMissions';
import { errandForItem, errandIt, errandThingSaid } from '../hub/errands';
import { isDugExit, itemThatOpens } from '../world/extractionPoints';
import { ITEMS, type ItemId } from '../items/items';
import { omenRoost } from '../world/omens';
import { CHEST_ITEM_ID, COAST_SHUT_LINE, TREASURE_GOAL, TREASURE_SECRET_ID } from '../treasure/treasureMap';
import { BRIEFING_ICONS, ITEM_ICONS, RIDE_ICONS, WORLD_ICONS, itemIconName } from '../ui/icons';
import { poisForMap } from '../world/pois';
import { isLandmarkWorked } from '../world/workedLandmarks';
import type { CastCharacterDesignId } from '../world/characterDesigns';
import type { ExitVehicle } from '../world/exitVehicles';
import type { WirelessTone } from '../ui/oakWirelessArt';
import { wirelessSays } from '../ui/oakWirelessWords';

/**
 * Oak's wireless: what a player can ask Professor Oak about on a raid, and
 * the one line he says of each.
 *
 * Calling Oak used to be a monologue: five boxes on a first raid and eight by
 * the sixth, everything he knew every time, in words like "nearest landmark
 * still to work" and "banks this job" (Olly, 3 Dec 2026: "walls of
 * text ... way, way too wordy"). Now the call brings up a wooden set
 * (`ui/OakWireless.ts`) with a key for each thing out here - the job, the way
 * home, a hunter, a favour, the gym - and Oak says one line about the one
 * that is asked. This is that list. It is built from the live raid, so it
 * cannot drift from the job's progress, this raid's ways out or where a
 * hunter is, and it leads with whatever the compass is after
 * (`WorldScene.raidWay`), so the two never send a player two ways.
 *
 * How Oak talks, in every line here:
 *
 * - One line, two rows of the set's window at most (`oakWireless.test.ts`
 *   measures every one). The answer first.
 * - Never a name the player has not seen on the screen. A place is a
 *   direction and what it looks like ("In the woods to the south.") until its
 *   ground is lit on THE MAP, and only then its name. A hunter is A HUNTER
 *   until they have caught the player once. A way home is never named: every
 *   way out is a ride (`world/exitVehicles.ts`), so Oak says "the bike".
 * - No step counts in speech: the set's window shows how far, and the pin
 *   shows which way.
 * - A friend's words. Home, the bike, your bag. Never bank, extract, haul,
 *   landmark, stop or unpaid.
 */

/** What Oak calls somebody's: a leader's or a hunter's, once the player has met them. */
export type Possessive = 'His' | 'Her';

/** One thing that can be asked about: a key on the set, a pin on its dial, and Oak's line. */
export interface WirelessThing {
  /** Stays the same for as long as the thing is out here, so the set can stay tuned to it. */
  readonly id: string;
  /** What it is called, in the capitals every thing in a raid is named in. */
  readonly name: string;
  /** An icon file (`ui/icons.ts`) to draw it with. */
  readonly icon?: string;
  /** Somebody to draw rather than an icon: a hunter, a leader, the player. */
  readonly figure?: CastCharacterDesignId | 'player';
  /** Nobody the player has met: the pin's own shape stands where their face would. */
  readonly unmet?: boolean;
  /** Its pin's kind; absent for a thing with no pin (YOU). */
  readonly tone?: WirelessTone;
  /** The tile it is on, when it has a place on this map that can be pointed at. */
  readonly at?: GridPosition;
  /** Which way it is from here, in degrees clockwise from north. */
  readonly bearing?: number;
  /** How many walking steps off, when the scene measured a walk to it. */
  readonly steps?: number;
  /** What Oak says of it. */
  readonly say: string;
  /** A hunter's team, drawn beside the line: black shapes until Brock's mast is built. */
  readonly team?: { readonly species: readonly string[]; readonly dark: boolean };
  /** A hunter close by: the set shows it in the clock's alarm red. */
  readonly hot?: boolean;
  /** One of the harbour's missions, by its number: its name is on Oak's red ribbon. */
  readonly mission?: number;
}

/** The stake as Oak names it, and where it lies. */
export interface WirelessStake {
  readonly words: string;
  readonly position: GridPosition;
  /** What it is, drawn as it lies on the ground. */
  readonly itemId: ItemId;
}

/** The next gym, and somewhere inside it to head for. */
export interface WirelessGym {
  /** Its building's name, as its front says it: 'Cerulean Gym'. */
  readonly building: string;
  readonly design?: CastCharacterDesignId;
  readonly inside: GridPosition;
  /** Whether the player has stood in front of its leader (`raidProgress.gymsMet`). */
  readonly met: boolean;
  readonly possessive: Possessive;
  /**
   * The level the leader's team leads at, and the best of the player's still
   * standing. A leader who sends `atOnce` out together is met by as many, so
   * the best is no answer by itself: `second` is the next best of them.
   */
  readonly levels?: { readonly leads: number; readonly yours?: number; readonly atOnce?: number; readonly second?: number };
}

/** Whoever is hunting the player this raid, as far as the raid knows. */
export interface WirelessHunter {
  readonly name: string;
  readonly design: CastCharacterDesignId;
  readonly possessive: Possessive;
  /** Whether this hunter has caught the player before (`raidProgress.huntersMet`), or already in this raid. */
  readonly met: boolean;
  /** Where they stand, once one is anywhere near. */
  readonly position?: GridPosition;
  /** Steps between them and the player, or null when nobody is on the trail. */
  readonly distance: number | null;
  /** About on the map and not after the player: the nearest of the pack, who has not seen them. */
  readonly prowling?: boolean;
  /** How near counts as close (`HUNTER_ALERT_DISTANCE`). */
  readonly alertDistance: number;
  /** An escape is still holding them off, for this long. */
  readonly lostForMs?: number;
  /** Under a roof, with the hunter chasing a sighting that is no longer true. */
  readonly offTheScent?: boolean;
  /** Past 0:00: said to be coming wherever they are. */
  readonly enraged?: boolean;
  /** The grass the player stands in still gives them away. */
  readonly grassTellsMs?: number | null;
  /** Their team as it would be fielded now: the kinds, and the level it leads at. */
  readonly team?: { readonly species: readonly string[]; readonly level: number };
  /** The best level of the player's own team. */
  readonly yours?: number;
}

/** How the player is doing, for the key that is about them. */
export interface WirelessYou {
  readonly remainingMs: number;
  readonly enraged: boolean;
  /** Nothing found yet this raid. */
  readonly packEmpty: boolean;
  /** No room for another find. */
  readonly packFull: boolean;
  /** The whole team is below half its health. */
  readonly hurt: boolean;
  /** One of a save's first two raids (`OPENING_RAID_DURATION_MS`): two minutes left is the start of it, not a warning. */
  readonly shortClock?: boolean;
}

export interface WirelessContext {
  readonly currentMapId: WorldMapId;
  readonly currentPosition: GridPosition;
  /**
   * Where to head for a tile from here: on the set the player reads, the tile
   * the compass's needle would point at for it, a few steps along the walk
   * there (`WorldScene.needleLeadTo`), so Oak's words and his pin name the way
   * the needle points; for the compass's own asking, through the door when a
   * door stands between (`areaRoutes.ts`). Absent is straight at it.
   */
  readonly towards?: (target: GridPosition) => GridPosition;
  /** Walking steps from here to a tile, or undefined when it cannot be walked to now. Absent, nothing is measured. */
  readonly stepsTo?: (target: GridPosition) => number | undefined;
  /**
   * What the ground at a tile is called: its place's name once that ground is
   * lit on THE MAP, and what it looks like either way ('in the woods'). Absent,
   * or with neither, Oak gives the direction alone.
   */
  readonly place?: (tile: GridPosition) => { readonly name?: string; readonly look?: string } | undefined;
  readonly activatedPoiIds: ReadonlySet<string>;
  /** The favours asked and not yet done (`hub/errands.ts` `favoursInHand`); absent reads as every laid errand in hand. */
  readonly favoursInHand?: readonly string[];
  /** How many of an item the raid's pack holds now. */
  readonly carried?: (itemId: string) => number;
  /** The open exit the fewest walking steps from here. */
  readonly nearestOpenExit?: { readonly label: string; readonly position: GridPosition };
  /** The ride standing on an exit (`world/exitVehicles.ts`). Absent is a bike. */
  readonly ride?: (exit: GridPosition) => ExitVehicle;
  /**
   * A guided mission's thing kept in a landmark's search on this map rather
   * than laid on the ground (`RunPlan.guidedMission.cache`): THE BOLTHOLE KEY
   * in MEOWTH'S HOARD. It is no piece of `RunPlan.loot`, so without this it
   * was on no key of the set, and the compass that points to it had no picture.
   */
  readonly keptThing?: { readonly itemId: ItemId; readonly position: GridPosition };
  /** A guided mission's thing the rides home wait for, as Oak says it ("JOY's MEDICINE BAG"); absent once they are called. */
  readonly rideWaitsFor?: string;
  /** Which of a job's places to name next: the one the compass is after. */
  readonly nextStop?: <Stop extends { readonly position: GridPosition }>(stops: readonly Stop[]) => Stop | undefined;
  readonly nextGym?: WirelessGym;
  /** GIOVANNI, while he keeps a patch of this map and is not beaten. */
  readonly hardHunter?: { readonly name: string; readonly position: GridPosition; readonly design: CastCharacterDesignId; readonly possessive: Possessive; readonly met: boolean };
  /** The raid's stake, while the compass points to it. */
  readonly stake?: WirelessStake;
  /** A new save's first raid, before its catch: the wild Pokémon to walk up to. */
  readonly firstCatch?: { readonly name: string; readonly position: GridPosition };
  /** Whether the compass is on the way out (a hunter is after the player, or the clock is short): the set opens on WAY HOME. */
  readonly compassOut?: boolean;
  /** Whether the compass is after the next gym: the set opens on it. */
  readonly gymLeads?: boolean;
  readonly hunter?: WirelessHunter;
  /** Whether the base has Brock's radio mast: a hunter's team is then seen in colour, and its level said. */
  readonly mast: boolean;
  readonly you: WirelessYou;
}

/** How near, in walking steps, Oak calls "just north of you". */
export const WIRELESS_NEAR_STEPS = 12;

/**
 * Everything that can be asked about, in the keys' order: what the raid is
 * out for, the way home, who is after the player, favours, the gym, whatever
 * else is out here, and last the player. Never empty: YOU is always there.
 */
export function buildWireless(session: ActiveRunSession, context: WirelessContext): readonly WirelessThing[] {
  const snapshot = session.manager.snapshot();
  const contract = session.plan?.contract;
  const chart = chartThing(session, context, snapshot.foundItems);
  const job = contract ? jobThing(contract, context, snapshot.contractSteps) : undefined;
  const gym = context.nextGym ? gymThing(context.nextGym, context) : undefined;
  const gymFirst = gym !== undefined && context.gymLeads === true;
  const first = context.firstCatch ? [catchThing(context.firstCatch, context)] : [];
  const leading = [...first, ...(chart ? [chart] : []), ...(job ? [job] : []), ...(gymFirst && gym ? [gym] : []), ...(context.stake ? [stakeThing(context.stake, context)] : [])];
  return [
    ...leading,
    homeThing(session, context, contract, snapshot.contractSteps),
    ...(context.hardHunter ? [hardHunterThing(context.hardHunter, context)] : []),
    ...(context.hunter ? [hunterThing(context.hunter, context)] : []),
    ...favourThings(session, context, snapshot.foundItems),
    ...(gym && !gymFirst ? [gym] : []),
    ...gateThings(session, context),
    ...boxThings(session, context),
    ...glitterThings(session, context),
    ...omenThings(session, context),
    ...shinyThings(snapshot.caughtPokemon),
    youThing(context, job !== undefined && contract !== undefined && remainingMarkers(contract, snapshot.contractSteps).length === 0),
  ];
}

/**
 * What the player stands facing when they call, as far as the scene can tell
 * (`WorldScene.facedForOak`): walk up to a thing, face it and press O, and Oak
 * says one line about that thing (Olly's pick of 3 Dec 2026). The call
 * is the same call and the set the same set; it only opens on what is in
 * front of the player, with a key for it when it had none.
 */
export type WirelessFaced =
  /** Something already on the set, by its key: a job's place, a favour, a way home the pack can open. */
  | { readonly kind: 'thing'; readonly id: string }
  /**
   * A boss's gate, still shut, by the name its caption gives it (a gate in the
   * vale is as often a boulder or a barricade as a gate); where the trainer who keeps it stands when that
   * is on this map; and the badge its caption asks for when the keeper is a
   * gym's leader (`gateCaption`), who is a quarter of the vale away and nobody
   * "nearby".
   */
  | { readonly kind: 'gate'; readonly at: GridPosition; readonly label: string; readonly keeper?: GridPosition; readonly badge?: string }
  /** A locked box, to a pack with no Lockpick in it. */
  | { readonly kind: 'box'; readonly at: GridPosition }
  /** This raid's glittering grass. */
  | { readonly kind: 'glitter'; readonly at: GridPosition }
  /** A wild Pokémon sat on a cache, or the cache it sits on, and what the Pokémon is: 'WEEDLE'. */
  | { readonly kind: 'guard'; readonly at: GridPosition; readonly name: string }
  /** A way out, by the ride standing on it. */
  | { readonly kind: 'ride'; readonly at: GridPosition; readonly label: string; readonly vehicle: ExitVehicle; readonly open: boolean };

/**
 * How far ahead a guard counts as "in front": it is faced from outside its
 * reach, never from beside it, where it would already have charged. Everything
 * else is faced as FireRed faces a thing: from the tile next to it.
 */
export const OAK_FACED_GUARD_REACH = 3;

/** The key of a faced thing the set had no key for. */
export const FACED_ID = 'faced';

/**
 * The set with what the player is facing on it: the key it opens on, and the
 * list with that thing's line said as Oak says it of something right there -
 * "That bike takes you home." and not which way the bike is.
 */
export function withFaced(
  things: readonly WirelessThing[],
  faced: WirelessFaced,
  session: ActiveRunSession,
  context: WirelessContext,
): { readonly things: readonly WirelessThing[]; readonly opensOn: string | undefined } {
  if (faced.kind === 'thing') {
    return { things, opensOn: things.some((thing) => thing.id === faced.id) ? faced.id : undefined };
  }
  const sameTile = (thing: WirelessThing): boolean => thing.at?.x === faced.at.x && thing.at.y === faced.at.y;
  /**
   * Says it of a key the set already has for that very tile, or puts a new key
   * first. The new key's pin is where the thing is - or `pin`, when what the
   * line sends the player to is somewhere else.
   */
  const said = (
    id: string,
    key: Omit<WirelessThing, 'id' | 'at' | 'bearing' | 'steps'>,
    pin: GridPosition = faced.at,
  ): { readonly things: readonly WirelessThing[]; readonly opensOn: string } => {
    const known = things.find((thing) => thing.id === id && sameTile(thing));
    return known
      ? { things: things.map((thing) => (thing === known ? { ...thing, say: key.say } : thing)), opensOn: id }
      : { things: [{ id: FACED_ID, ...key, ...placed(context, pin) }, ...things], opensOn: FACED_ID };
  };
  switch (faced.kind) {
    case 'gate':
      // The pin is the trainer, so the set's needle and steps are the way to the key.
      return said(
        '',
        {
          name: faced.label,
          icon: WORLD_ICONS.lockedGate,
          tone: 'gold',
          say: faced.badge
            ? wirelessSays([`Locked! The ${faced.badge} opens it. Win it at the GYM!`, `Locked! The ${faced.badge} opens it.`])
            : wirelessSays(['Locked! A trainer nearby has the key. Win the battle to get it.', 'Locked! A trainer nearby has the key.']),
        },
        faced.keeper,
      );
    case 'box':
      return said('box', {
        name: 'A LOCKED BOX',
        icon: WORLD_ICONS.lockedCrate,
        tone: 'gold',
        say: (context.carried?.('lockpick') ?? 0) > 0 ? 'Your LOCKPICK opens it!' : 'Locked! A LOCKPICK opens it.',
      });
    case 'glitter':
      return said('glitter', {
        name: 'GLITTER',
        icon: ITEM_ICONS['glitter-mat'],
        tone: 'gold',
        say: wirelessSays(['Ooh! Something rare is hiding in there. Go on in!', 'Ooh! Something rare is in there. Go on!']),
      });
    case 'guard':
      // By its name: the board's "that big POKéMON" is not true of a WEEDLE.
      return said('', { name: 'TREASURE', icon: WORLD_ICONS.supplyCache, tone: 'gold', say: `That ${faced.name} is sitting on treasure!` });
    case 'ride': {
      const ride = RIDE_WORDS[faced.vehicle];
      const contract = session.plan?.contract;
      const other = contract?.requiredExitLabel !== undefined && contract.requiredExitLabel !== faced.label;
      const say = !faced.open
        ? context.rideWaitsFor
          ? `${ride.that} comes once you've got ${context.rideWaitsFor}!`
          : `${ride.that} is shut for now!`
        : other
          ? wirelessSays([`${ride.that} takes you home, but it can't carry ${jobNoun(contract)}!`, `${ride.that} can't carry ${jobNoun(contract)}!`])
          : wirelessSays([`${ride.that} takes you home. ${ride.on} when you're ready.`, `${ride.that} takes you home!`]);
      return said('home', {
        name: ride.a.toUpperCase(),
        icon: RIDE_ICONS[faced.vehicle],
        tone: 'green',
        say,
      });
    }
  }
}

/** Which thing the set opens on: the way home while the compass is on it, else the first. */
export function wirelessOpensOn(things: readonly WirelessThing[], context: Pick<WirelessContext, 'compassOut'>): string {
  return (context.compassOut ? things.find((thing) => thing.id === 'home') : undefined)?.id ?? things[0].id;
}

/** What the compass goes after left to itself, as the key it is on the set (`WorldScene.raidWay`). */
/** What a raid is going for, as its key on Oak's wireless; a favour's thing is `favour:<itemId>` (a guided mission's). */
export type CompassErrand = 'catch' | 'job' | 'gym' | 'prize' | 'home' | `favour:${string}`;

/**
 * A raid's record of its calls to Oak with the compass sent after `follows`,
 * a thing by its key on the set - or, with none, given back to the raid's own
 * errand.
 */
export function oakFollowing(oak: NonNullable<ActiveRunSession['oak']>, follows?: string): NonNullable<ActiveRunSession['oak']> {
  const rest = Object.fromEntries(Object.entries(oak).filter(([field]) => field !== 'follows')) as NonNullable<ActiveRunSession['oak']>;
  return follows === undefined ? rest : { ...rest, follows };
}

/**
 * What the compass under the clock is after, as a thing of the set: whatever
 * the player last tuned Oak to, for as long as it is out here and has a place
 * to point at - "where is it?" stops being a sentence and is a needle to
 * follow at a run. Otherwise what the raid itself is going for (`errand`).
 *
 * `held` is the compass kept to its own errand whatever was asked: the last
 * thirty seconds (`compassHeldOut`), when it is for the way out and nothing
 * else, and a new save's first catch.
 */
export function compassThing(
  things: readonly WirelessThing[],
  errand: CompassErrand | undefined,
  follows: string | undefined,
  held = false,
): { readonly thing: WirelessThing | undefined; readonly asked: boolean } {
  const asked = held || follows === undefined ? undefined : things.find((thing) => thing.id === follows && thing.at !== undefined);
  if (asked) {
    return { thing: asked, asked: true };
  }
  return { thing: errand === undefined ? undefined : things.find((thing) => thing.id === errand), asked: false };
}

/** Which way a tile is, and how far: what the pin and the window's top line show. */
function placed(context: WirelessContext, at: GridPosition): Pick<WirelessThing, 'at' | 'bearing' | 'steps'> {
  const heading = context.towards?.(at) ?? at;
  const dx = heading.x - context.currentPosition.x;
  const dy = heading.y - context.currentPosition.y;
  const steps = context.stepsTo?.(at);
  return {
    at,
    ...(dx === 0 && dy === 0 ? {} : { bearing: ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360 }),
    ...(steps === undefined || steps === 0 ? {} : { steps }),
  };
}

/** 'north', 'south-east', or null on the very tile. */
function wayWord(context: WirelessContext, at: GridPosition): string | null {
  const bearing = compassBearing(context.currentPosition, context.towards?.(at) ?? at);
  return bearing ? compassWord(bearing) : null;
}

/** Whether a tile is a short walk off: said as "just north of you". */
function isNear(context: WirelessContext, at: GridPosition): boolean {
  const steps = context.stepsTo?.(at);
  return steps !== undefined && steps <= WIRELESS_NEAR_STEPS;
}

/**
 * Where a thing is, as a sentence of its own, in every way it can be said and
 * the fullest first: "Just north of you.", or "In MILLBROOK, to the east.",
 * "In the woods to the south." and "To the south."
 */
function wheres(context: WirelessContext, at: GridPosition): readonly string[] {
  const way = wayWord(context, at);
  if (!way) {
    return ['Right here!'];
  }
  if (isNear(context, at)) {
    return [`Just ${way} of you.`];
  }
  const place = context.place?.(at);
  const here = context.place?.(context.currentPosition);
  // Standing in the same place, its name or its look says nothing: the way does.
  const elsewhere = place !== undefined && (place.name !== here?.name || place.look !== here?.look);
  return [
    ...(elsewhere && place.name ? [`In ${place.name}, to the ${way}.`] : []),
    ...(elsewhere && place.look ? [`${capitalised(place.look)} to the ${way}.`] : []),
    `To the ${way}.`,
  ];
}

/**
 * A line that starts with where the thing is: said the fullest way that still
 * sits in the window's two rows (`ui/oakWirelessWords.ts`).
 */
function whereSay(context: WirelessContext, at: GridPosition, rest: string, besideTeam = false): string {
  return wirelessSays(wheres(context, at).map((where) => `${where} ${rest}`), besideTeam);
}

/** The same, inside a sentence: "just north of you", "to the east". */
function whereInline(context: WirelessContext, at: GridPosition): string {
  const way = wayWord(context, at);
  if (!way) {
    return 'right here';
  }
  return isNear(context, at) ? `just ${way} of you` : `to the ${way}`;
}

/** A new save's first raid: the wild Pokémon the compass points at. */
function catchThing(first: NonNullable<WirelessContext['firstCatch']>, context: WirelessContext): WirelessThing {
  return {
    id: 'catch',
    name: `A WILD ${first.name.toUpperCase()}`,
    icon: itemIconName('poke-ball'),
    tone: 'gold',
    ...placed(context, first.position),
    say: whereSay(context, first.position, 'Go and catch it!'),
  };
}

/** The raid's stake, drawn as the thing it is, and Oak says what taking it brings. */
function stakeThing(stake: WirelessStake, context: WirelessContext): WirelessThing {
  return {
    id: 'prize',
    name: stake.words.toUpperCase(),
    icon: itemIconName(stake.itemId),
    tone: 'gold',
    ...placed(context, stake.position),
    say: whereSay(context, stake.position, 'Grab it, but a hunter will come!'),
  };
}

/** What a job's thing is called when it is carried to the one ride that takes it. */
function jobNoun(contract: RaidContract): string {
  return contract.standingTemplate === 'dispatch' ? 'the case' : contract.standingTemplate === 'sealed' ? 'the box' : 'your job';
}

/** The job: where its next place is and what to do there, or that it is done. */
function jobThing(contract: RaidContract, context: WirelessContext, contractSteps: readonly string[]): WirelessThing {
  const name = contract.name.toUpperCase();
  const left = remainingMarkers(contract, contractSteps);
  // Drawn as the thing it is out there: the case, Oak's box, or one of his signposts.
  const drawn = (left[0] ?? contract.markers[0])?.icon;
  const icon = drawn === 'supply-cache' ? WORLD_ICONS.supplyCache : drawn === 'oak-post' ? WORLD_ICONS.oakPost : WORLD_ICONS.fieldKit;
  if (left.length === 0) {
    return { id: 'job', name, icon, tone: 'gold', say: "That's the job done! Now get it home." };
  }
  if (context.currentMapId !== contract.mapId) {
    return { id: 'job', name, icon, tone: 'gold', say: 'Not on this map. Head home and try again.' };
  }
  const stop = context.nextStop?.(left) ?? left[0];
  const at = stop.position;
  const done = contractStopsDone(contract, contractSteps);
  const asked = stop.carriedIn?.[0];
  const walkable = context.stepsTo === undefined || context.stepsTo(at) !== undefined;
  const say =
    !walkable && contract.sealedBehind
      ? `Behind a shut gate. Beat ${contract.sealedBehind.bossName} to open it!`
      : contract.standingTemplate === 'survey'
        ? whereSay(context, at, `Touch my post!${done > 0 ? ` ${left.length} to go.` : ''}`)
        : contract.standingTemplate === 'resupply' && asked
          ? // "Leave 2 POTIONS in my box!": it said "Leave 2 POTION there!".
            whereSay(context, at, `Leave ${asked.quantity} ${(ITEMS[asked.itemId]?.displayName ?? asked.itemId).toUpperCase()}${asked.quantity === 1 ? '' : 'S'} in my box!`)
          : whereSay(context, at, 'Go and get it!');
  return { id: 'job', name, icon, tone: 'gold', ...placed(context, at), say };
}

/** How a ride is said ('The bike', 'That boat'), for anybody else who says one. */
export function rideWords(vehicle: ExitVehicle): (typeof RIDE_WORDS)[ExitVehicle] {
  return RIDE_WORDS[vehicle];
}

const RIDE_WORDS: Readonly<Record<ExitVehicle, { readonly a: string; readonly the: string; readonly that: string; readonly home: string; readonly on: string }>> = {
  bike: { a: 'A bike', the: 'The bike', that: 'That bike', home: 'Ride it home!', on: 'Hop on' },
  boat: { a: 'A boat', the: 'The boat', that: 'That boat', home: 'Sail it home!', on: 'Hop in' },
  bird: { a: 'A PIDGEOT', the: 'The PIDGEOT', that: 'That PIDGEOT', home: 'It will fly you home!', on: 'Climb on' },
  minecart: { a: 'A minecart', the: 'The minecart', that: 'That minecart', home: 'Ride it home!', on: 'Hop in' },
};

/**
 * The way home: the one ride that takes the job when it has one, else the
 * nearest ride that is open. Named as the ride it is, never by its gate.
 */
function homeThing(
  session: ActiveRunSession,
  context: WirelessContext,
  contract: RaidContract | undefined,
  contractSteps: readonly string[],
): WirelessThing {
  const only = contract?.requiredExitLabel
    ? session.plan?.extractionPoints.find((point) => point.mapId === context.currentMapId && point.label === contract.requiredExitLabel)
    : undefined;
  const exit = only ?? context.nearestOpenExit;
  const base = { id: 'home', name: 'WAY HOME', tone: 'green' as const };
  if (!exit) {
    const say = context.rideWaitsFor ? `No ride comes till you've got ${context.rideWaitsFor}!` : 'No way home is open yet. Keep looking!';
    return { ...base, icon: BRIEFING_ICONS.home, say };
  }
  const vehicle = context.ride?.(exit.position) ?? 'bike';
  const ride = RIDE_WORDS[vehicle];
  const where = whereInline(context, exit.position);
  const seal = only?.requirement;
  const shut = seal?.kind === 'poi-activated' && !context.activatedPoiIds.has(seal.poiId);
  const say = only
    ? shut
      ? `${ride.the}, ${where}. It's shut for now!`
      : remainingMarkers(contract as RaidContract, contractSteps).length === 0
        ? `${ride.the}, ${where}. ${ride.home}`
        : `${ride.the}, ${where}. Take ${jobNoun(contract as RaidContract)} to it!`
    : `${ride.a}, ${where}. ${ride.home}`;
  return { ...base, icon: RIDE_ICONS[vehicle], ...placed(context, exit.position), say };
}

/** "him", "her", or "them" for somebody the player has not met. */
const them = (who: { readonly possessive: Possessive; readonly met: boolean }): string => (!who.met ? 'them' : who.possessive === 'His' ? 'him' : 'her');

/** GIOVANNI: the one hunter to walk round. */
function hardHunterThing(hard: NonNullable<WirelessContext['hardHunter']>, context: WirelessContext): WirelessThing {
  return {
    id: 'hard-hunter',
    name: hard.met ? hard.name : 'A HUNTER',
    figure: hard.design,
    ...(hard.met ? {} : { unmet: true }),
    tone: 'red',
    ...placed(context, hard.position),
    say: `Far too strong for you. Walk round ${them(hard)}!`,
  };
}

/** How a team's best level stands against the player's, in a word or two. */
function levelsSay(
  whose: string,
  theirs: number,
  yours: number | undefined,
  verdicts: readonly [string, string, string],
  besideTeam = false,
): string {
  if (yours === undefined) {
    return `${whose} best is Lv ${theirs}.`;
  }
  const verdict = yours >= theirs ? verdicts[0] : yours + 3 >= theirs ? verdicts[1] : verdicts[2];
  return wirelessSays([`${whose} best is Lv ${theirs}. Yours is Lv ${yours}. ${verdict}`, `Lv ${theirs} to your Lv ${yours}. ${verdict}`], besideTeam);
}

/** Whoever is after the player, or the nearest hunter about: how near, and with Brock's mast how strong. */
function hunterThing(hunter: WirelessHunter, context: WirelessContext): WirelessThing {
  const whose = hunter.met ? hunter.possessive : 'Their';
  const close = hunter.distance !== null && (hunter.distance <= hunter.alertDistance || hunter.enraged === true);
  const at = hunter.position;
  const way = at ? wayWord(context, at) : null;
  const besideTeam = hunter.team !== undefined;
  const levels = context.mast && hunter.team ? levelsSay(whose, hunter.team.level, hunter.yours, ['A fair fight!', 'Careful!', 'Keep away!'], true) : undefined;
  // A short walk off, short of running, is close by: "10 steps away" over
  // "Far off, south-east." had the set contradict itself with the hunter on
  // the screen above it (the phone hunt, 10 Dec 2026).
  const off = at && isNear(context, at) ? 'Close by' : 'Far off';
  const say =
    hunter.lostForMs !== undefined
      ? `You got away! ${Math.max(1, Math.ceil(hunter.lostForMs / 1_000))} seconds to hide. Go!`
      : hunter.offTheScent
        ? "You're hidden in here. Stay put!"
        : close && at
          ? whereSay(context, at, 'RUN!', besideTeam)
          : hunter.grassTellsMs !== undefined && hunter.grassTellsMs !== null
            ? 'The flat grass gives you away. Move!'
            : (levels ??
              (at && way
                ? hunter.prowling
                  ? whereSay(context, at, "Hasn't seen you yet.", besideTeam)
                  : wirelessSays([...(hunter.met ? [] : [`Somebody is hunting you. ${off}, ${way}.`]), `Hunting you. ${off}, ${way}.`], besideTeam)
                : 'Nobody is after you. Yet!'));
  return {
    id: 'hunter',
    name: hunter.met ? hunter.name : 'A HUNTER',
    figure: hunter.design,
    ...(hunter.met ? {} : { unmet: true }),
    tone: 'red',
    ...(at ? placed(context, at) : {}),
    say,
    ...(hunter.team ? { team: { species: hunter.team.species, dark: !context.mast } } : {}),
    ...(close ? { hot: true } : {}),
  };
}

/**
 * Somebody's errand lying on this map this raid (`hub/errands.ts`): which way,
 * and once it is in the pack, that it is only theirs if it gets home. A favour
 * already done is nobody's errand, and is not on the set.
 */
function favourThings(
  session: ActiveRunSession,
  context: WirelessContext,
  found: readonly { readonly itemId: string }[],
): WirelessThing[] {
  const laid = session.plan?.loot[context.currentMapId] ?? [];
  return [...laid, ...(context.keptThing ? [context.keptThing] : [])].flatMap((piece) => {
    const errand = errandForItem(piece.itemId);
    if (!errand || (context.favoursInHand !== undefined && !context.favoursInHand.includes(errand.id))) {
      return [];
    }
    const mission = missionTitle(errand);
    const base = {
      id: `favour:${piece.itemId}`,
      name: mission?.title ?? (ITEMS[piece.itemId]?.displayName ?? piece.itemId).toUpperCase(),
      icon: itemIconName(piece.itemId),
      tone: 'blue' as const,
      ...(mission ? { mission: mission.number } : {}),
    };
    const it = errandIt(errand);
    if (found.some((stack) => stack.itemId === piece.itemId)) {
      // Found is not carried: the pack can put it down for good to make room.
      return [
        {
          ...base,
          say:
            (context.carried?.(piece.itemId) ?? 1) > 0
              ? `You've got ${it}! Get ${it} home.`
              : `You put ${it} down. ${capitalised(it)}'ll be back next raid.`,
        },
      ];
    }
    const mine = errand.giver === 'lab';
    return [
      {
        ...base,
        ...placed(context, piece.position),
        say: mine
          ? wirelessSays(wheres(context, piece.position).map((where) => `${capitalised(errandThingSaid(errand, true))}! ${where}`))
          : whereSay(context, piece.position, `Go and get ${it}!`),
      },
    ];
  });
}

/**
 * The next gym as the set may offer it: not while the portal's cloud keeps
 * this raid from it (`RunPlan.clouded`) and no step reaches it. On mission 2's
 * raid THE GYM was on the set, "Not yet!", and arrowed to and put away it sent
 * the compass after CERULEAN GYM, which nothing could walk to (missions
 * first-hour playtest, 6 Dec 2026). A gym walled off some other way - a shut
 * gate - stays, as it always has: that is a lock the raid can open.
 */
export function gymOutOfTheCloud<Gym extends { readonly inside: GridPosition }>(
  gym: Gym | undefined,
  clouded: boolean,
  stepsTo: (tile: GridPosition) => number | undefined,
): Gym | undefined {
  return gym && clouded && stepsTo(gym.inside) === undefined ? undefined : gym;
}

/**
 * How a gym's leader stands against the player's team. MISTY and KOGA send two
 * out at once, and one strong partner beside a Lv 5 PIDGEY was told "You're
 * ready!" for it, so a pair is asked for in the words of their own door sign
 * (`gymDoorGuide`) until two are up to it.
 */
function gymSays(whose: string, { leads, yours, atOnce = 1, second }: NonNullable<WirelessGym['levels']>): string {
  if (atOnce > 1 && yours !== undefined && yours >= leads && (second === undefined || second < leads)) {
    return `${whose} best is Lv ${leads}. Bring two at Lv ${leads} or more.`;
  }
  return levelsSay(whose, leads, yours, ["You're ready!", 'Nearly!', 'Not yet!']);
}

/** The next gym: how its leader's team stands against the player's. */
function gymThing(gym: WirelessGym, context: WirelessContext): WirelessThing {
  const whose = gym.met ? gym.possessive : 'Their';
  return {
    id: 'gym',
    name: gym.met ? gym.building.toUpperCase() : 'THE GYM',
    ...(gym.design ? { figure: gym.design } : { icon: WORLD_ICONS.signPost }),
    ...(gym.met ? {} : { unmet: true }),
    tone: 'orange',
    ...placed(context, gym.inside),
    say: gym.levels ? gymSays(whose, gym.levels) : whereSay(context, gym.inside, 'Look for GYM on its front.'),
  };
}

/**
 * THE TREASURE MAP's chest (`treasure/treasureMap.ts`), on a raid that set out
 * with the whole chart: where the X is until the chest is dug up, and then
 * that it only counts if it is carried home.
 */
function chartThing(
  session: ActiveRunSession,
  context: WirelessContext,
  found: readonly { readonly itemId: string }[],
): WirelessThing | undefined {
  const open = session.plan?.secrets?.find((secret) => secret.id === TREASURE_SECRET_ID);
  if (!open || open.reward?.kind !== 'item' || open.reward.itemId !== CHEST_ITEM_ID) {
    return undefined;
  }
  const base = { id: 'chart', name: TREASURE_GOAL.prize.toUpperCase(), icon: itemIconName(CHEST_ITEM_ID), tone: 'gold' as const };
  if (found.some((stack) => stack.itemId === CHEST_ITEM_ID)) {
    return {
      ...base,
      say: (context.carried?.(CHEST_ITEM_ID) ?? 1) > 0 ? "You've got it! Get it home." : "You put it down. It'll be back next raid.",
    };
  }
  const spot = (session.plan?.loot[context.currentMapId] ?? []).find((piece) => piece.secret === TREASURE_SECRET_ID);
  // Not laid, or laid where nobody can walk to: the cove is still MISTY's.
  if (!spot || (context.stepsTo !== undefined && context.stepsTo(spot.position) === undefined)) {
    return { ...base, say: COAST_SHUT_LINE };
  }
  return { ...base, ...placed(context, spot.position), say: whereSay(context, spot.position, 'Dig under the X!') };
}

/**
 * A way home the pack can open: one barred by a gate whose key is carried, or
 * by rubble a Pickaxe digs out. Said only while the pack holds what opens it
 * and it is still shut: opened, it is an ordinary way home.
 */
function gateThings(session: ActiveRunSession, context: WirelessContext): WirelessThing[] {
  const opened = session.exitsOpened ?? [];
  return (session.plan?.extractionPoints ?? []).flatMap((point) => {
    const opener = itemThatOpens(point);
    if (point.mapId !== context.currentMapId || !opener || opened.includes(point.label) || (context.carried?.(opener) ?? 0) === 0) {
      return [];
    }
    const dug = isDugExit(point);
    const tool = (ITEMS[opener]?.displayName ?? opener).toUpperCase();
    return [
      {
        id: `gate:${point.label}`,
        name: dug ? 'A BLOCKED WAY' : 'A LOCKED GATE',
        icon: dug ? WORLD_ICONS.rubble : WORLD_ICONS.lockedGate,
        tone: 'green' as const,
        ...placed(context, point.position),
        say: whereSay(context, point.position, `Your ${tool} opens it!`),
      },
    ];
  });
}

/**
 * The nearest locked box still to open, for a pack with a Lockpick in it - the
 * one thing that opens it. To a pack with no pick it is a box that refuses,
 * and never somewhere to send anybody.
 */
function boxThings(session: ActiveRunSession, context: WirelessContext): WirelessThing[] {
  if ((context.carried?.('lockpick') ?? 0) === 0) {
    return [];
  }
  const worked = session.plan?.completedContracts ?? [];
  const here = context.currentPosition;
  const boxes = poisForMap(context.currentMapId)
    .filter((poi) => poi.locked === true && !context.activatedPoiIds.has(poi.id) && !isLandmarkWorked(poi.id, worked))
    .map((poi) => ({
      poi,
      distance: context.stepsTo ? context.stepsTo(poi.position) : Math.abs(poi.position.x - here.x) + Math.abs(poi.position.y - here.y),
    }))
    .filter((box): box is typeof box & { readonly distance: number } => box.distance !== undefined)
    .sort((one, other) => one.distance - other.distance);
  const box = boxes[0]?.poi;
  return box
    ? [
        {
          id: 'box',
          name: 'A LOCKED BOX',
          icon: WORLD_ICONS.lockedCrate,
          tone: 'gold',
          ...placed(context, box.position),
          say: whereSay(context, box.position, 'Your LOCKPICK opens it!'),
        },
      ]
    : [];
}

/** This raid's glittering grass (`world/shimmer.ts`), until something has been through it. */
function glitterThings(session: ActiveRunSession, context: WirelessContext): WirelessThing[] {
  const shimmer = session.plan?.shimmer;
  if (!shimmer || session.shimmerMet || session.plan?.insertion.mapId !== context.currentMapId) {
    return [];
  }
  return [
    {
      id: 'glitter',
      name: 'GLITTER',
      icon: ITEM_ICONS['glitter-mat'],
      tone: 'gold',
      ...placed(context, shimmer.position),
      say: whereSay(context, shimmer.position, 'Something rare is in that grass!'),
    },
  ];
}

/** This raid's omen (`world/omens.ts`), once its shadow has crossed: what it was, and which way it went. */
function omenThings(session: ActiveRunSession, context: WirelessContext): WirelessThing[] {
  const omen = session.plan?.omen;
  if (!omen || !session.omenSeen || session.plan?.insertion.mapId !== context.currentMapId) {
    return [];
  }
  const roost = omenRoost(context.currentMapId, omen.speciesId);
  const way = roost ? wayWord(context, roost) : null;
  return [
    {
      id: 'omen',
      name: omen.speciesId.toUpperCase(),
      icon: WORLD_ICONS.signPost,
      tone: 'gold',
      ...(roost ? placed(context, roost) : {}),
      say: way ? `That shadow! It flew off to the ${way}.` : 'That shadow! It came down close by.',
    },
  ];
}

/** A shiny caught this raid: the rarest thing a raid can hold, and only kept if it gets home. */
function shinyThings(caught: readonly { readonly shiny: boolean; readonly base: { readonly name: string } }[]): WirelessThing[] {
  return caught
    .filter((pokemon) => pokemon.shiny)
    .map((pokemon, index) => ({
      id: `shiny:${index}`,
      name: `SHINY ${pokemon.base.name.toUpperCase()}`,
      icon: itemIconName('poke-ball'),
      say: "A shiny! It's only yours if you get home.",
    }));
}

/** How the player is doing: the clock first, then the team, then the bag. */
function youThing(context: WirelessContext, jobDone: boolean): WirelessThing {
  const you = context.you;
  const minutes = Math.ceil(you.remainingMs / 60_000);
  const say = you.enraged
    ? 'Time is up! Get home NOW!'
    : you.remainingMs <= 60_000
      ? 'Under a minute left. Get home!'
      : you.hurt
        ? 'Your team is hurt. Be careful!'
        : jobDone
          ? "You've done the job. Come home!"
          : you.packFull
            ? 'Your bag is full. Come home!'
            : minutes <= 2 && !you.shortClock
              ? 'Two minutes left. Head for home!'
              : you.packEmpty
                ? 'Your bag is empty. Go and explore!'
                : // A sentence, not a telegram: "Room in your bag yet." (the AI-stank hunt, 7 Dec 2026).
                  "Doing well! There's still room in your bag.";
  return { id: 'you', name: 'YOU', figure: 'player', say };
}

function capitalised(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
