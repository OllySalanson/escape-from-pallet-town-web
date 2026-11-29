import { levelText } from '../pokemon/levelText';
import type { WindowLight } from '../base/homeClock';
import { formatRaidClock } from '../run/raidClock';
import { PLAYTEST_CLOCK_LABEL } from '../dev/playtestMode';
import { weatherLabel, type WeatherId } from '../pokemon/battle/weather';
import type { GridPosition } from '../movement/gridMovement';
import { placedAreaAt, type PlacedArea } from '../world/mapAreas';
import type { RoomStanding } from '../raidRoom/friendRoom';

/**
 * What the in-raid overlays say, as data.
 *
 * The raid HUD is the only thing drawn on top of the map the player is trying
 * to read, so every decision about what it shows - and about when it is allowed
 * to take more room - lives here where it can be tested without Phaser, in the
 * same way `battlePresentation.ts` owns the battle screen's wording.
 */

/** Colour ramp shown in the corner as the raid runs out. */
export type RaidClockTone = 'calm' | 'caution' | 'urgent' | 'enraged';

/**
 * The clock escalates in two steps before it starts alarming.
 *
 * `CAUTION` is a silent colour change: the last fifth of the raid should look
 * different without adding an interruption. `URGENT` keeps the threshold the
 * flash and the low-HP sting have always fired on, so the alert schedule is
 * unchanged by the redesign.
 */
export const RAID_CLOCK_CAUTION_MS = 60_000;
export const RAID_CLOCK_URGENT_MS = 30_000;

export interface RaidClockView {
  readonly label: string;
  readonly tone: RaidClockTone;
  /** Alarm states breathe; calm ones hold still so they stay ignorable. */
  readonly pulses: boolean;
}

/** The hour a raid was deployed at, as its clock chip says it: the plan's night, else the secrets' hour (`world/secrets.ts`). */
export function raidLight(plan: { readonly night: boolean; readonly conditions?: { readonly hour: WindowLight } } | undefined): WindowLight {
  if (plan?.night) return 'night';
  return plan?.conditions?.hour === 'dusk' ? 'dusk' : 'day';
}

export function raidClockView(
  remainingMs: number,
  isEnraged: boolean,
  enrageGraceRemainingMs: number,
  playtest = false,
  // A night raid (`world/nightRaids.ts`) says so on the clock and nowhere
  // else: the world is drawn at one brightness, and the one word is the whole
  // of the marker, on the chip a player already reads every few seconds. A
  // dusk raid says so too, because secrets wait for one (`world/secrets.ts`)
  // and nothing else in the raid confirms it is one (playtest 51, finding 11).
  light: WindowLight = 'day',
  /** The twilight is the morning's (`isDawn`): the chip says DAWN, not DUSK. */
  dawn = false,
): RaidClockView {
  const hour = light === 'night' ? 'NIGHT' : light === 'dusk' ? (dawn ? 'DAWN' : 'DUSK') : null;
  // An explorer run's clock is eight hours long, which is a number nobody
  // wants counted down in the corner of a map they are looking at. The chip
  // says which game this is instead - the one thing about the corner of the
  // screen that is still worth saying in that mode - and whether it is night,
  // which the explorer's final check promised and nothing else in the world says.
  if (playtest) {
    return { label: hour ? `${hour} ${PLAYTEST_CLOCK_LABEL}` : PLAYTEST_CLOCK_LABEL, tone: 'calm', pulses: false };
  }
  if (isEnraged) {
    // The raid clock is spent, but the grace period is the number that now
    // decides whether the player gets out, so it is what the chip counts down.
    return {
      label: `ENRAGED ${formatRaidClock(enrageGraceRemainingMs)}`,
      tone: 'enraged',
      pulses: true,
    };
  }

  // Small and quiet: the time, and the hour when it is not day. The word RAID
  // said nothing the screen did not.
  const label = hour ? `${hour} ${formatRaidClock(remainingMs)}` : formatRaidClock(remainingMs);
  if (remainingMs <= RAID_CLOCK_URGENT_MS) {
    return { label, tone: 'urgent', pulses: true };
  }
  if (remainingMs <= RAID_CLOCK_CAUTION_MS) {
    return { label, tone: 'caution', pulses: false };
  }
  return { label, tone: 'calm', pulses: false };
}

/** The threat tier the flash and warning sting fire on. Enrage is separate. */
export function raidClockAlertTier(remainingMs: number): 'normal' | 'urgent' {
  return remainingMs <= RAID_CLOCK_URGENT_MS ? 'urgent' : 'normal';
}

