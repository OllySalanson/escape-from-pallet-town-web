import type { SaveSummary } from '../save/SaveManager';

/**
 * What the title screen offers, as data.
 *
 * The tutorial's `MainMenuController` is Continue and New Game. This game has
 * one save and no slots (see `docs/screens/title-menu/README.md` for why), so
 * the two choices are exactly those, and the rule that matters lives here
 * rather than in the scene: **a save is never erased by one keypress.** New Game over a save takes
 * a second question whose cursor starts on keeping it, as the trainer prompt's
 * starts on BACK AWAY - the title is where the key that woke the game up is
 * still held.
 *
 * A browser that has never saved is offered no CONTINUE at all, as FireRed's
 * title offers none before there is a save: it was the tutorial's greyed-out
 * row, the biggest thing on a newcomer's first screen, saying NO SAVED GAME
 * over the choice they came for (the first-session look, 7 Dec 2026). A save
 * the loader cannot read keeps its dim row, because SAVE UNREADABLE is news
 * about the player's own game.
 *
 * Under the two of them sit the two things the game has that are about maps
 * rather than about a save, side by side on one row: MAKE A MAP, which opens
 * the map maker (`scenes/MapMakerScene.ts`) and nothing else, and PLAYTEST, the
 * explorer run (`dev/playtestMode.ts`) - a whole second game, in its own save,
 * for walking the maps rather than surviving them. PLAYTEST used to be a
 * second question behind MAKE A MAP, because four full-width rows do not fit
 * under the name on a 320x240 screen; the owner asked for the map maker's
 * button to be only the map maker (2026-10-10), and two half-width buttons on
 * one row are what make room for both. Neither carries a detail line: the hint
 * under the menu says what each does while the cursor is on it.
 *
 * A save with a raid still out says so on CONTINUE, which goes back down into
 * it, and offers the other thing to do with one beside NEW GAME: GIVE UP RAID.
 * It is asked once, in plain words, from the answer that keeps it, and it costs
 * what a lost raid costs because it is one (`WorldScene.resolveExpiredRun`).
 *
 * Pure, like `raidHud.ts`, so the wording and the layout are held by tests that
 * never open a canvas; `TitleScene` only draws what it is handed.
 */

export type TitleChoiceId =
  | 'continue'
  | 'new'
  | 'keep'
  | 'erase'
  | 'give-up-raid'
  | 'keep-raid'
  | 'give-up'
  | 'maker'
  | 'playtest'
  | 'resume-playtest'
  | 'fresh-playtest'
  | 'back';

export interface TitleChoice {
  readonly id: TitleChoiceId;
  readonly label: string;
  /** A second, smaller line: what is behind the choice. */
  readonly detail?: string;
  /** A choice that would do nothing is drawn dim and the cursor passes over it. */
  readonly enabled: boolean;
  /** Shares the row of the choice before it, each taking half. */
  readonly beside?: boolean;
}

export interface TitleMenu {
  /** Said above the choices when the menu is asking rather than offering. */
  readonly question?: string;
  /**
   * Said above the choices, where a question would be, when the menu is
   * offering but there is news first: only `RESTART_NOTICE`, so far.
   */
  readonly notice?: string;
  readonly choices: readonly TitleChoice[];
  /** Where the cursor starts. */
  readonly initial: TitleChoiceId;
}

const plural = (count: number, one: string, many: string): string => `${count} ${count === 1 ? one : many}`;

/**
 * "5 POKÉMON · 2 BADGES": enough to know a save is yours. Spelt as every
 * menu the title leads to spells it in capitals, not FireRed's "POKéMON",
 * which only the battle commands keep (playtest 47).
 *
 * While Oak's ladder has a mission left the line names it instead - "2 POKÉMON
 * · MISSION 3", the number on Oak's red ribbon at the rail - because through
 * all fourteen of them it said "0 BADGES", a nought for the whole of a first
 * week, and told somebody back after days away nothing of what they had been
 * doing (the launch look, 11 Dec 2026).
 */
