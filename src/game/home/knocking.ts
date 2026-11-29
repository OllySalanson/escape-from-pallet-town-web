import type { HarbourHouse, KnockOutcome, KnockState } from '../harbour/houseService';
import type { VisitEnding } from '../harbour/houseVisit';
import { COLUMN_MEASURES, escapeAttribute, pixelColumns, pixelScreen, pixelTag, pixelWindow } from '../ui/pixelUi';

/**
 * Knocking on somebody else's door in the shared harbour: the list of houses,
 * what is said at each step of a knock, and what a visitor is told inside.
 *
 * Phaser-free, so the words and the markup are tested without a browser; the
 * screen is `ui/KnockOverlay.ts`, the owner's side `harbour/houseDoor.ts`.
 */

/**
 * How often a knock asks whether it has been answered, and for how long: a
 * little longer than the database holds a knock (a minute), so the screen hears
 * it say 'gone' rather than giving up first.
 */
export const KNOCK_ASK_EVERY_MS = 1_500;
export const KNOCK_WAIT_MS = 65_000;

/** What the foot of the knock screen says the keys do. */
export const KNOCK_HINTS = 'ARROWS move · ENTER knock · ESC back';

/**
 * What THE BOLTHOLE's garden sign says, in the ordinary text box, before the
 * list of players comes up (`BaseScene`, `HOME_SIGN.knocks`).
 */
export const KNOCK_SIGN_LINE = 'Whose door do you fancy knocking on?';

export type KnockView =
  /** Asking the harbour who has a house. */
  | { readonly kind: 'asking' }
  | { readonly kind: 'houses'; readonly houses: readonly HarbourHouse[]; readonly status?: string }
  | { readonly kind: 'knocking'; readonly name: string }
  | { readonly kind: 'trouble' };

/** The knock screen: opened from the sign in the yard, so ESC goes back to the yard. */
export function knockScreenMarkup(view: KnockView): string {
  const pane =
    view.kind === 'asking'
      ? '<p class="px-empty px-wrap">Asking the harbour whose doors there are...</p>'
      : view.kind === 'trouble'
        ? `<p class="px-empty px-wrap">${KNOCK_TROUBLE}</p>`
        : view.kind === 'knocking'
          ? `<p class="px-empty px-wrap">Knocking on ${view.name}'s door... Somebody's coming?</p>`
          : houseRows(view.houses);
  const note = view.kind === 'houses' ? `${view.houses.length} player${view.houses.length === 1 ? '' : 's'}` : '';
  const body = `<main class="px-body knock-screen">${pixelWindow(pane, { heading: 'Whose door?', note })}</main>`;
  return pixelScreen({
    title: 'Knock on a door',
    place: 'The harbour',
    close: { attribute: 'data-knock-close' },
    body,
    // ARROWS and ENTER only where there is a door to knock on: an empty list
    // that said "ENTER knock" offered a key that did nothing (the cynic's row 15).
    hints: view.kind === 'knocking' ? 'ESC stop knocking' : view.kind === 'houses' && view.houses.length > 0 ? KNOCK_HINTS : 'ESC back',
    ...(view.kind === 'houses' && view.status ? { status: view.status } : {}),
  });
}

