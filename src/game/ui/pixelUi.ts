import { keysLineMarkup } from './keycaps';
import { canRotate, formatMoney, itemRefAt, pieceRefKey, type GridCargoPlacement, type GridPacking } from '../items';
import { publicAssetUrl } from '../publicAssetUrl';
import { CHARACTER_FEET_PIXEL_Y } from '../playerFrames';
import { pokemonSpritePath } from '../pokemon/pokemonSprites';
import {
  characterDesignAssetPath,
  getCharacterDesign,
  type CharacterDesignId,
} from '../world/characterDesigns';
import { describeKey } from './hoverDescribe';
import { STAND_IN_ATTRIBUTE } from './menuPictures';

/**
 * Markup for the DOM screens drawn in the game's own visual language.
 *
 * A screen built from these is laid out in game pixels (`--px`, set on the menu
 * layer by `display/menuStage.ts` - the screens are sized against the browser
 * window, not against the canvas), framed by the same one-pixel window `pixelWindow.ts`
 * draws on the canvas, and set in the one typeface. The styling is the
 * `.pixel-ui` block of `src/style.css`; an overlay opts in by carrying that
 * class, and everything here is a pure string so the wording and structure are
 * testable without a browser.
 */

/** The width of a health bar's fill, in game pixels. `.px-hp` is this plus its frame. */
export const HP_BAR_WIDTH = 48;

/**
 * How narrow a column of a given kind of row may be before a list drops one.
 *
 * A list is laid out across the width it has (`ui/columnLayout.ts`), and the
 * one thing it has to be told is the *measure* of its own rows: the width at
 * which the longest name, its bar and its tag still stand on one line. These
 * are those widths, in game pixels, measured off the rows as they are drawn -
 * a name at ten letters, a health bar at 50, the cursor's own 8 of padding.
 *
 * They are here rather than typed into each screen so that two lists of the
 * same kind of thing - the stash's Pokemon and the loadout's - cannot drift
 * into different shapes on the same display.
 */
export const COLUMN_MEASURES = {
  /** Name, health bar, a state tag, and a line of condition under them. */
  pokemon: 200,
  /** A 16-pixel icon, a name, and a count or a stepper on the end. */
  supply: 168,
  /** A supply row with a +/- selector beside it, which is 30 pixels wider. */
  countedSupply: 196,
  /** A name over a wrapped sentence: a contract, a workshop rung, a deal. */
  brief: 260,
  /**
   * The same, with a price in a column of its own on the right: the shelves.
   *
   * Wider than `brief` by exactly what a price of two materials takes - "2×
   * Mooring rope" is the longest one the game ships - because the price is
   * beside the name rather than under it (`ui/shopDetail.ts`), and a column
   * that dropped it onto a second line would put the shelf back where it was.
   */
  priced: 340,
  /** A priced row with a +/- selector beside it, which is 32 pixels wider. */
  pricedCounted: 372,
  /** One line: a way in, a move, an exit, a door, a species on a table. */
  line: 176,
  /**
   * A Pokemon about to be taught a move (`ui/teachScreen.ts`): a 64-pixel
   * portrait beside its name, level and verdict on one line, and its moves -
   * a name and a type badge each - under them.
   */
  pupil: 280,
  /** A move to compare against another: its name, type, numbers and sentence. */
  move: 216,
  /** Something to wear (`look/boutiqueView.ts`): a figure in it over its name and its price. */
  wearable: 92,
} as const;

/**
 * The attributes that lay a collection out across its width. `measure` is one
 * of `COLUMN_MEASURES`; `maximum` caps the count where the set is fixed (three
 * starters are three at any width) and `widest` caps a column, which together
 * make a centred row of cards rather than a list stretched to the frame.
 */
export function pixelColumns(
  measure: number,
  options: { readonly maximum?: number; readonly widest?: number } = {},
): string {
  return `data-columns="${measure}"${options.maximum === undefined ? '' : ` data-columns-max="${options.maximum}"`}${options.widest === undefined ? '' : ` data-columns-widest="${options.widest}"`}`;
}

