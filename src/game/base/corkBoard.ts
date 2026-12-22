import { isFirstRaid } from '../hub/firstRaid';
import { errandDistrict, errandRewardFor, errandThing, errandsInHand, oakRemindsOf, type Errand } from '../hub/errands';
import { getItemById, itemNameFor, type ItemId } from '../items';
import { linkKey, STEP_DIRECTIONS, type GridPosition } from '../movement/gridMovement';
import type { RaidContract } from '../objectives/contracts';
import { jobPicture } from '../objectives/jobPicture';
import { boardContracts } from '../objectives/standingBoard';
import { getSpeciesById } from '../pokemon/species';
import type { RestoredGame } from '../save/SaveManager';
import { fireRedCaps } from '../ui/fireRedCaps';
import { BRIEFING_ICONS, iconMarkup, itemIcon, itemIconName } from '../ui/icons';
import { pixelMonIcon } from '../ui/monIcon';
import { missionRibbonMarkup } from '../ui/missionRibbon';
import { pixelScreen } from '../ui/pixelUi';
import { RIDE_NOUNS, rideOnMap } from '../world/exitVehicles';
import { extractionPointsOn } from '../world/extractionPoints';
import { placedAreaAt } from '../world/mapAreas';
import { getWorldMap, type WorldMapDefinition, type WorldMapId } from '../worldMap';
import { missionTitle, type MissionTitle } from './bankMissions';
import { oakExplainsStakes, rumourNotices } from './labBoard';

/**
 * Oak's cork board, looked at close: every job and favour a slip of paper with
 * a picture on it, pinned to the cork (the captain's pick of 3 Dec 2026, "the
 * cork board as picture slips").
 *
 * The board was read out, a notice a box: "THE CASE: Find the blue case in
 * Greystone Vale and carry it home." and then "Only one bike can carry it
 * home. Reward: 1× Mooring rope, waiting at base." for each, which with two
 * jobs, a favour and a rumour was eight boxes to press through, and the
 * captain's "walls of text". A slip says the same as pictures: what the thing
 * is and how many, where it is as a red pin on a little map of the place as
 * this save has walked it, the one ride that carries it as a green pin, and
 * what it pays as the things themselves. Oak says one line about the slip the
 * cursor is on, under the board, and no more.
 *
 * Nothing on it is chosen: a job is taken by where a raid drops in, and a
 * favour face to face. It is a thing to look at, as the wall map beside it is.
 */

/** One thing a slip pays, drawn as itself. */
export type SlipPay =
  | { readonly kind: 'item'; readonly itemId: string; readonly name: string; readonly quantity: number }
  | { readonly kind: 'pokemon'; readonly speciesId: string; readonly name: string; readonly level: number };

export interface BoardSlip {
  /** `job-<contract id>` or `favour-<errand id>`: what the cursor remembers it by. */
  readonly id: string;
  /** A favour is on blue paper. */
  readonly kind: 'job' | 'favour';
  readonly name: string;
  /**
   * A favour that is one of the harbour's missions: its name is written on
   * Oak's red ribbon and the slip is sealed in red wax rather than pinned.
   */
  readonly mission?: MissionTitle;
  /** The thing, as an icon file's name. */
  readonly icon: string;
  /** How many of it, where that is more than one: three signposts, two Potions. */
  readonly count?: number;
  readonly mapId: WorldMapId;
  /** Where on that map, as red pins. */
  readonly pins: readonly GridPosition[];
  /** The one ride that carries it home: a green pin, and BY BIKE ONLY. */
  readonly ride?: { readonly noun: string; readonly at: GridPosition };
  /** How much tougher the hunter is for it: none, one mark or two. */
  readonly tougher: number;
  readonly pay: readonly SlipPay[];
  /** Oak's one line about it. */
  readonly say: string;
}

export interface CorkBoard {
  readonly slips: readonly BoardSlip[];
  /** Rumours heard, each a torn scrap in the corner: the words as they were heard. */
  readonly scraps: readonly string[];
}

/**
 * Where a tile is on a picture of its map. A picture shows the outdoors alone
 * (`pictureSize`), and a room lies beside it in the grid, so a thing indoors is
 * pinned at the door a player goes in by: out through the room's ways until one
 * comes out of doors.
 */
