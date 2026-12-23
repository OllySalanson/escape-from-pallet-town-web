/**
 * A screen that is worked with a finger on the things themselves takes the
 * whole phone: the pad under it is put away while it is up, and its room is
 * the screen's (BAG, Olly's round 6 board, 22 Dec 2026). The game behind it
 * does not move, so nothing jumps when the pad comes back.
 *
 * One a newcomer is brought to and has never pressed anything on - BROCK'S
 * WORKSHOP - keeps OK and BACK where they always are and is laid out round them:
 * with the whole pad gone, its X was the only way out anybody could see (the
 * ten-minute judge, 22 Dec 2026).
 *
 * Asked by the two that share the glass out: `stageScaler.ts`, which gives the
 * menus `TouchLayout.glass`, and `ui/touchPad.ts`, which hides its keys.
 */

/** The corner of the glass OK and BACK stand in, from its right and its foot, in CSS pixels. */
export interface KeysCorner {
  readonly width: number;
  readonly height: number;
}

interface Holder {
  readonly keepsKeys: boolean;
}

let holders: readonly Holder[] = [];
let corner: KeysCorner | null = null;
const listeners = new Set<() => void>();

export function wholePhoneTaken(): boolean {
  return holders.length > 0;
}

/** Whether the screen that has the phone keeps OK and BACK on it: the last to take it says. */
export function okAndBackKept(): boolean {
  return holders.at(-1)?.keepsKeys === true;
}

/** Where they are while they are kept, for the screen to be laid out round: null with none on the glass. */
export function keysCorner(): KeysCorner | null {
  return okAndBackKept() ? corner : null;
}

/** Said by whoever lays the glass out (`stageScaler.ts`). */
export function keysStandIn(where: KeysCorner | null): void {
  corner = where;
}

/** Takes the phone, all of it but OK and BACK if it `keepsKeys`; what it returns gives it back, once. */
export function takeWholePhone({ keepsKeys = false }: { readonly keepsKeys?: boolean } = {}): () => void {
  const holder: Holder = { keepsKeys };
  change([...holders, holder]);
  return () => {
    if (holders.includes(holder)) {
      change(holders.filter((each) => each !== holder));
    }
  };
}

/** Told whenever the phone is taken or given back, which is when it is laid out again. */
export function onWholePhoneChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

function change(to: readonly Holder[]): void {
  const [taken, kept] = [wholePhoneTaken(), okAndBackKept()];
  holders = to;
  if (wholePhoneTaken() !== taken || okAndBackKept() !== kept) {
    for (const listener of [...listeners]) {
      listener();
    }
  }
}