export const escapeAttribute = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export interface PixelScreenOptions {
  /** The screen's name, in the title bar. */
  readonly title: string;
  /** Where the player is, said once and small, ahead of the title. */
  readonly place?: string;
  /**
   * The little X at the top right that puts the screen away, and the attribute
   * that wires it. It is what Escape does, so a screen that has one answers
   * Escape the same way. A screen never also carries a Done or Back button that
   * only closes it (the captain, 25 Nov 2026: "just that little X or escape").
   */
  readonly close?: { readonly attribute: string };
  /**
   * A step back up inside the screen - from a Pokédex entry to the list - with
   * the name of where it goes. Never a way out of the screen: that is `close`.
   */
  readonly back?: { readonly label: string; readonly attribute: string };
  /** Right-hand side of the title bar: a count, or the route's progress rail. */
  readonly aside?: string;
  /**
   * The Pokédollars held, on a screen that sells for them: FireRed's MONEY box
   * in the top corner (`moneyBox`), where `aside` would stand.
   */
  readonly money?: number;
  /** Tabs that stand in the title bar after the name: THE CHEST's THINGS and POKéMON (`chestTabs`). */
  readonly tabs?: string;
  readonly body: string;
  /**
   * What the keys do here: the bottom line of the help bar, which never
   * disappears (the navigation audit, 25 Nov 2026, rule 9). A focused
   * control's own `data-help` is the line above it.
   */
  readonly hints: string;
  /**
   * What the help line says while the control the cursor is on has nothing of
   * its own to say - a note about the screen as a whole. Empty by default.
   */
  readonly helpDefault?: string;
  /** A message about what just happened. It takes the help bar while it lasts. */
  readonly status?: string;
  /**
   * The strip under the screen is its keys line alone, for a screen that says
   * its help and its status in a card of its own (YOUR THINGS' card under the
   * stash): two lines kept for help it never has were two empty lines, and at
   * 800x600 they were the chest's second row (the cynic's row 18).
   */
  readonly keysOnly?: boolean;
}

/**
 * One whole screen: a title bar, the body, and a help bar along the bottom.
 *
 * The help bar is the one place words about the focused control go, so a row
 * can stay a single line and still explain itself - see `MenuOverlay`, which
 * fills `[data-help-text]` from the focused control's `data-help`.
 */
/** The status line of a `pixelScreen`, for `takeDownPixelStatus`. */
export const PIXEL_STATUS_SELECTOR = '.px-status-line';

/** Removes a screen's status line in place, leaving the help text it stood over. */
export function takeDownPixelStatus(root: Pick<ParentNode, 'querySelector'>): void {
  const line = root.querySelector(PIXEL_STATUS_SELECTOR);
  line?.parentElement?.classList.remove('has-status');
  line?.remove();
}

/**
 * Puts a status line up over the help text without drawing the screen again,
 * for a screen with a field the player is typing in: a render would take the
 * field away from under the caret. The text is set as text, never markup.
 */
export function putUpPixelStatus(root: Pick<ParentNode, 'querySelector'>, text: string): void {
  takeDownPixelStatus(root);
  const help = root.querySelector('.px-help');
  if (!help) {
    return;
  }
  const line = help.ownerDocument.createElement('span');
  line.className = PIXEL_STATUS_SELECTOR.slice(1);
  line.setAttribute('role', 'status');
  line.textContent = text;
  // Where a drawn screen has it (`pixelScreen`): over the keys line that never
  // goes. Appended, it stood under that line, so FEEDBACK said Transmitting...
  // below its keys while every other screen said its news above them (the
  // phone hunt, 7 Dec 2026).
  help.insertBefore(line, help.querySelector(':scope > .px-keys'));
  help.classList.add('has-status');
}

