/**
 * TEAM's words and shapes (Olly, 22 Dec 2026): whoever is coming sat along the
 * red bench by the gate to the pit, the gold place first, and everybody who is
 * staying at home stood on the lawn in front of it. The place they are in is
 * painted (`base/teamRoomArt.ts`); this is who is in it and the one line along
 * the foot. `scenes/TeamScene.ts` answers the presses.
 *
 * There were two screens here, YOUR TEAM on P and THE CHEST's Pokémon tab, each
 * with a card of figures, a list, a find field and a line of keys. What moves
 * says the rest now: press somebody and they hop up on the bench.
 *
 * Phaser-free, so who is where is tested without a browser.
 */
import { BATTLE_PIC_COORDS } from '../pokemon/generated/battlePicCoords';
import { UNDERFOOT, type Stand, type TeamRoom } from '../base/teamRoomArt';
import { getHeldItem } from '../items';
import type { Pokemon } from '../pokemon';
import { levelText } from '../pokemon/levelText';
import { fireRedCaps } from './fireRedCaps';
import { iconMarkup, itemIcon } from './icons';
import { boxAt, kitFoot, kitHouse, kitRoomScreen, kitSaid, type KitPress } from './kitRoomView';
import { dragSource, dropTarget } from './menuDrag';
import { pixelMonIcon } from './monIcon';
import { escapeAttribute, pixelHpBar, pixelPokemonName, pixelPortrait, pixelStatBar, pixelTypeBadge, STAT_BAR_TOP } from './pixelUi';
import { experienceProgress, formatExperience } from './pokemonSummary';

/** One of the player's Pokémon, as the screen stands them. */
export interface TeamOne {
  readonly id: string;
  readonly pokemon: Pokemon;
  /** RESCUE brings them home whatever happens. */
  readonly safe?: boolean;
  /** Out on a raid in another window, so nothing here can move them. */
  readonly away?: boolean;
  /** Walks about the garden by the house: only said where that is chosen. */
  readonly garden?: boolean;
}

/** What is held up over somebody: a thing to give them, or somebody to go in for them. */
export type InHand = { readonly kind: 'gift'; readonly itemId: string } | { readonly kind: 'one'; readonly id: string };

export interface TeamScreen {
  readonly room: TeamRoom;
  /** Played by finger: nothing is said of keys. */
  readonly touch: boolean;
  /** Who is coming, the first to fight first. */
  readonly bench: readonly TeamOne[];
  /** The page of the lawn that is open: a place each, with nobody in some of them. */
  readonly lawn: readonly (TeamOne | null)[];
  /** The lawn holds more than it shows: its last place is the arrow on to the rest. */
  readonly turnsPage: boolean;
  readonly bag: boolean;
  readonly rescue: boolean;
  /** Something is held up for one of them, so pressing one is choosing who. */
  readonly hand?: InHand;
}

/** Kept to an even count, so the middle of it is on a pixel. */
export const even = (wide: number): number => wide - (wide % 2);

const spokenName = ({ pokemon }: TeamOne): string => `${pokemon.name}, level ${pokemon.level}`;

/** The side of a front sprite. */
const SPRITE = 64;

/**
 * Where one of them stands: `--sink` is how far their picture goes under their
 * feet, for its empty rows, or over them when they fly, and `--head` how far up
 * the top of them is.
 */
export function standAt(stand: Stand, wide: number, dexId = 0): string {
  const [under, , lift] = BATTLE_PIC_COORDS[dexId] ?? [0, 0, 0, 0];
  return `--x:${stand.x};--y:${stand.y};--wide:${wide};--tall:${stand.tall};--under:${UNDERFOOT};--sink:${under - lift};--head:${headOf(dexId)}`;
}

/** How far the top of somebody's head is over the ground they stand on. */
export function headOf(dexId: number): number {
  const [under, , lift, over] = BATTLE_PIC_COORDS[dexId] ?? [0, 0, 0, 0];
  return SPRITE - under + lift - over;
}

