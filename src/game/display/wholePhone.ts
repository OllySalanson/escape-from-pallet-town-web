/**
 * A screen that is worked with a finger on the things themselves takes the
 * whole phone: the pad under it is put away while it is up, and its room is
 * the screen's (BAG, Olly's round 6 board, 22 Dec 2026). The game behind it
 * does not move, so nothing jumps when the pad comes back.
 *
 * Asked by the two that share the glass out: `stageScaler.ts`, which gives the
 * menus `TouchLayout.glass`, and `ui/touchPad.ts`, which hides its keys.
 */

let holders = 0;
const listeners = new Set<() => void>();

export function wholePhoneTaken(): boolean {
  return holders > 0;
}

/** Takes the phone; what it returns gives it back, once. */
export function takeWholePhone(): () => void {
  let held = true;
  change(1);
  return () => {
    if (held) {
      held = false;
      change(-1);
    }
  };
}

/** Told whenever the phone is taken or given back, which is when it is laid out again. */
export function onWholePhoneChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

function change(by: 1 | -1): void {
  const before = wholePhoneTaken();
  holders += by;
  if (wholePhoneTaken() !== before) {
    for (const listener of [...listeners]) {
      listener();
    }
  }
}
