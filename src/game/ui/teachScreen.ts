/**
 * Reading a disc to a Pokemon, as one screen that says what is about to happen.
 *
 * It used to be the bag's recipient list with a tag on the end of each row -
 * CAN LEARN ICE BEAM, four times across a strip one row deep over a screen of
 * empty backdrop - and pressing a row read the disc there and then. What the
 * move was, what each Pokemon already knew, whether anything would be forgotten
 * and whether the disc would be gone afterwards were all somewhere else or
 * nowhere (the captain, 2026-09-27: "a bit unclear").
 *
 * So it answers every one of those questions before anything is spent: the disc
 * and the move it teaches across the top; every party member as a card with its
 * portrait, its four moves and what reading the disc would do *to it* in words;
 * and a commit bar at the foot that names the Pokemon and the move and does
 * nothing until it is pressed. Choosing a card is not teaching it - the card is
 * marked and the bar asks - because a choice of who should be undone as easily
 * as it was made, and it is two presses from the keyboard (ENTER on the card,
 * ENTER on TEACH).
 *
 * Phaser-free, so the words and the verdicts are tested without a browser; the
 * screen that renders it and spends the disc is `BagScene`.
 */
import { HITS_MS, TRIED_ON_YOU, TRIED_ON_YOU_MS, triedIn } from '../feel/triedOnYou';
import { dropTarget } from './menuDrag';
import type { ItemDefinition } from '../items';
import { canLearnFromMachine, type MachineDefinition } from '../pokemon/machines';
import type { Pokemon } from '../pokemon';
import { pokemonSpritePath } from '../pokemon/pokemonSprites';
import { publicAssetUrl } from '../publicAssetUrl';
import { conditionLine } from './condition';
import { iconUrl, itemIcon, itemIconName } from './icons';
import { moveFacts } from './moveChooser';
import { RELEASE_ARMING_MS } from './spatialFocus';
import {
  COLUMN_MEASURES,
  escapeAttribute,
  pixelColumns,
  pixelCommitBar,
  pixelPortrait,
  pixelScreen,
  pixelShinyStar,
  pixelTag,
  pixelTypeBadge,
  pixelWindow,
} from './pixelUi';

/** How many moves a Pokemon holds before a fifth has to replace one. */
const MOVE_SLOTS = 4;

/**
 * What reading this disc would do to this Pokemon: learn it in a free slot,
 * learn it in place of a move the player picks next, nothing because it is
 * already known, or nothing because FireRed does not let this species read it.
 */
export type PupilVerdict = 'learns' | 'replaces' | 'knows' | 'cannot';

export function pupilVerdict(machine: MachineDefinition, pokemon: Pokemon): PupilVerdict {
  if (pokemon.moves.some((known) => known.base === machine.move)) {
    return 'knows';
  }
  if (!canLearnFromMachine(pokemon.base.id, machine.move)) {
    return 'cannot';
  }
  return pokemon.moves.length < MOVE_SLOTS ? 'learns' : 'replaces';
}

/** Whether a card with this verdict may be chosen at all. */
export const canChoosePupil = (verdict: PupilVerdict): boolean =>
  verdict === 'learns' || verdict === 'replaces';

/** One sentence on the card: what reading the disc does to this Pokemon. */
export function pupilOutcome(machine: MachineDefinition, pokemon: Pokemon): string {
  const move = machine.move.name.toUpperCase();
  switch (pupilVerdict(machine, pokemon)) {
    case 'learns':
      return `Has a free slot: learns ${move} and forgets nothing.`;
    case 'replaces':
      return `Knows four moves: you pick which one ${move} replaces.`;
    // The card's tag already says KNOWS IT or CANNOT LEARN, so the line says
    // what the tag cannot: why, and that it is the kind and not this one.
    case 'knows':
      return `${move} is already one of its moves: the disc would do nothing.`;
    case 'cannot':
      return `Not compatible with ${machine.number}: no ${pokemon.base.name.toUpperCase()} can read it, at any level.`;
  }
}

/** Whether the disc survives being read, said as plainly as the move itself. */
export const discFate = (machine: MachineDefinition): string =>
  machine.reusable
    ? `An HM is never used up: keep it for the next Pokémon.`
    : `A TM is used up once a Pokémon learns it.`;

