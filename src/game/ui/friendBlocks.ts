import { BLOCK, BLOCK_TALL, onBlock, type FriendBlocks } from '../base/friendRoomArt';
import type { Feet } from '../base/roomMeasures';
import { ROOM_SIZE } from '../raidRoom/roomCode';
import { kitRoomScreen, kitSaid, type KitPress } from './kitRoomView';
import { escapeAttribute } from './pixelUi';
import { figureStyle, peopleMarkup, type FigureSheet, type RoomPeople } from './roomFigures';

/**
 * RAID WITH A FRIEND, as it is said and laid out: the four starting blocks with
 * the room's code on them, whoever is stood on one under their name, and the
 * few presses there are along the foot (`base/friendRoomArt.ts` is where). The
 * words and the shapes only; `ui/FriendRoomPage.ts` is the page.
 */

/** Somebody on a block. */
export interface OnABlock {
  readonly id: string;
  readonly name: string;
  readonly block: number;
  readonly you: boolean;
  /** On the raid already: the block is open where they went, and only their name is left over it. */
  readonly gone: boolean;
  readonly figure?: FigureSheet;
  readonly partner?: FigureSheet;
  /** Theirs is not at their side but on a block of its own. */
  readonly partnerBlock?: number;
}

export interface FriendFootAsk {
  /** A room is held: there is a code to give, and a room to leave. */
  readonly held: boolean;
  /** How many others are in it. */
  readonly friends: number;
  /** The database is being asked something. */
  readonly busy: boolean;
  /** The map a room is or would be made on, where there is more than one it could be. */
  readonly map: string | undefined;
  /** What came of the last thing asked, if it was no. */
  readonly said: string | undefined;
  /** There is a link to send (`FriendRoomHost.sendLink`). */
  readonly link: boolean;
  readonly touch: boolean;
}

/**
 * The presses along the foot, the big one first: what there is to do next.
 * Alone in a room that is to send for somebody, and with somebody in it, to go.
 * LEAVE is never the big one and never what ENTER does: it was the only button
 * there, and JO, who had just typed the code, pressed OK and was thrown out (23
 * Dec 2026).
 */
export function friendPresses({ held, friends, busy, link }: Pick<FriendFootAsk, 'held' | 'friends' | 'busy' | 'link'>): readonly KitPress[] {
  if (!held) {
    return [{ deed: 'make', key: 'SPACE', word: 'MAKE A ROOM', off: busy }];
  }
  const company = friends > 0;
  return [
    ...(company ? [{ deed: 'go', key: 'ENTER', word: "LET'S GO" }] : []),
    ...(link && friends + 1 < ROOM_SIZE ? [{ deed: 'link', key: company ? '+' : 'ENTER', word: 'SEND A LINK', quiet: company }] : []),
    { deed: 'leave', key: 'DEL', word: 'LEAVE', quiet: true },
  ];
}

function pressMarkup({ deed, key, word, quiet, off }: KitPress, touch: boolean): string {
  return `<button type="button" class="kit-press${quiet ? ' is-quiet' : ''}" data-hand="${deed}" tabindex="-1"${off ? ' aria-disabled="true"' : ''}>${touch || off ? '' : `<kbd class="kit-cap">${key}</kbd>`}<span>${word}</span></button>`;
}

/** Along the foot: the presses, and beside them what there is to say, which is mostly nothing. */
export function friendFoot(ask: FriendFootAsk): string {
  const { map, said, touch, held } = ask;
  const words = said !== undefined ? kitSaid(said) : map === undefined ? '' : held ? `<span class="kit-name">${escapeAttribute(map)}</span>` : mapPicker(map);
  return `${words ? `<div class="kit-said friend-said">${words}</div>` : ''}<div class="kit-presses">${friendPresses(ask).map((press) => pressMarkup(press, touch)).join('')}</div>`;
}

const mapPicker = (map: string): string =>
  `<button type="button" class="friend-turn" data-map="-1" tabindex="-1" aria-label="The map before"></button><span class="kit-name">${escapeAttribute(map)}</span><button type="button" class="friend-turn is-on" data-map="1" tabindex="-1" aria-label="The next map"></button>`;

export const blockSelector = (block: number): string => `[data-block="${block}"]`;

/** Where somebody and whoever is with them have their feet: on their block, side by side unless one of them has hopped off. */
export function feetOf(room: Pick<FriendBlocks, 'blocks'>, { block, partner, partnerBlock }: Pick<OnABlock, 'block' | 'partner' | 'partnerBlock'>): { readonly one: Feet; readonly other: Feet } {
  const apart = partnerBlock !== undefined && partnerBlock !== block;
  const here = onBlock(room.blocks[block], partner !== undefined && !apart);
  return apart ? { one: here.one, other: onBlock(room.blocks[partnerBlock], false).one } : here;
}