function houseRows(houses: readonly HarbourHouse[]): string {
  if (houses.length === 0) {
    return '<p class="px-empty px-wrap">Nobody else has a house yet.</p>';
  }
  const rows = houses
    .map(
      (house, index) =>
        `<button class="px-row" data-knock="${escapeAttribute(house.id)}" data-name="${escapeAttribute(house.name)}"${
          index === 0 ? ' data-cursor-start' : ''
        } data-help="${escapeAttribute(
          house.atHome ? `Knock on ${house.name}'s door: they are in.` : `${house.name} is out. Come back when they are home.`,
        )}"><span class="px-row-main"><strong class="px-name">${house.name}</strong></span>${pixelTag(
          house.atHome ? 'Home' : 'Out',
          house.atHome ? 'good' : 'plain',
        )}</button>`,
    )
    .join('');
  return `<div class="px-list px-scroll" ${pixelColumns(COLUMN_MEASURES.brief)}>${rows}</div>`;
}

export const KNOCK_TROUBLE = "The harbour isn't answering. Try again in a moment.";

/**
 * The knock list, with everybody walking about the harbour right now on it.
 * The database lists houses (`harbour_houses`: at home first, then by name,
 * at most two hundred), and a player stood in front of you is somebody you
 * can see has one - the harbour draws only a player the database has a name
 * for, hidden and blocked houses left out the same way - so one the list cut
 * off is put back, in the list's own order: in first, then by name.
 */
export function withThoseAbout(
  houses: readonly HarbourHouse[],
  about: readonly HarbourHouse[],
): readonly HarbourHouse[] {
  const listed = new Set(houses.map((house) => house.id));
  const missing = about.filter((house) => !listed.has(house.id));
  if (missing.length === 0) {
    return houses;
  }
  return [...houses, ...missing].sort(
    (a, b) =>
      Number(b.atHome) - Number(a.atHome) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
  );
}

/** What the screen says when a knock is not answered with a yes. */
export function knockOutcomeLine(name: string, outcome: Exclude<KnockOutcome, 'knocking'> | Exclude<KnockState, 'waiting' | 'in'>): string {
  switch (outcome) {
    case 'not-home':
      return `${name} isn't home. Try again when they are.`;
    case 'busy':
      return `Somebody's already at ${name}'s door. Try again in a minute.`;
    case 'not-now':
      return `${name} didn't let you in this time.`;
    case 'gone':
      return 'Nobody came to the door.';
  }
}

/**
 * What the owner is asked when somebody knocks: one line, because the question
 * stands over its two answers in one dialogue box, and the answers - LET THEM
 * IN, NOT NOW - say what is being asked. Ten letters of name still fit.
 */
export function knockQuestion(knockerName: string): string {
  return `${knockerName} is at your door.`;
}

/** Said in place of the question once the knock is no longer at the door. */
export function knockGoneLine(knockerName: string): string {
  return `${knockerName} has gone from the step.`;
}

export const LET_IN = 'LET THEM IN';
export const NOT_NOW = 'NOT NOW';

/** What a visitor is told as they step in. */
export function visitWelcomeLines(ownerName: string): readonly string[] {
  return [`${ownerName} lets you in.`, `Have a look round ${ownerName}'s house, as long as you like. Down off the mat is the way home.`];
}

/**
 * What a visitor is told as their visit ends without them walking out, before
 * they are on their own step again (`harbour/houseVisit.ts`).
 */
export function visitEndedLine(ending: VisitEnding, ownerName: string): string {
  switch (ending) {
    case 'shown-out':
      return `${ownerName} sees you to the door. Time to head home.`;
    case 'owner-gone':
      return `${ownerName} has left the harbour, so you let yourself out.`;
    case 'over':
      return `Your visit to ${ownerName}'s house is over. You head home.`;
  }
}

/** What the owner is asked on facing somebody visiting their house. */
export function visitorQuestion(visitorName: string): string {
  return `${visitorName} is visiting. See them out?`;
}

/** Seeing a visitor out; the other answer is NOT NOW, as at the door. */
export const SEE_OUT = 'SEE THEM OUT';

/** What the owner is told on seeing a visitor out. */
export function seenOutLine(visitorName: string): string {
  return `You see ${visitorName} to the door.`;
}

/** What a visitor is told about something that is the owner's to use. */
export function notYoursLine(ownerName: string): string {
  return `That's ${ownerName}'s. Better not touch.`;
}

/** What a visitor is told who tries to decorate the owner's house. */
export function notYoursToMoveLine(ownerName: string): string {
  return `This is ${ownerName}'s house - nothing here is yours to move.`;
}

/** A thing's name as a visitor reads it: the owner's, not "YOUR" or "MY". */
export function visitorThingName(name: string, ownerName: string): string {
  for (const mine of ['YOUR ', 'MY ']) {
    if (name.startsWith(mine)) return `${ownerName}'S ${name.slice(mine.length)}`;
  }
  return name;
}
