import { DOJO_LEVEL } from '../arena/boutRules';
import { STREAK_TO_CHALLENGE, type DojoFoe } from '../arena/classes';
import { sideOn, type ArenaMat, type WhoGoesRoom } from '../base/arenaMatArt';
import type { Direction } from '../movement/gridMovement';
import { CHARACTER_FRAME_HEIGHT, CHARACTER_FRAME_WIDTH, getIdleFrame } from '../playerFrames';
import type { Pokemon } from '../pokemon';
import { levelText } from '../pokemon/levelText';
import { SPECIES_BY_ID } from '../pokemon/species';
import { publicAssetUrl } from '../publicAssetUrl';
import { characterDesignAssetPath, type CharacterDesignId } from '../world/characterDesigns';
import { turnedRound } from './dayCareYard';
import { boxAt, kitFoot, kitRoomScreen, kitSaid, type KitPress } from './kitRoomView';
import { dropTarget } from './menuDrag';
import { escapeAttribute, pixelPokemonName, pixelPortrait } from './pixelUi';
import { figureStyle, type FigureSheet } from './roomFigures';
import { even, moreMarkup, oneMarkup, pokemonTypeBadges, standAt, type TeamOne } from './teamView';

/**
 * THE BATTLE ARENA's counter (23 Dec 2026): everybody you can fight today stood
 * along the wall, and whoever the cursor is on a step out from them with theirs
 * on the mat, across from yours. The place is painted (`base/arenaMatArt.ts`);
 * this is who is in it and the line along the foot, and
 * `scenes/DojoCounterScene.ts` answers the presses.
 *
 * It was three pages one after another: HOW WILL YOU FIGHT?, WHO WILL YOU
 * FIGHT? and a list of everybody you own. The cup and the balls on loan hang on
 * the wall over the regulars, and who goes is a room of its own (`whoGoesScreen`)
 * that nobody has to go through to have a bout.
 */

/** Somebody of theirs, off the sheet they walk about the harbour in. */
export const walkingSheet = (url: string): FigureSheet => ({
  url,
  columns: 4,
  width: CHARACTER_FRAME_WIDTH,
  height: CHARACTER_FRAME_HEIGHT,
  sheetHeight: CHARACTER_FRAME_HEIGHT * 4,
  frame: (facing: Direction) => getIdleFrame(facing, 4),
});

export const stockSheet = (id: CharacterDesignId): FigureSheet => walkingSheet(publicAssetUrl(characterDesignAssetPath(id)));

/** One of those along the wall. */
export interface MatFoe {
  readonly foe: DojoFoe;
  readonly sheet: FigureSheet;
  /** Beaten since you last lost: another win over them brings the BLACK BELT no nearer. */
  readonly beaten: boolean;
  /** The BLACK BELT, once he will have you: he cannot stand still. */
  readonly keen: boolean;
}

export interface ArenaMatView {
  readonly room: ArenaMat;
  readonly touch: boolean;
  readonly foes: readonly MatFoe[];
  readonly cup: string;
  readonly mine: readonly Pokemon[];
  /** There is somebody at home to go in for one of them. */
  readonly choice: boolean;
}

const kinds = (team: readonly string[]): string => team.map((id) => SPECIES_BY_ID[id]?.name.toUpperCase() ?? id).join(', ');
const names = (team: readonly Pokemon[]): string => team.map((pokemon) => pokemon.name).join(', ');

/** Under somebody's feet and to either side of them, so a press anywhere on them is theirs. */
const UNDER_THEM = 5;

