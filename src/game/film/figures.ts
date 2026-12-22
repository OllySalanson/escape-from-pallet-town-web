import { bar, ink, lay, layTurned, type Picture } from './pixels';

/** People and Pokemon off the overworld's own sheets, stood by their feet. */

export type Facing = 'down' | 'right' | 'up' | 'left';

/** A person's sheet: standing, a step, standing, the other step, and a row for each way they face. */
const PERSON = { width: 16, height: 32, feet: 28, rows: { down: 0, right: 1, up: 2, left: 3 } } as const;
/** A follower's: two steps, and rows of its own. */
const FOLLOWER = { width: 32, height: 32, feet: 30, rows: { down: 0, up: 1, left: 2, right: 3 } } as const;

const SHADOW = ink('#140c22');

/** Which picture of a walk a figure is on, `ms` into it. */
export const stepping = (ms: number, stepMs = 110): number => Math.floor(ms / stepMs) % 4;

export interface Stood {
  readonly facing?: Facing;
  /** 0 is standing still. */
  readonly step?: number;
  /** Off the ground by this much, with its shadow left where it was. */
  readonly up?: number;
  /** A shadow under its feet: none for somebody stood on something thin. */
  readonly shadow?: boolean;
  /** Head over heels. */
  readonly turn?: number;
  /** Seen from further off. */
  readonly scale?: number;
}

function stand(to: Picture, sheet: Picture, kind: typeof PERSON | typeof FOLLOWER, x: number, y: number, { facing = 'down', step = 0, up = 0, shadow = true, turn = 0, scale = 1 }: Stood): void {
  const cut = { x: step * kind.width, y: kind.rows[facing] * kind.height, width: kind.width, height: kind.height };
  if (shadow && scale === 1) {
    const small = up > 12 ? 1 : 0;
    bar(to, x - 5 + small, y - 1, 10 - small * 2, 1, SHADOW);
    bar(to, x - 4 + small, y, 8 - small * 2, 1, SHADOW);
  }
  if (turn === 0 && scale === 1) {
    lay(to, sheet, x - kind.width / 2, y - kind.feet - up, { cut });
  } else {
    // Turned round its middle, and not its hat.
    layTurned(to, sheet, x, y - (kind.feet - kind.height / 2 + up) * scale, scale, turn, { cut });
  }
}

export const standPerson = (to: Picture, sheet: Picture, x: number, y: number, stood: Stood = {}): void => stand(to, sheet, PERSON, x, y, stood);
export const standFollower = (to: Picture, sheet: Picture, x: number, y: number, stood: Stood = {}): void => stand(to, sheet, FOLLOWER, x, y, { ...stood, step: (stood.step ?? 0) % 2 });

/** The mark a person shows who has just seen something, its foot on `x`, `y`. */
export function exclaim(to: Picture, x: number, y: number): void {
  const left = Math.round(x) - 5;
  const top = Math.round(y) - 13;
  const line = ink('#171717');
  const paper = ink('#ffffff');
  bar(to, left + 1, top, 9, 11, line);
  bar(to, left, top + 1, 11, 9, line);
  bar(to, left + 4, top + 11, 3, 1, line);
  bar(to, left + 5, top + 12, 1, 1, line);
  bar(to, left + 1, top + 1, 9, 9, paper);
  bar(to, left + 4, top + 2, 2, 5, line);
  bar(to, left + 4, top + 8, 2, 1, line);
}
