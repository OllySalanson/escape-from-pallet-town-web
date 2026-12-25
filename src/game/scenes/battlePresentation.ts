import { levelText } from '../pokemon/levelText';
import type { BattleEvent } from '../pokemon/battle/battleEngine';
import { MoveCategory, type MoveBase } from '../pokemon/MoveBase';
import { movePower } from '../pokemon/movePower';
import type { AbsorbedOutcome } from '../pokemon/AbilityBase';
import type { PokemonType } from '../pokemon/PokemonType';
import { getTypeEffectiveness } from '../pokemon/battle/typeChart';
import { BATTLE_PIC_COORDS } from '../pokemon/generated/battlePicCoords';
import { WeatherId, weatherLabel } from '../pokemon/battle/weather';
import { trainerBeatenLine } from '../pokemon/battle/battleFlow';
import { battleCaps, withArticle } from '../pokemon/battle/battleItems';
import { statusAbbreviation, type PrimaryStatus } from '../pokemon/battle/status';
export { partyStatusBadge } from '../pokemon/battle/status';
import { isCurrency, itemAmountFor, itemCountTag } from '../items';
import type { DialogFit } from '../ui/DialogBox';
import { CHIP_FONT_SIZE, DIALOG_FONT_SIZE } from '../ui/screenType';
import { BIG_SPEECH, speaksBig, speechRow } from '../ui/speechBox';
import { BASE_STAGE_HEIGHT, BASE_STAGE_WIDTH, MAX_STAGE_HEIGHT, MAX_STAGE_WIDTH, MAX_UPRIGHT_STAGE_HEIGHT, baseCompositionOffset } from '../display/stage';

export const BATTLE_SCREEN_WIDTH = 320;
export const MOVE_COLUMN_WIDTH = 148;
/**
 * The one panel at the bottom of the battle screen. Dialogue, the command menu,
 * the move and item lists and the party list are all drawn in this rectangle,
 * in the same cream `pixelWindow`. They used to be two: a cream dialogue box
 * and a navy, blue-bordered menu fifteen pixels wider, so the box changed
 * colour, border and size every turn - and the party list was a third, tall
 * enough to cover the player's own HP plate while they chose who to heal.
 */
export const BATTLE_PANEL = { x: 8, y: 174, width: 304, height: 64 } as const;
/** How far in from each edge of the screen the panel's frame stands. */
export const PANEL_EDGE = 4;

/**
 * The window the panel is drawn in on this screen: the dialogue's own frame on
 * all four sides, `PANEL_EDGE` in from the screen's edges and its foot, its top
 * where the panel's is, and the field running on to the edges above and round
 * it (`BACKDROP_FOOT`), as the overworld's box sits on its map. Twice it was
 * not: drawn at `BATTLE_PANEL` it was a white slab narrower than the screen,
 * with the field's black foot either side and under it (the cynic's menu
 * teardown, 28 Nov 2026, row 1); then drawn past every screen's edges so that
 * only its top line ever showed, a flat white slab with no frame (the first
 * session's look, 9 Dec 2026). Everything in it is still laid out on
 * `BATTLE_PANEL`, whose words it holds on every screen.
 */
export function battlePanelFrame(screen: { readonly width: number; readonly height: number }): {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
} {
  const offset = battleCompositionOffset(screen);
  return {
    x: PANEL_EDGE - offset.x,
    y: BATTLE_PANEL.y,
    width: screen.width - PANEL_EDGE * 2,
    height: screen.height - offset.y - PANEL_EDGE - BATTLE_PANEL.y,
  };
}

/** The prompt to read on, along the panel's foot at its right: how much of a row it takes where it has no strip of its own. */
const PROMPT_ROOM = 28;
/** A panel this tall holds two rows of `BIG_SPEECH` with a strip under them for the prompt. */
const PROMPT_STRIP_FROM = 84;

/**
 * What is said in a fight, set in its panel on this screen: speech's own size,
 * on `BATTLE_PANEL` as it was composed, or where a game pixel is too small to
 * read it by (`speaksBig`), big, over the whole of the panel's window. The
 * panel of a phone on its side is two rows of that and no more, so the prompt
 * stands at the end of the second and every row stops short of it.
 */
export function battleSpeech(screen: { readonly width: number; readonly height: number; readonly zoom?: number }): DialogFit {
  const frame = battlePanelFrame(screen);
  if (!speaksBig(screen.zoom)) {
    return {
      ...BATTLE_PANEL,
      padding: 12,
      fontSize: DIALOG_FONT_SIZE,
      frame: { ...frame, x: frame.x - BATTLE_PANEL.x, y: frame.y - BATTLE_PANEL.y },
    };
  }
  const strip = frame.height >= PROMPT_STRIP_FROM;
  return {
    ...frame,
    padding: strip ? 10 : 5,
    paddingHorizontal: 12,
    fontSize: BIG_SPEECH,
    promptInset: 5,
    ...(strip ? {} : { promptRoom: PROMPT_ROOM }),
  };
}

/**
 * How a battle spends a tall screen: a phone held upright is up to 480 tall
 * and the battle is composed 240, and for a while all of the difference was
 * plain sky over a field squeezed into the bottom third (the missions tester's
 * phone pass, 6 Dec 2026: "two-thirds plain sky"). Now some of it goes to the
 * panel (`grow`), so the move list's rows are tall enough for a thumb, and
 * some to the field (`rise`): the foe's side - its platform, its picture and
 * its plate - stands that much further back, with the field's own bands
 * painted in between (`deepenedBackdrop`), so the two Pokemon have real ground
 * between them. What is left is sky, never less than `SKY_KEPT`. A screen no
 * taller than the tallest landscape one (`MAX_STAGE_HEIGHT`) is `FLAT_BATTLE`
 * and drawn exactly as it always was.
 *
 * The buttons have the first of it, and the field and the sky what they leave.
 * Shared half and half, a short phone's fight had buttons 20 pixels tall, half
 * a fingertip, under as much sky again (the new-phone testers, 22 Dec 2026).
 */
export interface BattleDepth {
  /** How much taller than `BATTLE_PANEL` the panel stands. */
  readonly grow: number;
  /** How far up the foe's side stands, in a single battle. */
  readonly rise: number;
}

export const FLAT_BATTLE: BattleDepth = { grow: 0, rise: 0 };
/** As much as the panel grows: two rows of move buttons 40 pixels deep, a thumb's height on any phone. */
export const PANEL_GROW_MOST = 56;
/** As far back as the foe's side goes: past this the field reads as a road, not a ring. */
export const FIELD_RISE_MOST = 88;
const SKY_KEPT = 24;

export function battleDepth(screen: { readonly width: number; readonly height: number }): BattleDepth {
  if (screen.height <= MAX_STAGE_HEIGHT) {
    return FLAT_BATTLE;
  }
  const sky = screen.height - BASE_STAGE_HEIGHT - (MAX_STAGE_HEIGHT - BASE_STAGE_HEIGHT) / 2;
  // In even steps, so a row's text stands on a whole pixel in the middle of it.
  const grow = Math.min(PANEL_GROW_MOST, 2 * Math.floor(sky / 2));
  return { grow, rise: Math.max(0, Math.min(FIELD_RISE_MOST, sky - grow - SKY_KEPT)) };
}
/**
 * Where the battle's 320x240 composition stands on a screen: centred across,
 * and centred down until the screen is taller than the tallest landscape one
 * (`MAX_STAGE_HEIGHT`). Past that - a phone held upright - it stands on the
 * screen's foot as it does at 256, its text box along the bottom as FireRed's
 * is, and the room above is sky (`BACKDROP_SKY`): centred, the text box ended
 * half way down the screen with the field's black under it.
 */
export function battleCompositionOffset(screen: { readonly width: number; readonly height: number }): {
  readonly x: number;
  readonly y: number;
} {
  const centred = baseCompositionOffset({ ...screen, zoom: 1 });
  const onFoot = screen.height - BASE_STAGE_HEIGHT - (MAX_STAGE_HEIGHT - BASE_STAGE_HEIGHT) / 2;
  // A taller panel is the composition stood that much higher on the screen's foot.
  return { x: centred.x, y: Math.max(centred.y, onFoot) - battleDepth(screen).grow };
}
/** Text starts this far inside the panel's left edge. */
const PANEL_INSET_X = 10;
export const MOVE_COMMAND_ROWS = 2;
export const MOVE_COMMAND_HEIGHT = 64;
/** Move rows are single-line so the two guidance lines share the same panel. */
export const MOVE_GUIDANCE_ROWS = 2;
/**
 * The rows of the move, item and ball lists the panel holds at once: two
 * columns of `MOVE_COMMAND_ROWS`, above the guidance lines. A moveset is never
 * more, but a raid pack can carry ten kinds of medicine, and drawn whole the
 * fifth sat on the guidance line and the rest below the panel, out of sight
 * and out of reach of the pointer.
 */
export const ROW_LIST_PAGE = 2 * MOVE_COMMAND_ROWS;

/** Which page of a row list the cursor's row is on, and where that page starts. */
export const rowListPage = (
  selected: number,
): { readonly page: number; readonly start: number } => {
  const page = Math.floor(Math.max(0, selected) / ROW_LIST_PAGE);
  return { page, start: page * ROW_LIST_PAGE };
};

/**
 * A list's page mark when it runs to more than one page: '1/2 ▼' while there is
 * more below, '2/2 ▲' on the last page. The battle's lists all say it this way.
 */
const pageMark = (page: number, pages: number): string =>
  pages > 1 ? `${page + 1}/${pages} ${page + 1 < pages ? '▼' : '▲'}` : '';

/**
 * Said under a row list that runs to more than one page, on the guidance line
 * the list leaves free, so a pack's sixth medicine is known to be there. It is
 * the page mark the make-room list has (`makeRoomPageNote`), not "Page 1 of 2 -
 * more with Up and Down.", which told the player which keys to press (the
 * AI-stank hunt, 9 Dec 2026).
 */
export const rowListPageNote = (page: number, count: number): string => pageMark(page, Math.ceil(count / ROW_LIST_PAGE));