export interface TeachView {
  readonly item: ItemDefinition;
  readonly machine: MachineDefinition;
  readonly party: readonly Pokemon[];
  /** How many of the disc the pack holds. */
  readonly carried: number;
  /** The party index of the Pokemon chosen to learn it, if one has been. */
  readonly chosen: number | null;
  /** Read at home, out of storage to every Pokémon the player has (`scenes/ThingsScene.ts`), rather than from the raid's pack to its party. */
  readonly home?: boolean;
}

const VERDICT_TAG: Readonly<Record<PupilVerdict, string>> = {
  learns: pixelTag('Can learn', 'good'),
  replaces: pixelTag('Can learn', 'good'),
  knows: pixelTag('Knows it', 'plain', true),
  cannot: pixelTag('Cannot learn', 'risk'),
};

/** The move the disc teaches, and what becomes of the disc. */
function discWindow(view: TeachView): string {
  const move = view.machine.move;
  const body = `<div class="teach-disc">${itemIcon(view.item.id, view.item.displayName)}<div class="teach-disc-words"><span class="px-row-line"><strong class="px-name">${move.name}</strong>${pixelTypeBadge(move.type)}<small>${moveFacts(move)}</small></span><p class="px-wrap">${view.item.description}</p><small class="px-wrap teach-disc-fate">${discFate(view.machine)}</small></div></div>`;
  return pixelWindow(body, {
    className: 'teach-disc-window px-tone-primary',
    heading: `${view.machine.number} ${move.name}`,
    note: `${view.carried} ${view.home ? 'in storage' : 'carried'}`,
  });
}

/** One party member as a card: who, what they know, and what the disc would do. */
function pupilCard(view: TeachView, pokemon: Pokemon, index: number): string {
  const verdict = pupilVerdict(view.machine, pokemon);
  const chosen = view.chosen === index;
  const choosable = canChoosePupil(verdict);
  const name = pokemon.name.toUpperCase();
  const move = view.machine.move.name.toUpperCase();
  const moves = [
    ...pokemon.moves.map(
      (known) =>
        `<li${known.base === view.machine.move ? ' class="is-known"' : ''}><span class="px-name">${known.base.name}</span>${pixelTypeBadge(known.base.type)}</li>`,
    ),
    ...Array.from(
      { length: Math.max(0, MOVE_SLOTS - pokemon.moves.length) },
      () => `<li class="is-free"><small>Free slot</small></li>`,
    ),
  ].join('');
  // Named as the bar's own button reads, which for a full moveset is not TEACH.
  // Two lines is all the help bar holds, and the card already says what the
  // disc would do, so this says only what to press (wave 1's playtest: three
  // lines, the last cut off).
  const help = choosable
    ? chosen
      ? `${name} is chosen. Press ${confirmLabel(view.machine, pokemon).toUpperCase()} below, or choose someone else.`
      : `Choose ${name} to learn ${move}. ${
          verdict === 'replaces'
            ? 'Nothing is forgotten until you pick the move it replaces.'
            : `Nothing happens until you press ${confirmLabel(view.machine, pokemon).toUpperCase()}.`
        }`
    : `${name}: ${pupilOutcome(view.machine, pokemon)}`;
  const tag = chosen ? pixelTag('Chosen', 'good', true) : VERDICT_TAG[verdict];
  const classes = ['px-row', 'teach-pupil', `is-${verdict}`, ...(chosen ? ['is-selected'] : [])].join(' ');
  // A drop target too, for a screen that lets a mouse drag the disc onto its pupil (`ui/menuDrag.ts`).
  return `<button class="${classes}" data-pupil="${index}"${choosable ? '' : ' aria-disabled="true"'} ${dropTarget('mon', index)} data-help="${escapeAttribute(help)}">${pixelPortrait(pokemon.base.dexId, pokemon.name, pokemon.shiny)}<span class="teach-pupil-words"><span class="px-row-line"><strong class="px-name">${name}</strong>${pokemon.shiny ? pixelShinyStar() : ''}${tag}</span><small class="teach-pupil-condition">${conditionLine(pokemon)}</small><ol class="teach-moves" aria-label="${escapeAttribute(`${name}'s moves`)}">${moves}</ol><span class="px-wrap teach-outcome">${pupilOutcome(view.machine, pokemon)}</span></span></button>`;
}

/** What the bar's button says once `pokemon` is chosen: a full moveset picks a move first. */
function confirmLabel(machine: TeachView['machine'], pokemon: Pokemon): string {
  return pupilVerdict(machine, pokemon) === 'replaces' ? 'Pick a move to forget' : `Teach ${machine.move.name.toUpperCase()}`;
}

