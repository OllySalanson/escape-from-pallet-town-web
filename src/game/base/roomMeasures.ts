/**
 * What every painted room measures by, and nothing else: SETTINGS stands in one
 * before the rest of the game has arrived (`docs/agents/ui-and-screens.md`), so
 * this knows of no bag, no chest and no hall. Phaser-free.
 */

/** So far along and down, and so big. */
export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** The least a finger can be asked to hit, in CSS pixels. */
export const FINGERTIP = 44;
/** A name and two lines of what it does, and a little air under them: more on a phone, where the button stands right under it. */
export const SAID = { beside: 41, over: 44 } as const;

/** Where somebody has their feet. */
export interface Feet {
  readonly x: number;
  readonly y: number;
}

/**
 * Who an arrow goes to from one of them: the nearest that way, somebody a
 * little further straight on before somebody nearer off to the side.
 */
export function nextOne(everybody: readonly Feet[], from: number, key: string): number | undefined {
  const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[key];
  if (!way) {
    return undefined;
  }
  const [wx, wy] = way;
  let best: { readonly at: number; readonly far: number } | undefined;
  everybody.forEach(({ x, y }, at) => {
    const [dx, dy] = [x - everybody[from].x, y - everybody[from].y];
    const along = dx * wx + dy * wy;
    const aside = Math.abs(dx * wy) + Math.abs(dy * wx);
    // Up and down is a row away; left and right is anybody that side, on whichever row.
    if (at === from || along <= (wy === 0 ? 0 : 10)) {
      return;
    }
    const far = along + aside * (wy === 0 ? 1.2 : 1.6);
    if (!best || far < best.far) {
      best = { at, far };
    }
  });
  return best?.at;
}
