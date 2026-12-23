import { CHARACTER_FRAME_HEIGHT, CHARACTER_FRAME_WIDTH, getIdleFrame } from '../playerFrames';
import type { Direction } from '../movement/gridMovement';
import { FINGERTIP } from '../base/bagRoomArt';
import { THOUGHT, THOUGHT_UP, type Feet, type FavourRoom } from '../base/favourRoomArt';
import { missionTitle } from '../base/bankMissions';
import { errandPlace, errandThing } from '../hub/errands';
import { favourGiverWhere, saysWhose, type FavourEntry, type FavourStanding } from '../hub/favourList';
import { getItemById } from '../items';
import { getSpeciesById } from '../pokemon';
import { publicAssetUrl } from '../publicAssetUrl';
import { characterDesignAssetPath, CHARACTER_DESIGN_SHEET_COLUMNS } from '../world/characterDesigns';
import { findName } from '../world/loot';
import { fireRedCaps } from './fireRedCaps';
import { iconMarkup, itemIcon, WORLD_ICONS } from './icons';
import { kitHouse, kitRoomScreen } from './kitRoomView';
import { missionRibbonMarkup } from './missionRibbon';
import { escapeAttribute, pixelFootprint, pixelPin } from './pixelUi';

/**
 * FAVOURS, as it is said and laid out (Olly, 22 Dec 2026): everybody who has
 * asked you for something, stood round you (`base/favourRoomArt.ts` is where),
 * and along the foot whichever of them is looked at. What they lost is over
 * their head, so nobody says it twice: the foot is where it lies, and what they
 * give for it. It only reads. A favour is taken on, and its thing handed over,
 * face to face.
 *
 * The words and the shapes only, so they are tested without a browser;
 * `ui/FavourRoomOverlay.ts` is the page.
 */

/** Whoever still wants something of you, or has it to be given. The rest have had it. */
export const isAsking = (standing: FavourStanding): boolean => standing !== 'done';

/** A figure off its sheet: which frame of it, and how big the sheet and the frame are, in the sheet's own pixels. */
export interface FigureSheet {
  readonly url: string;
  readonly columns: number;
  readonly width: number;
  readonly height: number;
  readonly sheetHeight: number;
  /** The frame it stands in, facing a way. */
  readonly frame: (facing: Direction) => number;
}

export function figureStyle(sheet: FigureSheet, facing: Direction): string {
  const frame = sheet.frame(facing);
  return `--sheet:url('${sheet.url}');--wide:${sheet.width};--tall:${sheet.height};--across:${sheet.columns * sheet.width};--down:${sheet.sheetHeight};--col:${frame % sheet.columns};--row:${Math.floor(frame / sheet.columns)}`;
}

const castSheet = (entry: FavourEntry): FigureSheet => ({
  url: publicAssetUrl(characterDesignAssetPath(entry.errand.speaker)),
  columns: CHARACTER_DESIGN_SHEET_COLUMNS,
  width: CHARACTER_FRAME_WIDTH,
  height: CHARACTER_FRAME_HEIGHT,
  sheetHeight: CHARACTER_FRAME_HEIGHT * 4,
  frame: (facing) => getIdleFrame(facing, CHARACTER_DESIGN_SHEET_COLUMNS),
});

const known = (standing: FavourStanding): boolean => standing !== 'ask' && standing !== 'ask-later';

/** What the thing is called, on Oak's red ribbon if it is a mission's, as it is wherever a mission appears. */
function thingNamed({ errand }: FavourEntry): string {
  const mission = missionTitle(errand);
  return mission ? missionRibbonMarkup(mission) : `<b>${escapeAttribute(fireRedCaps(errandThing(errand)))}</b>`;
}

/** What THE BOLTHOLE's own key gets you is a house, and the cushion put in it is not worth a line beside that. */
const OPENS: Readonly<Record<string, string>> = { 'bolthole-key': 'THE BOLTHOLE' };

/** What they give for it, or gave: its picture and its name, with any money that comes with it said before it. */
function given({ errand, reward, standing }: FavourEntry): string {
  const purse = reward.items.length > 1 ? reward.items.find(({ itemId }) => itemId === 'money') : undefined;
  const things = OPENS[errand.id]
    ? [kitHouse('') + OPENS[errand.id]]
    : [
        ...(reward.pokemon ?? []).map(({ speciesId }) => itemIcon('poke-ball') + fireRedCaps(getSpeciesById(speciesId)?.name ?? speciesId)),
        ...reward.items.filter((item) => item !== purse).map(({ itemId, quantity }) => itemIcon(itemId) + escapeAttribute(findName(itemId, quantity))),
      ];
  const withIt = purse ? ` <span class="favour-purse">${findName(purse.itemId, purse.quantity)} +</span>` : '';
  return `<div class="favour-gives"><small>${standing === 'done' ? 'GAVE YOU' : 'GIVES YOU'}${withIt}</small>${things.map((thing) => `<span>${thing}</span>`).join('')}</div>`;
}

const pinned = (place: string): string => pixelPin(escapeAttribute(fireRedCaps(place)));