export function saveDetail(summary: Exclude<SaveSummary, { kind: 'none' }>, raid: TitleRaid = null): string {
  if (summary.kind === 'unreadable') {
    return 'SAVE UNREADABLE';
  }
  if (raid === 'elsewhere') {
    return RAID_ELSEWHERE;
  }
  const doing = summary.mission ? `MISSION ${summary.mission}` : plural(summary.badges, 'BADGE', 'BADGES');
  // A raid still out is where CONTINUE goes, so it is said in place of the count.
  return raid === 'out' ? `${doing} · RAID STILL ON` : `${summary.pokemon} POKÉMON · ${doing}`;
}

/**
 * A raid the save has out, as the title finds it: `out` is one to take up again
 * or give up, and `elsewhere` one another tab is playing now.
 */
export type TitleRaid = 'out' | 'elsewhere' | null;

/**
 * Said of a raid another tab is playing: nothing did until JUMP was pressed at
 * the pit and refused, a walk through a harbour with nobody in it later (the
 * veteran of 22 Dec 2026, finding 5).
 */
export const RAID_ELSEWHERE = 'RAID ON IN ANOTHER TAB';

/**
 * Oak's word to a friend whose beta game the one-time reset took
 * (`save/betaReset.ts`), set over NEW GAME while there is no game again. One
 * line, as short as a 320-wide title can seat: without it the title opened on
 * NEW GAME alone, their team gone and nothing saying why (playtest,
 * 10 Dec 2026).
 */
export const RESTART_NOTICE = 'OAK: WELCOME BACK! THE GAME HAS STARTED OVER.';

/**
 * The title's menu; `restarted` when the reset took this device's game and it
 * has none yet, `raid` when the save has one out. Only one that no other tab is
 * playing can be given up.
 */
export function titleMenu(summary: SaveSummary, restarted = false, raid: TitleRaid = null): TitleMenu {
  const canContinue = summary.kind === 'game';
  const givesUp = canContinue && raid === 'out';
  return {
    ...(restarted && summary.kind === 'none' ? { notice: RESTART_NOTICE } : {}),
    initial: canContinue ? 'continue' : 'new',
    choices: [
      ...(summary.kind === 'none' ? [] : [{ id: 'continue', label: 'CONTINUE', detail: saveDetail(summary, raid), enabled: canContinue } as const]),
      {
        id: 'new',
        label: 'NEW GAME',
        ...(summary.kind === 'none' ? {} : { detail: summary.kind === 'unreadable' ? 'REPLACES THE SAVE' : givesUp ? 'ERASES SAVE' : 'ERASES THE SAVE' }),
        enabled: true,
      },
      ...(givesUp ? [{ id: 'give-up-raid', label: 'GIVE UP RAID', detail: 'COUNTS AS LOST', enabled: true, beside: true } as const] : []),
      { id: 'maker', label: 'MAKE A MAP', enabled: true },
      { id: 'playtest', label: 'EXPLORE', enabled: true, beside: true },
    ],
  };
}

/** The second question. Only ever asked when there is something to lose. */
export function eraseMenu(): TitleMenu {
  return {
    question: 'ERASE YOUR SAVED GAME?',
    initial: 'keep',
    choices: [
      { id: 'keep', label: 'KEEP MY GAME', enabled: true },
      { id: 'erase', label: 'ERASE AND START OVER', enabled: true },
    ],
  };
}

/** What giving a raid up asks, once, from the answer that keeps it. */
export function giveUpMenu(): TitleMenu {
  return {
    question: 'GIVE UP YOUR RAID?',
    initial: 'keep-raid',
    choices: [
      { id: 'keep-raid', label: 'KEEP MY RAID', enabled: true },
      { id: 'give-up', label: 'GIVE IT UP', detail: 'COSTS THE SAME AS LOSING IT', enabled: true },
    ],
  };
}

/**
 * The explorer run's own second question, asked only when there is already one
 * to come back to. Neither answer can touch the ordinary save, so unlike the
 * erase question this one starts on the answer the player most likely wants.
 */
