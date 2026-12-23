/**
 * The tickets a game pays come out of it. A strip of them runs out from under
 * the result card, one for each one won, and folds itself up on the floor in
 * piles of ten, so what 10, 20 and 30 are is seen before it is read; and the
 * number the player holds goes up a ticket at a time as they land.
 *
 * What six games came to was `Won 20 tickets.`, printed. Nothing waits for it:
 * played again or left, the strip goes with the card. With less motion asked
 * for the piles are simply there. Pure: `ui/TicketsPour.ts` draws it.
 * `TICKETS_POUR` false is the line on the card and nothing under it.
 */
export const TICKETS_POUR: boolean = true;

/** One ticket: hanging in the strip, and lying on a pile seen from its edge. */
export const TICKET = { width: 34, hangs: 10, lies: 3 };
const A_PILE = 10;
const BETWEEN_PILES = 8;
/** The card is up, and then they come. */
const BEGINS_MS = 160;
const EACH_MS = 36;
/** However many: a strip longer than this runs out quicker. */
const LONGEST_MS = 1300;
const FOLDS_MS = 45;
const BOUNCE_MS = 150;

export interface Pouring {
  readonly count: number;
  /** Where the strip comes out: its middle, and the bottom of the card. */
  readonly mouth: { readonly x: number; readonly y: number };
  readonly floorY: number;
  /** How wide the floor is. */
  readonly room: number;
}

export interface Ticket {
  /** Its middle, and its top. */
  readonly x: number;
  readonly y: number;
  readonly height: number;
  /** Down on its pile, seen from the edge. */
  readonly lies: boolean;
}

export interface TicketsNow {
  /** The ones on their way are after the ones that are down. */
  readonly tickets: readonly Ticket[];
  readonly landed: number;
}

/** How many to a pile: ten, unless there are more piles of ten than there is floor. */
function toAPile({ count, room }: Pouring): number {
  const piles = Math.max(1, Math.floor((room + BETWEEN_PILES) / (TICKET.width + BETWEEN_PILES)));
  return Math.max(A_PILE, Math.ceil(count / piles));
}

const eachMs = (count: number): number => Math.min(EACH_MS, LONGEST_MS / count);

/** How long one is in the air: the strip runs at the pace it is printed at, so it never comes apart. */
const fallMs = (pour: Pouring): number => ((pour.floorY - pour.mouth.y) / TICKET.hangs) * eachMs(pour.count);

/** When the last of them is down and the piles have stopped bouncing. */
export const pouredMs = (pour: Pouring): number => BEGINS_MS + pour.count * eachMs(pour.count) + fallMs(pour) + BOUNCE_MS;

/** Every ticket out so far, `ms` after the card came up. */
export function ticketsAt(pour: Pouring, ms: number): TicketsNow {
  const { count, mouth, floorY } = pour;
  const aPile = toAPile(pour);
  const piles = Math.ceil(count / aPile);
  const pitch = TICKET.width + BETWEEN_PILES;
  const down: Ticket[] = [];
  const coming: Ticket[] = [];
  const speed = TICKET.hangs / eachMs(count);
  for (let index = 0; index < count; index += 1) {
    const since = ms - BEGINS_MS - index * eachMs(count);
    if (since < 0) break;
    const pile = Math.floor(index / aPile);
    const nth = index % aPile;
    const pileX = mouth.x + (pile - (piles - 1) / 2) * pitch;
    // Laid a hair to one side and then the other, as a strip folds.
    const restsAt = { x: pileX + (nth % 2 ? 1 : -1) * (nth % 3 === 0 ? 1 : 0), y: floorY - (nth + 1) * TICKET.lies };
    const lands = (restsAt.y - mouth.y) / speed;
    if (since >= lands + FOLDS_MS) {
      // The pile gives as its last one lands on it.
      const last = Math.min(count, (pile + 1) * aPile) - 1;
      const fullFor = ms - BEGINS_MS - last * eachMs(count) - (floorY - ((last % aPile) + 1) * TICKET.lies - mouth.y) / speed - FOLDS_MS;
      const bounce = fullFor > 0 && fullFor < BOUNCE_MS ? Math.sin((fullFor / BOUNCE_MS) * Math.PI) * 4 * ((nth + 1) / aPile) : 0;
      down.push({ x: Math.round(restsAt.x), y: Math.round(restsAt.y - bounce), height: TICKET.lies, lies: true });
      continue;
    }
    const share = Math.min(1, since / lands);
    const folds = Math.max(0, since - lands) / FOLDS_MS;
    const height = Math.round(TICKET.hangs + (TICKET.lies - TICKET.hangs) * folds);
    coming.push({
      x: Math.round(mouth.x + (pileX - mouth.x) * share * share * (3 - 2 * share) + Math.sin(ms / 70 - share * 3) * 2 * share * (1 - folds)),
      y: Math.round(mouth.y - TICKET.hangs + Math.min(since, lands) * speed + (folds > 0 ? TICKET.hangs - height + folds * TICKET.lies : 0)),
      height,
      lies: false,
    });
  }
  return { tickets: [...down, ...coming], landed: down.length };
}

/** A tick of the strip running for every one of these it lets out, and a slap for each pile done, between two moments. */
export function heardBetween(pour: Pouring, was: number, now: number): 'ticketsRun' | 'paperSlap' | null {
  const aPile = toAPile(pour);
  const before = ticketsAt(pour, was).landed;
  const after = ticketsAt(pour, now).landed;
  if (Math.floor(after / aPile) > Math.floor(before / aPile) || (after === pour.count && before < after)) {
    return 'paperSlap';
  }
  const ticks = (ms: number): number => Math.floor(Math.min(pour.count * eachMs(pour.count), Math.max(0, ms - BEGINS_MS)) / 105);
  return ticks(now) > ticks(was) ? 'ticketsRun' : null;
}
