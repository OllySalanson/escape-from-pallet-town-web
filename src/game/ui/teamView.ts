/**
 * YOUR TEAM: who goes on the next raid, picked from THE CHEST anywhere in the
 * harbour on P (`scenes/TeamScene.ts`).
 *
 * Pokémon are kept in THE CHEST, and where a Pokémon is kept is never a
 * reason to walk somewhere: so this shows the team first - the bench the Raid
 * Arena will open on - and then everybody else, fit to fight first and highest
 * level first, with a find over it.
 * The raid's P is the party; at home it is the same question asked before the
 * raid.
 *
 * It is drawn as FireRed draws a party and a PC box, not as a list (the menu
 * overhaul, `docs/screens/menu-overhaul/`): the team stands on the battle
 * field's grass, each on a platform of its own with its plate under it, laid
 * out for the room the stage has (`teamStage.ts`); the rest
 * are a grid of FireRed's party icons, each flapping at its own health's pace
 * (`monIcon.ts`) over its level and a short health bar; and everything else
 * about the one under the cursor - its portrait, its types, its health in
 * figures, where it is - is the one card at the foot, so the words are there for
 * one Pokémon at a time and never for thirty.
 *
 * Phaser-free, so the order and the words are tested without a browser.
 */
import { levelText } from '../pokemon/levelText';
import { getHeldItem } from '../items';
import { MAX_RUN_PARTY, faintedRefusal } from '../hub/deploymentFlow';
import { ABLE_TO_FIGHT, pickerFindField, pickerOrder, pickerRowAttributes, type PickerEntry } from './boxPicker';
import { itemIcon } from './icons';
import { dragSource, dropTarget } from './menuDrag';
import { pixelMonIcon, pixelMonTile } from './monIcon';
import { STAT_BAR_TOP, escapeAttribute, pixelHpBar, pixelPokemonName, pixelPortrait, pixelStatBar, pixelTypeBadge } from './pixelUi';
import { experienceProgress, formatExperience } from './pokemonSummary';

export interface TeamViewState {
  /** Every Pokémon kept (`pickerEntries`). */
  readonly entries: readonly PickerEntry[];
  /** Who is going, in the order they go: the first is the lead. */
  readonly team: readonly string[];
  /** The partner's stash id, which the row names. */
  readonly partnerId?: string;
  /**
   * One from the chest taken in hand by ENTER or a tap with the team full, to
   * be swapped in for whichever of the team is chosen next (`TeamScene.toggle`).
   */
  readonly hand?: string;
  /**
   * Where in the chest's list one swapped out lies: the place the one it was
   * swapped for lay, so the two trade places rather than the list reshuffling.
   */
  readonly chestSeats?: ReadonlyMap<string, number>;
}

/** Who is going, in team order, then everybody else, best fits first: the order the panel lists them. */
export function teamRows(state: TeamViewState): { readonly team: readonly PickerEntry[]; readonly boxes: readonly PickerEntry[] } {
  const byId = new Map(state.entries.map((entry) => [entry.id, entry]));
  const team = state.team.flatMap((id) => {
    const entry = byId.get(id);
    return entry ? [entry] : [];
  });
  const going = new Set(team.map((entry) => entry.id));
  return { team, boxes: seatInChest(pickerOrder(state.entries.filter((entry) => !going.has(entry.id)), ABLE_TO_FIGHT), state.chestSeats) };
}

/** The chest's list with each seated one moved to its seat, the rest in order round them. */
function seatInChest(boxes: readonly PickerEntry[], seats: ReadonlyMap<string, number> | undefined): readonly PickerEntry[] {
  if (!seats || seats.size === 0) {
    return boxes;
  }
  const seated = boxes.filter((entry) => seats.has(entry.id)).sort((one, other) => seats.get(one.id)! - seats.get(other.id)!);
  const list = boxes.filter((entry) => !seats.has(entry.id));
  for (const entry of seated) {
    list.splice(Math.min(seats.get(entry.id)!, list.length), 0, entry);
  }
  return list;
}

/** The keys the panel answers, on its keys line: L is the lead (`TeamScene.lead`). */
export const TEAM_HINTS = 'ARROWS move · ENTER take or leave · L lead · FIND a name · ESC back';