/**
 * How long a place's name stays up after the player walks into it. The games
 * this one is dressed as name a place as you arrive and then get out of the
 * way, and so does this: long enough to read two words without stopping, and
 * gone before it is the thing being looked at instead of the road.
 */
export const PLACE_PLATE_MS = 3_500;

/**
 * The arrival plate: the name of the district just walked into, while it is
 * news. Null once it has been read, and on a map that names no districts.
 */
export function placePlateLine(name: string | null, remainingMs: number): string | null {
  return name !== null && remainingMs > 0 ? name : null;
}

/**
 * The weather of the place the player is standing in, or null.
 *
 * It is its own chip rather than a second line on the arrival plate because the
 * two answer different questions and last for different lengths of time: the
 * plate says where you have just arrived and is gone in three and a half
 * seconds, and the weather is a thing you need to know when you walk into tall
 * grass a minute later. Map captions cannot do this job either - a caption now
 * speaks only within five steps of the thing it names (`ui/captionReveal.ts`),
 * and weather is not a thing on the map with tiles to stand near; it is the
 * whole district.
 *
 * It is the name and nothing else. What rain does to a Fire move is a battle's
 * business and the battle says it in words; the chip's job is to make sure the
 * player was never surprised by it.
 */
export function weatherChipLine(weather: WeatherId | null): string | null {
  return weather === null ? null : weatherLabel(weather);
}

/** Tiles between the player and the hunter inside which the radio says how near it is, and the edge glow lights. */
export const HUNTER_ALERT_DISTANCE = 8;

/**
 * How long after the hunter arrives, comes back, hears a fight or gives up the
 * radio still says so. What is left of the arrival's dialogue box, which
 * stopped the player dead (`world/hunterWarning.ts`), is the edge glow and the
 * sting; who it was is Oak's to say.
 */
export const HUNTER_SHOUT_MS = 3_000;

/** What the radio mast knows. Mirrors `HunterIntel` in `../world/hunter`. */
export interface HunterReportIntel {
  readonly level: number;
  readonly teamSize: number;
  readonly next: { readonly level: number; readonly teamSize: number; readonly inMs: number } | null;
}

/**
 * What Oak's radio is told about the hunter (`hunterRadioLines`). The raid
 * screen used to carry it in a red chip under the clock; the captain took the
 * chip away (28 Nov 2026), and every fact on it is said here instead.
 */
export interface HunterReportInput {
  /** The rival hunting this raid, as their name is printed: `BLUE`. Absent reads `The hunter`. */
  readonly who?: string;
  /**
   * For `HUNTER_SHOUT_MS` after the hunter arrives: whether it has just arrived
   * or come back for the enrage - or heard a fight, or, after a hunter of the
   * pack gives up on the player, that it has lost them.
   */
  readonly shout?: 'arrived' | 'back' | 'lost' | 'heard' | null;
  /** True while an escape is still holding the hunter off the trail. */
  readonly searching: boolean;
  readonly searchRemainingMs?: number;
  /** Steps between the player and the hunter, or null when it is elsewhere. */
  readonly distance: number | null;
  /** Which way it is from the player, in the radio's words: `to the north-west`. */
  readonly direction: string;
  /**
   * True while the player is under a roof and the hunter is chasing a sighting
   * that is no longer true (`interiors.ts`). It outranks the distance: that it
   * does not know where you are is the whole reason to be standing in a cave.
   */
  readonly offTheScent?: boolean;
  /** Past 0:00: the hunter sent for the player is said wherever it is, not only once it is near. */
  readonly enraged?: boolean;
  /**
   * How long the grass the player stands in still gives them away, round a
   * fight a hunter heard (`HunterPack.trampledLeftMs`).
   */
  readonly heardLeftMs?: number | null;
  /**
   * Present only on a raid deployed from a base with the radio mast, and only
   * while there is still a hunter to report on.
   */
  readonly intel?: HunterReportIntel;
}

/** One hunter team in the fewest characters that still name it: `LV9 x2` (the build screen's picture of the mast). */
function hunterTeamLabel(team: { readonly level: number; readonly teamSize: number }): string {
  return `${levelText(team.level)} ×${team.teamSize}`;
}

/**
 * The mast's report in the fewest characters: the next team and when, or that
 * this is the last. The build screen draws it as the picture of what the mast
 * does (`ui/workshopEffect.ts`).
 */