/** A name over somebody's head, in the tallest hat there is, and a line over one it would be read into. */
const NAME_UP = 14;
const NAME_LINE = 12;
/** How wide a name is on its plate, with every letter of it a wide one. */
const nameWide = (name: string): number => name.length * 7 + 6;

/** How far over a block the name on it is: of two long ones side by side, the one on the right goes up a line, unless the one before it has. */
function namesUp(room: Pick<FriendBlocks, 'blocks'>, everybody: readonly OnABlock[]): ReadonlyMap<number, number> {
  const up = new Map<number, number>();
  for (const { block, name, gone } of [...everybody].sort((one, other) => one.block - other.block)) {
    const before = everybody.find((each) => each.block === block - 1);
    const low = gone ? 2 : NAME_UP;
    const beside = before && up.get(before.block);
    const meets = before && beside !== undefined && (nameWide(before.name) + nameWide(name)) / 2 + 2 > room.blocks[block].x - room.blocks[before.block].x;
    up.set(block, meets && Math.abs(beside - low) < NAME_LINE ? beside + NAME_LINE : low);
  }
  return up;
}

/** Everybody on a block. */
export function onBlocksMarkup(room: Pick<FriendBlocks, 'blocks'>, everybody: readonly OnABlock[]): string {
  const up = namesUp(room, everybody);
  return everybody
    .map((each) => {
      const { id, name, block, you, gone, figure, partner } = each;
      const { one, other } = feetOf(room, each);
      const at = ({ x, y }: Feet): string => `--x:${x};--y:${y};--z:${Math.round(y)}`;
      const top = room.blocks[block];
      const who = `data-who="${escapeAttribute(id)}"`;
      const stood = gone
        ? ''
        : `${partner ? `<i class="kit-figure kit-partner" ${who} data-part="other" style="${figureStyle(partner, 'down')};${at(other)}"></i>` : ''}${figure ? `<i class="kit-figure" ${who} data-part="one" style="${figureStyle(figure, 'down')};${at(one)}"></i>` : ''}`;
      return `${stood}<b class="friend-name${you ? ' is-you' : ''}" ${who} data-part="name" style="--x:${top.x + BLOCK.wide / 2};--y:${top.y - (up.get(block) ?? NAME_UP)};--z:${600 - block}">${escapeAttribute(name)}</b>`;
    })
    .join('');
}

/** What is said of a block to somebody who cannot see it. */
export function spokenBlock(letter: string | undefined, on: OnABlock | undefined): string {
  return [letter ?? 'No letter yet', on ? `${on.name}${on.gone ? ', on the raid' : ''}` : undefined].filter(Boolean).join(': ');
}

/**
 * The whole of it. A keyboard types on the blocks themselves; a phone has one
 * only for a line to type in, which lies unseen over the blocks, whose fronts
 * it is seen on.
 */
export function friendRoomMarkup(room: FriendBlocks, people: RoomPeople, foot: FriendFootAsk): string {
  const [first, last] = [room.blocks[0], room.blocks[room.blocks.length - 1]];
  const blocks = room.blocks
    .map(({ x, y }, block) => `<button type="button" class="friend-block" data-block="${block}" tabindex="-1" style="--x:${x};--y:${y}"><canvas width="${BLOCK.wide}" height="${BLOCK_TALL}"></canvas><b><i></i></b></button>`)
    .join('');
  const line = foot.held || !foot.touch
    ? ''
    : `<input class="friend-line" data-room-line type="text" name="code" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="go" aria-label="Your friend's code: four letters" style="left:calc(var(--u)*${first.x});top:calc(var(--u)*${first.y});width:calc(var(--u)*${last.x + BLOCK.wide - first.x});height:calc(var(--u)*${BLOCK_TALL})" />`;
  return kitRoomScreen(
    room,
    { touch: foot.touch, boards: [], light: room.light, foot: friendFoot(foot) },
    `<div class="friend-blocks">${blocks}${line}</div><div class="kit-people" data-on-blocks></div><div class="kit-people" data-in-front>${peopleMarkup(people, room)}</div>`,
  );
}

/** A block's own note, as many times as high as the lowest the floor of HELP has: the first four of a tune anybody knows how to go on from. */
export const BLOCK_NOTES: readonly number[] = [2, 2.52, 3, 4];