/**
 * The keys line, with L only where it leads and FIND only where the chest has
 * somebody to find. Where L would do nothing - the cursor on the lead already,
 * or on no Pokémon - it is not taught: the touch pad offers a screen's letter
 * keys as its keys line names them, and LEAD stood on the pad doing nothing
 * (the mobile lane, 25 Nov 2026, and again on the phone hunt, 7 Dec 2026, once
 * the line without it had gone to the help line instead of the keys line).
 */
export function teamHints(lead: boolean, canFind: boolean): string {
  const line = lead ? TEAM_HINTS : TEAM_HINTS.replace(' · L lead', '');
  return canFind ? line : line.replace(' · FIND a name', '');
}

/**
 * A Pokémon in a line on YOUR TEAM, in capitals, as the result screen, the rim
 * card and Oak name it: "Charmander is the whole team" stood under a plate that
 * said CHARMANDER (the laptop look, 10 Dec 2026).
 */
const called = (name: string): string => name.toUpperCase();

/** Said once a Pokémon is put in front. */
export function leadLine(name: string): string {
  return `${called(name)} leads now: out first in every fight.`;
}

/** A thing dragged or dropped on YOUR TEAM, in `ui/menuDrag.ts`'s terms: its kind and stash id. */
export interface TeamDragRef {
  readonly kind: string;
  readonly id: string;
}

/**
 * What a drop on YOUR TEAM does, before whether it may (fainted, the last
 * one): `place` stands the one carried at that place on the stage, the others
 * moved along - onto another's place, from the stage or the chest; `swap` is
 * one from the chest onto one of a full team, which goes in for that one, in
 * its place, and that one stays home (the captain, 1 Dec 2026); `toggle` is
 * ENTER - from the chest onto the stage's floor, or from the stage onto the
 * chest; null is no target for it. Every place on the stage takes one, not only
 * the lead's (the captain, 29 Nov 2026).
 */
export function teamDropDeed(
  team: readonly string[],
  source: TeamDragRef,
  target: TeamDragRef,
): { readonly place: number } | { readonly swap: string; readonly place: number } | 'toggle' | null {
  if (target.kind === 'stand') {
    const place = team.indexOf(target.id);
    if (place < 0 || source.id === target.id || (source.kind !== 'box' && source.kind !== 'stand')) {
      return null;
    }
    return source.kind === 'box' && team.length >= MAX_RUN_PARTY ? { swap: target.id, place } : { place };
  }
  if (source.kind === 'box' && target.kind === 'stage') {
    return 'toggle';
  }
  return source.kind === 'stand' && target.kind === 'chest' ? 'toggle' : null;
}

/** The places on the stage, as a status line says them. */
const PLACES = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth'] as const;

/**
 * Said when one from the chest is taken in hand with the team full: FireRed's
 * own question when a Pokémon is picked up to be moved ("Move to where?").
 */
export function swapQuestion(name: string): string {
  return `Swap ${called(name)} in for which Pokémon?`;
}

/** Said once one from the chest has gone in for one of the team. */
export function swapLine(incoming: string, outgoing: string, index: number): string {
  return index <= 0 ? `${called(incoming)} goes in for ${called(outgoing)}, and leads.` : `${called(incoming)} goes in for ${called(outgoing)}.`;
}

/** Said once a Pokémon is stood at a place on the stage (0 leads): dragged onto another's place, or L. */
export function placeLine(name: string, index: number): string {
  return index <= 0 ? leadLine(name) : `${called(name)} goes ${PLACES[index] ?? 'last'} now.`;
}

/**
 * What THE CHEST's strip holds when everybody is going: its room still there,
 * a place to drag one back to (the captain, 29 Nov 2026: with six out the
 * strip shrank to a line of words, and it was unclear where they go back).
 */
export const EMPTY_CHEST = 'Everybody is going. Drag one here to leave it at home.';
/**
 * THE CHEST's strip while the one Pokémon there is, is the whole team: it
 * cannot be left at home, so the strip says only that nobody is. It said
 * "Everybody is going. Tap one to leave it at home." over "Squirtle is the
 * whole team, so it always goes." (the phone tester, 7 Dec 2026).
 */
export const NOBODY_AT_HOME = 'Nobody at home yet.';

