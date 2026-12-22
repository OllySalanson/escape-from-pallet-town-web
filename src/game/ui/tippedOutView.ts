import type { Box } from '../base/bagRoomArt';
import type { Stand } from '../base/teamRoomArt';
import type { TippedOut } from '../base/tippedOutArt';
import { getItemById, isCurrency } from '../items';
import type { TippedMate, TippedOutShown, TippedThing } from '../run/tippedOut';
import { levelText } from '../pokemon/levelText';
import { whatItDoes } from './bagView';
import { iconMarkup, itemIconName } from './icons';
import { inkStampMarkup } from './inkStamp';
import { boxAt, kitRoomScreen } from './kitRoomView';
import { escapeAttribute, pixelPortrait, pixelShinyStar } from './pixelUi';
import { headOver, standAt } from './teamView';

/**
 * The bag tipped out on the floor of THE RAID ARENA, as it is laid over its
 * painted room (`base/tippedOutArt.ts`): every thing that came out of it, the
 * team that walked out, whoever was caught in front of them, and along the foot
 * the raid, or whichever of them is pointed at, beside the one way on. The
 * words and the shapes only, so they are tested without a browser;
 * `ui/tippedOutRoom.ts` answers a hand.
 */

export interface TippedOutScreen {
  readonly room: TippedOut;
  readonly shown: TippedOutShown;
  /** Played by finger: nothing is said of keys. */
  readonly touch: boolean;
  /** Where the way on goes. */
  readonly goesTo: string;
}

/** What is pointed at: a thing by its place in the heap, or somebody by theirs in either row. */
export const pointsAt = (kind: 'thing' | 'team' | 'caught', at: number): string => `${kind}:${at}`;

/** What has something written beside it, so it lies wider: what is stamped, and the money. */
export const isWritten = ({ stamp, itemId }: TippedThing): boolean => Boolean(stamp) || isCurrency(itemId);

/** Nothing that was tipped out lies dead straight: across and down, in game pixels. */
const LIES: readonly (readonly [number, number])[] = [[0, 1], [-1, -1], [1, 0], [0, -2], [-1, 1], [2, 0], [0, 0], [1, -1], [-2, 0]];

function thingMarkup(thing: TippedThing, place: Box, at: number): string {
  const [x, y] = LIES[(at * 4) % LIES.length];
  return `<button type="button" class="pack-find tipped-thing${isWritten(thing) ? ' is-written' : ''}" data-tipped="${pointsAt('thing', at)}" aria-label="${escapeAttribute([thing.name, thing.count, thing.stamp].filter(Boolean).join(' '))}" style="${boxAt(place)};--lies-x:${x};--lies-y:${y}">${
    thing.icon ? iconMarkup(thing.icon, '') : iconMarkup(itemIconName(thing.itemId), '')
  }${thing.count ? `<b>${thing.count}</b>` : ''}${thing.stamp ? `<span class="job-stamp tipped-stamp is-struck">${inkStampMarkup(thing.stamp)}</span>` : ''}</button>`;
}

/** Everybody's button is an even number of pixels across, or their picture stands on half of one. */
const even = (wide: number): number => wide - (wide % 2);

/** What is called over somebody's head: how much of the picture it takes, in game pixels. */
const CRY = { tall: 13, half: 15 };

/** Whether NEW! fits over the head of everybody caught without lying on what came out of the bag: over all of them, or none. */
function roomToCry({ caught, things }: TippedOut, shown: TippedOutShown): boolean {
  return shown.caught.every(({ dexId }, at) => {
    const stand = caught[at];
    return !stand || things.every((box) => box.y + box.height <= stand.y - headOver(dexId) - CRY.tall || Math.abs(box.x + box.width / 2 - stand.x) >= box.width / 2 + CRY.half);
  });
}

function mateMarkup(mate: TippedMate, stand: Stand, wide: number, kind: 'team' | 'caught', at: number): string {
  return `<button type="button" class="team-one is-home${mate.fainted ? ' is-fainted' : ''}${kind === 'caught' ? ' is-new' : ''}" data-tipped="${pointsAt(kind, at)}" aria-label="${escapeAttribute(`${mate.name}, level ${mate.level}`)}" style="${standAt(stand, wide, mate.dexId)}">${pixelPortrait(mate.dexId, mate.name, mate.shiny)}${
    mate.cry ? `<span class="tipped-cry">${mate.cry}</span>` : ''
  }</button>`;
}

/** The whole screen. */
export function tippedOutScreen({ room, shown, touch, goesTo }: TippedOutScreen): string {
  const wide = even(room.pitch - 4);
  // Whoever stands further back is behind whoever does not.
  const cries = roomToCry(room, shown);
  const mates = [...shown.team.map((mate, at) => ({ mate, at, kind: 'team' as const, stand: room.team[at] })), ...shown.caught.map((mate, at) => ({ mate, at, kind: 'caught' as const, stand: room.caught[at] }))]
    .filter(({ stand }) => stand !== undefined)
    .sort((one, other) => one.stand.y - other.stand.y)
    .map(({ mate, stand, kind, at }) => mateMarkup(kind === 'caught' && !cries ? { ...mate, cry: '' } : mate, stand, wide, kind, at))
    .join('');
  const things = shown.things.map((thing, at) => (room.things[at] ? thingMarkup(thing, room.things[at], at) : '')).join('');
  // The way on is there from the start and stays, whatever is pointed at beside it.
  const foot = `<div class="kit-said" data-said></div><div class="kit-presses"><button type="button" class="kit-press" data-continue>${touch ? '' : '<kbd class="kit-cap">ENTER</kbd>'}<span>${escapeAttribute(goesTo)}</span></button></div>`;
  return kitRoomScreen(room, { touch, boards: [], closes: false, foot }, `${things}${mates}<div class="team-mark" data-mark hidden></div>`);
}

/** Beside the way on: the raid, or whichever of them is pointed at. */
export function tippedSaid(shown: TippedOutShown, pointed: string | undefined): string {
  const [kind, place] = pointed?.split(':') ?? [];
  const at = Number(place);
  const thing = kind === 'thing' ? shown.things[at] : undefined;
  const mate = kind === 'team' ? shown.team[at] : kind === 'caught' ? shown.caught[at] : undefined;
  if (thing) {
    const item = getItemById(thing.itemId);
    const many = thing.count.startsWith('×') ? ` <small>${thing.count}</small>` : '';
    return said(`${escapeAttribute(thing.name)}${many}`, thing.does ?? (item ? whatItDoes(item) : ''));
  }
  if (mate) {
    return said(`${escapeAttribute(mate.name)}${mate.shiny ? pixelShinyStar() : ''} <small>${levelText(mate.level)}</small>`, mate.does);
  }
  return said(escapeAttribute(shown.raid.name), shown.raid.does);
}

const said = (name: string, does: string): string => `<p class="kit-name">${name}</p><p class="kit-does">${escapeAttribute(does)}</p>`;
