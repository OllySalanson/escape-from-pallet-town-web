/**
 * FireRed's YOUR NAME? screen, where a player chooses the name that is theirs
 * alone in Pallet Town (`names/nameService.ts`): in the hall as the crowd cheers
 * them home, and at CONTINUE for a player who has none yet - LATER is good for
 * three missions at both (`names/nameDue.ts`) - or whose name turned out to be
 * somebody else's. THE BOLTHOLE
 * never asks: it carries the name once there is one (`home/houseName.ts`).
 *
 * Phaser-free, so the words and the markup are tested without a browser; the
 * DOM half is `ui/PlayerNameOverlay.ts`.
 */
import { NAME_CHARACTERS_WORDS, PLAYER_NAME_MAX_LENGTH, type PlayerNameCheck } from '../console/playerName';
import { escapeAttribute, pixelCommitBar, pixelScreen, pixelWindow } from '../ui/pixelUi';
import type { NameCheck, NameClaim } from './nameService';

/** FireRed's `gText_YourName`, the line its naming screen asks the player. */
export const YOUR_NAME_TITLE = 'YOUR NAME?';

/** Where the name is being asked. */
export type NameScreenWhere = 'first-raid' | 'continue' | 'home' | 'friend';

interface NameScreenWords {
  readonly place: string;
  readonly lead: string;
  readonly bar: string;
  readonly hints: string;
  /** The button that is not OK: play on without a name, and be asked again some other time. */
  readonly away: { readonly label: string; readonly help: string };
}

/** The one thing to know before typing one: it is seen, and it is yours alone. */
const SEEN_AND_YOURS = 'Everybody who plays sees it, and nobody else can have it.';

const WORDS: Readonly<Record<NameScreenWhere, NameScreenWords>> = {
  'first-raid': {
    place: 'THE RAID ARENA',
    lead: `The stands want a name to shout! ${SEEN_AND_YOURS}`,
    bar: 'One name each',
    hints: 'TYPE your name · ENTER OK · ESC later',
    away: { label: 'Later', help: 'Play on without a name. You are asked again in a while.' },
  },
  // From the sign by THE BOLTHOLE's door, the one place in the yard a name is
  // asked for (`BaseScene.readKnockSign`).
  home: {
    place: 'THE BOLTHOLE',
    lead: `For your door. ${SEEN_AND_YOURS}`,
    bar: 'One name each',
    hints: 'TYPE your name · ENTER OK · ESC later',
    away: { label: 'Later', help: 'Play on without a name; the sign asks again.' },
  },
  // THE RAID ARENA's board for raiding with a friend, who has only a name to
  // know you by (`BaseScene.askAtTheFriendBoard`).
  friend: {
    place: 'WITH A FRIEND',
    lead: `Friends find you by it. ${SEEN_AND_YOURS}`,
    bar: 'One name each',
    hints: 'TYPE your name · ENTER OK · ESC later',
    away: { label: 'Later', help: 'No raid with a friend without a name; the board asks again.' },
  },
  continue: {
    place: 'PALLET TOWN',
    // Asked of a new player at their first CONTINUE as much as of one from
    // before names: "names have started again" meant nothing to the first
    // (the cynic's row 23), and a name lost to somebody else has its own lead.
    lead: `Pick a name! ${SEEN_AND_YOURS}`,
    bar: 'One name each',
    hints: 'TYPE your name · ENTER OK · ESC later',
    away: { label: 'Later', help: 'Play now without a name. You are asked again in a while.' },
  },
};

/** What the foot of the screen says the keys do, wherever it is asked. */
export function nameScreenHints(where: NameScreenWhere): string {
  return WORDS[where].hints;
}

/** How many of the ten letters a typed name uses, and what the harbour says of it so far. */
export function nameCountLine(typed: string, heard: NameCheck | 'asking' | null = null): string {
  const count = `${typed.length} of ${PLAYER_NAME_MAX_LENGTH} letters`;
  if (!typed || heard === null || heard === 'invalid' || heard === 'unkind') {
    return count;
  }
  const said = { asking: 'asking...', free: 'free', yours: 'yours', taken: 'taken' } as const;
  return `${count} · ${said[heard]}`;
}

/** What the screen says about a name the rules would not take. */
export function nameProblemLine(problem: Extract<PlayerNameCheck, { ok: false }>['problem']): string {
  return problem === 'empty'
    ? 'Type a name first.'
    : 'Not that name. Everybody who plays sees it - pick another.';
}

/**
 * What the screen says when a name could not be had. The console's own
 * "Change name" has no LATER to point at, so it is only told to try again.
 */
export function nameClaimLine(claim: Exclude<NameClaim, 'claimed'>, where: NameScreenWhere | 'console'): string {
  switch (claim) {
    case 'taken':
      return 'Somebody already has that name. Pick another.';
    case 'refused':
      return nameProblemLine('unkind');
    case 'offline':
      return where === 'console'
        ? "Pallet Town isn't answering, so the name can't be checked. Try again in a moment."
        : "Pallet Town isn't answering, so the name can't be checked. Try again, or LATER to pick it next time.";
  }
}

export interface NameScreenView {
  readonly where: NameScreenWhere;
  /** What is in the line so far, already held to the name rule. */
  readonly value: string;
  /**
   * The name this device played under until the harbour said somebody else
   * has it (`console/playerName.ts`'s `giveUpPlayerName`): the screen starts
   * from it and says why it is asking.
   */
  readonly takenName?: string;
}

/** What the screen leads with when the device's old name turned out to be somebody else's. */
export function takenNameLead(name: string): string {
  return `Somebody else in Pallet Town is already called ${name}. Pick another!`;
}

export function nameScreenMarkup(view: NameScreenView): string {
  const words = WORDS[view.where];
  // The name given up was read back from storage: it is said as words, never as markup.
  const lead = view.takenName ? escapeAttribute(takenNameLead(view.takenName)) : words.lead;
  const field = `<input class="px-window px-field naming-field" data-name-field name="name" value="${escapeAttribute(
    view.value,
  )}" maxlength="${PLAYER_NAME_MAX_LENGTH}" autocomplete="off" spellcheck="false" aria-label="Your name" placeholder="NAME" data-help="${escapeAttribute(
    // The count under the line says how many letters; the help says which (the cynic's row 17).
    `Type your name: ${NAME_CHARACTERS_WORDS}`,
  )}" />`;
  const entry = `<form class="naming-body is-single" data-name-form><div class="naming-entry"><p class="px-wrap">${lead}</p>${field}<small data-name-count aria-live="polite">${nameCountLine(
    view.value,
  )}</small></div></form>`;
  const button = (data: string, label: string, help: string, primary = false): string =>
    `<button class="px-window px-button${primary ? ' is-primary' : ''}" ${data} data-help="${escapeAttribute(help)}">${label}</button>`;
  const bar = pixelCommitBar({
    title: words.bar,
    className: 'naming-actions',
    actions:
      button('data-name-away', words.away.label, words.away.help) +
      button('data-name-ok', 'OK', 'This is my name.', true),
  });
  const body = `<main class="px-body naming-screen">${pixelWindow(entry, {
    className: 'naming-window px-tone-primary',
    heading: YOUR_NAME_TITLE,
    tag: 'div',
  })}${bar}</main>`;
  return pixelScreen({ title: 'Your name', place: words.place, body, hints: words.hints });
}