export function playtestMenu(): TitleMenu {
  return {
    question: 'EXPLORER RUN',
    initial: 'resume-playtest',
    choices: [
      { id: 'resume-playtest', label: 'CARRY ON', enabled: true },
      { id: 'fresh-playtest', label: 'START A FRESH ONE', enabled: true },
    ],
  };
}

/** What the sandbox question asks, so a driver can tell it from the others. */
export const SANDBOX_QUESTION = 'A SANDBOX, NOT THE GAME';

/**
 * Asked the first time PLAYTEST is pressed in a browser with no explorer run
 * to come back to. Its button sits beside NEW GAME on a first visit, and the
 * overnight critic pressed it and was handed a level 99 Charizard, the whole
 * map and a clock of eight hours without a word (problem 18, 25 Nov 2026): a
 * newcomer who took that for the game would have seen nothing of it. So it
 * says what it is before it starts, and starts on the answer that changes
 * nothing, since NEW GAME is what a newcomer came for.
 */
export function sandboxMenu(): TitleMenu {
  return {
    question: SANDBOX_QUESTION,
    initial: 'back',
    choices: [
      { id: 'fresh-playtest', label: 'EXPLORE IT', enabled: true },
      { id: 'back', label: 'BACK', enabled: true },
    ],
  };
}

/** Whether choosing New Game has to ask first. */
export function needsEraseConfirmation(summary: SaveSummary): boolean {
  return summary.kind !== 'none';
}

/** The title's keys line, for choices that have nothing more to say. */
export const TITLE_KEYS = '[ARROWS] choose · [SPACE] select';

/**
 * The line under the menu. It speaks for the choice the cursor is on, because
 * the one thing that has to be said about the explorer run - that it leaves the
 * ordinary game alone - is a sentence, and a sentence does not fit on a row.
 * Its keys are bracketed, as `keyHint` writes them, so the title draws each as a
 * keycap (`ui/keyedLine.ts`): typed out, "ARROWS CHOOSE · SPACE SELECT" was the one
 * keys line in the game still spelling its keys (the visual hunt, 6 Dec 2026).
 */
export function titleHint(menu: TitleMenu, choice: TitleChoiceId): string {
  if (choice === 'playtest') {
    return 'No stakes. Your saved game is untouched.';
  }
  if (menu.question === SANDBOX_QUESTION) {
    return choice === 'fresh-playtest' ? 'A Lv 99 team, the whole map, and nothing counts.' : TITLE_KEYS;
  }
  if (choice === 'maker') {
    return 'Draw your own raid map.';
  }
  if (menu.question) {
    return menu.choices[0].id === 'keep' || menu.choices[0].id === 'keep-raid' ? '[ESC] keeps it' : '[ESC] goes back';
  }
  return TITLE_KEYS;
}

/**
 * Moves the cursor one row up or down, stopping at the ends, and keeps to its
 * column where the row it lands on has one: Down from NEW GAME is MAKE A MAP,
 * and Down from MAKE A MAP is nowhere, because PLAYTEST stands beside it, not
 * under it - it is Right. Walked as one list, Down from MAKE A MAP went sideways
 * to PLAYTEST (the navigation audit, 25 Nov 2026: arrows move the highlight the
 * way they point). A row with nothing enabled on it is passed over.
 */
export function moveTitleChoice(menu: TitleMenu, current: TitleChoiceId, step: -1 | 1): TitleChoiceId {
  const rows: TitleChoice[][] = [];
  for (const choice of menu.choices) {
    if (choice.beside && rows.length > 0) {
      rows[rows.length - 1].push(choice);
    } else {
      rows.push([choice]);
    }
  }
  const row = rows.findIndex((each) => each.some((choice) => choice.id === current));
  if (row < 0) {
    return menu.choices.find((choice) => choice.enabled)?.id ?? current;
  }
  const column = rows[row].findIndex((choice) => choice.id === current);
  for (let next = row + step; next >= 0 && next < rows.length; next += step) {
    const under = rows[next][Math.min(column, rows[next].length - 1)];
    const landing = under?.enabled ? under : rows[next].find((choice) => choice.enabled);
    if (landing) {
      return landing.id;
    }
  }
  return current;
}