/** One of them stood on their place, to be pressed: on TEAM's bench or its lawn, or on THE DAY-CARE's. */
export function oneMarkup(one: TeamOne, stand: Stand, wide: number, place: string, target: string, hand?: InHand): string {
  const { pokemon } = one;
  const held = getHeldItem(pokemon.heldItemId);
  const classes = [
    'team-one',
    place,
    pokemon.isFainted ? 'is-fainted' : '',
    one.away ? 'is-away' : '',
    hand?.kind === 'one' && hand.id === one.id ? 'is-lifted' : '',
  ].filter(Boolean);
  const marks = [
    one.safe ? kitHouse('Safe') : '',
    one.garden ? '<span class="team-flower is-out" role="img" aria-label="In the garden"></span>' : '',
    held ? `<span class="team-holds">${itemIcon(held.id, held.displayName)}</span>` : '',
    pokemon.currentHp < pokemon.maxHp ? pixelHpBar(pokemon.currentHp, pokemon.maxHp, 24) : '',
  ].join('');
  return `<button type="button" class="${classes.join(' ')}" data-mon="${escapeAttribute(one.id)}" ${one.away || hand ? '' : dragSource('one', one.id)} ${target} aria-label="${escapeAttribute(spokenName(one))}" style="${standAt(stand, wide, pokemon.base.dexId)}">${pixelPortrait(pokemon.base.dexId, pokemon.name, pokemon.shiny)}${marks}</button>`;
}

/** The arrow on to the rest of them, on the lawn's last place. */
export const moreMarkup = (places: readonly Stand[], wide: number): string =>
  `<button type="button" class="kit-more team-more" data-lawn-page aria-label="More" style="${standAt(places[places.length - 1], wide)}"></button>`;

/** The whole screen: what hangs from the rail, the bench, the lawn, and the foot for the one the cursor is on. */
export function teamScreen(view: TeamScreen): string {
  const { room, touch, bench, lawn } = view;
  const seat = even(room.seat - 2);
  const seats = room.seats
    .map((stand, index) => {
      const one = bench[index];
      const target = dropTarget('seat', index);
      return one
        ? oneMarkup(one, stand, seat, 'is-coming', target, view.hand)
        : `<span class="team-seat" data-seat="${index}" ${target} style="${standAt(stand, seat)}"></span>`;
    })
    .join('');
  const wide = even(room.pitch - 4);
  const ones = room.places
    .map((stand, index) => {
      const one = lawn[index];
      return one ? oneMarkup(one, stand, wide, 'is-home', dropTarget('lawn', 'all'), view.hand) : '';
    })
    .join('');
  const more = view.turnsPage ? moreMarkup(room.places, wide) : '';
  return kitRoomScreen(
    room,
    {
      title: 'Team',
      touch,
      boards: [
        ...(view.rescue ? [{ side: 'left', attribute: 'data-rescue-open', key: touch ? null : 'H', word: 'Rescue', icon: iconMarkup('home', '') } as const] : []),
        ...(view.bag ? [{ side: 'right', attribute: 'data-bag-open', key: touch ? null : 'B', word: 'Bag', icon: itemIcon('raid-pack') } as const] : []),
      ],
    },
    `<div class="team-lawn" data-lawn ${dropTarget('lawn', 'all')} style="${boxAt(room.lawn)}"></div>${seats}${ones}${more}<div class="team-mark" data-mark hidden></div>`,
  );
}

/** Somebody at home, pale, on the place one press would sit them on: seen before it is pressed, as BAG shows a thing. */
export function palePicture({ pokemon }: TeamOne): string {
  const [under, , lift] = BATTLE_PIC_COORDS[pokemon.base.dexId] ?? [0, 0, 0, 0];
  return `<span class="team-pale" style="--sink:${under - lift}">${pixelPortrait(pokemon.base.dexId, pokemon.name, pokemon.shiny)}</span>`;
}