export function hunterIntelLine(intel: HunterReportIntel): string {
  return intel.next === null
    ? 'FINAL TEAM'
    : `${hunterTeamLabel(intel.next)} IN ${formatRaidClock(intel.next.inMs)}`;
}

function teamWords(team: { readonly level: number; readonly teamSize: number }): string {
  return `${team.teamSize} Pokémon leading at Lv ${team.level}`;
}

/**
 * What Oak says of the hunter when the player calls him (O): where it is and
 * what it is doing, and with the radio mast, what it is carrying and when the
 * next, stronger team lands. Empty when there is nothing to say - a raid with
 * no hunter, or one already beaten.
 *
 * The contact comes first and is one sentence, in the order the chip used to
 * rank it: an escape still holding, a roof between, a hunter that just gave
 * up, heard a fight, or arrived, then how near it is, and last the grass that
 * still gives the player away. Without the mast, a hunter nowhere near is
 * said as plainly as one that is.
 *
 * The mast's sentence is information and nothing else - it does not slow the
 * hunter or soften its team - so what it changes is routing: whether there is
 * time for one more stop before the fight waiting outside gets worse.
 */
export function hunterRadioLines(input: HunterReportInput): readonly string[] {
  const contact = hunterContactLine(input);
  const intel = input.intel;
  if (!intel) {
    return [contact ?? 'No hunter is on your trail.'];
  }
  const who = input.who ?? 'the hunter';
  const next =
    intel.next === null
      ? 'That is their final team.'
      : `Their next team is ${teamWords(intel.next)}, in ${formatRaidClock(intel.next.inMs)}.`;
  const mast = `The radio mast hears ${who} with ${teamWords(intel)}. ${next}`;
  return contact ? [`${contact} ${mast}`] : [mast];
}

function hunterContactLine(input: HunterReportInput): string | null {
  const who = input.who ?? 'The hunter';
  if (input.searching) {
    const seconds = Math.max(0, Math.ceil((input.searchRemainingMs ?? 0) / 1_000));
    return `${who} has lost you, for ${seconds} more ${seconds === 1 ? 'second' : 'seconds'}.`;
  }
  if (input.offTheScent === true) {
    return `${who} is off your scent while you are under this roof.`;
  }
  if (input.shout === 'lost') {
    return `${who} has lost you.`;
  }
  if (input.shout === 'heard') {
    return `${who} heard that fight!`;
  }
  if (input.shout === 'back') {
    return `${who} is back!`;
  }
  if (input.shout === 'arrived') {
    return `${who} is on your tail!`;
  }
  if (input.distance !== null && (input.distance <= HUNTER_ALERT_DISTANCE || input.enraged === true)) {
    return `${who} is closing in, ${input.direction}, ${input.distance} ${input.distance === 1 ? 'step' : 'steps'} away!`;
  }
  if (input.heardLeftMs !== undefined && input.heardLeftMs !== null) {
    return `The grass here still gives you away to ${who} for ${formatRaidClock(input.heardLeftMs)}.`;
  }
  return null;
}

// ---------------------------------------------------------------------------
// The friend chip
// ---------------------------------------------------------------------------

/** One other player in a raid room, as the raid knows them (`raidRoom/friendRoom.ts`). */
export interface FriendChipFriend {
  readonly name: string;
  /** Still getting ready at base. */
  readonly atLab: boolean;
  /** Which way to go for them - straight at them, or at the door between - once they are seen. */
  readonly heading: string | null;
  /** Tiles away, on the same place of the map; null in another place, or not yet seen. */
  readonly distance: number | null;
  /** Where they are when it is another place of the map than the player's. */
  readonly elsewhere: 'indoors' | 'outdoors' | null;
  /** In a fight: the room's hunter's, or any other. Optional, so a raid with no hunter to share says nothing of it. */
  readonly fighting?: 'hunter' | 'wild' | null;
  /** Which way, and how far, to the tile they pinged, while their ping shows. */
  readonly ping?: FriendChipPing;
}

/** A friend's ping as the chip says it: which way, and how far on the player's own place of the map. */
export interface FriendChipPing {
  readonly heading: string;
  /** Tiles away, on the same place of the map; null in another place. */
  readonly distance: number | null;
  /** Where the pinged tile is when it is another place of the map than the player's. */
  readonly elsewhere: 'indoors' | 'outdoors' | null;
}