/** The foot of the screen: what pressing TEACH will do, or what to do first. */
function teachBar(view: TeachView): string {
  const move = view.machine.move.name.toUpperCase();
  const pupil = view.chosen === null ? undefined : view.party[view.chosen];
  const able = view.party.filter((pokemon) => canChoosePupil(pupilVerdict(view.machine, pokemon))).length;
  if (!pupil) {
    // FireRed's own question as a disc is booted up, which choosing a card
    // fills in. "Who should learn AERIAL ACE?" over "1 of 2 can learn it.
    // Choose one above - nothing is used up until you press TEACH." asked the
    // cards' own WHO LEARNS AERIAL ACE? again, counted their 1 OF 2 CAN again,
    // and said the help line's "Nothing happens until you press TEACH" before
    // it did (the AI-stank hunt, 8 Dec 2026). Only nobody able to is news.
    const nobody =
      able > 0
        ? []
        : [
            `<p class="px-wrap">${
              view.home ? `None of your Pokémon can learn ${move}. The disc stays in storage.` : `Nobody in the party can learn ${move}. The disc stays in the pack.`
            }</p>`,
          ];
    return pixelCommitBar({
      title: `Teach ${move} to a Pokémon?`,
      className: 'teach-bar',
      lines: nobody,
      // The way back is the title bar's own PACK and ESC; a second one here
      // would put two buttons beside a question only a card can answer.
      actions: `<button class="px-window px-button is-primary" data-teach aria-disabled="true" data-help="Choose a Pokémon above first.">Teach ${move}</button>`,
    });
  }
  const name = pupil.name.toUpperCase();
  const replaces = pupilVerdict(view.machine, pupil) === 'replaces';
  const line = replaces
    ? `${name} knows four moves: next, pick the one ${move} replaces. Nothing is forgotten until you confirm.`
    : `${name} learns ${move} in a free slot and forgets nothing.`;
  const confirmHelp = replaces
    ? `See ${name}'s four moves and choose the one ${move} replaces.`
    : `${name} learns ${move}. ${discFate(view.machine)}`;
  return pixelCommitBar({
    title: `Teach ${move} to ${name}?`,
    className: 'teach-bar is-armed',
    lines: [`<p class="px-wrap">${line} ${view.machine.reusable ? "The HM isn't used up." : 'The TM is used up.'}</p>`],
    actions: `<button class="px-window px-button" data-teach-cancel data-help="${escapeAttribute(`Don't teach ${name}. Pick someone else, or go back to the pack.`)}">Cancel</button><button class="px-window px-button is-primary" data-teach data-help="${escapeAttribute(confirmHelp)}">${confirmLabel(view.machine, pupil)}</button>`,
  });
}

/** The whole body of the teaching screen. */
export function teachBody(view: TeachView): string {
  const cards = view.party.map((pokemon, index) => pupilCard(view, pokemon, index)).join('');
  const able = view.party.filter((pokemon) => canChoosePupil(pupilVerdict(view.machine, pokemon))).length;
  const pupils = pixelWindow(
    `<div class="px-list px-scroll teach-pupils" ${pixelColumns(COLUMN_MEASURES.pupil)}>${
      cards || `<p class="px-empty">${view.home ? 'You have no Pokémon.' : 'Nobody is deployed.'}</p>`
    }</div>`,
    {
      className: 'teach-pupils-window',
      heading: `Who learns ${view.machine.move.name}?`,
      note: `${able} of ${view.party.length} can`,
    },
  );
  return `<main class="px-body teach-layout">${discWindow(view)}${pupils}${teachBar(view)}</main>`;
}


/**
 * How many of these Pokémon a disc would teach something to, said on the disc's
 * own row in the pack so nobody opens the teaching screen to find it is nobody.
 */
export function learnersLine(machine: MachineDefinition, pokemon: readonly Pokemon[]): string {
  const able = pokemon.filter((one) => canChoosePupil(pupilVerdict(machine, one))).length;
  return able === 0 ? 'None of yours can learn it' : `${able} of yours can learn it`;
}

/**
 * How long the moment after a disc is read lasts unless a key cuts it short:
 * two seconds, enough to see the move tried once and read the line under it.
 */
export const TEACH_MOMENT_MS = TRIED_ON_YOU_MS;

/**
 * How long the moment ignores keys: the ENTER that read the disc is still
 * coming up, and the moment must be seen before it can be skipped.
 */