/** Said when ENTER would leave the team empty: nobody is ever left with no team (playtest wave 3, finding 11). */
// Not "Take another first": said to a player whose only Pokémon it is, there
// is no other to take (the harbour critic tour, 26 Nov 2026).
export const LAST_ONE_STAYS = 'Somebody has to go, so it stays.';

/** What the help bar says of a slot or a tile, and the status line after it is pressed: short, because the card says the rest. */
export function teamRowHelp(entry: PickerEntry, going: boolean, lead: boolean, size: number): string {
  const name = called(entry.pokemon.name);
  if (going && size === 1) {
    return `${name} is the whole team, so it always goes.`;
  }
  if (going) {
    return lead ? `${name} leads. ENTER leaves it at home.` : `${name} is going. ENTER leaves it at home, L puts it in front.`;
  }
  if (entry.pokemon.isFainted) {
    return faintedRefusal(name);
  }
  if (size >= MAX_RUN_PARTY) {
    return `ENTER swaps ${name} in.`;
  }
  return `ENTER takes ${name} on the next raid.`;
}

/** The words a slot or a tile is read by, for a screen reader and a driver: who, and how strong. */
function spokenName(entry: PickerEntry): string {
  return `${entry.pokemon.name}, level ${entry.pokemon.level}`;
}

/** The green rosette the partner wears: the one Pokémon a wipe can never take. */
export function partnerRosette(): string {
  return '<span class="px-rosette" role="img" aria-label="Partner" title="Partner"></span>';
}

/**
 * The card for the one under the cursor: its name and types on the strip, its
 * health, its five stats and how far to its next level as bars, its moves as
 * type chips, and what ENTER and L do to it. The only place its words are.
 */
/**
 * A Pokémon's figures, as a card shows them: its health, its five stats and
 * how far to its next level as bars, and its moves as type chips. YOUR TEAM's
 * card and THE CHEST's both stand on it, so the two never drift.
 */
/**
 * Whether any of a card's five battle figures runs to three digits. Two of
 * them a row fit a narrow card only while every number is two digits: at
 * 375x667 a level-100 MEWTWO's ATTACK ran into its 225 (the phone hunt, 6 Dec
 * 2026), so a card that narrow gives such a Pokémon a row a figure.
 */
export function pokemonFiguresRunLong(pokemon: PickerEntry['pokemon']): boolean {
  const { stats } = pokemon;
  return Math.max(stats.attack, stats.defense, stats.spAttack, stats.spDefense, stats.speed) >= 100;
}

export function pokemonCardFigures(pokemon: PickerEntry['pokemon']): string {
  const { stats } = pokemon;
  const top = Math.max(STAT_BAR_TOP, stats.attack, stats.defense, stats.spAttack, stats.spDefense, stats.speed);
  const progress = experienceProgress(pokemon);
  const next = progress.atTopOfCurve
    ? '<span class="px-stat"><span>NEXT LV</span><span class="px-stat-n">TOP</span></span>'
    : pixelStatBar('NEXT LV', progress.intoLevel, progress.levelSpan, 'is-xp').replace(
        `<span class="px-stat-n">${progress.intoLevel}</span>`,
        `<span class="px-stat-n">${formatExperience(progress.intoLevel)}/${formatExperience(progress.levelSpan)}</span>`,
      );
  const moves = pokemon.moves
    .map((move) => `<span class="px-type px-type-${move.base.type.toLowerCase()} team-move">${escapeAttribute(move.base.name)}</span>`)
    .join('');
  const tone = pokemon.currentHp / Math.max(1, pokemon.maxHp) > 0.5 ? 'is-hp' : pokemon.currentHp / Math.max(1, pokemon.maxHp) > 0.2 ? 'is-hp-low' : 'is-hp-red';
  return pixelStatBar('HP', pokemon.currentHp, pokemon.maxHp, tone).replace(
    `<span class="px-stat-n">${pokemon.currentHp}</span>`,
    `<span class="px-stat-n">${pokemon.currentHp}/${pokemon.maxHp}</span>`,
  )
    + pixelStatBar('ATTACK', stats.attack, top)
    + pixelStatBar('DEFENSE', stats.defense, top)
    + pixelStatBar('SP. ATK', stats.spAttack, top)
    + pixelStatBar('SP. DEF', stats.spDefense, top)
    + pixelStatBar('SPEED', stats.speed, top)
    + next
    + `<div class="team-moves">${moves}</div>`;
}

