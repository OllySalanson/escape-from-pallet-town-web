import { COLUMN_MEASURES, escapeAttribute, pixelColumns, pixelCommitBar, pixelScreen, pixelTag, pixelWindow } from '../ui/pixelUi';
import type { ConsoleGame } from './consoleGames';
import { UNNAMED_PLAYER, formatScore, type Board, type Posted, type WaitingSent } from './leaderboard';
import { NAME_CHARACTERS_WORDS, PLAYER_NAME_MAX_LENGTH } from './playerName';

/**
 * The GAMES menu the console in the player's room opens: every game it plays
 * down one side, the Pallet Town board for the one under the cursor beside it,
 * and along the foot who is playing and the way in.
 *
 * Pure markup in the game's own pixel-ui, so what it says is tested without a
 * browser; `scenes/ConsoleScene.ts` draws it and wires the keys.
 */

export interface GamesMenuState {
  readonly games: readonly ConsoleGame[];
  /** Each game's board, or absent while it is being asked for. */
  readonly boards: ReadonlyMap<string, Board>;
  /** The name this device plays under, or null if nobody has typed one. */
  readonly playerName: string | null;
  /** The name being typed, while the name box is open. */
  readonly naming: { readonly value: string } | null;
  /** What the help bar says of a game: how to play it on what the player has. */
  readonly helpFor: (game: ConsoleGame) => string;
  /** A line about what just happened, over the help bar. */
  readonly status?: string;
}

export const GAMES_MENU_HINTS = 'ARROWS move · ENTER play · N your name · ESC back';

/**
 * The keys while the name box is open, where N is a letter and Escape puts the
 * box down rather than leaving for the house (`ConsoleScene.onKey`).
 */
export const NAMING_HINTS = 'ENTER keep this name · ESC back';

export function gamesMenuMarkup(state: GamesMenuState): string {
  const rows = state.games
    .map(
      (game, index) =>
        `<button class="px-row px-tall" data-play="${game.id}" data-shows="${game.id}"${index === 0 ? ' data-cursor-start' : ''} data-help="${escapeAttribute(state.helpFor(game))}"><span class="px-row-main"><strong class="px-name">${game.name}</strong><small class="px-wrap">${game.blurb}</small></span>${pixelTag('Play', 'good')}</button>`,
    )
    .join('');
  const boards = state.games
    .map(
      (game, index) =>
        `<div class="px-list px-scroll console-board" data-shown-by="${game.id}"${index === 0 ? '' : ' hidden'}>${boardRows(game, state.boards.get(game.id))}</div>`,
    )
    .join('');
  const count = state.games.length;
  const body = `<main class="px-body console-layout"><div class="console-panes">${pixelWindow(
    `<div class="px-list px-scroll" ${pixelColumns(COLUMN_MEASURES.brief)}>${rows}</div>`,
    { heading: 'Games', note: `${count} game${count === 1 ? '' : 's'}` },
  )}${pixelWindow(boards, { heading: 'Leaderboard', note: 'best scores' })}</div>${nameBar(state)}</main>`;
  return pixelScreen({
    title: 'Games',
    place: 'The console',
    close: { attribute: 'data-close' },
    aside: state.playerName ? `Playing as ${state.playerName}` : 'No name yet',
    body,
    hints: state.naming ? NAMING_HINTS : GAMES_MENU_HINTS,
    ...(state.status ? { status: state.status } : {}),
  });
}

/**
 * A game's board: whose it is - Pallet Town's, or this console's own when
 * Pallet Town did not answer - and every place on it, the player's own marked.
 */