export function pixelScreen(options: PixelScreenOptions): string {
  const back = options.back
    ? `<button class="px-back" ${options.back.attribute}>${options.back.label}</button>`
    : '';
  // The place and the screen's name are set apart by a margin, which a screen
  // reader (or anything reading the page's text) never hears: without a word
  // between them THE DOCKS and THE HARBOUR BOUTIQUE read as one run-together word.
  // A place with no name after it (the raid result: OUT BY MERE PATH) is
  // the whole title, with no chevron pointing on at nothing (the cynic's row 20).
  const place = options.place
    ? options.title
      ? `<span class="px-place">${options.place}</span><span class="visually-hidden"> - </span>`
      : `<span class="px-place is-alone">${options.place}</span>`
    : '';
  const aside = options.money !== undefined
    ? moneyBox(options.money)
    : options.aside
      ? `<div class="px-title-aside">${options.aside}</div>`
      : '';
  const close = options.close
    ? `<button class="px-close" ${options.close.attribute} aria-label="Close"></button>`
    : '';
  // The status line stands over the help text rather than replacing it, so it
  // can be taken down by removing it - no re-render, and so no rebuilding the
  // buttons under the pointer - and the help for the focused control is there
  // underneath when it goes. `PIXEL_STATUS_SELECTOR` is how a scene finds it.
  const status = options.status
    ? `<span class="px-status-line" role="status">${options.status}</span>`
    : '';
  // The help for whatever the cursor is on, over the keys line that never
  // goes: before, the help took the keys line's place from the first frame,
  // and every hall panel hid its keys (the navigation audit, 25 Nov 2026).
  const helpDefault = options.helpDefault ?? '';
  // The line's own words ride on it as `data-keys`, as a help line's do on
  // `data-help-default`: the touch pad reads a screen's letter keys off them
  // (`screenKeyLines`), and the text itself is reworded for a thumb.
  // Every key it names is a keycap, as the controls bar draws them (`ui/keycaps.ts`).
  const keys = options.hints ? `<span class="px-keys" data-keys="${escapeAttribute(options.hints)}">${keysLineMarkup(options.hints)}</span>` : '';
  const help = options.keysOnly && keys
    ? `<p class="px-help has-keys is-keys-only">${keys}</p>`
    : `<p class="px-help${status ? ' has-status' : ''}${keys ? ' has-keys' : ''}"><span data-help-text data-help-default="${escapeAttribute(helpDefault)}">${helpDefault}</span>${status}${keys}</p>`;
  return `<div class="px-screen"><header class="px-title">${back}<h1>${place}${options.title}</h1>${options.tabs ?? ''}${aside}${close}</header>${options.body}${help}</div>`;
}

/**
 * FireRed's MONEY box, as a Poké Mart puts it up over its counter: a white
 * window in a frame, MONEY and the Pokédollars held, standing in the top
 * corner of a shop's title strip. Its amount is `[data-money-roll]`, which a
 * buy rolls down to what is left (`HubScene.rollMoney`), and it keeps one
 * width while it rolls, so the box never jitters as the digits change.
 */
export function moneyBox(amount: number): string {
  return `<div class="px-money"><span class="px-money-label">Money</span><span class="px-money-amount" data-money-roll>${formatMoney(amount)}</span></div>`;
}

/** A buy rolls the MONEY box down to what is left in this many steps, this far apart. */
export const MONEY_ROLL_STEPS = 8;
export const MONEY_ROLL_STEP_MS = 40;

/**
 * Counts the MONEY box under `root` down (or up) from one amount to another,
 * a step a frame or so, on whatever clock `later` runs - the scene's own, so a
 * stepped test-mode game rolls it too. It finds the box afresh on every step,
 * so a redraw in the middle of a roll is rolled on rather than left behind.
 */
export function rollMoneyBox(
  root: Pick<ParentNode, 'querySelector'> | undefined,
  from: number,
  to: number,
  later: (delayMs: number, run: () => void) => void,
): void {
  const show = (value: number) => {
    const amount = root?.querySelector<HTMLElement>('[data-money-roll]');
    if (amount) {
      amount.textContent = formatMoney(value);
    }
  };
  show(from);
  for (let step = 1; step <= MONEY_ROLL_STEPS; step += 1) {
    later(MONEY_ROLL_STEP_MS * step, () => show(Math.round(from + ((to - from) * step) / MONEY_ROLL_STEPS)));
  }
}