/** A Pokémon's types, as the badges a card's strip carries. */
export function pokemonTypeBadges(pokemon: PickerEntry['pokemon']): string {
  return [pokemon.base.primaryType, pokemon.base.secondaryType]
    .filter((type): type is NonNullable<typeof type> => Boolean(type))
    .map((type) => pixelTypeBadge(type))
    .join('');
}

function teamCard(entry: PickerEntry, going: boolean, partner: boolean, size: number): string {
  const { pokemon } = entry;
  const held = getHeldItem(pokemon.heldItemId);
  // Why it cannot go, when it cannot. What ENTER and L do to it is on the help
  // line under the screen (`teamRowHelp`), and was said here as well, in keys
  // too wide for the card: two of them made it wider than its frame and
  // taller than the stage.
  // With the team full, one in the chest swaps in: the chip says so, in the
  // green every place that takes it is lit in (it said TEAM FULL, greyed, and
  // the captain took that for no way in, 1 Dec 2026).
  const deeds = going ? [] : pokemon.isFainted ? ['<span class="team-key is-off">Fainted</span>'] : size >= MAX_RUN_PARTY ? ['<span class="team-key is-go is-swap"><span class="team-swap-mark" aria-hidden="true"></span>Swap in</span>'] : [];
  // What it holds, on a HOLDING line of its own, then where it is, as a chip:
  // "Next raid" alone on a plank seam read as a struck-out label (the
  // cynic's row 28). A small window shows only what it holds, beside its speed.
  const where = `${held ? `<span class="team-card-held"><span class="team-card-holding">Holding</span>${itemIcon(held.id, held.displayName)}<span class="team-card-held-name">${escapeAttribute(held.displayName)}</span></span>` : ''}<span class="team-card-place ${going ? 'is-going' : 'is-home'}">${going ? 'Going on the next raid' : 'In the chest'}</span>`;
  return `<section class="px-window team-card" data-shown-by="${escapeAttribute(entry.id)}" hidden>`
    + `<header class="px-heading"><span>${partner ? partnerRosette() : ''}${pixelPokemonName(pokemon)}<span class="team-card-level">${levelText(pokemon.level)}</span></span><small>${pokemonTypeBadges(pokemon)}</small></header>`
    + pokemonCardFigures(pokemon)
    + `<footer class="team-card-foot"><small class="team-card-where">${where}</small><span class="team-keys">${deeds.join('')}</span></footer>`
    + '</section>';
}

/**
 * One of the team, standing big on the battle field's own grass, as it stands
 * in a fight: its front sprite on a platform, its plate under it - name, level
 * and health - and the partner's rosette. The lead stands first.
 */
function teamStand(entry: PickerEntry, index: number, size: number, partner: boolean, hand: PickerEntry | undefined): string {
  const { pokemon } = entry;
  const lead = index === 0;
  // With one in hand, every one standing is a place it can go in: lit as a
  // drag lights it, and its help says who for whom.
  const help = hand ? `ENTER swaps ${called(hand.pokemon.name)} in for ${called(pokemon.name)}.` : teamRowHelp(entry, true, lead, size);
  // To a mouse (`ui/menuDrag.ts`) one standing is dragged back to the chest to
  // leave, or onto another's place to stand there; and its place is where one
  // is dropped - from the chest or the stage - to stand in it.
  const attributes = `data-member="${escapeAttribute(entry.id)}" ${dragSource('stand', entry.id)} ${dropTarget('stand', entry.id)} data-shows="${escapeAttribute(entry.id)}" aria-label="${escapeAttribute(spokenName(entry))}"${lead ? ' data-cursor-start' : ''} data-help="${escapeAttribute(help)}"`;
  // Its platform is the battle's own, cut to the width of its place by leaving
  // out middle columns (`.team-mound`); where it stands is `teamStage.ts`.
  return `<button class="team-stand${pokemon.isFainted ? ' is-fainted' : ''}${hand ? ' is-swap-target' : ''}" ${attributes}>`
    + '<span class="team-mound" aria-hidden="true"></span>'
    + pixelPortrait(pokemon.base.dexId ?? 0, pokemon.name, pokemon.shiny)
    + `<span class="team-plate">${partner ? partnerRosette() : ''}${lead && size > 1 ? '<span class="team-plate-lead">Lead</span>' : ''}<span class="team-plate-name">${pixelPokemonName(pokemon)}</span><span class="team-plate-level">${levelText(pokemon.level)}</span>${pixelHpBar(pokemon.currentHp, pokemon.maxHp, 24)}</span>`
    + '</button>';
}