/** What is held up over whoever the cursor is on: the thing to give them, or a little one of whoever would go in for them. */
export function inHandPicture(hand: InHand | undefined, who: (id: string) => TeamOne | undefined): string {
  const one = hand?.kind === 'one' ? who(hand.id) : undefined;
  const picture = hand?.kind === 'gift' ? itemIcon(hand.itemId) : one ? pixelMonIcon(one.pokemon, { figure: true }) : '';
  return picture ? `<span class="team-hand">${picture}</span>` : '';
}

export interface TeamFootOptions {
  /** Which place on the bench is theirs, or null for one of those at home. */
  readonly seat: number | null;
  /** How many are on it. */
  readonly coming: number;
  readonly touch: boolean;
  readonly hand?: InHand;
  /** The garden by the house is chosen here. */
  readonly gardens?: boolean;
  /** Something to be said of them, in place of how they are. */
  readonly said?: string;
}

/** Why a thing cannot be given to them, in the one word its press has room for. */
export function giveRefusal(itemId: string, one: TeamOne): string | null {
  return one.away ? 'On a raid' : one.pokemon.heldItemId === itemId ? 'Has one' : null;
}

export function teamPresses(one: TeamOne, options: TeamFootOptions): readonly KitPress[] {
  const { seat, coming, hand, touch } = options;
  const back: KitPress[] = touch ? [{ deed: 'back', key: 'ESC', word: 'Back', quiet: true }] : [];
  if (hand?.kind === 'gift') {
    const no = giveRefusal(hand.itemId, one);
    return [no === null ? { deed: 'act', key: 'ENTER', word: 'Give' } : { deed: 'act', key: 'ENTER', word: no, off: true }, ...back];
  }
  if (hand) {
    return [{ deed: 'act', key: 'ENTER', word: 'Swap' }, ...back];
  }
  const look: KitPress = { deed: 'look', key: 'E', word: 'Look', quiet: true };
  if (one.away) {
    return [{ deed: 'act', key: 'ENTER', word: 'On a raid', off: true }, look];
  }
  if (seat !== null) {
    return [
      coming > 1 ? { deed: 'act', key: 'ENTER', word: 'Stay home', undoes: true } : { deed: 'act', key: 'ENTER', word: 'Coming', off: true },
      ...(seat > 0 ? [{ deed: 'first', key: 'L', word: 'Go first', quiet: true }] : []),
      look,
    ];
  }
  return [
    one.pokemon.isFainted ? { deed: 'act', key: 'ENTER', word: 'Fainted', off: true } : { deed: 'act', key: 'ENTER', word: 'Come along' },
    ...(options.gardens ? [{ deed: 'garden', key: 'G', word: one.garden ? 'Bring in' : 'Garden', quiet: true, picture: '<i class="team-flower"></i>' }] : []),
    look,
  ];
}

/** Along the foot: the one the cursor is on, how they are, and the presses for them. */
export function teamFoot(one: TeamOne | undefined, options: TeamFootOptions): string {
  if (!one) {
    return '';
  }
  const { pokemon } = one;
  return kitFoot(
    `${pixelPokemonName(pokemon)} <small>${levelText(pokemon.level)}</small>${one.safe ? kitHouse('Safe') : ''}`,
    options.said === undefined ? `<span class="team-how">${pixelHpBar(pokemon.currentHp, pokemon.maxHp)}${pokemonTypeBadges(pokemon)}</span>` : kitSaid(options.said),
    teamPresses(one, options),
    options.touch,
  );
}

/** Said to the one press that would leave nobody going. */
export const LAST_ONE_STAYS = 'Somebody has to go.';

// -- a closer look ------------------------------------------------------------------------------------------

