import type { WindowLight } from '../base/homeClock';
import { formatRaidClock } from '../run/raidClock';
import { PLAYTEST_CLOCK_LABEL } from '../dev/playtestMode';
import { weatherLabel, type WeatherId } from '../pokemon/battle/weather';
import type { GridPosition } from '../movement/gridMovement';
import { placedAreaAt, type PlacedArea } from '../world/mapAreas';
import type { RoomStanding } from '../raidRoom/friendRoom';
import { PLACE_BOARD_SLIDE_MS, boardDrop } from '../ui/placeBoard';
import { isFigureSpecies, type FigureSpeciesId } from '../world/pokemonFigures';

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

/** Whether a raid's twilight is the morning's, fixed as it deployed like its light (`world/secrets.ts` `RaidConditions.dawn`). */
export function raidDawn(plan: { readonly conditions?: { readonly dawn?: boolean } } | undefined): boolean {
  return plan?.conditions?.dawn === true;
}

export function raidClockView(
  remainingMs: number,
  isEnraged: boolean,
  enrageGraceRemainingMs: number,
  playtest = false,
  // A night raid (`world/nightRaids.ts`) says so on the clock, the chip a
  // player already reads every few seconds, and the vale wears the night
  // round it (`world/raidNight.ts`). A dusk raid says so too, because secrets
  // wait for one (`world/secrets.ts`), and its warm wash is lighter than the
  // night's (playtest 51, finding 11).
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
    // decides whether the player gets out, so it is what the chip counts down,
    // and what to do about it is the word beside it. It said ENRAGED, which is
    // what the hunters are: "Enraged? Me?" (a non-gamer's playtest, 22 Dec 2026).
    return {
      label: `GET OUT ${formatRaidClock(enrageGraceRemainingMs)}`,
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

/**
 * BLUE's starter by the clock: the face of what comes at 0:00.
 *
 * BLUE says it in raid 1: "Stay past 0:00 and meet CHARMANDER!" (22 Dec
 * 2026). It was "EEVEE's plenty. CHARMANDER comes at time's up!", which all
 * five players of the first-hour usability test misread (12 Dec 2026), and
 * nobody stayed to 0:00 to find out. So once he has said it, its party
 * icon stands on the clock's left with no words, and frets faster as the clock
 * runs down, at FireRed's own party-menu paces (`ui/monIcon.ts`
 * `MON_ICON_TICKS`, slowest first): a slow idle while there is time, quicker
 * at the last minute, quicker again at the last thirty seconds, and at 0:00 -
 * when it comes, leading his best team (`world/hunter.ts`
 * `createHunterTrainer`) - flapping flat out and hopping on a plate gone the
 * enraged clock's red. Beaten after 0:00, it has come and gone, and so does
 * the face.
 */
export interface RivalAceView {
  readonly species: FigureSpeciesId;
  /** How long each of its two frames is held. */
  readonly frameMs: number;
  /** Whether it hops a pixel on its second frame, as FireRed's chosen party icon does: once it has come. */
  readonly hops: boolean;
  /** The clock's tone, which its plate wears. */
  readonly tone: RaidClockTone;
}

/** Ticks of 60 each frame is held at each clock tone: FireRed's red, yellow, green and full paces. */
const ACE_TICKS: Readonly<Record<RaidClockTone, number>> = { calm: 22, caution: 14, urgent: 8, enraged: 6 };

export function rivalAceView(input: {
  /** BLUE's starter this raid (`HunterTuning.rivalStarter`), if he has one. */
  readonly starter: string | undefined;
  /** Whether he has said it comes (`RaidCarriage.rivalAceShown`). */
  readonly shown: boolean;
  readonly tone: RaidClockTone;
  /** Whether the hunter came back at 0:00 and was beaten again. */
  readonly cameAndWent: boolean;
}): RivalAceView | null {
  if (!input.shown || input.cameAndWent || !isFigureSpecies(input.starter)) {
    return null;
  }
  return {
    species: input.starter,
    frameMs: (ACE_TICKS[input.tone] * 1000) / 60,
    hops: input.tone === 'enraged',
    tone: input.tone,
  };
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

/** The arrival plate as it stands this frame: its name, and how far its board has dropped in. */
export interface PlacePlate {
  readonly name: string;
  /** From 0, out of sight above the screen, to 1, resting where it is read (`ui/placeBoard.ts`). */
  readonly drop: number;
}

/**
 * The arrival plate: the name of the district just walked into, while it is
 * news, on the map-name board the harbour names its parts on - dropping in,
 * resting, and going back up within `PLACE_PLATE_MS`. Null once it has been
 * read, and on a map that names no districts.
 */
export function placePlate(name: string | null, remainingMs: number): PlacePlate | null {
  if (name === null || remainingMs <= 0) {
    return null;
  }
  const drop = boardDrop(PLACE_PLATE_MS - remainingMs, PLACE_PLATE_MS - PLACE_BOARD_SLIDE_MS * 2);
  return drop === null ? null : { name, drop };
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

/** Tiles between the player and the hunter inside which Oak's wireless says RUN!, and the edge glow lights. */
export const HUNTER_ALERT_DISTANCE = 8;

/**
 * How long after a hunter of the pack gives up on the player it is still the
 * one the raid names (`WorldScene.hunterRival`): who was fled from a moment
 * ago, for the fight's lines and the glow.
 */
export const HUNTER_SHOUT_MS = 3_000;

// ---------------------------------------------------------------------------
// The friend chip
// ---------------------------------------------------------------------------

/** One other player in a raid room, as the raid knows them (`raidRoom/friendRoom.ts`). */
export interface FriendChipFriend {
  readonly name: string;
  /** Still getting ready at base. */
  readonly atLab: boolean;
  /** At base because they have been down and are home again. */
  readonly home?: boolean;
  /** Fast asleep where they stand: their page has gone quiet (`raidRoom/friendGoing.ts`). */
  readonly asleep?: boolean;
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
  /** Who a player whose page went is looking for, back in the room (`FriendRoom.lookingFor`). */
  readonly looking?: string | null;
}

/**
 * The friend chip: who else is raiding this map and which way each of them is,
 * a line each (a room holds four, so at most three).
 *
 * It answers the one question a vast map asks of players raiding together -
 * where did they go - in a name, a heading and how
 * far, and says the moment one of them goes, and which way: home, lost, or
 * asleep on their feet (`raidRoom/friendGoing.ts`). The raid carries on. While nobody else is in, it is the room's code, which is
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
    // Not said twice: the news is that they came, got home or fell asleep.
    .filter((friend) => !(input.news?.name === friend.name && (friend.asleep || friend.home || (input.news.came && !input.news.line))))
    .map(friendLine);
  const lines = [...(input.standing === 'not-answering' ? [ROOM_NOT_ANSWERING_LINE] : []), ...news, ...friends];
  if (lines.length > 0) {
    return lines;
  }
  if (input.looking) {
    return [`FINDING ${input.looking}`];
  }
  // The code alone read as "we are in it together", while a friend not in it
  // walked the same squares unseen (two friends on their first night, 23 Dec 2026).
  return [input.standing === 'closed' ? 'ROOM CLOSED' : input.standing === 'offline' ? 'NO CONNECTION' : `ROOM ${input.code}: JUST YOU`];
}

function friendLine(friend: FriendChipFriend): string {
  if (friend.asleep) {
    return friend.heading === null ? `${friend.name} ASLEEP` : `${friend.name} ASLEEP ${friend.heading} ${friend.distance ?? ''}`.trimEnd();
  }
  if (friend.atLab) {
    return `${friend.name} ${friend.home ? 'IS HOME' : 'GETTING READY'}`;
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