/**
 * What the title bar of a panel over a raid says: the clock chip is in plain
 * sight beside it now, standing still, and this is why.
 */
export const CLOCK_STOPPED = 'Clock stopped';

/**
 * What THE MAP's clock says over a raid: the world goes on under it, and a
 * player who learned from the pack that a screen stops the clock lost time on
 * the map (non-gamer playtest, 3 Dec 2026, finding 9).
 */
export const CLOCK_RUNNING = 'Clock running';

export interface PixelWindowOptions {
  /** Extra classes: a tone (`px-tone-good`, `px-tone-risk`...) or a layout hook. */
  readonly className?: string;
  /** A caps heading, with an optional note pushed to its right. */
  readonly heading?: string;
  readonly note?: string;
  readonly tag?: 'section' | 'div' | 'article';
  /** Attributes of the window itself: somewhere a carried thing can be let go (`dropTarget`). */
  readonly attributes?: string;
}

/** A framed window: the DOM twin of `drawPixelWindow`. */
export function pixelWindow(content: string, options: PixelWindowOptions = {}): string {
  const tag = options.tag ?? 'section';
  const heading = options.heading
    ? `<header class="px-heading"><h2>${options.heading}</h2>${options.note ? `<small>${options.note}</small>` : ''}</header>`
    : '';
  return `<${tag} class="px-window${options.className ? ` ${options.className}` : ''}"${options.attributes ? ` ${options.attributes}` : ''}>${heading}${content}</${tag}>`;
}

/**
 * A health bar whose fill is a whole number of game pixels. A percentage width
 * lands between pixels at most healths, and a bar is the one place on these
 * screens where a soft edge is read as a wrong number.
 */
export function pixelHpBar(current: number, max: number, width: number = HP_BAR_WIDTH): string {
  const ratio = max === 0 ? 0 : Math.max(0, Math.min(1, current / max));
  const state = ratio > 0.5 ? 'healthy' : ratio > 0.2 ? 'warning' : 'critical';
  // Anyone still standing shows at least one pixel of health.
  const fill = ratio === 0 ? 0 : Math.max(1, Math.round(ratio * width));
  // A shorter bar - under a Pokémon's icon in a grid of them - is the same bar
  // at its own whole number of pixels, and thinner.
  const short = width === HP_BAR_WIDTH ? '' : ` is-short" style="--bar:${width}`;
  return `<span class="px-hp${short}" role="img" aria-label="HP ${current} of ${max}"><span class="px-hp-fill ${state}" style="--fill:${fill}"></span></span>`;
}

/**
 * An experience bar, drawn on the same grid as the health bar above it.
 *
 * The fill is handed over already counted in game pixels, because how far along
 * a level a Pokemon is comes off the experience curve - `experienceBarFill` in
 * `pokemonSummary.ts` - and that is a rule about the game rather than about a
 * bar. This is only the markup.
 */
export function pixelXpBar(fill: number, label: string): string {
  return `<span class="px-xp" role="img" aria-label="${escapeAttribute(label)}"><span class="px-xp-fill" style="--fill:${fill}"></span></span>`;
}

/**
 * One of the base's four people, standing at their own size: Professor Oak,
 * Nurse Joy, Brock or Bill, drawn from the very sheet the overworld draws a
 * figure from (`world/characterDesigns.ts`) so a person on a screen and a
 * person on a map are the same art at the same scale.
 *
 * It is the design's down-idle frame and nothing else - the one a figure stands
 * in when it is looking at you - cropped to the ink: a frame is 32 pixels deep
 * with a head at `headPixelY` and soles on `CHARACTER_FEET_PIXEL_Y`, so the
 * blank rows above and below are taken off here rather than left as a gap a
 * layout has to guess at. The crop is read off the registry, so a design with a
 * taller hat needs nothing written here.
 */