/** One in a box: the icon at its pace, its name and level, as the PC box stands them. */
function boxTile(entry: PickerEntry, size: number, first: boolean, partner: boolean, inHand: boolean): string {
  // A full team is no reason to grey one out: it swaps in (`teamDropDeed`).
  const disabled = entry.pokemon.isFainted;
  return pixelMonTile(entry.pokemon, {
    classes: ['team-box-tile', ...(inHand ? ['is-in-hand'] : [])],
    attributes: `data-member="${escapeAttribute(entry.id)}" ${dragSource('box', entry.id)} data-shows="${escapeAttribute(entry.id)}" ${pickerRowAttributes(entry)} aria-label="${escapeAttribute(spokenName(entry))}"${first ? ' data-cursor-start' : ''}${disabled ? ' aria-disabled="true"' : ''} data-help="${escapeAttribute(teamRowHelp(entry, false, false, size))}"`,
    line: `${partner ? partnerRosette() : ''}<span class="team-box-name">${escapeAttribute(entry.pokemon.name)}</span><span class="team-box-level">${levelText(entry.pokemon.level)}</span>`,
  });
}

/** The title strip's pill: who is going, as their icons, and how many of six. */
export function teamPill(state: TeamViewState): string {
  const { team } = teamRows(state);
  // Only the rows a figure stands in, at half size (`.px-title-aside .px-mon-icon`):
  // a whole frame is taller than the strip, and cut to it every one lost its feet.
  return `${team.map((entry) => pixelMonIcon(entry.pokemon, { figure: true })).join('')}<span>${team.length} OF ${MAX_RUN_PARTY}</span>`;
}

/** The screen's body: the team on the stage, the card for the one under the cursor, and the boxes along the bottom. */
export function teamBody(state: TeamViewState): string {
  const { team, boxes } = teamRows(state);
  const size = team.length;
  const hand = boxes.find((entry) => entry.id === state.hand);
  const stands = team.map((entry, index) => teamStand(entry, index, size, entry.id === state.partnerId, hand)).join('');
  const tiles =
    boxes.length > 0
      ? boxes.map((entry, index) => boxTile(entry, size, team.length === 0 && index === 0, entry.id === state.partnerId, entry === hand)).join('')
      : `<p class="team-chest-room" ${dropTarget('chest', 'all')}>${size === 1 ? NOBODY_AT_HOME : EMPTY_CHEST}</p>`;
  const cards = [
    ...team.map((entry) => teamCard(entry, true, entry.id === state.partnerId, size)),
    ...boxes.map((entry) => teamCard(entry, false, entry.id === state.partnerId, size)),
  ].join('');
  const stage = `<div class="team-stage" ${dropTarget('stage', 'team')}><div class="team-line" ${dropTarget('stage', 'team')} style="--stands:${Math.max(1, size)}">${stands}</div><div class="team-cards">${cards}</div></div>`;
  // Find stands in the heading's own row rather than a row of its own, which
  // at 1280x800 is what buys the list its second row of tiles; the band at the
  // list's foot is the MORE strip's, so the strip covers no tile
  // (`ui/chestList.ts`). The list is sized for everybody who could be in it -
  // all but the one who must go - so it is one size whoever is going. An empty
  // chest has nothing to find, so no find field (the menus hunt, 2 Dec 2026).
  const inBoxes = `<section class="px-window team-boxes" ${dropTarget('chest', 'all')}><header class="px-heading"><span>In the chest</span>${boxes.length > 0 ? pickerFindField() : ''}<small>${boxes.length}</small></header><div class="px-mon-tiles px-scroll" data-room-for="${Math.max(1, state.entries.length - 1)}">${tiles}<span class="chest-list-foot" aria-hidden="true"></span></div></section>`;
  return `<main class="px-body team-layout">${stage}${inBoxes}</main>`;
}