export function pinnedOutdoors(map: Pick<WorldMapDefinition, 'width' | 'areas' | 'links'>, tile: GridPosition): GridPosition {
  const { areas, links } = map;
  if (!areas || !links) {
    return tile;
  }
  let at = tile;
  for (let hop = 0; hop < 4; hop += 1) {
    const room = placedAreaAt(areas, at);
    if (!room || room.id === undefined) {
      return at;
    }
    const { rect } = room;
    const ways: GridPosition[] = [];
    for (let y = rect.y; y < rect.y + rect.height; y += 1) {
      for (let x = rect.x; x < rect.x + rect.width; x += 1) {
        for (let direction = 0; direction < STEP_DIRECTIONS.length; direction += 1) {
          const to = links.get(linkKey(y * map.width + x, direction));
          const out = to === undefined ? undefined : { x: to % map.width, y: Math.floor(to / map.width) };
          if (out && placedAreaAt(areas, out) !== room) {
            ways.push(out);
          }
        }
      }
    }
    const next = ways.find((way) => placedAreaAt(areas, way)?.id === undefined) ?? ways[0];
    if (!next) {
      return at;
    }
    at = next;
  }
  return at;
}

const NUMBER_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];
const numberWord = (count: number): string => NUMBER_WORDS[count] ?? String(count);

/** The one ride a job must go home on, and where it stands. */
function jobRide(contract: RaidContract): BoardSlip['ride'] {
  const exit = contract.requiredExitLabel
    ? extractionPointsOn(contract.mapId).find((point) => point.label === contract.requiredExitLabel)
    : undefined;
  const map = getWorldMap(contract.mapId);
  return exit ? { noun: RIDE_NOUNS[rideOnMap(map, exit.position).vehicle], at: pinnedOutdoors(map, exit.position) } : undefined;
}

/** Oak's one line about a job: what to do, in the words the raid uses. */
function jobSay(contract: RaidContract, ride: BoardSlip['ride']): string {
  const only = ride ? ` Only one ${ride.noun} can carry it home!` : '';
  const carried = contract.markers[0]?.carriedIn?.[0];
  if (contract.sealedBehind) {
    return `${contract.sealedBehind.bossName} keeps my box behind a gate. Win the battle to open it!`;
  }
  switch (contract.standingTemplate) {
    case 'survey':
      return `Find my ${numberWord(contract.markers.length).toLowerCase()} signposts. Touch each one, then come home!`;
    case 'dispatch':
      return `A blue case is lost out there.${only || ' Bring it home!'}`;
    case 'resupply':
      return carried
        ? // Named as the raid names it (`fireRedCaps`): "Two POKÉ BALLS for my
          // box." stood over the box's "NEEDS 2 POKé BALLS" (the AI-stank hunt, 7 Dec 2026).
          `${numberWord(carried.quantity)} ${fireRedCaps(itemNameFor(carried.itemId, carried.quantity))} for my box. I'll pay you back better!`
        : `${contract.description}.`;
    default:
      // A job written by hand (the first maps' chain): its own sentence.
      return `${contract.description}.${only}`;
  }
}

function jobSlip(contract: RaidContract): BoardSlip {
  const ride = jobRide(contract);
  return {
    id: `job-${contract.id}`,
    kind: 'job',
    name: fireRedCaps(contract.name),
    ...jobPicture(contract),
    mapId: contract.mapId,
    pins: contract.markers.map((marker) => pinnedOutdoors(getWorldMap(contract.mapId), marker.position)),
    ...(ride ? { ride } : {}),
    tougher: Math.max(0, Math.min(2, contract.hunterPressure ?? 0)),
    pay: [
      ...contract.reward.items.map(({ itemId, quantity }) => ({
        kind: 'item' as const,
        itemId,
        name: getItemById(itemId)?.displayName ?? itemId,
        quantity,
      })),
      ...(contract.reward.pokemon ?? []).map(({ speciesId, level }) => ({
        kind: 'pokemon' as const,
        speciesId,
        name: getSpeciesById(speciesId)?.name ?? speciesId,
        level,
      })),
    ],
    say: jobSay(contract, ride),
  };
}