export function pixelFigure(
  design: CharacterDesignId,
  name: string,
  /** Only this many rows from the top of the head: a face, where a row of people must fit beside words. */
  rows?: number,
): string {
  const top = Math.max(0, getCharacterDesign(design).headPixelY - 1);
  const whole = CHARACTER_FEET_PIXEL_Y + 2 - top;
  const height = rows === undefined ? whole : Math.min(whole, rows);
  // The sheet is the element's own background rather than an `<img>` inside it:
  // a child four times the width of its clipping box is a box, and every audit
  // that asks "is anything drawn outside this screen?" answers yes on the card
  // nearest the edge. A background is clipped by the box it is on and has no
  // box of its own - the same reason `pixelWindow.ts` draws a frame this way.
  const style = `--figure-top:${top};--figure-height:${height};--figure-sheet:url('${publicAssetUrl(characterDesignAssetPath(design))}')`;
  return `<span class="px-figure" role="img" aria-label="${escapeAttribute(name)}" style="${style}"></span>`;
}

/**
 * A species' front sprite at its own size: one source pixel is one game pixel.
 * A shiny is drawn in its shiny colours; its star goes beside its name
 * (`pixelPokemonName`), which every pane with a portrait in it also prints.
 */
export function pixelPortrait(dexId: number, name: string, shiny = false): string {
  const label = shiny ? `Shiny ${name}` : name;
  return `<span class="px-portrait pokemon-avatar" aria-label="${escapeAttribute(label)}"><img src="${publicAssetUrl(pokemonSpritePath('front', dexId, shiny))}" alt="" /><span aria-hidden="true">${name.slice(0, 1)}</span></span>`;
}

/**
 * FireRed's shiny star (`graphics/summary_screen/shiny_star.png`), drawn rather
 * than typed because Orange Kid has no star. It stands after a shiny's name in
 * every list a Pokemon is named in, so a shiny is told apart before it is
 * pointed at.
 */
export function pixelShinyStar(): string {
  return '<span class="px-shiny" role="img" aria-label="Shiny" title="Shiny"></span>';
}

/** A Pokemon's name as a list prints it, with the star after it when it is shiny. */
export function pixelPokemonName(pokemon: { readonly name: string; readonly shiny: boolean }): string {
  return `<strong class="px-name">${pokemon.name}</strong>${pokemon.shiny ? pixelShinyStar() : ''}`;
}

/** The highest any stat is drawn against, at the levels a raid is played at, so a bar reads at a glance. */
export const STAT_BAR_TOP = 60;

/** One stat as its name, a bar of how much against `top`, and its number. */
export function pixelStatBar(name: string, value: number, top: number, tone = ''): string {
  const fill = Math.max(0, Math.min(1, value / Math.max(1, top)));
  return `<span class="px-stat"><span>${name}</span><span class="px-stat-bar ${tone}"><i style="width:${Math.round(fill * 100)}%"></i></span><span class="px-stat-n">${value}</span></span>`;
}

export function pixelTypeBadge(type: string): string {
  return `<span class="px-type px-type-${type.toLowerCase()}">${type}</span>`;
}

/**
 * A place, pinned: the red pin and its name, which is how a favour shows where
 * its thing lies or who waits for it (the captain, 1 Dec 2026, of "In
 * Millbrook, Greystone Vale, two squares of your pack": "It's just not very
 * human, is it?").
 */
export function pixelPin(place: string): string {
  return `<span class="px-pin">${place}</span>`;
}

/**
 * What a thing takes of the pack, as a little piece of the pack's own grid in
 * the thing's own shape: drawn, never said, except to a screen reader and the
 * pointer.
 */
export function pixelFootprint(width: number, height: number): string {
  const squares = width * height;
  const said = `${squares} ${squares === 1 ? 'square' : 'squares'} of your pack`;
  return `<span class="px-footprint" style="--w:${width};--h:${height}" role="img" aria-label="${said}" title="${said}">${'<i></i>'.repeat(squares)}</span>`;
}