export interface MoveCommandLayout {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface CombatPresentationStep {
  readonly event: BattleEvent;
  readonly actor: 'player' | 'enemy' | null;
  readonly target: 'player' | 'enemy' | null;
  /**
   * Which of the actor's and the target's two slots this step is about. A
   * single battle only ever has slot 0, which is why both default to it rather
   * than being optional everywhere downstream: the scene animates a plate, and
   * a plate is a place on the screen whether there are one or four of them.
   */
  readonly actorSlot: number;
  readonly targetSlot: number;
  readonly hpDelta: number;
  /**
   * A second bar the same line moves, signed as `hpDelta` is. Only Leech
   * Seed's drain has one: what the seeded Pokemon loses, the seeder gains.
   */
  readonly alsoHp?: {
    readonly side: 'player' | 'enemy';
    readonly slot: number;
    readonly hpDelta: number;
  };
}

export const formatMoveCommand = (move: {
  readonly base: { readonly name: string };
  readonly pp: number;
}): string => (move.pp > 0 ? move.base.name.toUpperCase() : `${move.base.name.toUpperCase()} --`);

export const moveCommandLayout = (index: number, grow = 0): MoveCommandLayout => {
  const column = index % 2;
  const row = Math.floor(index / 2);
  // A taller panel (`battleDepth`) gives each row half of what it grew, and
  // stands its words inside the row's button (`panelButton`).
  const height = 16 + grow / 2;
  return {
    x: grow > 0 ? panelButton(index, 2, 4, height).x + BUTTON_INSET : 18 + column * MOVE_COLUMN_WIDTH,
    // Inside the panel's four-pixel frame (`drawFramedWindow`), as the
    // guidance lines under them are.
    y: 4 + row * height,
    width: MOVE_COLUMN_WIDTH - 12,
    height,
  };
};

/** How far down its row a row's 16-pixel line of text stands, so it is in the middle of a tall one. */
export const rowTextDrop = (row: { readonly height: number }): number => Math.floor((row.height - 16) / 2);

/** The gap between two buttons, and from a button to the panel's frame. */
const BUTTON_GAP = 4;
/** How far a button's words, cursor first, stand in from its left edge. */
const BUTTON_INSET = 6;

/**
 * The buttons a tall screen (`battleDepth`) draws a list's rows as: an even
 * grid of `columns` across the inside of the panel's frame, rows `height`
 * deep from `top`, an even gap between every two and from the frame.
 */
export const panelButton = (index: number, columns: number, top: number, height: number): MoveCommandLayout => {
  const inside = { x: BATTLE_PANEL.x + 4, width: BATTLE_PANEL.width - 8 };
  const width = Math.floor((inside.width - BUTTON_GAP * (columns - 1)) / columns);
  return {
    x: inside.x + (index % columns) * (width + BUTTON_GAP),
    y: top + Math.floor(index / columns) * height + BUTTON_GAP / 2,
    width,
    height: height - BUTTON_GAP,
  };
};

/** The button a move, item or ball row is drawn as on a tall screen. */
export const rowButton = (index: number, grow: number): MoveCommandLayout => panelButton(index, 2, 4, 16 + grow / 2);

/**
 * The main command set is a grid with two rows, always. A wild fight has five
 * commands, and as a third row its last entry sat six pixels off the border;
 * as a third column every command keeps the pitch the four-command set has.
 */
export const mainCommandColumns = (count: number): number => (count > 4 ? 3 : 2);

/**
 * Where a command sits in the main menu. `asked` is a double battle's menu,
 * which has a line over its rows naming the Pokemon it is asking
 * (`whatWillLine`), and its two rows stand lower and closer to make room.
 */
export const mainCommandLayout = (index: number, count: number, asked = false, grow = 0): { x: number; y: number; button?: MoveCommandLayout } => {
  const columns = mainCommandColumns(count);
  const pitch = Math.floor((BATTLE_PANEL.width - PANEL_INSET_X * 2) / columns);
  const x = BATTLE_PANEL.x + PANEL_INSET_X + (index % columns) * pitch;
  if (grow === 0) {
    return { x, y: (asked ? 19 : 11) + Math.floor(index / columns) * (asked ? 22 : 25) };
  }
  // On a tall screen each command is a button half the taller panel deep,
  // under the line naming whose turn it is when there is one.
  const top = asked ? 17 : 4;
  const height = Math.floor((BATTLE_PANEL.height + grow - top - 4) / 2);
  const button = panelButton(index, columns, top, height);
  return { x: button.x + BUTTON_INSET, y: button.y + Math.floor((button.height - 16) / 2), button };
};

/** What a fight's menu is asking: its commands, a list of moves or things, or a question's answers. */
export type BigMenuKind = 'commands' | 'rows' | 'answers';

/**
 * A fight's menu on a phone, where a game pixel is too small to read
 * `DIALOG_FONT_SIZE` by (`speaksBig`): its buttons and the one line with them
 * set in `BIG_SPEECH`, across the whole of the panel's window. FIGHT and the
 * four moves are the most read words in the game after what is said, and they
 * stood nine dots tall in the middle of buttons forty deep (Olly, 22 Dec 2026,
 * of the lettering on every screen). One line, never two: what is said of a
 * move is cut to the news in it (`bigMoveLines`), and what a question asks to
 * the question, because size and short lines are what is read.
 */
export interface BigMenuFit {
  /** Each button, across the screen as the composition stands on it and down from the panel's top. */
  readonly buttons: readonly MoveCommandLayout[];
  /** Whether each is deep enough to be drawn as a button; else only the one under the cursor is, in gold. */
  readonly framed: boolean;
  /** The line over the buttons or under them. */
  readonly line: { readonly x: number; readonly y: number; readonly width: number };
}

/** What the line takes of the panel: a row of `BIG_SPEECH`, and of a phone's on its side only its letters. */
const BIG_LINE_ROOM = 24;
const BIG_LINE_ROOM_TIGHT = 18;
/**
 * A phone on its side has room for three rows and no more, so a dot of each
 * margin goes between its two rows of moves: they stood seven dots apart, half
 * a letter, and read as one block (Olly, 22 Dec 2026).
 */
const BIG_PANEL_TIGHT_UNDER = 92;
/** As deep as a button goes, which is half the tallest phone's panel, and how deep one has to be to be drawn as one. */
const BIG_BUTTON_MOST = 60;
const BIG_BUTTON_FRAMED_FROM = 22;

export function bigMenuFit(
  screen: { readonly width: number; readonly height: number },
  count: number,
  kind: BigMenuKind,
  /** Whether the line is over the buttons, a question, rather than under a list's rows. */
  asked = kind === 'answers',
): BigMenuFit {
  const frame = battlePanelFrame(screen);
  const tight = frame.height < BIG_PANEL_TIGHT_UNDER;
  const edge = tight ? 3 : 4;
  const inside = { x: frame.x + 4, width: frame.width - 8, height: frame.height - edge * 2 };
  const room = asked || kind === 'rows' ? (tight ? BIG_LINE_ROOM_TIGHT : BIG_LINE_ROOM) : 0;
  const columns = kind === 'commands' ? mainCommandColumns(count) : 2;
  const down = kind === 'answers' ? 1 : 2;
  const pitch = Math.min(BIG_BUTTON_MOST, Math.floor((inside.height - room) / down));
  const framed = pitch - BUTTON_GAP >= BIG_BUTTON_FRAMED_FROM;
  const gap = framed ? BUTTON_GAP : 0;
  const top = edge + (asked ? room : 0);
  const width = Math.floor((inside.width - BUTTON_GAP * (columns - 1)) / columns);
  const lineTop = asked ? edge : top + pitch * down;
  const lineRoom = asked ? room : inside.height - pitch * down;
  return {
    buttons: Array.from({ length: count }, (_, index) => ({
      x: inside.x + (index % columns) * (width + BUTTON_GAP),
      y: top + Math.floor(index / columns) * pitch + gap / 2,
      width,
      height: pitch - gap,
    })),
    framed,
    line: { x: inside.x + BUTTON_INSET, y: lineTop + Math.floor((lineRoom - speechRow(BIG_SPEECH)) / 2), width: inside.width - BUTTON_INSET * 2 },
  };
}

/** How far a button's words stand in from its left edge. */
export const BIG_BUTTON_INSET = BUTTON_INSET;

/**
 * FireRed's `gText_WhatWillPkmnDo`, over a double battle's menu: each of the
 * player's two is asked in turn, and the menu has to say which one it is
 * asking. A single battle's menu has only one Pokemon to ask about and keeps
 * its authored rows.
 */
export const whatWillLine = (name: string): string => `What will ${name.toUpperCase()} do?`;
export const whatWillLayout = { x: BATTLE_PANEL.x + PANEL_INSET_X, y: 4 } as const;

/**
 * The party list: a prompt line, then the party two abreast - six fit the panel.
 * The two columns share the panel's inner width evenly, as the command grid's
 * do, because a row in either can be a ten-letter name.
 */
export const PARTY_COLUMNS = 2;
const PARTY_COLUMN_PITCH = Math.floor((BATTLE_PANEL.width - PANEL_INSET_X * 2) / PARTY_COLUMNS);
export const partyPromptLayout = { x: BATTLE_PANEL.x + PANEL_INSET_X, y: 4 } as const;
export const partyRowLayout = (index: number): { x: number; y: number } => ({
  x: BATTLE_PANEL.x + PANEL_INSET_X + (index % PARTY_COLUMNS) * PARTY_COLUMN_PITCH,
  y: 19 + Math.floor(index / PARTY_COLUMNS) * 14,
});

/**
 * The party screen a fight opens for POKéMON, as FireRed's opens its own: six
 * slots two abreast over the field, each the Pokémon's party icon, its name,
 * its level and HP bar, and its health and status. It was a bare line of text
 * in the panel ("SIR FLUFFY FNT · CHARMELEON PAR 44/44"), with no icon to say
 * what a nicknamed one is and no bar, at the moment a player needs the most
 * (the cynic's menu teardown, 28 Nov 2026, row 8). The prompt stays on the
 * panel's top line, and every slot carries its own HP, which is what a
 * Potion's target is chosen by.
 */
export const PARTY_SLOT = { width: 148, height: 50 } as const;
const PARTY_SLOT_GAP = { across: 8, down: 6 } as const;
/** The top of the slots, under the screen's edge, so three rows stand above the panel. */
const PARTY_SLOTS_TOP = 4;
export const partySlotLayout = (index: number): { x: number; y: number } => ({
  x: BATTLE_PANEL.x + (index % PARTY_COLUMNS) * (PARTY_SLOT.width + PARTY_SLOT_GAP.across),
  y: PARTY_SLOTS_TOP + Math.floor(index / PARTY_COLUMNS) * (PARTY_SLOT.height + PARTY_SLOT_GAP.down),
});
/** Where a slot's parts stand inside it: the icon at its left, then three lines. */
export const PARTY_SLOT_PARTS = {
  icon: { x: 20, y: 25 },
  name: { x: 38, y: 5 },
  level: { x: 44, y: 19 },
  bar: { x: 72, y: 22, width: 70 },
  status: { x: 44, y: 33 },
  health: { right: 142, y: 32 },
} as const;

/** The party screen as it is drawn on one screen: its slots, and where a slot's parts stand in it. */
export interface PartyCards {
  readonly slot: (index: number) => { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
  readonly parts: {
    readonly icon: { readonly x: number; readonly y: number };
    readonly name: { readonly x: number; readonly y: number };
    readonly level: { readonly x: number; readonly y: number };
    readonly bar: { readonly x: number; readonly y: number; readonly width: number };
    /** The badge's paper; its letters are two in from its left. */
    readonly status: { readonly x: number; readonly y: number; readonly top: number; readonly height: number };
    readonly health: { readonly right: number; readonly y: number };
  };
  readonly fontSize: string;
  /** Whether a status stands where the level does, as FireRed's party screen sets one, for want of a row. */
  readonly statusForLevel: boolean;
  /** How far in from a slot's edge the gold one's stands. */
  readonly goldInset: number;
}

const COMPOSED_PARTY_CARDS: PartyCards = {
  slot: (index) => ({ ...partySlotLayout(index), ...PARTY_SLOT }),
  parts: { ...PARTY_SLOT_PARTS, status: { ...PARTY_SLOT_PARTS.status, top: PARTY_SLOT_PARTS.status.y + 1, height: 11 } },
  fontSize: CHIP_FONT_SIZE,
  statusForLevel: false,
  goldInset: 4,
};

/** What an upright phone, with a sky to spare over them, adds between the two rows of a party card. */
const BIG_ROWS_APART = 4;
/** A phone's slot: two rows of `BIG_SPEECH` and the bar along its foot, three slots to the panel's top. */
const BIG_PARTY_SLOT = { height: 54, pitch: 56, top: 3, margin: 4, most: 196 } as const;

/**
 * The party screen's cards: as they are composed, or on a phone (`speaksBig`)
 * with everything on them in `BIG_SPEECH`, across the whole of the screen.
 * Who can still fight is what is being chosen by, and it was the smallest
 * type in the fight (Olly, 22 Dec 2026).
 */
export function partyCards(screen: { readonly width: number; readonly height: number; readonly zoom?: number }): PartyCards {
  if (!speaksBig(screen.zoom)) {
    return COMPOSED_PARTY_CARDS;
  }
  const { margin, most } = BIG_PARTY_SLOT;
  const apart = battleDepth(screen).rise > 0 ? BIG_ROWS_APART : 0;
  const height = BIG_PARTY_SLOT.height + apart;
  const pitch = BIG_PARTY_SLOT.pitch + apart;
  // Up from the panel, so what an upright phone adds is taken from its sky.
  const top = BIG_PARTY_SLOT.top - apart * 3;
  const width = Math.min(most, Math.floor((screen.width - margin * 3) / PARTY_COLUMNS));
  const left = Math.floor((screen.width - width * 2 - margin) / 2) - battleCompositionOffset(screen).x;
  return {
    slot: (index) => ({
      x: left + (index % PARTY_COLUMNS) * (width + margin),
      y: top + Math.floor(index / PARTY_COLUMNS) * pitch,
      width,
      height,
    }),
    // A line of `BIG_SPEECH` draws its letters seven rows down and fourteen tall: five rows of paper, a name, five more, the level.
    parts: {
      icon: { x: 17, y: 21 + apart / 2 },
      name: { x: 31, y: -2 },
      level: { x: 37, y: 17 + apart },
      bar: { x: 8, y: 42 + apart, width: width - 16 },
      status: { x: 35, y: 17 + apart, top: 22 + apart, height: 18 },
      health: { right: width - 7, y: 17 + apart },
    },
    fontSize: BIG_SPEECH,
    statusForLevel: true,
    goldInset: 2,
  };
}

/** A slot's health, as numbers under its bar. */
export const partySlotHealth = (pokemon: { readonly currentHp: number; readonly maxHp: number }): string =>
  `${pokemon.currentHp}/${pokemon.maxHp}`;

/** The clear pixels kept between the left column's rows and the right column. */
const PARTY_COLUMN_GAP = 4;

/**
 * How wide a party row may be drawn, once it has been moved right by the
 * cursor's `gutter`: up to the next column, or to the panel's inner edge.
 */
export const partyRowRoom = (index: number, gutter: number): number => {
  const column = index % PARTY_COLUMNS;
  const edge =
    column === PARTY_COLUMNS - 1
      ? BATTLE_PANEL.x + BATTLE_PANEL.width - PANEL_INSET_X
      : partyRowLayout(index + 1).x - PARTY_COLUMN_GAP;
  return edge - partyRowLayout(index).x - gutter;
};

/** Names the key. It said `BACK: cancel`, and BACK is not written on any keyboard. */
export const CANCEL_HINT = '[ESC] cancel';

/**
 * The party list's top line, then a shorter way of saying it. A refusal takes
 * the line over rather than being added under the list: it is the answer to
 * the row the cursor is on, so it is said beside that row and not at the far
 * end of the panel.
 *
 * A refusal still names the key that cancels whenever there is one, because
 * the refusal is often the whole of the list's news: with one Pokemon in the
 * party, POKEMON lists only the one already out, and "CHARMANDER is already
 * in battle!" with no way back written anywhere read as a dead end (playtest 47).
 * Only a refusal too long for the panel with the hint drops it.
 */
export const partyPrompt = (state: {
  readonly item?: { readonly displayName: string };
  readonly forced: boolean;
  readonly refusal: string;
}): readonly string[] => {
  if (state.refusal) {
    return state.forced ? [state.refusal] : [`${state.refusal}  ${CANCEL_HINT}`, state.refusal];
  }
  return [
    state.item
      ? `${itemTargetPrompt(state.item)}  ${CANCEL_HINT}`
      : state.forced
        ? 'Choose a POKéMON!'
        : `Choose a POKéMON  ${CANCEL_HINT}`,
  ];
};

/**
 * The beat before a trainer's next Pokemon lands.
 *
 * A knockout in a trainer fight used to be a cutscene: the next one arrived and
 * the player read about it. Named first, it is a decision - the Pokemon that
 * just won is often the wrong answer to what is coming next, and the switch is
 * free because nothing has moved yet.
 *
 * Two lines and two options, in the same panel every other battle menu is drawn
 * in. The options are written in the order the question is asked, and the cursor
 * starts on the one that changes nothing: this prompt opens on the key that
 * finished the previous line, exactly as `trainerChallengePrompt` does, so the
 * committing answer may never be the one under the finger already.
 */
export const ABOUT_TO_USE_QUESTION = 'Will you switch POKéMON?';
export const ABOUT_TO_USE_OPTIONS = ['YES', 'NO'] as const;
export const ABOUT_TO_USE_DECLINE = ABOUT_TO_USE_OPTIONS.indexOf('NO');

export const aboutToUseLine = (trainerName: string, pokemonName: string): string =>
  `${trainerName} is about to use ${pokemonName.toUpperCase()}.`;

/** The same question where the fight speaks big (`bigMenuFit`), on its one line, then a shorter way of asking it. */
export const aboutToUseBriefly = (pokemonName: string): readonly string[] => [
  `${pokemonName.toUpperCase()} is next. Switch POKéMON?`,
  `${pokemonName.toUpperCase()} is next. Switch?`,
];

/**
 * The question after a catch: FireRed's `sText_GiveNicknameCaptured`, on the
 * two lines FireRed breaks it over, asked in the panel the "about to use"
 * question is asked in and laid out by the same two functions. FireRed's cursor
 * starts on YES; this panel opens on the key that finished the "Gotcha!" line,
 * so it starts on NO, as every question this panel asks does - the committing
 * answer is never the one under the finger already.
 */
export const nicknameQuestionLines = (speciesName: string): readonly [string, string] => [
  'Give a nickname to the',
  `captured ${speciesName.toUpperCase()}?`,
];
export const nicknameBriefly = (speciesName: string): readonly string[] => [`Give ${speciesName.toUpperCase()} a nickname?`];
export const NICKNAME_OPTIONS = ['YES', 'NO'] as const;
export const NICKNAME_DECLINE = NICKNAME_OPTIONS.indexOf('NO');

/**
 * YIELD in a bout with something riding on it - a cup or rental run, a class
 * run of wins, the hall's ladder - asks first, in the panel the questions above
 * are asked in, opening on NO: it sits one press right of FIGHT, and one slip
 * used to throw away a week's cup run of six (the arenas hunt, finding 1).
 * `stake` is the room's own words for what a loss throws away.
 */
export const yieldQuestionLines = (stake: string): readonly [string, string] => ['Yield the bout?', stake];
export const yieldBriefly = (stake: string): readonly string[] => [`Yield the bout? ${stake}`, `Yield? ${stake}`, 'Yield the bout?'];
export const YIELD_OPTIONS = ['YES', 'NO'] as const;
export const YIELD_DECLINE = YIELD_OPTIONS.indexOf('NO');

/**
 * Letting a beaten legend go - backing out of its one throw, or keeping a full
 * pack rather than putting something down for it - asks first, on NO, in the
 * panel the questions above are asked in. A legend costs most of a raid and the
 * hardest fight on the map, and one stray ESC or one press too many through the
 * make-room refusal used to end it without a word (the endgame bug hunt, finding 2).
 */
export const letLegendGoQuestionLines = (name: string): readonly [string, string] => [
  `Let ${name.toUpperCase()} go?`,
  'There is no second throw.',
];
export const letLegendGoBriefly = (name: string): readonly string[] => [`Let ${name.toUpperCase()} go for good?`];
export const LET_GO_OPTIONS = ['YES', 'NO'] as const;
export const LET_GO_DECLINE = LET_GO_OPTIONS.indexOf('NO');

export const aboutToUsePromptLayout = (line: number): { x: number; y: number } => ({
  x: BATTLE_PANEL.x + PANEL_INSET_X,
  y: 4 + line * 14,
});

export const aboutToUseOptionLayout = (index: number): { x: number; y: number } => ({
  x: BATTLE_PANEL.x + PANEL_INSET_X + index * MOVE_COLUMN_WIDTH,
  y: 38,
});

/**
 * Where a Pokemon's plate and sprite sit, for one and for two a side.
 *
 * A single battle's numbers are exactly the ones this screen was authored with
 * and are not derived from anything: the double battle is a second layout, not
 * a generalisation of the first, because a generalisation would have moved the
 * screen every player has already seen.
 *
 * **The double battle does not fit the single battle's furniture, and this is
 * what was given up.** Four plates at 144x58 are 232 pixels of plate in a field
 * 174 tall, before a single sprite. So a double battle's plates are one band
 * across the top and one across the bottom - 148 wide and three rows deep
 * instead of 144 and four - and what came off is the floating banner that says
 * WILD, FOE or RIVAL. Nothing is set below `CHIP_FONT_SIZE`: the names, the
 * levels, the HP numbers and the typing are all still 12px, which is the size
 * the rest of the raid is read at. The typing is what a player reads to know
 * what a move will do, so it stays, moved down onto the plate itself; the role
 * word is the one thing position already says - the pair across the field is
 * the pair at the top - and the log goes on saying "Foe PIDGEY" on every line.
 */
export interface PlateLayout {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  /** Where the name, the bar and the bottom row sit inside the plate. */
  readonly nameY: number;
  readonly barY: number;
  readonly detailY: number;
  /** Where the HP bar starts, measured from the plate's own left edge. */
  readonly barX: number;
  /**
   * Where "HP:" starts. On the compact plate it sits on the name's own margin:
   * indented like the full plate's it ended a pixel short of the bar, which
   * read as one shape (playtest section 3, item 4).
   */
  readonly hpLabelX: number;
  readonly barWidth: number;
  /** The double battle's compact plate: small type, and its HP beside the bar. */
  readonly showsTyping: boolean;
  /** What the name and the level are set at, and everything else on it. */
  readonly nameSize: string;
  readonly smallSize: string;
  /** How far in from its sides its words start and end. */
  readonly inset: number;
  /** Where a status stands beside the name, when the name leaves it room; nowhere on a phone's, where it always stands in for "HP:". */
  readonly tagX: number;
  readonly tagY: number;
  /** Where the words beside the bar stand: "HP:", and a status in its place. */
  readonly labelY: number;
  /** The right end of the player's HP numbers, and their row. */
  readonly numbersX: number;
  readonly numbersY: number;
  /** Whether it has a row to name what its Pokemon holds on. */
  readonly namesGear: boolean;
}

const SINGLE_ENEMY_PLATE: PlateLayout = {
  x: 16,
  y: 16,
  width: 144,
  height: 47,
  nameY: 7,
  barY: 26,
  detailY: 44,
  barX: 39,
  hpLabelX: 15,
  barWidth: 88,
  showsTyping: false,
  nameSize: DIALOG_FONT_SIZE,
  smallSize: CHIP_FONT_SIZE,
  inset: 9,
  tagX: 82,
  tagY: 8,
  labelY: 25,
  numbersX: 127,
  numbersY: 43,
  namesGear: true,
};

/**
 * Down on the panel, as FireRed's healthbox sits on its text box: the foe
 * stands just above this plate's banner, and every pixel the plate gives up is
 * a pixel more of the foe's platform the foe can stand on.
 */
// The numbers' row stands clear of the plate's four-pixel frame (`drawFramedWindow`):
// at 44 the 13-pixel numbers ended on the frame's bottom edge.
// Right of the player's own platform, which ends at 160, and under the foe's,
// which ends at 121 (`SINGLE_FOE_PLATFORM` in `battleBackdrop.ts`): set lower,
// over the foe's platform, it read as a box dropped on the foe's ground. Its
// three rows are closed up to stand in the 51 pixels that leaves.
const SINGLE_PLAYER_PLATE: PlateLayout = {
  ...SINGLE_ENEMY_PLATE,
  x: 164,
  y: 121,
  height: 51,
  nameY: 6,
  barY: 23,
  detailY: 34,
  tagY: 7,
  labelY: 22,
  numbersY: 33,
};

/** The double battle's plate: two of these a side, side by side. */
const DOUBLE_PLATE_WIDTH = 148;
// Deep enough for the typing to clear the frame: at 42 the tail of the G in
// GRASS/POISON was drawn on the plate's own bottom border, and at 44 inside the
// four-pixel frame (#799) the bottom half of WATER was drawn under it.
const DOUBLE_PLATE_HEIGHT = 48;
const DOUBLE_PLATE_PITCH = 156;
/** The first double-battle plate's left edge. */
const DOUBLE_PLATE_LEFT = 4;
/** The top band, clear of the field; and the bottom one, four pixels over the panel. */
const DOUBLE_ENEMY_BAND_Y = 2;
const DOUBLE_PLAYER_BAND_Y = BATTLE_PANEL.y - 4 - DOUBLE_PLATE_HEIGHT;
/** Where a double battle's player pictures stand: just behind the top of their plate row. */
export const DOUBLE_PLAYER_GROUND = DOUBLE_PLAYER_BAND_Y + 2;

/**
 * A word space the small caption lines can be read by.
 *
 * At 12px the face's own space is two pixels and the gap after every letter is
 * two more, so a space was barely wider than the gap between two letters and
 * "Standard catch rate." read "Standard catchrate." (playtest section 3, item
 * 5). A three-per-em space is four pixels at 12px, which puts six clear columns
 * between words against two between letters. It is applied to the battle
 * panel's caption lines only - the help lines under a list and the prompts over
 * one - because the dialogue's 14px space is already wide enough.
 */
export const CAPTION_WORD_SPACE = '\u2004';

export const captionWords = (text: string): string => text.replace(/ /g, CAPTION_WORD_SPACE);

/** How wide a caption line may be: the panel, inside its margins. */
export const CAPTION_LINE_WIDTH = BATTLE_PANEL.width - PANEL_INSET_X * 2;

/**
 * A caption line set to fit the panel, in the order it is best read: with the
 * wide word space; with the face's own; then with its dot separators closed up.
 *
 * The move summary is the one line long enough to need it. In a double battle
 * it carries the chooser's name as well, and "PIDGEY · NORMAL · PHYSICAL ·
 * POWER 40 · PP 20/20 · SAME-TYPE x1.5" ran 55 pixels past the panel's edge
 * on the face's own spacing - clean off the battle screen.
 *
 * `fits` is asked of the rendered width, which only the scene can measure. If
 * nothing fits, the narrowest is used.
 */
/**
 * A caption and the shorter ways of saying it, for a line that may be several
 * sentences long - a status move's description: the whole of it, then one
 * sentence fewer at a time. `fitCaption` takes the first that fits the panel,
 * so a long description loses its last sentences rather than running off the
 * battle screen.
 */
export const captionBySentence = (text: string): readonly string[] => {
  const sentences = text.match(/[^.!?]+[.!?]+(\s|$)/g)?.map((sentence) => sentence.trim()) ?? [
    text,
  ];
  const shorter = sentences
    .map((_, kept) => sentences.slice(0, sentences.length - kept).join(' '))
    .filter(Boolean);
  // An empty line is still a line: a status move's second line is empty now,
  // and `fitCaption` given nothing to choose from handed back undefined.
  return shorter.length > 0 ? shorter : [''];
};

export const fitCaption = (
  /** The line, or the line followed by shorter ways of saying the same thing. */
  texts: string | readonly string[],
  fits: (line: string) => boolean,
): string => {
  const candidates = (typeof texts === 'string' ? [texts] : texts).flatMap((text) => {
    const tight = text.replace(/ · /g, '·');
    return [captionWords(text), text, captionWords(tight), tight];
  });
  return candidates.find(fits) ?? candidates[candidates.length - 1];
};

export const statusPlateLayout = (
  side: 'player' | 'enemy',
  slot: number,
  unitCount: number,
  rise = 0,
): PlateLayout => {
  if (unitCount < 2) {
    // The foe's plate stands back with it on a tall screen (`battleDepth`).
    return side === 'player' ? SINGLE_PLAYER_PLATE : { ...SINGLE_ENEMY_PLATE, y: SINGLE_ENEMY_PLATE.y - rise };
  }
  return {
    x: DOUBLE_PLATE_LEFT + slot * DOUBLE_PLATE_PITCH,
    y: side === 'enemy' ? DOUBLE_ENEMY_BAND_Y : DOUBLE_PLAYER_BAND_Y,
    width: DOUBLE_PLATE_WIDTH,
    height: DOUBLE_PLATE_HEIGHT,
    nameY: 5,
    barY: 20,
    detailY: 31,
    barX: 30,
    hpLabelX: 9,
    // The player's plate has to fit its HP numbers on the same row as the bar,
    // because the row below is carrying the typing and the gear - so the bar is
    // shorter on that side and the numbers sit off the plate's right edge. Set
    // out with the numbers under the bar instead, "GRASS/POISON" and "41/41"
    // were drawn on top of each other.
    barWidth: side === 'player' ? 60 : 88,
    showsTyping: true,
    nameSize: CHIP_FONT_SIZE,
    smallSize: CHIP_FONT_SIZE,
    inset: 9,
    tagX: 82,
    tagY: 6,
    labelY: 19,
    numbersX: DOUBLE_PLATE_WIDTH - 9,
    numbersY: 19,
    namesGear: true,
  };
};

/** A phone's plate: wide enough for the longest name there is beside "Lv 100", both in `BIG_SPEECH`. */
const BIG_PLATE_WIDTH = 196;
/** A double battle's, two of them across a phone. */
const BIG_DOUBLE_PLATE_WIDTH = 174;
/** From a plate to the edge of the screen, and between two. */
const BIG_PLATE_MARGIN = 4;
/** The columns a player's picture is drawn in end here, and a plate never starts before. */
const PLAYER_PIC_RIGHT = 130;
/**
 * The foot of the player's plate on a phone held upright: over the end of the
 * player's own platform, which a plate this wide would cover, where the field
 * is deep enough to stand it.
 */
const BIG_PLATE_FOOT_UPRIGHT = 150;

/**
 * A fight's plate on a phone (`speaksBig`): the name, the level and the HP in
 * `BIG_SPEECH`, twice what they were, because whose HP is running out is the
 * one thing a fight has to say at every moment (Olly, 22 Dec 2026, of the
 * lettering on every screen). Two rows, the name over the bar, with the
 * player's numbers beside the bar; what a Pokemon holds has no row here, and
 * the team list says it. It stands in the room a phone has either side of the
 * composition, so it is wider than a laptop's and covers no Pokemon.
 */
export const bigPlateLayout = (
  side: 'player' | 'enemy',
  slot: number,
  unitCount: number,
  screen: { readonly width: number; readonly height: number },
  rise = 0,
): PlateLayout => {
  const left = -battleCompositionOffset(screen).x;
  const right = left + screen.width;
  const double = unitCount > 1;
  const inset = double ? 7 : 9;
  const height = side === 'player' ? 51 : 48;
  // 704/704, a CHANSEY's at Lv 100, is the widest there is.
  const numbers = side === 'player' ? 75 : 0;
  const barX = inset + 39;
  const place = (): { readonly x: number; readonly y: number; readonly width: number } => {
    if (double) {
      const width = Math.min(BIG_DOUBLE_PLATE_WIDTH, Math.floor((screen.width - BIG_PLATE_MARGIN * 3) / 2));
      const start = left + Math.floor((screen.width - width * 2 - BIG_PLATE_MARGIN) / 2);
      return {
        x: start + slot * (width + BIG_PLATE_MARGIN),
        y: side === 'enemy' ? DOUBLE_ENEMY_BAND_Y : DOUBLE_PLAYER_BAND_Y + DOUBLE_PLATE_HEIGHT - height,
        width,
      };
    }
    if (side === 'enemy') {
      return { x: Math.max(left + BIG_PLATE_MARGIN, -20), y: SINGLE_ENEMY_PLATE.y - rise, width: BIG_PLATE_WIDTH };
    }
    const end = Math.min(right - BIG_PLATE_MARGIN, BATTLE_SCREEN_WIDTH + 36);
    const width = Math.min(BIG_PLATE_WIDTH, end - PLAYER_PIC_RIGHT);
    const foot = SINGLE_PLAYER_PLATE.y + SINGLE_PLAYER_PLATE.height;
    return { x: end - width, y: Math.max(SINGLE_PLAYER_PLATE.y - rise, Math.min(foot, rise > 0 ? BIG_PLATE_FOOT_UPRIGHT : foot) - height), width };
  };
  const { x, y, width } = place();
  return {
    x,
    y,
    width,
    height,
    // The letters stand seven rows down a line of `BIG_SPEECH`, so the name's are six under the plate's edge.
    nameY: -1,
    barY: 30,
    detailY: 20,
    barX,
    hpLabelX: inset,
    barWidth: width - barX - inset - numbers,
    showsTyping: false,
    nameSize: BIG_SPEECH,
    smallSize: BIG_SPEECH,
    inset,
    tagX: Number.POSITIVE_INFINITY,
    tagY: -1,
    labelY: 20,
    numbersX: width - inset,
    numbersY: 20,
    namesGear: false,
  };
};

export interface SpotLayout {
  readonly x: number;
  /** Where the frame's centre stands for a picture with `REFERENCE_PIC_OFFSET` empty rows under it. */
  readonly y: number;
  readonly scale: number;
  /**
   * The line the picture stands on: a foe's feet on its platform, the base of
   * the player's back picture on the top of the panel, as FireRed stands them
   * on its own platform and on the top of its text box. `seatedSpriteY` puts
   * each species there by its own empty rows.
   */
  readonly ground: number;
  /**
   * The highest row a foe's picture may reach: the top of the screen in a
   * single battle, the foot of the foe's plates in a double, so a foe that
   * flies or floats is lifted only as far as it stays whole on the field.
   */
  readonly ceiling: number;
}

/** A battle picture is a 64x64 frame, drawn about its centre. */
const PIC_SIZE = 64;
/** The empty rows under a typical picture, which the double battle's spots were authored for. */
const REFERENCE_PIC_OFFSET = 12;

/**
 * Where a single battle's foe stands on its platform: on its back rim, which
 * is the art's row 71 (`SINGLE_FOE_PLATFORM`, rim seven rows down) drawn at
 * 180 / 143.
 */
const ENEMY_GROUND = 90;
/**
 * A single battle's foe, a touch under the 1.45 it was drawn at with its
 * platform ten pixels lower: at 1.45 on this one the tallest - Onix, Gyarados,
 * Dragonite - lost the tops of their heads off the screen.
 */
const ENEMY_SCALE = 1.4;
/**
 * Where a single battle's player stands: its back picture's straight cut one
 * pixel under the panel's top edge, as FireRed stands it on its text box, with
 * its platform (`SINGLE_PLAYER_PLATFORM`) running on under the panel behind
 * it. FireRed draws every back picture cut flat across where the Pokemon's
 * body goes on below the frame, so whatever shows under the cut reads as the
 * Pokemon sunk into it: stood on the middle of its platform, a Wartortle was
 * "halfway through the platform" (Olly, 1 Dec 2026). The one pixel
 * under the edge is so no row of field shows between the cut and the panel,
 * whichever way a pixel rounds.
 */
const PLAYER_GROUND = BATTLE_PANEL.y + 1;
/**
 * The player's back picture, under the 1.55 it was stood on the panel at: at
 * 1.55 Gyarados, Lapras, Dratini's line and five more put their heads through
 * the foe's plate.
 */
const PLAYER_SCALE = 1.45;
/** The top of the battle screen, which a foe lifted off its platform is never lifted past. */
const FIELD_TOP = 0;
/** The middle of the player's platform, across. */
const PLAYER_SPOT_X = 81;
const EVOLVES_X = 160;
const EVOLVING_SHADOW_SCALE = 2.5;
/** A double battle's player pair, larger than its foes and lower, nearer. */
const DOUBLE_PLAYER_SCALE = 1.1;
/**
 * Where the second of the player's pair stands across: its whole frame over
 * the first plate (4 to 152), whose paper its cut is hidden behind.
 */
const DOUBLE_PLAYER_SECOND_X = Math.floor(DOUBLE_PLATE_LEFT + DOUBLE_PLATE_WIDTH - (PIC_SIZE / 2) * DOUBLE_PLAYER_SCALE);
/** And the first, far enough left of it to be seen beside it, its frame still on the plate. */
const DOUBLE_PLAYER_FIRST_X = 54;
/** A double battle's foes, smaller than a single battle's so two stand side by side. */
const DOUBLE_ENEMY_SCALE = 0.9;
/** The highest row a double battle's foe may reach: the foot of the foe's plates. */
const DOUBLE_ENEMY_CEILING = DOUBLE_ENEMY_BAND_Y + DOUBLE_PLATE_HEIGHT;
/**
 * Where a double battle's first foe stands: low enough that the tallest
 * picture there is, 64 rows, stands whole under its plate. The second stands
 * a little lower, nearer the player.
 */
const DOUBLE_ENEMY_GROUND = Math.ceil(DOUBLE_ENEMY_CEILING + PIC_SIZE * DOUBLE_ENEMY_SCALE);

const spotOn = (x: number, ground: number, scale: number, ceiling = FIELD_TOP): SpotLayout => ({
  x,
  y: ground - (PIC_SIZE / 2 - REFERENCE_PIC_OFFSET) * scale,
  scale,
  ground,
  ceiling,
});

/**
 * Where a picture's centre goes so this species stands on its spot's ground
 * line: FireRed's `GetBattlerSpriteDefault_Y` - the frame moved down by the
 * species' own empty rows (`BATTLE_PIC_COORDS`), and a foe that flies or
 * floats lifted by its elevation. Drawn at the frame's centre alone, a
 * Bulbasaur (sixteen empty rows) stood on the far rim of its platform.
 */
export const seatedSpriteY = (spot: SpotLayout, side: 'player' | 'enemy', dexId: number): number => {
  const [front, back, elevation, head] = BATTLE_PIC_COORDS[dexId] ?? [REFERENCE_PIC_OFFSET, REFERENCE_PIC_OFFSET, 0, REFERENCE_PIC_OFFSET];
  const empty = side === 'player' ? back : front;
  // Lifted by its whole elevation, a Dragonite or an Aerodactyl on a platform
  // this near the top of the screen lost its wings off it, and in a double a
  // Gyarados or an Articuno its head under the foe's plates, so a foe is
  // lifted only as far as its spot's ceiling allows - by the empty rows its
  // own picture has over its head, which FireRed does not always centre
  // (Moltres has none over it and six under it).
  const room = (spot.ground - spot.ceiling) / spot.scale - PIC_SIZE + front + head;
  // In whole rows of the picture, as FireRed's elevation is, so a head that
  // only just fits is never a hair over its ceiling.
  const lift = side === 'player' ? 0 : Math.max(0, Math.min(elevation, Math.floor(room)));
  return spot.ground - (PIC_SIZE / 2 - empty + lift) * spot.scale;
};

/**
 * The same seating for a front picture drawn anywhere else at its own 64x64 -
 * the stage a raid that got out opens on (`ExtractionScene`): how many rows
 * the frame is moved down so the species stands on a ground line at the
 * frame's foot, and how many rows of the moved frame are empty over its head.
 * FireRed centres a picture in its frame, so the rows over it are the rows
 * under it; one that flies or floats is lifted off the line by its elevation.
 */
export const frontPicSeat = (dexId: number): { readonly drop: number; readonly head: number } => {
  const [front, , elevation] = BATTLE_PIC_COORDS[dexId] ?? [REFERENCE_PIC_OFFSET, REFERENCE_PIC_OFFSET, 0, REFERENCE_PIC_OFFSET];
  return { drop: front - elevation, head: Math.max(0, 2 * front - elevation) };
};

/**
 * Where a combatant stands. In a double battle all four are inside the band
 * between the two plate rows, at their own scale - the single battle's 1.45 and
 * 1.55 are 93 and 99 pixels tall, and two of either will not stand side by side
 * in 76 pixels of field.
 */
export const combatantSpot = (
  side: 'player' | 'enemy',
  slot: number,
  unitCount: number,
  rise = 0,
): SpotLayout => {
  if (unitCount < 2) {
    // Each on its own platform: the foe's feet on its platform's back rim,
    // the player's cut on the panel's edge with its platform behind it. With
    // no platform under it at all the player's picture read as a Pokemon cut
    // in half (the cynic's menu teardown, row 1); with the whole platform
    // under it, as sunk into it (Olly, 1 Dec 2026).
    // On a tall screen the foe stands `rise` further back (`battleDepth`).
    return side === 'player' ? spotOn(PLAYER_SPOT_X, PLAYER_GROUND, PLAYER_SCALE) : spotOn(245, ENEMY_GROUND - rise, ENEMY_SCALE, FIELD_TOP - rise);
  }
  // Inside the 72 pixels of field between the two plate rows. A 64-pixel sprite
  // at the single battle's 1.45 is 93 tall and two of them will not go, so both
  // pairs are smaller - and the player's pair is drawn larger and lower than the
  // foe's, which is the only depth cue a field this shallow has room for. The
  // foe's pair stands on its platform's middle, low enough that the tallest
  // picture there is (Gyarados, 64 rows at 0.9) stays under the foe's plates:
  // stood on its back rim, 64 kinds put their heads under them.
  if (side === 'enemy') {
    return spotOn(slot === 0 ? 202 : 264, slot === 0 ? DOUBLE_ENEMY_GROUND : DOUBLE_ENEMY_GROUND + 7, DOUBLE_ENEMY_SCALE, DOUBLE_ENEMY_CEILING);
  }
  // The player's two back pictures stand on the top of their plate row, which
  // is drawn over them, as FireRed's stand on its text box: a back picture
  // ends in a straight cut where the Pokemon's body goes on below the frame,
  // and stood above the plates both cuts hung in mid-air (the gyms playtest of
  // 14 Nov 2026, every badge fight being two on two). Both stand over the
  // first plate's paper, the second overlapping the first a little as
  // FireRed's pair do: at 128 the second's frame ran past that plate's right
  // edge, and a Charizard's or a Blastoise's cut hung in the gap between the
  // two plates.
  return spotOn(slot === 0 ? DOUBLE_PLAYER_FIRST_X : DOUBLE_PLAYER_SECOND_X, DOUBLE_PLAYER_GROUND, DOUBLE_PLAYER_SCALE);
};

/**
 * Where a partner evolves (`feel/evolves.ts`): out in the middle of the field,
 * its feet two thirds of the way down it, and its shadow behind it so much
 * bigger that it fills the field from the top to the panel.
 */
export const evolvingSpots = (rise = 0): { readonly stands: SpotLayout; readonly shadow: SpotLayout } => {
  const middle = Math.round((BATTLE_PANEL.y - rise) / 2);
  return {
    stands: spotOn(EVOLVES_X, middle + 41, PLAYER_SCALE, -MAX_UPRIGHT_STAGE_HEIGHT),
    shadow: spotOn(EVOLVES_X, middle + 76, EVOLVING_SHADOW_SCALE, -MAX_UPRIGHT_STAGE_HEIGHT),
  };
};

/**
 * Where a combatant slides in from: off the widest screen the battle is drawn
 * on (`MAX_STAGE_WIDTH`, centred on the 320-wide composition), by more than
 * the half-width of the largest picture, so it comes in from past the screen's
 * edge rather than appearing on the field.
 */
export const combatantEntryX = (side: 'player' | 'enemy'): number => {
  const margin = (MAX_STAGE_WIDTH - BASE_STAGE_WIDTH) / 2;
  return side === 'player' ? -margin - ENTRY_CLEARANCE : BASE_STAGE_WIDTH + margin + ENTRY_CLEARANCE;
};

/**
 * The empty rows under a trainer's picture: FireRed gives every one the same
 * coordinates (`gTrainerFrontPicCoords`, a full 64-row frame lifted by one), so
 * a trainer's feet are on the frame's last row but one.
 */
const TRAINER_PIC_EMPTY_ROWS = 1;

/**
 * Where a trainer's picture stands while they challenge: where a single
 * battle's foe stands, on its platform, at a foe's own size - FireRed draws its
 * trainers at the size it draws its Pokemon - and centred on it, its feet on
 * the platform's rim as a foe's are.
 */
export const trainerPicSpot = (rise = 0): {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  /** Where it comes in from and goes back to: wholly off the widest screen, as a foe's entrance is. */
  readonly offX: number;
} => {
  const spot = combatantSpot('enemy', 0, 1, rise);
  return {
    x: spot.x,
    y: spot.ground - (PIC_SIZE / 2 - TRAINER_PIC_EMPTY_ROWS) * spot.scale,
    scale: spot.scale,
    offX: combatantEntryX('enemy') - ENTRY_CLEARANCE + Math.ceil((PIC_SIZE / 2) * spot.scale),
  };
};

/** More than half the widest Pokemon picture on the field (64 pixels at 1.1). */
const ENTRY_CLEARANCE = 40;

/**
 * The prompt over the list of who a move could be aimed at.
 *
 * Only a double battle ever shows it, and only for a move that lands on one
 * foe: a move that hits both of them has nothing to ask, and neither has a
 * field with one Pokemon standing on it.
 */
export const TARGET_PROMPT = 'Aim at which POKéMON?';

export const formatTargetRow = (target: {
  readonly name: string;
  readonly level: number;
}): string => `${target.name.toUpperCase()} ${levelLabel(target.level)}`;

/** The two rows of the target list, in the same columns the party list uses. */
export const targetRowLayout = (index: number): { x: number; y: number } => ({
  x: BATTLE_PANEL.x + PANEL_INSET_X + index * MOVE_COLUMN_WIDTH,
  y: 26,
});

export const targetPromptLayout = { x: BATTLE_PANEL.x + PANEL_INSET_X, y: 6 } as const;

/**
 * Whose move is being chosen, said on the panel while it is being chosen.
 *
 * A double battle asks twice before it resolves anything, and without this the
 * second question looks exactly like the first. It leads the guidance line the
 * move list already has rather than taking a row of its own: the panel is 64
 * pixels and it is already holding two move rows and two lines about the move
 * the cursor is on, and the one of those worth losing is none of them.
 */
export const moveGuidanceFor = (
  summary: string,
  chooser: { readonly name: string } | undefined,
  unitCount: number,
): string => (unitCount < 2 || !chooser ? summary : `${chooser.name.toUpperCase()} · ${summary}`);

/** The guidance lines sit under the two move rows, inside the same panel. */
export const moveGuidanceLayout = (line: number, grow = 0): MoveCommandLayout => ({
  x: 18,
  // Straight under the move rows (they end at 36, and lower by all the panel
  // grew on a tall screen), so the second line ends two pixels clear of the
  // panel's frame rather than on it.
  y: 36 + grow + line * 11,
  width: BATTLE_SCREEN_WIDTH - 36,
  height: 11,
});

export type MatchupTone = 'good' | 'bad' | 'neutral' | 'none';

export interface MoveGuidance {
  /**
   * Type, power and PP: what the move is, as FireRed's fight shows its type and
   * PP. It also said PHYSICAL or SPECIAL, which FireRed never shows (in
   * generation III the type decides it), and "SAME-TYPE x1.5", arithmetic a
   * newcomer could do nothing with (the first-hour words pass, 1 Dec 2026).
   */
  readonly summary: string;
  /** How the move lands on the Pokemon currently facing the player. */
  readonly matchup: string;
  readonly tone: MatchupTone;
  readonly effectiveness: number;
}

/**
 * How a hit lands, in words. NORMAL DAMAGE is test mode's word for a hit that
 * is neither (`BattleScene.describeForTest`, which the AI playtester ranks moves
 * by); the move panel never shows it, because FireRed has no words for it.
 */
export const effectivenessLabel = (multiplier: number): string => {
  if (multiplier === 0) {
    return 'NO EFFECT';
  }
  if (multiplier > 1) {
    return 'SUPER EFFECTIVE';
  }
  // FireRed's own words for it ("It's not very effective..."); RESISTED was ours.
  return multiplier < 1 ? 'NOT VERY EFFECTIVE' : 'NORMAL DAMAGE';
};

export const matchupTone = (multiplier: number): MatchupTone => {
  if (multiplier === 0) {
    return 'none';
  }
  return multiplier > 1 ? 'good' : multiplier < 1 ? 'bad' : 'neutral';
};

export const formatTypeList = (types: readonly PokemonType[]): string =>
  types.map((type) => type.toUpperCase()).join('/');

/**
 * Everything the player needs before committing to a move: what it does, and
 * how it lands on the Pokemon in front of them. Derived rather than authored so
 * the panel can never drift from `calculateDamage`.
 */
export const describeMoveGuidance = (
  move: { readonly base: MoveBase; readonly pp: number },
  defender: {
    readonly name: string;
    readonly types: readonly PokemonType[];
    /** How heavy it is, which is Low Kick's power. */
    readonly weightHg?: number;
    /**
     * The defender's ability, in capitals, when it will not take this move at
     * all - Levitate against a Ground move, Water Absorb against a Water one,
     * Soundproof against a sound. The type chart alone called Mud Shot "SUPER
     * EFFECTIVE x2" on a Levitate Koffing, and a veteran spent the turn on it
     * (playtest, 20 Nov 2026).
     */
    readonly refusedBy?: string;
  },
): MoveGuidance => {
  const pp = `PP ${move.pp}/${move.base.pp}`;
  const refused = defender.refusedBy
    ? { matchup: `vs ${defender.name.toUpperCase()}: NO EFFECT (${defender.refusedBy})`, tone: matchupTone(0), effectiveness: 0 }
    : null;

  if (move.base.category === MoveCategory.Status || move.base.power <= 0) {
    return {
      // NO DAMAGE, as the summary screen says it: STATUS was a category's name.
      summary: `${move.base.type.toUpperCase()} · NO DAMAGE · ${pp}`,
      // FireRed's fight shows a move's type and PP and nothing of what it
      // does: that is the summary screen's to say, in FireRed's own words
      // (`generated/moveDescriptions.ts`). The rules line it said here ("Lowers
      // the target's Attack by one stage.") was the churchyard critic's (round
      // 3, 26 Nov 2026). An ability that refuses the move still says so.
      matchup: '',
      tone: 'neutral',
      effectiveness: 1,
      ...refused,
    };
  }

  const effectiveness = getTypeEffectiveness(move.base.type, defender.types);
  return {
    summary: `${move.base.type.toUpperCase()} · POWER ${movePower(move.base, { weightHg: defender.weightHg ?? 0 })} · ${pp}`,
    // The words alone: FireRed says "super effective", never "x2". And a hit
    // that is neither says nothing, as FireRed's fight says nothing of it: "vs
    // PIDGEY: NORMAL DAMAGE" under "NORMAL · POWER 40" was words of our own, and
    // read as the move's type said twice, on the first fight of every new game
    // (the AI-stank hunt, 8 Dec 2026). Said only when it is news, the line is
    // read when it speaks.
    matchup: effectiveness === 1 ? '' : `vs ${defender.name.toUpperCase()}: ${effectivenessLabel(effectiveness)}`,
    tone: matchupTone(effectiveness),
    effectiveness,
    ...refused,
  };
};

/**
 * What is said of a move on a phone's one line (`bigMenuFit`), longest first:
 * its type, its power and its PP, or, when it lands on this foe as anything but
 * an ordinary hit, that and its PP. In a double battle whose move it is comes
 * first, as `moveGuidanceFor` has it, and the PP gives way to it.
 */
export const bigMoveLines = (
  guidance: MoveGuidance,
  move: { readonly base: { readonly type: PokemonType; readonly pp: number }; readonly pp: number },
  chooser?: string,
): readonly string[] => {
  const pp = `PP ${move.pp}/${move.base.pp}`;
  const news = guidance.matchup.replace(/^vs [^:]*: /, '');
  const lines = news ? [`${news} · ${pp}`, news] : [guidance.summary, `${move.base.type.toUpperCase()} · ${pp}`];
  return chooser === undefined ? lines : [...lines.map((line) => `${chooser.toUpperCase()} · ${line}`), lines[1]];
};

/**
 * The ITEM command carries what the player packed, the way BALL carries the
 * balls: the count is on the command, so the loadout decision is legible from
 * inside the fight it was made for rather than only from the bag screen.
 */
export const formatBallCommand = (count: number): string => `BALL ×${count}`;

/** What the highlighted ball does, on the line a move's numbers take. */
export const describeBallGuidance = (
  /** The chance this ball catches the Pokemon in front of the player now. */
  chance: number,
  // It said "Standard catch rate." or "1.5x catch rate." first: a multiplier a
  // newcomer could do nothing with, when the chance already counts it (the
  // first-hour words pass, 2 Dec 2026).
): string => `${catchChanceLabel(chance)} chance to catch it.`;

/**
 * A catch chance in the words the RUN command already uses for its odds - a
 * whole per cent - except that a chance that rounds to nothing is "under 1%",
 * because FireRed's odds on a rare Pokemon at full health are real and small,
 * and "0%" would say a throw is pointless when it is only unlikely.
 */
export const catchChanceLabel = (chance: number): string => {
  const percent = Math.round(chance * 100);
  return percent === 0 && chance > 0 ? 'under 1%' : `${percent}%`;
};

export const formatItemCommand = (count: number): string => `ITEM ×${count}`;

/**
 * The wild fight's sixth command (Olly, 25 Nov 2026: keep the 3x2 grid
 * so catching stays one press, and fill its empty cell with something useful
 * that is not already one press away): HEAL, the fighting Pokémon a Potion in
 * one press, at ITEM's own cost - the turn. Not counted: ITEM ×3 beside
 * HEAL ×3 was the same three Potions twice, and a newcomer read six (the menus
 * hunt, 2 Dec 2026). With nothing to heal with, or nobody hurt, it is grey.
 */
export const HEAL_COMMAND = 'HEAL';

/**
 * Which medicine HEAL uses: the weakest that makes the missing HP up in full,
 * so a Super Potion is not spent where a Potion does; else the strongest. Null
 * with nothing to heal with.
 */
export const quickHealChoice = <T extends { readonly amount: number }>(
  medicines: readonly T[],
  missingHp: number,
): T | null => {
  if (medicines.length === 0) {
    return null;
  }
  const byStrength = [...medicines].sort((a, b) => a.amount - b.amount);
  return byStrength.find((medicine) => medicine.amount >= missingHp) ?? byStrength[byStrength.length - 1];
};

/** HEAL pressed on a Pokémon with nothing to make up. */
export const fullHpHealMessage = (name: string): string => `${battleCaps(name)} is already at full HP!`;

/** One medicine row in the item submenu, counted the way the pocket counts it. */
export const formatItemRow = (item: { readonly displayName: string }, count: number): string =>
  `${battleCaps(item.displayName)} ×${count}`;

/** The party screen's heading while it is choosing who to give an item to. */
export const itemTargetPrompt = (item: { readonly displayName: string }): string =>
  `Use ${battleCaps(item.displayName)} on whom?`;

/**
 * What the highlighted medicine does, on the same line the move submenu puts a
 * move's numbers: the item's own description, as FireRed's bag shows it, and
 * nothing about the rules (Olly, 26 Nov 2026: a fight says only what FireRed's
 * would - "Using it costs your turn." was a lesson on every item).
 */
export const describeItemGuidance = (item: { readonly description: string }): readonly string[] =>
  // Longest first, for `fitCaption`: a berry's description is two sentences,
  // and whole it ran the line past the panel's edge, so it loses its last
  // sentences first.
  captionBySentence(item.description);

/** Said when the ITEM command is chosen with nothing in the medicine pocket. */
export const NO_BATTLE_ITEMS_MESSAGE = 'No medicine in your pack!';

/**
 * Making room for a catch, from inside the fight that refused it.
 *
 * A pack with no room used to refuse the ball and tell the player to drop
 * something from the bag - a screen a battle has no door to, so the only way to
 * obey was to flee, which loses the Pokemon the refusal was about. The refusal
 * is now the doorway: the panel lists what is in the pack and what each piece
 * stands on, and the ball is thrown the moment one of them has bought the room.
 *
 * It is the panel's own frame and the party list's own pitch, because the
 * bottom of the battle screen is one surface and this is one more question
 * asked in it. Six kinds fit; a pack holding more is paged.
 */
export const MAKE_ROOM_COLUMNS = 2;
export const MAKE_ROOM_ROWS = 3;
/** How many rows the panel shows at once, the last of which may be the way out. */
export const MAKE_ROOM_PAGE = MAKE_ROOM_COLUMNS * MAKE_ROOM_ROWS;

export const makeRoomPromptLayout = { x: BATTLE_PANEL.x + PANEL_INSET_X, y: 4 } as const;
/** The party list's own seats, so its columns share the panel evenly too. */
export const makeRoomRowLayout = partyRowLayout;

/**
 * The page mark at the prompt's end when the pack is more than one page: '1/2 ▼'.
 * Without it the first page read as the whole pack, and a catch in SAFARI MARSH
 * dropped an Antidote before the four-square RAID PACK on the next page was
 * ever seen (AI playtest, 22 Nov 2026). Empty for a pack that fits.
 */
export const makeRoomPageNote = (page: number, rows: number, onAPage = MAKE_ROOM_PAGE): string => pageMark(page, Math.ceil(rows / onAPage));

/**
 * The row that changes nothing, spelled out rather than left to Escape.
 *
 * Declining has to be as visible as dropping: it is the answer for a player who
 * would rather keep the Potion than the Pokemon, and a choice reachable only by
 * a key nobody was told about is not a choice.
 */
export const KEEP_PACK_ROW = 'KEEP THE PACK';
/** The same on a phone's card, where the longer way does not fit. */
export const KEEP_PACK_ROW_BRIEFLY = 'KEEP ALL';

/**
 * What a ball says when the pack is full and the panel to make room opens:
 * FireRed's few words, and the panel says the rest. It said "BULBASAUR needs 4
 * squares, and 1 is free. Choose what to put down - what you drop stays here."
 * (the churchyard critic, round 3, 26 Nov 2026; Olly: the game's own way).
 */
export const PACK_FULL_LINE = 'No room in the pack!';

/**
 * Said when the pack is full and none of it is yours to put down: everything in
 * it is already being carried home, a POKéMON or somebody's thing. It is a statement rather than an
 * instruction, because there is nothing here the player could do about it.
 */
export const NOTHING_TO_DROP_MESSAGE = 'Nothing in the pack can be put down.';

/**
 * BALL with none carried. Not "none left": the base packs medicine for you and
 * no balls, so on a first raid there were never any to run out of.
 */
export const NO_BALLS_MESSAGE = 'There are no POKé BALLS in the pack!';

/**
 * One kind in the pack, in one of three forms, longest first: what it is, how
 * many, and the squares one stands on; then without the squares (the line above
 * the rows says what the one under the cursor frees); then the name alone. The
 * shorter forms exist because a disc's name ("TM09 BULLET SEED x1 · 1sq") is
 * wider than a column and ran out past the panel's frame.
 */
export const PACK_ROOM_ROW_FORMS = 3;

type PackRoomRow = {
  readonly itemId?: string;
  readonly displayName: string;
  readonly carried: number;
  readonly squares: number;
};

export const formatPackRoomRow = (choice: PackRoomRow, form = 0): string => {
  const name = battleCaps(choice.displayName);
  if (form >= 2) {
    return name;
  }
  const count =
    choice.itemId !== undefined && isCurrency(choice.itemId)
      ? itemCountTag(choice.itemId, choice.carried)
      : `×${choice.carried}`;
  return form >= 1 ? `${name} ${count}` : `${name} ${count} · ${choice.squares}sq`;
};

/**
 * The one form a page of the make-room panel is written in: the longest in
 * which every row on it fits its column, as the party list chooses. `rows` are
 * the page's rows in seat order, undefined being KEEP THE PACK, which never
 * changes; `width` is the drawn width, which only the scene can measure.
 */
export const packRoomRowForm = (
  rows: readonly (PackRoomRow | undefined)[],
  gutter: number,
  width: (row: string) => number,
): number => {
  for (let form = 0; form < PACK_ROOM_ROW_FORMS; form += 1) {
    if (
      rows.every(
        (row, index) =>
          row === undefined || width(formatPackRoomRow(row, form)) <= partyRowRoom(index, gutter),
      )
    ) {
      return form;
    }
  }
  return PACK_ROOM_ROW_FORMS - 1;
};

/**
 * The line above the rows, answering whichever one the cursor is on.
 *
 * Where one press is the end of it, it says what goes and that the ball
 * follows; where it is not, what it buys, because four free squares scattered
 * around a Potion are not a seat for a Pidgey and the player cannot see the
 * packing. Undefined is the KEEP THE PACK row.
 */
export const packRoomPrompt = (
  choice?: {
    readonly itemId?: string;
    readonly drops?: number;
    readonly squares: number;
    readonly frees?: number;
    readonly freesEnough: boolean;
  },
  // A beaten legend's name: keeping the pack there is not calling a catch off
  // and fighting on, it is declining the one throw, and the line says so.
  legend?: string,
): string => {
  if (!choice) {
    return legend ? `Keep everything. ${legend.toUpperCase()} gets away.` : 'Keep everything. The catch is off.';
  }
  const frees = choice.frees ?? choice.squares;
  const freed = frees === 1 ? '1 square' : `${frees} squares`;
  // A find that stacks on a square goes down a square at a time, so the line
  // says how much one press puts down: "₽50 frees 1 square", never a ₽1 that
  // frees nothing.
  const drops = choice.drops ?? 1;
  if (choice.freesEnough && choice.itemId !== undefined) {
    return `Put down ${battleCaps(itemAmountFor(choice.itemId, drops))} - the ball follows.`;
  }
  const what =
    choice.itemId !== undefined && (drops > 1 || isCurrency(choice.itemId))
      ? `${itemAmountFor(choice.itemId, drops)} frees`
      : 'Frees';
  return choice.freesEnough
    ? `${what} ${freed} - the ball follows.`
    : `${what} ${freed} - not enough yet.`;
};

/** The same in fewer words, longest first, for the one line a phone's letters leave it (`bigMenuFit`). */
export const packRoomBriefly = (choice?: Parameters<typeof packRoomPrompt>[0], legend?: string): readonly string[] => {
  const whole = packRoomPrompt(choice, legend);
  if (!choice) {
    return [whole, legend ? `${legend.toUpperCase()} gets away.` : 'The catch is off.'];
  }
  if (choice.freesEnough && choice.itemId !== undefined) {
    // More than one going is said however little room there is.
    const several = !isCurrency(choice.itemId) && (choice.drops ?? 1) > 1;
    return [whole, whole.replace('Put down ', ''), several ? `${choice.drops} go - the ball follows.` : 'The ball follows.'];
  }
  return [whole, whole.replace(/^.*?(?=[Ff]rees )/, '').replace(/^f/, 'F'), choice.freesEnough ? 'The ball follows.' : 'Not enough yet.'];
};

/** Whole seconds, so a cost printed on a command reads the same as the raid timer. */
export const formatSeconds = (ms: number): string => `${Math.round(ms / 1_000)}s`;

/**
 * Escape commands state their price before the player commits. The hunter's escape
 * costs raid time and always works; a wild escape is a roll, so it shows its odds.
 *
 * A price means nothing without the purse beside it: `FLEE -60s` with 1:24 on
 * the clock was honest and still ended a raid eight steps from the exit, because
 * nothing on the command related the two numbers. So once the price is a large
 * share of what is left the label carries what is left, and once it is all of it
 * the label says what buying it does instead of what it costs.
 */
export const HUNTER_FLEE_WARNING_SHARE = 0.5;

export const formatHunterFleeCommand = (
  penaltyMs: number,
  remainingMs: number = Number.POSITIVE_INFINITY,
  enrageGraceMs: number = Number.POSITIVE_INFINITY,
): string => {
  // A price past the clock *and* the fifteen seconds the enrage leaves to get
  // out is not a getaway: back on the map the raid is lost on the spot, straight
  // after "You broke away". CLOCK OUT promised the run for the exit, which with
  // 0:10 left or already ENRAGED was never there (break-it test, 23 Nov 2026).
  if (penaltyMs >= remainingMs + enrageGraceMs) {
    return 'FLEE: RAID LOST';
  }
  if (penaltyMs >= remainingMs) {
    return 'FLEE: CLOCK OUT';
  }
  return penaltyMs >= remainingMs * HUNTER_FLEE_WARNING_SHARE
    ? `FLEE -${formatSeconds(penaltyMs)} OF ${formatSeconds(remainingMs)}`
    : `FLEE -${formatSeconds(penaltyMs)}`;
};

/**
 * 100% is said only of a certain escape and 0% only of an impossible one: a
 * 255-in-256 roll can still fail, and rounded it would print a promise.
 */
export const formatWildEscapeCommand = (chance: number): string => {
  const percent =
    chance >= 1 ? 100 : chance <= 0 ? 0 : Math.min(99, Math.max(1, Math.round(chance * 100)));
  return `RUN ${percent}%`;
};

export const WILD_ESCAPE_SUCCESS_MESSAGE = 'Got away safely!';

/**
 * FireRed's failed run, `sText_CantEscape2` (`HandleAction_Run` in pret's
 * `battle_main.c`), which names nobody.
 */
export const WILD_ESCAPE_FAILURE_MESSAGE = "Can't escape!";

/**
 * The weather the battle screen shows once this event's line is read: the
 * weather a move or an ability brought on from "It started to rain!", and none
 * from the line saying it stopped. Any other line leaves it as it was.
 */
export const weatherShownAfter = (shown: WeatherId | null, event: BattleEvent): WeatherId | null =>
  event.type === 'weather-set' ? event.weather : event.type === 'weather-ended' ? null : shown;

export const combatPresentationSteps = (
  events: readonly BattleEvent[],
): readonly CombatPresentationStep[] =>
  events.map((event) => {
    if (event.type === 'used-move') {
      return {
        event,
        actor: event.user,
        actorSlot: event.slot ?? 0,
        target: event.target ?? null,
        targetSlot: event.targetSlot ?? 0,
        hpDelta: event.damage ?? 0,
      };
    }
    // One target of a move that hit more than one. It is the same step as a
    // plain hit - a lunge is already on screen from the line that named the
    // move, and this is the bar it moved.
    if (event.type === 'spread-damage') {
      return {
        event,
        actor: event.user,
        actorSlot: event.slot ?? 0,
        target: event.target,
        targetSlot: event.targetSlot ?? 0,
        hpDelta: event.damage,
      };
    }
    // The seed's drain is one line that moves two bars, as FireRed's does: the
    // seeded Pokemon's down, and the one standing in the seeder's place up -
    // or down, against Liquid Ooze.
    if (event.type === 'seed-sapped') {
      return {
        event,
        actor: null,
        actorSlot: 0,
        target: event.user,
        targetSlot: event.slot ?? 0,
        hpDelta: event.damage,
        alsoHp: {
          side: event.to.user,
          slot: event.to.slot ?? 0,
          hpDelta: event.to.oozed ? event.to.amount : -event.to.amount,
        },
      };
    }
    if (
      event.type === 'confusion-self-hit' ||
      event.type === 'status-damage' ||
      event.type === 'gear-recoil' ||
      event.type === 'recoil'
    ) {
      return {
        event,
        actor: event.user,
        actorSlot: event.slot ?? 0,
        target: event.user,
        targetSlot: event.slot ?? 0,
        hpDelta: event.damage,
      };
    }
    // Gear that gives HP back moves the bar the other way, so the delta is
    // negative damage: the bar animation is the same code either direction.
    // A move's own healing, a drain's take and an absorbing ability's are the
    // same: the bar comes back up. Without these the plate kept its old HP, so
    // a Kadabra that had RECOVERed to 64/64 still read 9/64 in red, and the next
    // hit took the bar to 0 while the Kadabra fought on (scenario loop, 23 Nov
    // 2026). Recoil, a Liquid Ooze drain among it, is a loss like any other.
    if (event.type === 'healed' || event.type === 'drained') {
      return {
        event,
        actor: event.user,
        actorSlot: event.slot ?? 0,
        target: event.user,
        targetSlot: event.slot ?? 0,
        hpDelta: -event.amount,
      };
    }
    if (event.type === 'ability' && event.effect === 'absorbed' && (event.amount ?? 0) > 0) {
      return {
        event,
        actor: event.user,
        actorSlot: event.slot ?? 0,
        target: event.user,
        targetSlot: event.slot ?? 0,
        hpDelta: -(event.amount ?? 0),
      };
    }
    if (event.type === 'gear-heal' || event.type === 'berry-heal') {
      return {
        event,
        actor: event.user,
        actorSlot: event.slot ?? 0,
        target: event.user,
        targetSlot: event.slot ?? 0,
        hpDelta: -event.amount,
      };
    }
    // The weather takes HP off one named unit, which is a bar to walk like any
    // other. It used to be read off the log alone and the plate caught up on
    // the next redraw, which in a double battle would be three plates wrong.
    if (event.type === 'weather-damage') {
      return {
        event,
        actor: null,
        actorSlot: 0,
        target: event.user,
        targetSlot: event.slot ?? 0,
        hpDelta: event.damage,
      };
    }
    return { event, actor: null, actorSlot: 0, target: null, targetSlot: 0, hpDelta: 0 };
  });

/**
 * The word a line of battle text puts in front of the other side's Pokemon:
 * `Wild` in a wild fight and `Foe` against anyone with a trainer, as FireRed
 * words it. A wild fight that opened "Wild RATTATA appeared!" under a WILD
 * banner used to go on to say "Foe RATTATA used TACKLE!".
 */
export type FoeWord = 'Foe' | 'Wild';

export const foeWordFor = (battle: { readonly trainer: boolean }): FoeWord =>
  battle.trainer ? 'Foe' : 'Wild';

export const combatantLabel = (user: 'player' | 'enemy', foe: FoeWord = 'Foe'): string =>
  user === 'player' ? 'Your' : foe;

/**
 * How a combatant is named in a line of battle text: always by side, always in
 * capitals. One battle used to say "Foe PIDGEY used GUST!" and then "Pidgey
 * fainted!", which reads as two different Pokemon.
 */
export const combatantName = (
  who: { readonly user: 'player' | 'enemy'; readonly name: string },
  foe: FoeWord = 'Foe',
): string => `${combatantLabel(who.user, foe)} ${who.name.toUpperCase()}`;

/**
 * What the player's own plate says about the gear its Pokemon is carrying, or
 * nothing at all when the slot is empty.
 *
 * A raid is fought with whatever was given out at base, and a fight is the one
 * place that choice pays off or does not - so the item is named on screen for
 * the whole fight rather than only in the line where it acts.
 *
 * The name and nothing else, because of where it has to go. The plate's bottom
 * row has 65 pixels clear to the left of the HP numbers; the longest gear name
 * is 51 of them at the caption size and `HOLDS FOCUS BAND` is 77. Under the
 * plate there is no room at all - the band between it and the dialogue panel is
 * twelve pixels, and a twelve-pixel line with its outline is fifteen, which is
 * how the first attempt came out with its feet under the panel.
 */
export const heldGearLabel = (heldItemName: string | undefined): string =>
  heldItemName === undefined ? '' : heldItemName.toUpperCase();

/**
 * A level as every plate and list writes it. It was `:L6`, which Orange Kid
 * draws as a dotted stroke against the number, so a level-6 PIDGEY read as 16.
 */
/** The battle's level, as every screen writes one (`pokemon/levelText.ts`). */
export const levelLabel = levelText;

/**
 * What a knockout paid one Pokemon, in FireRed's own words
 * (`sText_PkmnGainedEXP`: "X gained 12 EXP. Points!"). It used to say
 * "gained 12 XP!", which is this game's shorthand rather than the line the
 * games it is dressed as print after every knockout.
 */
export const experienceGainedLine = (name: string, amount: number): string =>
  `${name.toUpperCase()} gained ${amount} EXP. Points!`;

/**
 * What a battle says when a level offers a move and all four slots are full,
 * in FireRed's own words (`sText_TryToLearnMove1` and `sText_TryToLearnMove2`,
 * pret/pokefirered `battle_message.c`), one box each: the chooser that opens
 * after the second is FireRed's third line, "Delete a move to make room for
 * X?". It used to be one line of the game's own, "X wants to learn Y, but
 * already knows four moves."
 */
export const tryingToLearnLines = (name: string, move: string): readonly [string, string] => [
  `${name.toUpperCase()} is trying to learn ${move.toUpperCase()}.`,
  `But, ${name.toUpperCase()} can't learn more than four moves.`,
];

/**
 * What the battle says once a move has been forgotten for a new one: two of
 * FireRed's own four boxes (`BattleScript_ForgotAndLearnedNewMove`:
 * `sText_PkmnForgotMove`, `sText_PkmnLearnedMove`, pret/pokefirered). The
 * other two, "1, 2, and... Poof!" and "And...", are seen now rather than read
 * (`ui/MoveChooserOverlay.ts`).
 */
export const forgotAndLearnedLines = (
  name: string,
  forgotten: string,
  learned: string,
): readonly [string, string] => [
  `${name.toUpperCase()} forgot ${forgotten.toUpperCase()}.`,
  `${name.toUpperCase()} learned ${learned.toUpperCase()}!`,
];

/**
 * The three lines of a level evolution, in FireRed's own words
 * (`gText_PkmnIsEvolving`, `gText_CongratsPkmnEvolved`,
 * `gText_PkmnStoppedEvolving`, pret/pokefirered `src/strings.c`), each on the
 * one line this panel has where FireRed breaks it in two.
 */
export const evolvingLine = (name: string): string => `What? ${name.toUpperCase()} is evolving!`;
export const evolvedLine = (from: string, to: string): string =>
  `Congratulations! Your ${from.toUpperCase()} evolved into ${to.toUpperCase()}!`;
export const stoppedEvolvingLine = (name: string): string =>
  `Huh? ${name.toUpperCase()} stopped evolving!`;
/**
 * The key that stops it, said while it can be pressed. FireRed says nothing -
 * every player of it knew B - but this game's B is ESC, and an evolution that
 * can only be stopped by somebody who already knows how is the reason the
 * cancel exists at all: a fully evolved partner can never be secured.
 */
export const STOP_EVOLVING_HINT = 'ESC: STOP EVOLVING';

/**
 * One line of battle log per event. Damaging hits carry the HP they took, so a
 * defeat can be read back from the log without replaying the HP bar.
 */
/**
 * What a plate's status tag is showing: the one primary status and whether the
 * Pokemon is confused, which is all `statusAbbreviation` reads.
 */
export interface ShownStatus {
  readonly primary: PrimaryStatus | null;
  readonly confused: boolean;
}

export const shownStatusLabel = (shown: ShownStatus): string =>
  statusAbbreviation(shown.primary, shown.confused ? 1 : 0) ?? '';

/** The clear pixels a plate's status tag keeps from the name and the level. */
export const STATUS_TAG_GAP = 4;

/**
 * Where a plate's status tag stands, from what the name, the level and the tag
 * itself measure. It used to stand at a fixed column, 82 pixels in, which a
 * ten-letter name runs past: a poisoned CHARMANDER's plate read
 * "CHARMANDERPSN" (playtest 47). So it stands where it always stood when the
 * name leaves room, after the name when it does not - and when the name row has
 * no room left between the name and the level, it takes the place of the "HP:"
 * label at the head of the bar, which is where FireRed draws a status.
 */
export type StatusTagSeat =
  { readonly row: 'name'; readonly x: number } | { readonly row: 'bar'; readonly x: number };

export const statusTagSeat = (measured: {
  /** The column the tag stands at when the name leaves room for it. */
  readonly home: number;
  readonly nameRight: number;
  readonly levelLeft: number;
  readonly tagWidth: number;
  /** Where the "HP:" label starts, which is the tag's other seat. */
  readonly hpLabelX: number;
}): StatusTagSeat => {
  const afterName = Math.max(measured.home, measured.nameRight + STATUS_TAG_GAP);
  return afterName + measured.tagWidth <= measured.levelLeft - STATUS_TAG_GAP
    ? { row: 'name', x: afterName }
    : { row: 'bar', x: measured.hpLabelX };
};

/** What a held berry did to the status it cured, in FireRed's words for each. */
const berryCureWords = (status: PrimaryStatus): string => {
  switch (status) {
    case 'paralysis':
      return 'cured paralysis!';
    case 'poison':
      return 'cured poison!';
    case 'burn':
      return 'healed its burn!';
    case 'freeze':
      return 'defrosted it!';
    case 'sleep':
      return 'woke it from its sleep!';
  }
};

/**
 * The tag once this line has been read. A turn is resolved whole before its
 * first line is put up, so a plate set from the state at the end of it showed
 * CNF under "used SUPERSONIC!" and dropped SLP above "is fast asleep" - the tag
 * has to move with the line that says so, as FireRed's does.
 */
export const statusAfterLine = (shown: ShownStatus, event: BattleEvent): ShownStatus => {
  if (event.type === 'status-applied') {
    return event.status === 'confusion'
      ? { ...shown, confused: true }
      : { ...shown, primary: event.status };
  }
  if (event.type === 'status-cured') {
    return event.status === 'confusion'
      ? { ...shown, confused: false }
      : { ...shown, primary: null };
  }
  if ((event.type === 'ability' && event.effect === 'shed') || event.type === 'berry-cure') {
    return { ...shown, primary: null };
  }
  return shown;
};

/**
 * The tag before any of these lines (one slot's, in the order read), worked
 * back from where the turn ended. Exact, because the engine only ever applies a
 * primary status to a Pokemon with none and only cures one it has.
 */
export const statusBeforeLines = (end: ShownStatus, events: readonly BattleEvent[]): ShownStatus =>
  events.reduceRight<ShownStatus>((shown, event) => {
    if (event.type === 'status-applied') {
      return event.status === 'confusion'
        ? { ...shown, confused: false }
        : { ...shown, primary: null };
    }
    if (event.type === 'status-cured') {
      return event.status === 'confusion'
        ? { ...shown, confused: true }
        : { ...shown, primary: event.status };
    }
    if (
      event.type === 'ability' &&
      event.effect === 'shed' &&
      event.status &&
      event.status !== 'confusion'
    ) {
      return { ...shown, primary: event.status };
    }
    if (event.type === 'berry-cure') {
      return { ...shown, primary: event.status };
    }
    return shown;
  }, end);

/** Whether a line moves a plate's status tag. */
export const changesShownStatus = (
  event: BattleEvent,
): event is Extract<
  BattleEvent,
  { readonly type: 'status-applied' | 'status-cured' | 'ability' | 'berry-cure' }
> =>
  event.type === 'status-applied' ||
  event.type === 'status-cured' ||
  event.type === 'berry-cure' ||
  (event.type === 'ability' && event.effect === 'shed');

/**
 * What a ball that opens says, by how many times it shook first - FireRed's own
 * four lines (pret/pokefirered `battle_message.c`, `sText_PkmnBrokeFree` to
 * `sText_ShootSoClose`), so a throw that nearly held reads as nearly holding.
 * One wobble says what none does: FireRed's own "Aww! It appeared to be caught!"
 * read as caught to somebody new to games, who was then hit by the bird they
 * thought was theirs (22 Dec 2026).
 */
export const BROKE_FREE_LINES = [
  'Oh, no! The POKéMON broke free!',
  'Oh, no! The POKéMON broke free!',
  'Aargh! Almost had it!',
  'Shoot! It was so close, too!',
] as const;

export const eventToMessage = (event: BattleEvent, foe: FoeWord = 'Foe'): string => {
  switch (event.type) {
    case 'used-move':
      // FireRed's sText_PkmnUsedMove, and nothing after it: the HP bar says
      // what the hit took, as FireRed's does. It carried "-15 HP · SAME-TYPE
      // x1.5", arithmetic on nearly every line of every fight (the churchyard
      // critic, round 3, 26 Nov 2026; Olly: the game's own way).
      return `${combatantName(event, foe)} used ${event.move.toUpperCase()}!`;
    case 'spread-damage': {
      // The move named itself on the line above; this says what it took off
      // this one. One number could only be a sum of the two hits, and a sum
      // explains neither. It is only ever emitted for a hit that took HP, so
      // there is no "and nothing happened to the other one" line to read. The
      // HP and nothing after it, as a single hit's line came to say nothing
      // after the move: "SAME-TYPE x1.5" was arithmetic the double battle
      // alone was still reading out (1 Dec 2026).
      return `${combatantName({ user: event.target, name: event.name }, foe)} -${event.damage} HP`;
    }
    case 'missed':
      // FireRed's `sText_AttackMissed`: whose attack it was, because in a
      // double battle the line can follow a different Pokemon's turn.
      return `${combatantName(event, foe)}'s attack missed!`;
    case 'no-target':
      return 'But there was no target!';
    case 'nothing-happened':
      return 'But nothing happened!';
    case 'move-failed':
      return 'But it failed!';
    case 'critical-hit':
      return 'A critical hit!';
    case 'effectiveness':
      if (event.multiplier === 0) {
        // Mid-line, the player's own is "your", as `statusGivenBy` writes it:
        // "It doesn't affect Your BULBASAUR..." read as a typo (playtest, 20 Nov).
        return event.name && event.user
          ? `It doesn't affect ${event.user === 'player' ? `your ${event.name.toUpperCase()}` : combatantName({ user: event.user, name: event.name }, foe)}...`
          : "It doesn't affect the target...";
      }
      return event.multiplier > 1 ? "It's super effective!" : "It's not very effective...";
    case 'fainted':
      return `${combatantName(event, foe)} fainted!`;
    case 'no-pp':
      // FireRed's own line (pret's sText_NoPPLeft), said over the move list.
      return "There's no PP left for this move!";
    case 'status-applied':
      return event.by
        ? statusGivenBy(event, event.by, foe)
        : `${combatantName(event, foe)} ${statusApplied(event.status)}!`;
    case 'status-already':
      // FireRed's own lines: the status it already has, said by name, and a
      // move for a different status simply failing. "Already has a status
      // condition!" was this game's, said of a Pokemon put to sleep twice
      // (playtest 47).
      return event.held === undefined
        ? `${combatantName(event, foe)} ${statusAlready(event.status)}`
        : 'But it failed!';
    case 'unaffected':
      // FireRed's `sText_PkmnWasntAffected`: Dream Eater on somebody awake.
      return `${combatantName(event, foe)} wasn't affected!`;
    case 'status-prevented':
      return `${combatantName(event, foe)} ${statusHolds(event.status)}`;
    case 'status-damage':
      // FireRed's own lines (pret's sText_PkmnHurtByPoison, sText_PkmnHurtByBurn):
      // a burn is the Pokemon's own, "hurt by its burn", never "a burn".
      return event.status === 'burn'
        ? `${combatantName(event, foe)} is hurt by its burn!`
        : `${combatantName(event, foe)} is hurt by ${statusLabel(event.status)}!`;
    // FireRed's sText_PkmnWokeUp and sText_PkmnWasDefrosted (a thaw on its own
    // turn and one a Fire hit brings on say the same).
    case 'status-cured':
      return event.status === 'sleep'
        ? `${combatantName(event, foe)} woke up!`
        : event.status === 'freeze'
          ? `${combatantName(event, foe)} was defrosted!`
          : `${combatantName(event, foe)} snapped out of confusion!`;
    // FireRed's sText_PkmnIsConfused, then sText_ItHurtConfusion: the name is
    // said once, before the coin, and the self-hit is only "It".
    case 'confused':
      return `${combatantName(event, foe)} is confused!`;
    case 'confusion-self-hit':
      return 'It hurt itself in its confusion!';
    // Leech Seed, in FireRed's own words (pret/pokefirered `battle_message.c`).
    case 'seeded':
      return `${combatantName(event, foe)} was seeded!`;
    case 'seed-evaded':
      return `${combatantName(event, foe)} evaded the attack!`;
    case 'seed-sapped':
      return event.to.oozed
        ? 'It sucked up the LIQUID OOZE!'
        : `${combatantName(event, foe)}'s health is sapped by LEECH SEED!`;
    case 'stat-stage-changed':
      return `${combatantName(event, foe)}'s ${statLabel(event.stat)} ${statChangeWords(event.stages)}!`;
    case 'stat-capped':
      return `${combatantName(event, foe)}'s ${statLabel(event.stat)} won't go ${event.rising ? 'higher' : 'lower'}!`;
    case 'ball-thrown':
      return `Threw ${withArticle(battleCaps(event.ball ?? 'Poké Ball'))} at ${event.name.toUpperCase()}!`;
    case 'catch-shake':
      return `${event.count}...`;
    case 'caught':
      return `Gotcha! ${event.name.toUpperCase()} was caught!`;
    case 'broke-free':
      return BROKE_FREE_LINES[Math.min(event.shakes ?? 0, BROKE_FREE_LINES.length - 1)];
    case 'catch-disabled':
      return "You can't catch a trainer's POKéMON!";
    case 'enemy-sent-out':
      return event.again === undefined ? `${event.trainer} sent out ${event.name.toUpperCase()}!` : trainerBeatenLine(event.trainer, event.again);
    // Gear says what it did, in the words of the thing it did it to. A player who
    // reads one of these lines once knows the whole rule, which is the bar every
    // piece of gear in the catalogue is held to.
    case 'gear-first-strike':
      return `${combatantName(event, foe)}'s ${event.item} let it move first!`;
    // FireRed's sText_PkmnHungOnWithX.
    case 'gear-endured':
      return `${combatantName(event, foe)} hung on${event.item === undefined ? '' : ` using its ${battleCaps(event.item)}`}!`;
    case 'gear-recoil':
      return `${combatantName(event, foe)} paid ${event.damage} HP to its ${event.item}.`;
    // FireRed's sText_PkmnsItemRestoredHPALittle, Leftovers' end-of-turn line:
    // no number, the HP bar says what came back. Quick Claw and Life Orb have no
    // line in FireRed (the one is silent there, the other is not in it), so
    // they keep this game's words above.
    case 'gear-heal':
      return `${combatantName(event, foe)}'s ${battleCaps(event.item)} restored its HP a little!`;
    // A held berry, eaten by itself: FireRed's sText_PkmnsItemCuredParalysis
    // and its neighbours, and sText_PkmnsItemRestoredHealth.
    case 'berry-cure':
      return `${combatantName(event, foe)}'s ${battleCaps(event.item)} ${berryCureWords(event.status)}`;
    case 'berry-heal':
      return `${combatantName(event, foe)}'s ${battleCaps(event.item)} restored health!`;
    // What a move does beyond its damage, in the same voice as everything else:
    // the line says who it happened to and what it cost, so a turn can be read
    // back from the log without watching the HP bar.
    // FireRed's sText_PkmnFlinched.
    case 'flinched':
      return `${combatantName(event, foe)} flinched!`;
    case 'multi-hit':
      return `Hit ${event.hits} times!`;
    // FireRed's sText_PkmnEnergyDrained: the line names the Pokemon drained, and
    // the drainer's HP bar says what it took.
    case 'drained':
      return `${combatantName(event.from, foe)} had its energy drained!`;
    // FireRed's sText_PkmnHitWithRecoil, Struggle's kick-back included, and
    // sText_ItSuckedLiquidOoze for a drain a Liquid Ooze turned round.
    case 'recoil':
      // FireRed's sText_PkmnCrashed, for a kick that missed.
      return event.oozed
        ? 'It sucked up the LIQUID OOZE!'
        : event.crashed
          ? `${combatantName(event, foe)} kept going and crashed!`
          : `${combatantName(event, foe)} is hit with recoil!`;
    // FireRed's sText_PkmnRageBuilding.
    case 'rage-building':
      return `${combatantName(event, foe)}'s RAGE is building!`;
    // FireRed's sText_PkmnRegainedHealth: the HP bar says how much came back.
    case 'healed':
      return `${combatantName(event, foe)} regained health!`;
    // FireRed's sText_PkmnHPFull.
    case 'heal-failed':
      return `${combatantName(event, foe)}'s HP is full!`;
    case 'charging':
      return `${combatantName(event, foe)} ${chargeWords(event.move)}`;
    case 'recharging':
      return `${combatantName(event, foe)} must recharge!`;
    // Weather speaks about the field rather than about either side, so these
    // lines name no one - except the chip, which is the weather taking HP off
    // somebody and is worded exactly as a burn or a poison is.
    case 'weather-set':
      return weatherSetMessage(event.weather, event.byMove);
    case 'weather-ended':
      return weatherEndedMessage(event.weather);
    case 'weather-damage':
      return `${combatantName(event, foe)} is buffeted by the ${weatherLabel(event.weather).toLowerCase()}!`;
    // An ability is never shown in a menu, so every one of these lines is the
    // only teacher the player gets. Each says whose ability it was and what it
    // just did, in the same voice the gear lines use - and the four that change
    // a number every turn say it once a battle rather than once a turn.
    case 'ability':
      return abilityLine(event, foe);
  }
};

/**
 * The two abilities that settle a wild escape outright.
 *
 * They are worded here rather than raised as a `BattleEvent` because an escape
 * is not resolved by `resolveTurn` at all - it is its own roll, and these two
 * replace the roll rather than adjust it.
 */
/**
 * A wild escape a hold item settled: FireRed's `sText_PkmnFledUsingIts`, said
 * instead of "Got away safely!" as FireRed says it.
 */
export const escapeItemMessage = (name: string, item: string): string =>
  `${combatantName({ user: 'player', name }, 'Wild')} fled using its ${item}!`;

export const escapeAbilityMessage = (
  who: { readonly user: 'player' | 'enemy'; readonly name: string },
  ability: string,
  escaped: boolean,
): string =>
  escaped
    ? `${combatantName(who, 'Wild')}'s ${ability} took it clear away!`
    : `${combatantName(who, 'Wild')}'s ${ability} will not let it go!`;

const abilityLine = (
  event: {
    readonly user: 'player' | 'enemy';
    readonly name: string;
    readonly ability: string;
    readonly effect: string;
    readonly status?: string;
    readonly stat?: string;
    readonly amount?: number;
    readonly move?: string;
    readonly absorbed?: AbsorbedOutcome;
    readonly target?: { readonly user: 'player' | 'enemy'; readonly name: string };
  },
  foe: FoeWord,
): string => {
  const who = `${combatantName(event, foe)}'s ${event.ability}`;
  switch (event.effect) {
    // FireRed's own lines for a move an ability took instead of being hit.
    case 'absorbed': {
      const move = (event.move ?? 'it').toUpperCase();
      switch (event.absorbed) {
        case 'charged':
          return `${who} raised its FIRE power!`;
        case 'ineffective':
          return `${who} made ${move} ineffective!`;
        case 'useless':
          return `${who} made ${move} useless!`;
        case 'blocked':
          return `${who} blocks ${move}!`;
        case 'missed':
          return `${combatantName(event, foe)} makes GROUND moves miss with ${event.ability}!`;
        // FireRed's `sText_PkmnRestoredHPUsing`, with no number: the HP bar shows it.
        default:
          return event.amount
            ? `${combatantName(event, foe)} restored HP using its ${event.ability}!`
            : `${who} made ${move} useless!`;
      }
    }
    // FireRed's own refusals (`sText_PkmnPreventsParalysisWith` and the rest,
    // `sText_PkmnStayedAwakeUsing` for sleep). FireRed says nothing for a
    // freeze an ability refused, so that one keeps the game's own words.
    case 'blocked-status':
      switch (event.status) {
        case undefined:
          return `${who} prevents flinching!`;
        case 'paralysis':
          return `${who} prevents paralysis!`;
        case 'poison':
          return `${who} prevents poisoning!`;
        case 'burn':
          return `${who} prevents burns!`;
        case 'confusion':
          return `${who} prevents confusion!`;
        case 'sleep':
          return `${combatantName(event, foe)} stayed awake using its ${event.ability}!`;
        default:
          return `${who} kept ${statusLabel(event.status)} off it!`;
      }
    // FireRed's `sText_PkmnPreventsStatLossWith` for an ability that keeps
    // every stat, `sText_PkmnsXPreventsYLoss` for one that keeps one.
    case 'blocked-boost':
      return event.stat ? `${who} prevents ${statLabel(event.stat)} loss!` : `${who} prevents stat loss!`;
    case 'blocked-secondaries':
      return `${who} blocked the extra effect!`;
    case 'no-recoil':
      return `${who} took no recoil.`;
    // FireRed's `sText_PkmnsXCuredYProblem`, its status named as `gText_Poison` and the rest.
    case 'shed':
      return `${who} cured its ${problemLabel(event.status ?? '')} problem!`;
    case 'cured-on-switch':
      return `${who} cleared up ${statusLabel(event.status ?? '')}!`;
    case 'reflected':
      return `${who} passed ${statusLabel(event.status ?? '')} straight back!`;
    case 'contact':
      return `${who} answered the touch!`;
    // FireRed's `sText_PkmnCutsAttackWith`, one line for each foe it cuts.
    case 'sent-out':
      return event.target
        ? `${who} cuts ${event.target.user === 'player' ? `your ${event.target.name.toUpperCase()}` : combatantName(event.target, foe)}'s ${statLabel(event.stat ?? 'attack')}!`
        : `${who} sized up the other side!`;
    case 'quickened':
      return `${who} is racing the weather!`;
    case 'weathered-out':
      return `${who} is holding the weather off!`;
    default:
      return `${who} did something.`;
  }
};

/**
 * What the field is doing, in two voices: what a move just did to it, and what
 * the place has been doing since before the fight started.
 *
 * The second is also the battle's opening line when the fight is in a district
 * with weather of its own, which is why it is one function - the sandstorm the
 * raid walked into and the sandstorm a move brought on are the same sandstorm,
 * and a player who has read one line knows what the other means.
 */
export const weatherSetMessage = (weather: WeatherId, byMove: boolean): string => {
  const started: Readonly<Record<WeatherId, string>> = {
    [WeatherId.Sandstorm]: 'A sandstorm brewed!',
    [WeatherId.Hail]: 'It started to hail!',
    [WeatherId.Rain]: 'It started to rain!',
    [WeatherId.HarshSunlight]: 'The sunlight turned harsh!',
  };
  const standing: Readonly<Record<WeatherId, string>> = {
    [WeatherId.Sandstorm]: 'A sandstorm is raging.',
    [WeatherId.Hail]: 'It is hailing.',
    [WeatherId.Rain]: 'It is raining.',
    [WeatherId.HarshSunlight]: 'The sunlight is harsh.',
  };
  return byMove ? started[weather] : standing[weather];
};

export const weatherEndedMessage = (weather: WeatherId): string =>
  ({
    [WeatherId.Sandstorm]: 'The sandstorm subsided.',
    [WeatherId.Hail]: 'The hail stopped.',
    [WeatherId.Rain]: 'The rain stopped.',
    [WeatherId.HarshSunlight]: 'The sunlight faded.',
  })[weather];

/**
 * What a two-turn move's first turn looks like, in FireRed's words (pret/pokefirered
 * `battle_message.c`: `sText_PkmnTookSunlight`, `sText_PkmnLoweredHead`,
 * `sText_PkmnIsGlowing`, `sText_PkmnDugHole`, `sText_PkmnSprangUp` and their
 * neighbours), because each says what the Pokemon is doing - a dug hole is not
 * a Pokemon taking in sunlight. A move FireRed has no line for keeps this
 * game's own.
 */
const chargeWords = (move: string): string =>
  ({
    'solar beam': 'took in sunlight!',
    'skull bash': 'lowered its head!',
    'sky attack': 'is glowing!',
    dig: 'dug a hole!',
    bounce: 'sprang up!',
    fly: 'flew up high!',
    'razor wind': 'whipped up a whirlwind!',
    dive: 'hid underwater!',
  })[move.toLowerCase()] ?? 'is gathering itself...';

/**
 * Three phrasings, because one noun cannot do all three jobs. The status lines
 * used to read them all off a single label, which gave "is poison!" and "is
 * paralysis and can't move!" - fine for sleep, wrong English for the other two.
 * A burn or a paralysis now arrives on almost any Fire or Electric move rather
 * than only on the two moves that spelled it out, so these are read often.
 */
/**
 * A status an ability gave, in FireRed's one line naming the ability and whom
 * it hit (`sText_PkmnWasParalyzedBy`, `sText_PkmnPoisonedBy`,
 * `sText_PkmnBurnedBy`, `sText_PkmnMadeSleep`, `sText_PkmnFrozenBy`), the
 * player's own Pokemon named "your X" as an Intimidate's cut names it.
 */
const statusGivenBy = (
  event: { readonly user: 'player' | 'enemy'; readonly name: string; readonly status: string },
  by: { readonly user: 'player' | 'enemy'; readonly name: string; readonly ability: string },
  foe: FoeWord,
): string => {
  const giver = `${combatantName(by, foe)}'s ${by.ability}`;
  const hit = event.user === 'player' ? `your ${event.name.toUpperCase()}` : combatantName(event, foe);
  switch (event.status) {
    case 'paralysis':
      return `${giver} paralysed ${hit}! It may be unable to move!`;
    case 'poison':
      return `${giver} poisoned ${hit}!`;
    case 'burn':
      return `${giver} burned ${hit}!`;
    case 'sleep':
      return `${giver} made ${hit} sleep!`;
    case 'freeze':
      return `${giver} froze ${hit} solid!`;
    default:
      return `${combatantName(event, foe)} ${statusApplied(event.status)}!`;
  }
};

const statusApplied = (status: string): string =>
  ({
    poison: 'was poisoned',
    burn: 'was burned',
    // FireRed's sText_PkmnWasParalyzed: the line that paralyses says what
    // paralysis does, because no other line ever will.
    paralysis: 'is paralysed! It may be unable to move',
    sleep: 'fell asleep',
    freeze: 'was frozen solid',
    confusion: 'became confused',
  })[status] ?? `is ${status}`;

/**
 * What it says when a move tries a status the target already has, in
 * FireRed's words and stops (`sText_PkmnAlreadyAsleep` and its neighbours in
 * pret/pokefirered `src/battle_message.c`), spelt as this game spells them.
 */
const statusAlready = (status: string): string =>
  ({
    poison: 'is already poisoned.',
    burn: 'already has a burn.',
    paralysis: 'is already paralysed!',
    sleep: 'is already asleep!',
    freeze: 'is already frozen!',
    confusion: 'is already confused!',
  })[status] ?? `is already ${status}!`;

/**
 * What it says when the status is the reason a turn was lost, stop and all:
 * FireRed's sText_PkmnFastAsleep ends on a full stop where its neighbours
 * shout.
 */
const statusHolds = (status: string): string =>
  ({
    poison: "is hurt and can't move!",
    burn: "is burned and can't move!",
    // FireRed's sText_PkmnIsParalyzed.
    paralysis: "is paralysed! It can't move!",
    sleep: 'is fast asleep.',
    // FireRed's sText_PkmnIsFrozen.
    freeze: 'is frozen solid!',
    confusion: 'is too confused to move!',
  })[status] ?? `is ${status} and can't move!`;

/** The adjectival one, for the lines that name the condition in passing. */
// A status as a thing a Pokemon can be hurt by, keep off, shed or clear up -
// a noun every time, because "kept asleep off it" is what the adjectives read.
/** FireRed's own name for a status in "cured its X problem" (`gText_Sleep` and the rest). */
const problemLabel = (status: string): string =>
  ({ burn: 'burn', freeze: 'ice' })[status] ?? statusLabel(status);

const statusLabel = (status: string): string =>
  ({
    poison: 'poison',
    burn: 'a burn',
    paralysis: 'paralysis',
    sleep: 'sleep',
    freeze: 'freezing',
    confusion: 'confusion',
  })[status] ?? status;

/**
 * How far a stat moved, in FireRed's words (pret/pokefirered `battle_message.c`,
 * `sText_StatSharply` and `sText_StatHarshly`): two stages or more is "sharply
 * rose" or "harshly fell", so Agility does not read like Growl's little cousin.
 */
const statChangeWords = (stages: number): string =>
  stages > 0 ? (stages >= 2 ? 'sharply rose' : 'rose') : stages <= -2 ? 'harshly fell' : 'fell';

/**
 * A stat as FireRed's battle names it (pret/pokefirered `gStatNamesTable`):
 * the five numbers in capitals, accuracy and evasiveness - stages only, never
 * a number on a Pokemon - in small letters, as FireRed writes them.
 */
const statLabel = (stat: string): string =>
  ({
    attack: 'ATTACK',
    defense: 'DEFENSE',
    spAttack: 'SP. ATK',
    spDefense: 'SP. DEF',
    speed: 'SPEED',
    accuracy: 'accuracy',
    evasion: 'evasiveness',
  })[stat] ?? stat;