export function boardRows(game: ConsoleGame, board: Board | undefined): string {
  if (!board) {
    return `<p class="px-empty px-wrap">Asking Pallet Town for the ${game.name} board...</p>`;
  }
  const whose =
    board.where === 'pallet-town'
      ? '<h3 class="px-subheading">Pallet Town · one score a player</h3>'
      : `<h3 class="px-subheading">This console only</h3><button class="px-row" aria-disabled="true" data-shows="${game.id}" data-help="The online boards are not answering, so these are the scores played on this console. Yours still count here."><span class="px-row-main"><span class="px-wrap">The online boards are not answering, so these are this console's scores.</span></span></button>`;
  if (board.entries.length === 0) {
    return `${whose}<p class="px-empty px-wrap">No scores yet.</p>`;
  }
  const places = board.entries
    .map(
      (entry, index) =>
        `<button class="px-row has-number${entry.mine ? ' is-selected' : ''}" aria-disabled="true" data-shows="${game.id}" data-help="${escapeAttribute(`${entry.name}: ${formatScore(entry.score)}${entry.mine ? ' - that is you.' : '.'}`)}"><span class="px-number">${index + 1}</span><span class="px-row-main console-place"><strong class="px-name">${escapeAttribute(entry.name)}</strong>${pixelTag(formatScore(entry.score), entry.mine ? 'good' : 'plain')}</span></button>`,
    )
    .join('');
  return `${whose}${places}`;
}

/** The foot of the screen: who is playing and the way in, or the box a name is typed into. */
function nameBar(state: GamesMenuState): string {
  if (state.naming) {
    const okHelp = 'Keep this name for every board.';
    return pixelCommitBar({
      title: 'Your name',
      lines: [`<small class="px-wrap">Up to ten: ${NAME_CHARACTERS_WORDS}</small>`],
      actions: `<form class="box-form console-name-form" data-name-form><input class="px-window px-field" name="name" value="${escapeAttribute(state.naming.value)}" maxlength="${PLAYER_NAME_MAX_LENGTH}" autocomplete="off" spellcheck="false" aria-label="Your name" placeholder="NAME" data-help="Your scores go on the boards under this name." /><button type="submit" class="px-window px-button is-primary" data-help="${escapeAttribute(okHelp)}">OK</button><button type="button" class="px-window px-button" data-name-cancel data-help="Keep the name you had.">Cancel</button></form>`,
    });
  }
  const named = state.playerName !== null;
  return pixelCommitBar({
    title: named ? `Playing as ${state.playerName}` : 'Who is playing?',
    actions: `<button class="px-window px-button" data-name data-help="Type the name your scores go under.">${named ? 'Change name' : 'Type a name'}</button>`,
  });
}

/**
 * What a player is told when a finished game's score did not reach the Pallet
 * Town board, over the game they have just finished and again on the menu.
 * Undefined when it got there and there is nothing to say.
 */
export function scoreLine(posted: Posted, score: number): string | undefined {
  const points = formatScore(score);
  switch (posted) {
    case 'pallet-town':
      return undefined;
    case 'bot-check':
      return `The bot check didn't pass, so your ${points} is kept on this console. It goes up to Pallet Town next time you sit down here.`;
    case 'device':
      return `Pallet Town didn't answer, so your ${points} is kept on this console. It goes up next time you sit down here.`;
    case 'not-postable':
      return `Pallet Town won't take that score, so your ${points} is on this console's board only.`;
  }
}

/**
 * What a player is told of a game played under no name kept - none typed, or
 * one that could not be checked as theirs: the score is on this console's
 * board as `UNNAMED_PLAYER` (`kept`), or on none, being no score a board takes.
 */
export function unnamedScoreLine(score: number, typed: string | null, kept: boolean): string {
  const points = formatScore(score);
  const where = kept ? `on this console's board as ${UNNAMED_PLAYER}` : 'on no board';
  return typed
    ? `${typed} could not be checked as yours, so your ${points} is ${where}. Pick a name with N at the console.`
    : `Your ${points} is ${where}. Pick a name with N at the console.`;
}

/** What the menu says after it has tried the scores waiting on this console. */
export function waitingLine(result: WaitingSent): string | undefined {
  if (result.left === 0) {
    return result.sent === 0
      ? undefined
      : result.sent === 1
        ? 'Your waiting score is on the Pallet Town board now.'
        : `Your ${result.sent} waiting scores are on the Pallet Town board now.`;
  }
  const one = result.left === 1;
  const scores = one ? 'One score is' : `${result.left} scores are`;
  const goes = one ? 'It goes' : 'They go';
  return result.stopped === 'bot-check'
    ? `${scores} still waiting: the bot check didn't pass. ${goes} next time you sit down here.`
    : `${scores} still waiting for Pallet Town to answer. ${goes} next time you sit down here.`;
}