/** The middle of the place a favour's thing lies in: it is laid on a new tile of it every raid. */
function favourPins(errand: Errand): readonly GridPosition[] {
  const [area] = errandDistrict(errand)?.areas ?? [];
  return area ? [{ x: Math.floor(area.x + area.width / 2), y: Math.floor(area.y + area.height / 2) }] : [];
}

function favourSlip(errand: Errand, home: boolean, holds: (itemId: ItemId) => boolean): BoardSlip {
  const reward = errandRewardFor(errand, holds);
  const mission = missionTitle(errand);
  return {
    id: `favour-${errand.id}`,
    kind: 'favour',
    name: mission?.title ?? errandThing(errand).toUpperCase(),
    ...(mission ? { mission } : {}),
    icon: itemIconName(errand.itemId),
    mapId: errand.mapId,
    // Home, it is in the chest: there is nowhere out there to point at.
    pins: home ? [] : favourPins(errand),
    tougher: 0,
    pay: [
      ...reward.items.map(({ itemId, quantity }) => ({
        kind: 'item' as const,
        itemId,
        name: getItemById(itemId)?.displayName ?? itemId,
        quantity,
      })),
      ...(reward.pokemon ?? []).map(({ speciesId, level }) => ({
        kind: 'pokemon' as const,
        speciesId,
        name: getSpeciesById(speciesId)?.name ?? speciesId,
        level,
      })),
    ],
    say: oakRemindsOf(errand, home),
  };
}

/** Everything pinned to the board: the jobs, the favours in hand, and the rumours heard. */
export function corkBoard(game: Pick<RestoredGame, 'raidProgress' | 'stash'>): CorkBoard {
  // The board as it stands once Oak has said what his signposts are: he says
  // it as the board is walked up to (`BaseScene.readTheBoard`), and THREE
  // POSTS is pinned up by the time it is looked at.
  const progress = oakExplainsStakes(game.raidProgress)
    ? { ...game.raidProgress, firstWordsHeard: [...(game.raidProgress.firstWordsHeard ?? []), 'stakes'] }
    : game.raidProgress;
  // Most hunter first, as the board has always led with what it pays most for.
  const jobs = isFirstRaid(progress)
    ? []
    : [...boardContracts(progress)].sort((a, b) => (b.hunterPressure ?? 0) - (a.hunterPressure ?? 0));
  const holds = (itemId: ItemId): boolean => game.stash.itemCount(itemId) > 0;
  return {
    slips: [
      ...jobs.map(jobSlip),
      ...errandsInHand(game.raidProgress).map((errand) => favourSlip(errand, holds(errand.itemId), holds)),
    ],
    scraps: rumourNotices(game.raidProgress).map((notice) => notice.line),
  };
}

function payMarkup(pay: SlipPay): string {
  if (pay.kind === 'pokemon') {
    const icon = pixelMonIcon({ name: pay.name, currentHp: 1, maxHp: 1, base: { id: pay.speciesId } });
    return `<span class="cork-pay-thing is-mon">${icon}</span>`;
  }
  const count = pay.quantity > 1 ? `<span class="cork-count">×${pay.quantity}</span>` : '';
  return `<span class="cork-pay-thing">${itemIcon(pay.itemId, pay.name)}${count}</span>`;
}

/** What a screen reader is told a slip is: everything the pictures say, as a sentence. */
function slipLabel(slip: BoardSlip): string {
  const pay = slip.pay
    .map((each) => (each.kind === 'pokemon' ? `a level ${each.level} ${each.name}` : `${each.quantity} ${each.name}`))
    .join(' and ');
  const hunter = slip.tougher === 0 ? '' : slip.tougher === 1 ? ' The hunter is tougher.' : ' The hunter is much tougher.';
  const kind = slip.mission ? `, mission ${slip.mission.number}` : slip.kind === 'favour' ? ', a favour' : '';
  return `${slip.name}${kind}. ${slip.say}${hunter}${pay ? ` Reward: ${pay}.` : ''}`;
}

