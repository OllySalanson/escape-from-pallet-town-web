import { COLUMN_MEASURES, escapeAttribute, pixelColumns, pixelCommitBar, pixelWindow } from '../ui/pixelUi';
import { ROOM_SIZE } from '../raidRoom/roomCode';
import type { RaidPlace } from '../raidRoom/raidProtocol';
import type { MissionTitle } from '../base/bankMissions';
import { missionRibbonMarkup } from '../ui/missionRibbon';

/**
 * RAID WITH A FRIEND, in Oak's Lab: what the screen says, Phaser-free.
 *
 * Two things can be done with no room held - make one on a map you can drop
 * into, or type a friend's code - and with a room held, one thing: walk over
 * to the Raid Arena and go. A room is a map and nothing else; the raid itself
 * is prepared exactly as one alone is (`hub/deploymentFlow.ts`), through the
 * Arena's door, with the drop-in held to the room's map.
 */

/** A map a room can be made on: one this save can drop into. */
export interface RoomMapChoice {
  readonly mapId: string;
  readonly name: string;
}

/** A link to this room, where links are to be had at all (`raidRoom/friendLink.ts`). */
export interface LinkShown {
  readonly sent: boolean;
  /** The mission whoever opened it is on, or null while nobody has. */
  readonly mission: MissionTitle | null;
}

export interface FriendRoomScreen {
  /** The room held, if any, with its map's name. */
  readonly room: {
    readonly code: string;
    readonly mapName: string;
    readonly hostName: string | null;
  } | null;
  /** The friend's line, while a room is held (`friendStatusLine`). */
  readonly friendLine: string;
  /** The maps a room can be made on. */
  readonly maps: readonly RoomMapChoice[];
  /** The name this player raids under, or null if they have none yet. */
  readonly name: string | null;
  /** Whether the database is being asked something right now. */
  readonly busy: boolean;
  /** What is typed in the code field. */
  readonly typed: string;
  /** The link, or null or left out where there is no such thing: no button and no gap. */
  readonly link?: LinkShown | null;
}

/** Whoever opened the link, on their way: the mission they are on, on its own ribbon. */
export function friendOnTheirWay(link: LinkShown | null | undefined): string {
  return link?.mission ? `<p class="friend-way-who">YOUR FRIEND</p>${missionRibbonMarkup(link.mission, 'full')}` : '';
}

/** What the screen says about everybody else in the room, as the room's channel has them. */
export function friendStatusLine(
  friends: readonly { readonly name: string; readonly place: RaidPlace }[],
  mapName: string,
  link: LinkShown | null = null,
): string {
  if (friends.length === 0) {
    // Told nobody was there while a friend played two missions to get to them (23 Dec 2026).
    return link?.mission ? '' : link?.sent ? 'Waiting for your friend.' : 'Nobody else is in yet.';
  }
  const each = friends
    .map((friend) => (friend.place === 'lab' ? `${friend.name} is getting ready.` : `${friend.name} is already on ${mapName}.`))
    .join(' ');
  return friends.length + 1 >= ROOM_SIZE ? `${each} The room is full.` : each;
}

/** The lab's card for it: what a press there opens. */
export function friendRoomView(screen: FriendRoomScreen): string {
  if (!screen.name) {
    return `<main class="px-body friend-layout">${pixelWindow(
      '<p class="px-wrap">Friends find you by it. The sign outside THE BOLTHOLE asks for one.</p>',
      { heading: 'Pick a name first' },
    )}</main>`;
  }
  return screen.room ? heldView(screen, screen.room) : choosingView(screen);
}

function choosingView(screen: FriendRoomScreen): string {
  const disabled = screen.busy ? ' aria-disabled="true"' : '';
  const maps = screen.maps
    .map(
      (map, index) =>
        `<button class="px-row" data-room-map="${escapeAttribute(map.mapId)}"${index === 0 ? ' data-cursor-start' : ''}${disabled} data-help="${escapeAttribute(`Make a room on ${map.name}. Your friends jump in there too.`)}"><span class="px-row-main"><strong class="px-name">${map.name}</strong></span></button>`,
    )
    .join('');
  const make = pixelWindow(
    `<div class="px-list px-scroll" ${pixelColumns(COLUMN_MEASURES.line)}>${maps}</div>`,
    { className: 'friend-make', heading: 'Make a room', note: 'on a map you know' },
  );
  const join = pixelWindow(
    `<form class="box-bar box-form friend-join" data-room-form><input class="px-window px-field" name="code" value="${escapeAttribute(screen.typed)}" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Room code" placeholder="CODE" /><button type="submit" class="px-window px-chip"${disabled} data-help="Join the room with this code.">Join</button></form>`,
    { className: 'friend-join-window', heading: 'Join a friend' },
  );
  return `<main class="px-body friend-layout">${make}${join}</main>`;
}

function heldView(screen: FriendRoomScreen, room: NonNullable<FriendRoomScreen['room']>): string {
  const whose = room.hostName ? `${room.hostName}’s room` : 'Your room';
  return `<main class="px-body friend-layout is-held">${pixelWindow(
    `<p class="friend-code" data-room-code>${room.code}</p>${room.hostName ? `<p class="px-wrap">You are in ${room.hostName}’s room.</p>` : ''}<p class="px-wrap" data-room-friend aria-live="polite">${screen.friendLine}</p><div class="friend-way" data-room-way aria-live="polite">${friendOnTheirWay(screen.link)}</div>`,
    { className: 'friend-room', heading: whose, note: room.mapName },
  )}${pixelCommitBar({
    title: `Raid ${room.mapName} together`,
    actions: `${screen.link && !room.hostName ? '<button class="px-window px-button is-primary" data-room-link data-cursor-start data-help="Your friend opens it, and walks in to you.">Send a link</button>' : ''}<button class="px-window px-button" data-room-leave${screen.link && !room.hostName ? '' : ' data-cursor-start'} data-help="Leave the room. Anybody else in it raids on without you.">Leave the room</button>`,
  })}</main>`;
}