/** Along the foot: whichever of them is looked at, in a name and a line, and what they give. */
export function favourFoot(entry: FavourEntry | undefined): string {
  if (!entry) {
    return `<div class="kit-said"><p class="kit-name">FAVOURS</p><p class="kit-does">Nobody has a favour to ask yet.</p></div>`;
  }
  const { errand, standing } = entry;
  const who = escapeAttribute(fireRedCaps(errand.name));
  const theirs = pinned(favourGiverWhere(errand));
  if (!known(standing)) {
    return `<div class="kit-said"><p class="kit-name"><b>${who}</b></p><p class="kit-does">${standing === 'ask' ? 'Wants a word.' : 'After your next raid.'} ${theirs}</p></div>`;
  }
  const footprint = getItemById(errand.itemId)?.footprint ?? { width: 1, height: 1 };
  const does =
    standing === 'done'
      ? `${who} has it back.`
      : standing === 'home'
        ? `You have it! ${theirs}`
        : // Whose it is is said once: JOY'S MEDICINE BAG is not for JOY as well.
          `${saysWhose(missionTitle(errand)?.title ?? errandThing(errand), errand) ? '' : `${who} `}${pinned(errandPlace(errand))} ${pixelFootprint(footprint.width, footprint.height)}`;
  return `<div class="kit-said"><p class="kit-name">${thingNamed(entry)}</p><p class="kit-does">${does}</p></div>${given(entry)}`;
}

/** What is said of one of them to somebody who cannot see it. */
export function spokenFavour({ errand, standing }: FavourEntry): string {
  const thing = missionTitle(errand)?.title ?? errandThing(errand);
  // THE POLICEMAN is "the Policeman" in the middle of a sentence.
  const who = errand.name[0].toUpperCase() + errand.name.slice(1);
  return {
    home: `${who}: you have ${thing}`,
    'in-hand': `${who} is waiting for ${thing}`,
    ask: `${who} wants a word`,
    'ask-later': `${who} will ask again after your next raid`,
    done: `${who} has ${thing} back`,
  }[standing];
}

/** What is over somebody's head: the thing they lost, that they have something to say, or the thing itself once they have it. */
function over({ errand, standing }: FavourEntry): string {
  if (standing === 'done') {
    return `<span class="favour-held">${itemIcon(errand.itemId)}</span>`;
  }
  if (standing === 'ask') {
    return `<span class="favour-mark">${iconMarkup(WORLD_ICONS.favourAsk, '')}</span>`;
  }
  const inside = standing === 'ask-later' ? '<i class="favour-dots"></i>' : itemIcon(errand.itemId);
  return `<span class="favour-thought"><i class="favour-shine"></i><img class="favour-bubble" alt="" draggable="false" />${inside}</span>`;
}

export const favourSelector = (id: string): string => `[data-favour="${id}"]`;

function person(entry: FavourEntry, at: Feet, looked: boolean, touch: boolean, unit: number): string {
  const { errand, standing } = entry;
  const classes = ['favour-one', `is-${standing}`, looked ? 'is-looked-at' : ''].filter(Boolean).join(' ');
  // Whoever is nearer us stands in front, and whoever is looked at has their thought over everybody.
  const style = `--x:${at.x};--y:${at.y};--tip:${touch ? Math.ceil(FINGERTIP / unit - 0.01) : 22};--z:${Math.round(at.y)}`;
  return `<button type="button" class="${classes}" data-favour="${errand.id}" aria-label="${escapeAttribute(spokenFavour(entry))}" style="${style}"><i class="favour-figure" style="${figureStyle(castSheet(entry), 'down')}"></i>${over(entry)}</button>`;
}

export interface FavourRoomPeople {
  readonly you: FigureSheet;
  /** Whoever is at your heel, unless they are in their ball. */
  readonly partner?: FigureSheet;
}

/** The whole of it: everybody who is waiting, everybody who is not, you in front of them, and the foot. */
export function favourRoomMarkup(room: FavourRoom, entries: readonly FavourEntry[], looked: string | undefined, { you, partner }: FavourRoomPeople, touch: boolean): string {
  const [asking, helped] = [entries.filter(({ standing }) => isAsking(standing)), entries.filter(({ standing }) => !isAsking(standing))];
  const stood = (some: readonly FavourEntry[], places: readonly Feet[]): string =>
    some.map((entry, index) => person(entry, places[index], entry.errand.id === looked, touch, room.unit)).join('');
  const figure = (sheet: FigureSheet, name: string, at: Feet): string =>
    `<i class="favour-figure ${name}" style="${figureStyle(sheet, 'up')};--x:${at.x};--y:${at.y};--z:${Math.round(at.y)}"></i>`;
  return kitRoomScreen(
    room,
    { touch, boards: [], foot: favourFoot(entries.find(({ errand }) => errand.id === looked)) },
    `<div class="favour-people" style="--thought:${THOUGHT};--up:${THOUGHT_UP}">${stood(asking, room.asking)}${stood(helped, room.helped)}${figure(you, 'favour-you', partner ? room.you : { ...room.you, x: room.width / 2 })}${partner ? figure(partner, 'favour-partner', room.partner) : ''}</div>`,
  );
}

/** Which way somebody in the middle turns to look at one of them. */
export function turnedTo(from: Feet, to: Feet): Direction {
  const [across, up] = [to.x - from.x, from.y - to.y];
  return Math.abs(across) <= Math.max(16, up) ? 'up' : across < 0 ? 'left' : 'right';
}