/**
 * Left and Right: to the choice beside this one on its row, and nowhere else.
 */
export function moveTitleChoiceAcross(menu: TitleMenu, current: TitleChoiceId, step: -1 | 1): TitleChoiceId {
  const index = menu.choices.findIndex((choice) => choice.id === current);
  const here = menu.choices[index];
  const next = menu.choices[index + step];
  if (!here || !next || !next.enabled) {
    return current;
  }
  const sameRow = step === 1 ? next.beside === true : here.beside === true;
  return sameRow ? next.id : current;
}

export interface TitleRow {
  readonly id: TitleChoiceId;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface TitleMenuLayout {
  /** Where the question, or the notice standing in its place, is centred. */
  readonly question?: { readonly x: number; readonly y: number };
  readonly rows: readonly TitleRow[];
  readonly hint: { readonly x: number; readonly y: number };
}

export const TITLE_ROW_WIDTH = 200;
/**
 * A row with a detail line is taller than one without, by the detail and a
 * clear row over its tallest letter: the accent of POKéMON's E stood on the
 * row under CONTINUE's foot and read as a comma before it (the phone hunt,
 * 9 Dec 2026).
 */
export const TITLE_ROW_HEIGHT = 22;
export const TITLE_ROW_HEIGHT_WITH_DETAIL = 35;
const ROW_GAP = 5;
/** Between two choices that share a row. */
const PAIR_GAP = 6;
const QUESTION_HEIGHT = 16;
const HINT_HEIGHT = 12;

/**
 * Seats the choices under the title on whole pixels, and the key hint under
 * them. Everything is anchored to the screen's bottom edge first and the title
 * second, so a stage as small as 320x240 shows the whole menu and a taller one
 * simply has more town between. A choice that is `beside` the one before it
 * takes the right half of that row.
 */
export function layoutTitleMenu(
  menu: TitleMenu,
  width: number,
  height: number,
  titleBottom: number,
): TitleMenuLayout {
  // One entry per drawn row, holding the indices of the choices on it.
  const lines: number[][] = [];
  menu.choices.forEach((choice, index) => {
    if (choice.beside && lines.length > 0) {
      lines[lines.length - 1].push(index);
    } else {
      lines.push([index]);
    }
  });
  const heights = lines.map((line) =>
    Math.max(...line.map((index) => (menu.choices[index].detail ? TITLE_ROW_HEIGHT_WITH_DETAIL : TITLE_ROW_HEIGHT))),
  );
  const rowsHeight = heights.reduce((total, value) => total + value, 0) + ROW_GAP * (heights.length - 1);
  const heading = menu.question ?? menu.notice;
  const questionHeight = heading ? QUESTION_HEIGHT : 0;
  const stack = questionHeight + rowsHeight + 8 + HINT_HEIGHT;
  const top = Math.max(titleBottom + 8, Math.min(height - 10 - stack, titleBottom + Math.round((height - titleBottom - stack) / 2)));
  const rowWidth = Math.min(width - 32, TITLE_ROW_WIDTH);
  const left = Math.floor((width - rowWidth) / 2);
  let y = top + questionHeight;
  const rows: TitleRow[] = [];
  lines.forEach((line, lineIndex) => {
    const share = Math.floor((rowWidth - PAIR_GAP * (line.length - 1)) / line.length);
    line.forEach((choiceIndex, place) => {
      // The last of a row takes up any pixel the division left over, so the
      // pair's outer edges line up with the full-width rows above them.
      const x = left + place * (share + PAIR_GAP);
      const rowRight = place === line.length - 1 ? left + rowWidth : x + share;
      rows.push({ id: menu.choices[choiceIndex].id, x, y, width: rowRight - x, height: heights[lineIndex] });
    });
    y += heights[lineIndex] + ROW_GAP;
  });
  return {
    ...(heading ? { question: { x: Math.floor(width / 2), y: top + Math.round(QUESTION_HEIGHT / 2) } } : {}),
    rows,
    hint: { x: Math.floor(width / 2), y: y - ROW_GAP + 8 + Math.round(HINT_HEIGHT / 2) },
  };
}