/**
 * Where `tile` is when it is another place of the map than the one `from` is
 * in, or null on the same place (or a map with no insides). A map's insides
 * are laid east of the outdoors on one grid (`mapAreas.ts`), so steps counted
 * across that grid between two places are no walk anybody can take: a line
 * about somebody or something in another place says which place and which
 * door, never a number.
 */
export function placeApart(
  areas: readonly PlacedArea[] | undefined,
  from: GridPosition,
  tile: GridPosition,
): 'indoors' | 'outdoors' | null {
  if (!areas || areas.length === 0) {
    return null;
  }
  const mine = placedAreaAt(areas, from) ?? areas[0];
  const theirs = placedAreaAt(areas, tile) ?? areas[0];
  return theirs === mine ? null : theirs === areas[0] ? 'outdoors' : 'indoors';
}

/** A friend's ping, read from where the player stands (`heading` is the way to it, door-aware). */
export function friendChipPing(
  areas: readonly PlacedArea[] | undefined,
  from: GridPosition,
  tile: GridPosition,
  heading: string,
): FriendChipPing {
  const elsewhere = placeApart(areas, from, tile);
  return {
    heading,
    distance: elsewhere ? null : Math.abs(tile.x - from.x) + Math.abs(tile.y - from.y),
    elsewhere,
  };
}

export interface FriendChipInput {
  /** The room's code, said while nobody else is in it so it can be read out. */
  readonly code: string;
  /**
   * How the room is answering this raid (`FriendRoom.standing`): while it is
   * not, the chip says so above everything else; closed or given up on, no code
   * is any use.
   */
  readonly standing?: RoomStanding;
  /** Somebody came or went just now, or did something worth saying (`line`). */
  readonly news: { readonly name: string; readonly came: boolean; readonly line?: string } | null;
  /** Everybody else in the room. */
  readonly friends: readonly FriendChipFriend[];
}

/**
 * The friend chip: who else is raiding this map and which way each of them is,
 * a line each (a room holds four, so at most three).
 *
 * It answers the one question a vast map asks of players raiding together -
 * where did they go - in a name, a heading and how
 * far, and says the moment one of them leaves, whichever way they went: an
 * exit, a loss and a closed tab all look the same from here, and all mean the
 * raid carries on. While nobody else is in, it is the room's code, which is
 * the thing to read out to a friend. While the room is not answering, that
 * comes first: a piece stepped on is waiting, and the player is told why.
 */
/** Stands at the top of the friend chip while a piece stepped on is waiting for the room to answer. */
export const ROOM_NOT_ANSWERING_LINE = 'ROOM NOT ANSWERING: TRYING AGAIN';

export function friendChipLines(input: FriendChipInput): readonly string[] {
  const news = input.news
    ? [input.news.line ?? (input.news.came ? `${input.news.name} IS IN THE ROOM` : `${input.news.name} LEFT THE RAID`)]
    : [];
  const friends = input.friends
    .filter((friend) => !(input.news?.came && !input.news.line && input.news.name === friend.name))
    .map(friendLine);
  const lines = [...(input.standing === 'not-answering' ? [ROOM_NOT_ANSWERING_LINE] : []), ...news, ...friends];
  if (lines.length > 0) {
    return lines;
  }
  return [input.standing === 'closed' ? 'ROOM CLOSED' : input.standing === 'offline' ? 'NO CONNECTION' : `ROOM ${input.code}`];
}

function friendLine(friend: FriendChipFriend): string {
  if (friend.atLab) {
    return `${friend.name} GETTING READY`;
  }
  if (friend.ping) {
    const { heading, distance, elsewhere } = friend.ping;
    return elsewhere
      ? `${friend.name} PING ${elsewhere.toUpperCase()} ${heading}`
      : `${friend.name} PING ${heading} ${distance ?? ''}`.trimEnd();
  }
  if (friend.fighting === 'hunter') {
    return `${friend.name} FIGHTS THE HUNTER`;
  }
  if (friend.fighting === 'wild') {
    return `${friend.name} IN A FIGHT`;
  }
  if (friend.heading === null) {
    return `${friend.name} ON THE MAP`;
  }
  if (friend.elsewhere) {
    return `${friend.name} ${friend.elsewhere.toUpperCase()} ${friend.heading}`;
  }
  if (friend.distance !== null && friend.distance <= 1) {
    return `${friend.name} BESIDE YOU`;
  }
  return `${friend.name} ${friend.heading} ${friend.distance ?? ''}`.trimEnd();
}