/** A short state word at the end of a row: ADDED, FIT, AT RISK. */
export function pixelTag(
  label: string,
  tone: 'good' | 'risk' | 'secure' | 'plain' = 'plain',
  /** A state that is already true carries the drawn tick; an offer does not. */
  ticked = false,
): string {
  return `<span class="px-tag px-tag-${tone}${ticked ? ' has-tick' : ''}">${label}</span>`;
}

export interface CommitBarOptions {
  /** What this bar commits, in caps, on the same line as the actions. */
  readonly title: string;
  /** Drawn ahead of the title on the same line: the figure whose counter this is. */
  readonly lead?: string;
  /** Lines under the title, already marked up. They run the full width of the bar. */
  readonly lines?: readonly string[];
  /** The buttons. The committing one goes last, so it is the one on the right. */
  readonly actions: string;
  readonly className?: string;
}

/**
 * The full-width bar every committing screen ends on. The title and the actions
 * share its first line and everything else runs underneath at full width, so a
 * long summary costs one more line rather than squeezing beside the buttons.
 */
export function pixelCommitBar(options: CommitBarOptions): string {
  return pixelWindow(
    `<div class="px-bar-head">${options.lead ?? ''}<strong>${options.title}</strong><div class="px-bar-actions">${options.actions}</div></div>${(options.lines ?? []).join('')}`,
    { className: `confirm-bar${options.className ? ` ${options.className}` : ''}`, tag: 'div' },
  );
}

export interface PixelGridOptions {
  /** A tone class for the frame: `is-secure` for the container a wipe cannot take. */
  readonly className?: string;
  /** What a screen reader is told the container is. */
  readonly label?: string;
  /** Marks one id's squares, so a row and its blocks answer to each other. It
   * matches a cargo piece's `cargoId` too, so pointing at a Pokemon lights up
   * the squares it is standing on. */
  readonly highlight?: string;
  /**
   * Makes the container one the player arranges: every block becomes a control
   * they can pick up, carry and put down. Without it the squares are a picture,
   * which is what every read-only container stays.
   */
  readonly arrange?: PixelGridArranging;
  /**
   * What a cargo block holds, in place of its picture: YOUR THINGS's stash
   * draws a kind of thing as one cargo block, its icon and its count.
   */
  readonly cargoBody?: (placement: GridCargoPlacement) => string;
  /** Extra classes for a cargo block: the stash dims what the pocket tab leaves out. */
  readonly cargoClass?: (placement: GridCargoPlacement) => string;
  /** Extra classes for an item block, by its place in the packing: BAG puts the house on the ones RESCUE brings home. */
  readonly blockClass?: (placement: GridPacking['placements'][number], index: number) => string;
  /**
   * Each item block owns its kind's detail pane (`data-shows`, `MenuOverlay`),
   * so the cursor on a piece in the squares shows what that piece is: the raid
   * pack's card, which stayed on the first thing in the list - a Potion - with
   * the MEDICINE BAG in hand (the phone hunt, 9 Dec 2026).
   */
  readonly blockShowsDetail?: boolean;
}

/** What the screen is carrying over this container, if anything. */
export interface PixelGridGhost {
  readonly key: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  /** False when the square under it would not take it: the red outline. */
  readonly valid: boolean;
  /**
   * Whether it is carried lying the other way from how it stands: the thing
   * drawn in the ghost turns with its squares (the captain, 12 Dec 2026: the
   * Pickaxe turned to two squares side by side "but the image stays upright").
   */
  readonly rotated?: boolean;
}

export interface PixelGridArranging {
  /** Names this container to the controller, and to the markup that finds it. */
  readonly name: string;
  readonly ghost?: PixelGridGhost;
  /**
   * What the help bar says while the cursor is on a block, by whether that
   * block turns: R said over a Potion's one square turned nothing.
   */
  readonly help?: (turns: boolean) => string;
}