function slipMarkup(slip: BoardSlip, first: boolean): string {
  const count = slip.count !== undefined && slip.count > 1 ? `<span class="cork-count is-thing">×${slip.count}</span>` : '';
  const ride = slip.ride ? `<span class="cork-ride">BY ${slip.ride.noun.toUpperCase()} ONLY</span>` : '';
  // A red tag on the corner for a tougher hunter, two for a much tougher one:
  // FireRed's "!" over a trainer who has seen you. The board said it as a sentence.
  const tougher = slip.tougher > 0 ? `<span class="cork-tougher" aria-hidden="true">${'<i></i>'.repeat(slip.tougher)}</span>` : '';
  const map = slip.pins.length > 0 || slip.ride ? `<canvas class="cork-map" data-cork-map="${slip.id}" aria-hidden="true"></canvas>` : `<span class="cork-map is-home" aria-hidden="true">${iconMarkup(BRIEFING_ICONS.home, '')}</span>`;
  // A mission is sealed in Oak's red wax and named on his ribbon; anything else is pinned and named in ink.
  const name = slip.mission ? `<strong class="cork-name is-ribbon">${missionRibbonMarkup(slip.mission, 'full')}</strong>` : `<strong class="cork-name">${slip.name}</strong>`;
  const pin = slip.mission ? '<span class="cork-pin is-seal" aria-hidden="true"></span>' : '<span class="cork-pin" aria-hidden="true"></span>';
  return `<button class="cork-slip${slip.kind === 'favour' ? ' is-favour' : ''}${slip.mission ? ' is-mission' : ''}" data-shows="${slip.id}" data-help="" aria-label="${escapeAttribute(slipLabel(slip))}"${
    first ? ' data-cursor-start' : ''
  }>${pin}${name}<span class="cork-thing" aria-hidden="true">${iconMarkup(slip.icon, '')}${count}</span>${map}${tougher}${ride}<span class="cork-pay" aria-hidden="true"><small>REWARD</small><span class="cork-pay-things">${slip.pay.map(payMarkup).join('')}</span></span></button>`;
}

function scrapMarkup(line: string, index: number, first: boolean): string {
  return `<button class="cork-slip cork-scrap" data-shows="scrap-${index}" data-help="" aria-label="${escapeAttribute(`A rumour. ${line}`)}"${
    first ? ' data-cursor-start' : ''
  }><span class="cork-pin is-green" aria-hidden="true"></span><strong class="cork-name">RUMOUR</strong><span class="cork-scribble" aria-hidden="true"></span></button>`;
}

function escapeAttribute(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

/** What the line under the board says when nothing is pinned to it. */
export const BARE_CORK_LINE = 'Nothing pinned up yet. Come back after a raid!';

/** The screen: the cork, its slips and scraps, and Oak's line about the one the cursor is on. */
export function corkBoardMarkup(board: CorkBoard, place = "Oak's lab"): string {
  const slips = board.slips.map((slip, index) => slipMarkup(slip, index === 0));
  const scraps = board.scraps.map((line, index) => scrapMarkup(line, index, slips.length === 0 && index === 0));
  const says = [
    ...board.slips.map((slip) => ({ id: slip.id, line: slip.say })),
    ...board.scraps.map((line, index) => ({ id: `scrap-${index}`, line })),
  ];
  // One box under the board, as a dialogue box is under the world: Oak's line
  // about the slip the cursor is on, and only that one.
  const lines =
    says.length === 0
      ? `<div class="cork-says"><span class="px-wrap">${BARE_CORK_LINE}</span></div>`
      : says
          .map(
            ({ id, line }, index) =>
              `<div class="px-detail cork-says" data-shown-by="${id}"${index === 0 ? '' : ' hidden'}><span class="px-wrap">${line}</span></div>`,
          )
          .join('');
  // The frame stays put and what is pinned inside it scrolls: a save that has
  // heard every rumour in the harbour has more scraps than a small window holds.
  const cork =
    says.length === 0
      ? '<div class="cork is-bare"></div>'
      : `<div class="cork"><div class="cork-pinned">${slips.join('')}${scraps.join('')}</div><div class="cork-foot" data-cork-foot></div></div>`;
  const pinned = `${cork}<div class="px-window px-plate cork-talk">${lines}<span class="cork-more" aria-hidden="true" hidden>OK ▼</span></div>`;
  return pixelScreen({
    title: 'The board',
    place,
    close: { attribute: 'data-cork-close' },
    body: `<main class="px-body cork-board">${pinned}</main>`,
    hints: 'ARROWS look · ESC back',
    // Nothing on it has help of its own: Oak's box is the answer, so the foot is the keys alone.
    keysOnly: true,
  });
}