export const TEACH_MOMENT_ARMING_MS = Math.min(RELEASE_ARMING_MS, 300);

/** When, inside the moment, the move lands - for its sound. */
export const TEACH_MOMENT_HIT_MS = HITS_MS;

/** What the move sounds like striking the post, at `TEACH_MOMENT_HIT_MS`: as it sounds in a fight. */
export const teachMomentHitSound = (machine: MachineDefinition): 'statusMove' | 'hitSpecial' | 'hitPhysical' => {
  const category = machine.move.category.toLowerCase();
  return category === 'status' ? 'statusMove' : category === 'special' ? 'hitSpecial' : 'hitPhysical';
};

export interface TeachMomentView {
  readonly item: ItemDefinition;
  readonly machine: MachineDefinition;
  readonly pokemon: Pokemon;
}

/**
 * The moment, for a menu's whole screen: `TeachMoment` draws the move tried on
 * you on its canvas, from its pictures, which are here for the browser to
 * fetch. `title`, `aside` and `hints` are the menu's bar round the practice
 * post it was (`TRIED_ON_YOU` false, or a move with nothing of its own to do).
 */
export function teachMomentScreen(view: TeachMomentView, { title, aside, back, hints }: { readonly title: string; readonly aside?: string; readonly back: string; readonly hints: string }): string {
  if (!TRIED_ON_YOU || triedIn(view.machine.move.name) === null) {
    return pixelScreen({ title, ...(aside ? { aside } : {}), body: teachMomentBody(view, back), hints });
  }
  const { dexId } = view.pokemon.base;
  const pupil = `<img hidden alt="" data-shape="pupil" src="${publicAssetUrl(pokemonSpritePath('front', dexId, view.pokemon.shiny))}" />`;
  const disc = `<img hidden alt="" data-shape="disc" src="${iconUrl(itemIconName(view.item.id))}" />`;
  // All of it is the button: a tap anywhere is a press.
  return `<main class="moment-stage"><button class="moment-stage-press" data-moment-done><canvas data-moment-picture aria-hidden="true"></canvas>${pupil}${disc}<span class="px-window moment-stage-words tried-on-you-words" aria-live="polite">${learnedLine(view)}</span></button></main>`;
}

/** FireRed's line, the move's type and what became of the disc. */
const learnedLine = ({ machine, pokemon }: TeachMomentView): string =>
  `<strong class="px-name">${escapeAttribute(pokemon.name.toUpperCase())} learned ${machine.move.name.toUpperCase()}!</strong> ${pixelTypeBadge(machine.move.type)} ${machine.reusable ? "The HM isn't used up." : 'The TM is used up.'}`;

/**
 * The moment a disc has been read: the Pokémon, the move tried once at a
 * practice target, and the line that says it is learned. It plays for
 * `TEACH_MOMENT_MS` and any key or click cuts it short, so it costs nobody a
 * press; under reduced motion it is the same picture standing still.
 */
export function teachMomentBody(view: TeachMomentView, back = 'Back to the pack.'): string {
  const move = view.machine.move;
  const type = move.type.toLowerCase();
  const stage = `<div class="teach-moment" aria-hidden="true">${pixelPortrait(view.pokemon.base.dexId, view.pokemon.name, view.pokemon.shiny)}<span class="teach-moment-track"><span class="teach-moment-hit px-type-${type}"></span></span><span class="teach-moment-target"><span class="teach-moment-spark px-type-${type}"></span></span></div>`;
  // FireRed's line and what became of the disc, and no more: the swing at the
  // post is the picture over it, so the words never said so again, and "it's
  // one of its moves for good" said nothing a learned move needs saying (the
  // AI-stank hunt, 9 Dec 2026).
  const words = `<p class="px-wrap teach-moment-words">${learnedLine(view)}</p>`;
  const done = `<div class="px-grid-bar"><button class="px-window px-chip" data-moment-done data-help="${escapeAttribute(back)}">Carry on</button></div>`;
  // No note beside the heading: "ANY KEY SKIPS" said again what the keys line
  // under the screen and the CARRY ON button already say (the AI-stank hunt,
  // 8 Dec 2026).
  return `<main class="px-body teach-moment-layout">${pixelWindow(`${stage}${words}${done}`, {
    className: 'teach-moment-window px-tone-primary',
    heading: `${view.machine.number} read`,
  })}</main>`;
}