/**
 * A container drawn as the chequered squares it is.
 *
 * Two layers on one grid: every square of the container, and the packed blocks
 * laid over them. The empty squares are drawn rather than implied, because a
 * pack is read for the room it has left as much as for what is in it - the
 * question the whole grid exists to ask is "will the next thing go in".
 *
 * One square is sixteen game pixels, which is the icon set's own size, so
 * nothing here is ever resampled (`ui/icons.ts` holds that rule for the rest of
 * the game). A block wider or taller than one square spans the hairline between
 * them, so a parts crate reads as one object and not as four.
 *
 * Cargo - a Pokemon being carried home, which takes four squares, six or nine
 * by its evolution stage - is drawn over the same squares from the same
 * packing, in its own tone, so a player reading the pack for room sees at once
 * what is taking it.
 */
/**
 * What a carried Pokemon's squares show while its sprite is not yet drawn: its
 * party icon, still, from the sheet the TEAM chip always has on screen. Hidden
 * unless the block is marked `is-drawing` (`ui/menuPictures.ts`), so a sprite
 * that is drawn at once - nearly always - is all there ever is.
 */
function cargoStandIn(cell: { readonly column: number; readonly row: number }): string {
  return `<span class="px-mon-icon is-still px-cargo-stand-in" aria-hidden="true" style="--icon-col:${cell.column};--icon-row:${cell.row}"></span>`;
}

/** Whether a space-separated class list names a class. */
function hasClass(classes: string, name: string): boolean {
  return classes.split(/\s+/).includes(name);
}

/**
 * The classes of a piece's ghost in its own container: red where it would not
 * go, and drawn as its block draws its thing - big at two squares each way,
 * lying down when turned (`.px-grid-ghost.is-turned > .item-icon`).
 */
export function ghostClass(ghost: { readonly valid: boolean; readonly rotated: boolean; readonly big: boolean }): string {
  return ['px-grid-ghost', ghost.valid ? '' : 'is-bad', ghost.big ? 'is-big' : '', ghost.rotated ? 'is-turned' : '']
    .filter(Boolean)
    .join(' ');
}

