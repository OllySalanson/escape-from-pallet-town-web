import { TELLY, type ConsoleRoom } from '../base/consoleRoomArt';
import { boxAt, kitRoomScreen } from '../ui/kitRoomView';
import { escapeAttribute } from '../ui/pixelUi';
import { peopleMarkup, type RoomPeople } from '../ui/roomFigures';
import type { ConsoleGame } from './consoleGames';
import { UNNAMED_PLAYER, formatScore, type Board, type Posted, type WaitingSent } from './leaderboard';
import { NAME_CHARACTERS_WORDS, PLAYER_NAME_MAX_LENGTH } from './playerName';

/**
 * THE CONSOLE as it is said and laid out: the telly, which is the game and is
 * pressed to play it; the best scores on a sheet taped to the wall; your own
 * name along the foot of the sheet, which is pressed to write another; and
 * along the foot of the screen what the one you are on is called.
 *
 * The words and the shapes only, so they are tested without a browser.
 * `base/consoleRoomArt.ts` is where it all is and what it looks like, and
 * `ui/ConsoleRoomPage.ts` the page.
 */

/** What there is to press: the telly, and the sheet beside it. */
export type ConsoleThing = 'telly' | 'sheet';

export interface GamesMenuState {
  readonly game: ConsoleGame;
  /** Its board, or absent while it is being asked for. */
  readonly board: Board | undefined;
  /** The name this device plays under, or null if nobody has typed one. */
  readonly playerName: string | null;
  /** The name being typed, while there is one, and anything to be said about it. */
  readonly naming: { readonly value: string; readonly said?: string } | null;
}

/** How to press each of them, for the cursor. */
export const consoleThing = (thing: ConsoleThing): string => (thing === 'telly' ? '[data-play]' : '[data-name]');

/**
 * What is written on the sheet: whose board it is - Pallet Town's, or this
 * console's own when Pallet Town did not answer - and every place on it, the
 * player's own marked.
 */
export function boardRows(board: Board | undefined): string {
  const whose = `<h2>${board?.where === 'device' ? 'This console only' : "Pallet Town's best"}</h2>`;
  if (!board || board.entries.length === 0) {
    return `${whose}<p class="sheet-none">${board ? 'No scores yet' : 'Asking...'}</p>`;
  }
  const places = board.entries.map(
    ({ name, score, mine }) => `<li${mine ? ' class="is-mine"' : ''}><span>${escapeAttribute(name)}</span><b>${formatScore(score)}</b></li>`,
  );
  return `${whose}<ol>${places.join('')}</ol>`;
}

/** The foot of the sheet: who you are, or a line with nobody on it yet. */
function yourName(playerName: string | null, touch: boolean): string {
  const name = playerName === null ? '<i class="sheet-blank"></i>' : `<b>${escapeAttribute(playerName)}</b>`;
  return `<p class="sheet-you"><span>You</span>${name}<i class="sheet-pencil"></i>${touch ? '' : '<kbd class="kit-cap">N</kbd>'}</p>`;
}

/** A clean sheet over the other, with one line on it to be written on. */
export function nameSlip({ value, said }: NonNullable<GamesMenuState['naming']>, touch: boolean): string {
  const cap = (key: string): string => (touch ? '' : `<kbd class="kit-cap">${key}</kbd>`);
  return `<form class="sheet-slip" data-name-form><h2>Your name?</h2><input class="px-field" name="name" value="${escapeAttribute(value)}" maxlength="${PLAYER_NAME_MAX_LENGTH}" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done" aria-label="Your name" /><p${said ? ' class="is-said" role="status"' : ''}>${said ? escapeAttribute(said) : `Up to ten: ${NAME_CHARACTERS_WORDS}`}</p><button type="submit" class="kit-press">${cap('ENTER')}<span>OK</span></button><button type="button" class="kit-press is-quiet" data-name-cancel>${cap('ESC')}<span>Cancel</span></button></form>`;
}

/** Along the foot: what the one you are on is called, and what a press of it does. */
export function consoleFoot(thing: ConsoleThing, { game, playerName }: Pick<GamesMenuState, 'game' | 'playerName'>, touch: boolean): string {
  const [name, does] = thing === 'telly' ? [game.name, 'PLAY'] : playerName === null ? ['WHO ARE YOU?', 'WRITE IT'] : [`YOU ARE ${escapeAttribute(playerName)}`, 'CHANGE IT'];
  return `<button type="button" class="kit-said set-foot" data-press tabindex="-1" aria-hidden="true"><span class="kit-name">${name}</span>${touch ? '' : '<kbd class="kit-cap">SPACE</kbd>'}<span class="set-word is-on">${does}</span></button>`;
}

/** The whole of it: the telly, the sheet, and the two of you on the rug. */
export function consoleRoomMarkup(room: ConsoleRoom, state: GamesMenuState, looked: ConsoleThing, people: RoomPeople, touch: boolean): string {
  const { game, board, playerName, naming } = state;
  const telly = `<button type="button" class="console-telly" data-play="${game.id}" aria-label="Play ${game.name}" style="${boxAt(room.telly)}"><canvas width="${TELLY.wide}" height="${TELLY.tall}"></canvas></button>`;
  const written = naming
    ? nameSlip(naming, touch)
    : `<div data-board>${boardRows(board)}</div>${yourName(playerName, touch)}<button type="button" class="sheet-press" data-name aria-label="${playerName === null ? 'Write your name' : `You are ${escapeAttribute(playerName)}. Change it`}"></button>`;
  const sheet = `<section class="console-sheet${naming ? ' is-slip' : ''}${looked === 'sheet' ? ' is-looked-at' : ''}" style="${boxAt(room.sheet)}">${written}</section>`;
  return kitRoomScreen(
    room,
    { touch, boards: [], foot: naming ? '' : consoleFoot(looked, state, touch) },
    `${telly}<div class="kit-people">${peopleMarkup(people, room)}</div>${sheet}`,
  );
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