export function arenaMatScreen({ room, touch, foes, cup, mine, choice }: ArenaMatView): string {
  const { place } = room;
  const along = foes
    .map(({ foe, sheet, beaten, keen }, at) => {
      const feet = room.row[at];
      const box = { x: feet.x - Math.floor(place.width / 2), y: feet.y + UNDER_THEM - place.height, ...place };
      return `<button type="button" class="arena-one${keen ? ' is-keen' : ''}" data-opponent="${escapeAttribute(foe.id)}" aria-label="${escapeAttribute(`${foe.name}: ${kinds(foe.team)}`)}" style="${boxAt(box)}"><i class="arena-figure" style="${figureStyle(sheet, 'down')}"></i>${beaten ? '<i class="arena-won" role="img" aria-label="Beaten"></i>' : ''}</button>`;
    })
    .join('');
  const board = (mode: string, name: string, box: ArenaMat['rack']): string =>
    `<button type="button" class="arena-board" data-mode="${mode}" aria-label="${escapeAttribute(name)}" style="${boxAt(box)}"></button>`;
  return kitRoomScreen(
    room,
    { touch, boards: [] },
    `${board('rental', 'Rentals', room.rack)}${board('cup', cup, room.cupBoard)}${along}<span class="arena-theirs" data-theirs-stand></span>${yoursMarkup(room, mine, choice)}`,
  );
}

/** As in a battle: 64 across, stood with the middle of its feet there. */
const bigAt = (at: { readonly x: number; readonly y: number }, dexId: number): string => standAt({ ...at, tall: 60 }, 64, dexId);

/** Theirs, as many as yours are, looking out at them. */
export function theirsMarkup(room: ArenaMat, team: readonly string[], count: number): string {
  const going = team.slice(0, Math.max(1, count)).flatMap((id) => SPECIES_BY_ID[id] ?? []);
  return sideOn(room, 'theirs', going.length)
    .map((feet, at) => `<span class="team-one is-home arena-big" style="${bigAt(feet, going[at].dexId)}">${pixelPortrait(going[at].dexId, going[at].name)}</span>`)
    .reverse()
    .join('');
}

/** Yours with their backs to us, all of them one thing to press: who goes. */
function yoursMarkup(room: ArenaMat, mine: readonly Pokemon[], choice: boolean): string {
  const { yours, apart } = room;
  const wide = Math.min(mine.length < 2 ? 64 : apart * (mine.length - 1) + 64, room.width);
  const box = { x: Math.max(0, Math.min(room.width - wide, Math.round(yours.x - wide / 2))), y: yours.y - 52, width: wide, height: 52 };
  const stood = sideOn(room, 'yours', mine.length)
    .map((feet, at) => {
      const { dexId } = mine[at].base;
      return `<span class="team-one is-home arena-big" style="${bigAt({ x: feet.x - box.x, y: feet.y - box.y }, dexId)}">${turnedRound(mine[at])}</span>`;
    })
    .reverse()
    .join('');
  return choice
    ? `<button type="button" class="arena-yours" data-pick-team aria-label="${escapeAttribute(`Who goes: ${names(mine) || 'nobody yet'}`)}" style="${boxAt(box)}">${stood}</button>`
    : `<span class="arena-yours" style="${boxAt(box)}">${stood}</span>`;
}

/** What the foot is about. */
export type MatLook =
  | { readonly kind: 'foe'; readonly one: MatFoe; readonly run: number; readonly refusal: string | null }
  | { readonly kind: 'cup'; readonly name: string; readonly rule: string }
  | { readonly kind: 'rental'; readonly going: string | undefined }
  | { readonly kind: 'mine' };

export interface MatFootAsk {
  readonly look: MatLook;
  readonly mine: readonly Pokemon[];
  readonly choice: boolean;
  readonly touch: boolean;
  readonly said?: string;
}

/** A gold square a win, as on the class board over them. */
const runMarkup = (won: number): string =>
  `<span class="arena-run" role="img" aria-label="${won} of ${STREAK_TO_CHALLENGE}">${Array.from({ length: STREAK_TO_CHALLENGE }, (_, at) => `<i class="arena-won${at < won ? '' : ' is-not-yet'}"></i>`).join('')}</span>`;

const strong = (name: string): string => `<strong class="px-name">${escapeAttribute(name)}</strong>`;