export function pixelGrid(packing: GridPacking, icon: (itemId: string) => string, options: PixelGridOptions = {}): string {
  const { width, height } = packing.size;
  const arranging = options.arrange;
  const held = arranging?.ghost;
  const cells = new Array(Math.max(0, width * height)).fill('<i></i>').join('');
  // A block is a `<span>` on a container that is only a picture and a `<button>`
  // on one the player arranges, because a control the cursor cannot land on can
  // never be picked up - and a screen with no mouse is the one that has to work.
  // The block says what is in it, in the same key its row carries
  // (`ui/hoverDescribe.ts`), so pointing at either answers the same question
  // and lights the other - and a screen can light the squares the cursor is
  // over without re-rendering the container.
  const block = (
    key: string,
    className: string,
    describes: string,
    placement: { readonly x: number; readonly y: number; readonly width: number; readonly height: number },
    body: string,
    extra = '',
  ): string => {
    const seat = `grid-column:${placement.x + 1}/span ${placement.width};grid-row:${placement.y + 1}/span ${placement.height}`;
    const help = arranging?.help?.(canRotate(placement));
    const carried = held?.key === key ? ' is-carried' : '';
    const says = ` data-describes="${escapeAttribute(describes)}"`;
    if (!arranging) {
      return `<span class="${className}${carried}"${says} style="${seat}"${extra}>${body}</span>`;
    }
    return `<button type="button" class="${className}${carried}"${says} style="${seat}" data-grid-piece="${escapeAttribute(key)}" data-grid-owner="${escapeAttribute(arranging.name)}"${extra}${help ? ` data-help="${escapeAttribute(help)}"` : ''}>${body}</button>`;
  };
  // What the piece in hand is drawn as, read off its own block: the ghost
  // draws the same thing, so what is carried is seen where it is going.
  let carried: { readonly body: string; readonly big: boolean } | undefined;
  const blocks = packing.placements
    .map((placement, index) => {
      const marked = options.highlight === placement.itemId ? ' is-marked' : '';
      const count = placement.quantity > 1 ? `<b>${placement.quantity}</b>` : '';
      const extra = options.blockClass?.(placement, index) ?? '';
      const key = pieceRefKey(itemRefAt(packing, index));
      const body = `${icon(placement.itemId)}${count}`;
      if (held?.key === key) {
        carried = { body, big: hasClass(extra, 'is-big') };
      }
      return block(
        key,
        `px-grid-block${marked}${placement.rotated ? ' is-turned' : ''}${extra ? ` ${extra}` : ''}`,
        describeKey('item', placement.itemId),
        placement,
        body,
        options.blockShowsDetail ? ` data-shows="${escapeAttribute(placement.itemId)}"` : '',
      );
    })
    .join('');
  const cargo = packing.cargo
    .map((placement) => {
      const key = pieceRefKey({ kind: 'cargo', cargoId: placement.cargoId });
      const extra = options.cargoClass?.(placement) ?? '';
      // The sprite and nothing else: a species name is eight to ten letters
      // and the block is two squares wide, so writing it in there spilled
      // over the frame and over the art. The name is the row the cursor is
      // on, and the screen reader gets it from the label.
      const body = options.cargoBody
        ? options.cargoBody(placement)
        : placement.art
          ? `${placement.iconCell ? cargoStandIn(placement.iconCell) : ''}<img src="${placement.art}" alt=""${placement.iconCell ? ` ${STAND_IN_ATTRIBUTE}` : ''} />`
          : `<em>${escapeAttribute(placement.name.slice(0, 1))}</em>`;
      if (held?.key === key) {
        carried = { body, big: hasClass(extra, 'is-big') };
      }
      // A thing lying on its side is drawn lying down, as an item block is:
      // THE CHEST's Pickaxe turned stood upright across its two squares. Only
      // an item's icon turns (`.is-turned > .item-icon`); a Pokémon carried
      // home is never drawn on its side.
      return block(
        key,
        `px-grid-block is-cargo${options.highlight === placement.cargoId ? ' is-marked' : ''}${placement.rotated ? ' is-turned' : ''}${extra ? ` ${extra}` : ''}`.trimEnd(),
        describeKey('cargo', placement.cargoId),
        placement,
        body,
        // A picture of a Pokemon is a picture; the same block on a container
        // the player arranges is a button, and a button is not an image.
        ` aria-label="${escapeAttribute(placement.name)}"${arranging ? '' : ' role="img"'}`,
      );
    })
    .join('');
  // The ghost is what the player is carrying, drawn where it would land, with
  // the thing in it - turned when it is carried turned. It is the whole of the
  // "will this go here" answer, which is why it is a shape on the grid and not
  // a line of text under it; and the picture is in it because a ghost that
  // turned while the thing stayed upright where it was picked up read as the
  // squares turning and the thing not (the captain, 12 Dec 2026).
  const ghost = held
    ? `<span class="${ghostClass({ valid: held.valid, rotated: held.rotated === true, big: carried?.big === true })}" aria-hidden="true" style="grid-column:${held.x + 1}/span ${held.width};grid-row:${held.y + 1}/span ${held.height}">${carried?.body ?? ''}</span>`
    : '';
  const label = options.label ? ` aria-label="${escapeAttribute(options.label)}" role="img"` : '';
  const grid = arranging ? ` data-grid="${escapeAttribute(arranging.name)}" data-grid-cols="${width}" data-grid-rows="${height}"` : '';
  return `<div class="px-grid${options.className ? ` ${options.className}` : ''}${arranging ? ' is-arranging' : ''}" style="--cols:${width};--rows:${height}"${label}${grid}><div class="px-grid-cells" aria-hidden="true">${cells}</div><div class="px-grid-blocks">${cargo}${blocks}${ghost}</div></div>`;
}
