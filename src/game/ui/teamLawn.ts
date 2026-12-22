/**
 * Who stands where on TEAM's lawn (`ui/teamView.ts`): a place each, and nobody
 * is ever moved up. Somebody who goes to the bench leaves their place empty and
 * comes home to it, so the lawn a player has just looked over is still the lawn
 * they looked over.
 */
import { ABLE_TO_FIGHT, pickerOrder, type PickerEntry } from './boxPicker';

/** Every place on the lawn, page after page: who is on it, or nobody. */
export type Lawn = readonly (string | null)[];

/**
 * Everybody at home as they are first stood: whoever can fight first, and the
 * strongest of them first. A few of them stand in the middle of the lawn; more
 * than it shows at once fill it from the back.
 */
export function standOnLawn(entries: readonly PickerEntry[], columns: number, places: number): Lawn {
  const ids = pickerOrder(entries, ABLE_TO_FIGHT).map(({ id }) => id);
  if (ids.length > places) {
    return ids;
  }
  const lawn: (string | null)[] = [];
  for (let from = 0; from < ids.length; from += columns) {
    const row = ids.slice(from, from + columns);
    const before = Math.floor((columns - row.length) / 2);
    lawn.push(...nobody(before), ...row, ...nobody(columns - before - row.length));
  }
  return [...lawn, ...nobody(Math.max(0, places - lawn.length))].slice(0, places);
}

const nobody = (count: number): null[] => Array.from({ length: count }, () => null);

/** The lawn with room for `places`: another row of empty ones in front, and everybody where they were. */
export function moreLawn(lawn: Lawn, places: number): Lawn {
  return [...lawn, ...nobody(Math.max(0, places - lawn.length))];
}

/** Somebody off to the bench: their place is empty behind them. */
export function leavesLawn(lawn: Lawn, id: string): Lawn {
  return lawn.map((one) => (one === id ? null : one));
}

/**
 * Somebody home from the bench: to the place they went from, `was`, or else the
 * first empty one of those in view, `from` to `to`. With every one of those
 * taken they stand in the last, and only whoever stood there goes further on.
 */
export function comesHome(lawn: Lawn, id: string, was: number | undefined, from: number, to: number): Lawn {
  const stood = [...moreLawn(lawn, to)];
  if (was !== undefined && stood[was] === null) {
    stood[was] = id;
    return stood;
  }
  const empty = stood.findIndex((one, at) => one === null && at >= from && at < to);
  const place = empty >= 0 ? empty : to - 1;
  const displaced = stood[place];
  stood[place] = id;
  if (displaced !== null) {
    const elsewhere = stood.indexOf(null);
    if (elsewhere >= 0) {
      stood[elsewhere] = displaced;
    } else {
      stood.push(displaced);
    }
  }
  return stood;
}

/** How many pages of `perPage` places anybody stands on, and always the first. */
export function lawnPages(lawn: Lawn, perPage: number): number {
  const last = lawn.reduce((furthest, one, at) => (one === null ? furthest : at), 0);
  return Math.floor(last / perPage) + 1;
}