/** Along the foot: whoever has stepped out, and the press that has them fight. */
export function arenaMatFoot({ look, mine, choice, touch, said }: MatFootAsk): string {
  const goes: readonly KitPress[] = choice ? [{ deed: 'who', key: 'T', word: 'Who goes', quiet: true }] : [];
  switch (look.kind) {
    case 'cup':
      return kitFoot(strong(look.name), said ? kitSaid(said) : escapeAttribute(look.rule), [{ deed: 'look', key: 'ENTER', word: 'Look' }], touch);
    case 'rental':
      return kitFoot(strong('RENTALS'), said ? kitSaid(said) : (look.going ?? 'Three on loan for the day.'), [{ deed: 'look', key: 'ENTER', word: 'Look' }], touch);
    case 'mine':
      return kitFoot(strong('WHO GOES'), escapeAttribute(names(mine)), [{ deed: 'who', key: 'ENTER', word: 'Change' }], touch);
    case 'foe': {
      const { foe, beaten } = look.one;
      const off = look.refusal !== null || mine.length === 0;
      const how = said
        ? kitSaid(said)
        : look.refusal !== null
          ? 'Three in a row first.'
          : beaten
            ? 'Beaten this run.'
            : `Everybody at ${levelText(DOJO_LEVEL)}.`;
      return kitFoot(`${strong(foe.name)}${foe.belt && look.refusal !== null ? runMarkup(look.run) : ''}`, how, [{ deed: 'fight', key: 'ENTER', word: 'Fight', off }, ...goes], touch);
    }
  }
}

/* --- Who goes ---------------------------------------------------------------- */

/** One of the player's, as they would stand on the mat, and why they may not. */
export interface ArenaOne extends TeamOne {
  readonly refusal: string | null;
}

export interface WhoGoesView {
  readonly room: WhoGoesRoom;
  readonly touch: boolean;
  readonly title: string;
  /** Who is going, the first to fight first. */
  readonly going: readonly ArenaOne[];
  /** The page of the boards that is open: a place each, with nobody in some of them. */
  readonly home: readonly (ArenaOne | null)[];
  readonly turnsPage: boolean;
}

export function whoGoesScreen({ room, touch, title, going, home, turnsPage }: WhoGoesView): string {
  const toTheMat = dropTarget('side', 'team');
  const toTheBoards = dropTarget('side', 'boxes');
  const wide = even(room.pitch - 4);
  const inTheRings = room.rings.map((ring, at) => (going[at] ? oneMarkup(going[at], ring, even(room.ring - 4), 'is-home', toTheMat) : '')).join('');
  const stood = room.places
    .map((stand, at) => {
      const one = home[at];
      return one ? oneMarkup(one, stand, wide, `is-home${one.refusal === null ? '' : ' is-no'}`, toTheBoards) : '';
    })
    .join('');
  return kitRoomScreen(
    room,
    { ...(room.signed ? { title } : {}), touch, boards: [] },
    `<div class="team-lawn" ${toTheMat} style="${boxAt(room.mat)}"></div><div class="team-lawn" ${toTheBoards} style="${boxAt(room.boards)}"></div>${inTheRings}${stood}${turnsPage ? moreMarkup(room.places, wide) : ''}<div class="team-mark" data-mark hidden></div>`,
  );
}

/** Along the foot: the one the cursor is on, and whether they are going. `ring` is which of the three is theirs. */
export function whoGoesFoot(one: ArenaOne | undefined, ring: number | null, touch: boolean, said?: string): string {
  if (!one) {
    return '';
  }
  const { pokemon, refusal } = one;
  const no = ring === null ? refusal : null;
  const presses: readonly KitPress[] =
    ring === null
      ? [{ deed: 'act', key: 'ENTER', word: 'Bring', off: no !== null }]
      : [{ deed: 'act', key: 'ENTER', word: 'Leave out', undoes: true }, ...(ring > 0 ? [{ deed: 'first', key: 'L', word: 'Go first', quiet: true }] : [])];
  const how = said ?? no;
  return kitFoot(`${pixelPokemonName(pokemon)} <small>${levelText(pokemon.level)}</small>`, how === null || how === undefined ? `<span class="team-how">${pokemonTypeBadges(pokemon)}</span>` : kitSaid(how), presses, touch);
}

/** Said to somebody who would be a fourth. */
export const THREE_ARE_GOING = 'Only three can go.';