/** A Pokémon's figures: their health, their five stats and how far to the next level as bars, and their moves as type chips. */
export function pokemonCardFigures(pokemon: Pokemon): string {
  const { stats } = pokemon;
  const top = Math.max(STAT_BAR_TOP, stats.attack, stats.defense, stats.spAttack, stats.spDefense, stats.speed);
  const progress = experienceProgress(pokemon);
  const next = progress.atTopOfCurve
    ? '<span class="px-stat"><span>EXP</span><span class="px-stat-n">TOP</span></span>'
    : pixelStatBar('EXP', progress.intoLevel, progress.levelSpan, 'is-xp').replace(
        `<span class="px-stat-n">${progress.intoLevel}</span>`,
        `<span class="px-stat-n">${formatExperience(progress.intoLevel)}/${formatExperience(progress.levelSpan)}</span>`,
      );
  const moves = pokemon.moves
    .map((move) => `<span class="px-type px-type-${move.base.type.toLowerCase()} team-move">${escapeAttribute(move.base.name)}</span>`)
    .join('');
  const left = pokemon.currentHp / Math.max(1, pokemon.maxHp);
  const tone = left > 0.5 ? 'is-hp' : left > 0.2 ? 'is-hp-low' : 'is-hp-red';
  const health = pixelStatBar('HP', pokemon.currentHp, pokemon.maxHp, tone).replace(
    `<span class="px-stat-n">${pokemon.currentHp}</span>`,
    `<span class="px-stat-n">${pokemon.currentHp}/${pokemon.maxHp}</span>`,
  );
  const figures: readonly (readonly [string, number])[] = [
    ['ATTACK', stats.attack],
    ['DEFENSE', stats.defense],
    ['SP. ATK', stats.spAttack],
    ['SP. DEF', stats.spDefense],
    ['SPEED', stats.speed],
  ];
  return `${health}${figures.map(([name, value]) => pixelStatBar(name, value, top)).join('')}${next}<div class="team-moves">${moves}</div>`;
}

/** A Pokémon's types, as badges. */
export function pokemonTypeBadges(pokemon: Pokemon): string {
  return [pokemon.base.primaryType, pokemon.base.secondaryType]
    .filter((type): type is NonNullable<typeof type> => Boolean(type))
    .map((type) => pixelTypeBadge(type))
    .join('');
}

export interface TeamLookOptions {
  readonly touch: boolean;
  /** The one Pokémon there is, which can still be changed for another first partner. */
  readonly swappable?: boolean;
  /** There is room for them twice as big. */
  readonly big?: boolean;
}

/** E on somebody: they come up close, with their figures, their moves and what they hold. */
export function teamLook(one: TeamOne, { touch, swappable, big }: TeamLookOptions): string {
  const { pokemon } = one;
  const held = getHeldItem(pokemon.heldItemId);
  const press = (deed: string, key: string, word: string): string =>
    `<button type="button" class="kit-press is-quiet" data-look-deed="${deed}" tabindex="-1">${touch ? '' : `<kbd class="kit-cap">${key}</kbd>`}<span>${word}</span></button>`;
  const deeds = [held && !one.away ? press('take', 'T', 'Take back') : '', swappable ? press('swap', 'C', 'Change partner') : ''].join('');
  return `<div class="team-look${big ? ' is-big' : ''}" data-look role="dialog" aria-label="${escapeAttribute(spokenName(one))}"><section class="team-look-card"><div class="team-look-who">${pixelPortrait(pokemon.base.dexId, pokemon.name, pokemon.shiny)}<p class="kit-name">${pixelPokemonName(pokemon)} <small>${levelText(pokemon.level)}</small></p><p class="team-look-types">${pokemonTypeBadges(pokemon)}</p>${
      held ? `<p class="team-look-held">${itemIcon(held.id)}<span>${escapeAttribute(fireRedCaps(held.displayName))}</span></p>` : ''
    }</div><div class="team-look-figures">${pokemonCardFigures(pokemon)}</div>${deeds ? `<div class="kit-presses">${deeds}</div>` : ''}</section></div>`;
}
