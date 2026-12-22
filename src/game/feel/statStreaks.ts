/**
 * A stat goes up or down, and you see which: bands of light climb the Pokemon
 * for one raised, and slide down it for one lowered, as FireRed's do. "PIDGEY's
 * ATTACK fell!" was a chime and a line, with nothing on the PIDGEY.
 *
 * The bands are on the Pokemon's own shape and nowhere else, warm going up and
 * cold coming down, so the way they go and the colour both say it. Each is a pale
 * one with a dark edge, because one flat colour is lost on a Pokemon that is that
 * colour already: warm bands on a CHARMANDER could not be seen at all. A stat moved
 * two at once has more of them. Nothing waits for it, and with less motion asked
 * for there is none. Pure. `STAT_STREAKS` false is the line alone.
 */
export const STAT_STREAKS: boolean = true;

export const STREAKS_MS = 520;
export const RAISED_INKS = { edge: 0xe04818, core: 0xfff4a8 } as const;
export const LOWERED_INKS = { edge: 0x2848c0, core: 0xa8d8ff } as const;

/** How tall a band is in the picture's own rows, its edge above and below, and from one to the next. */
const BAND = 10;
const EDGE = 2;
const APART = 21;

export interface Band {
  /** From the top row of the picture, in its own rows. */
  readonly top: number;
  readonly rows: number;
  readonly part: 'edge' | 'core';
}

/** The bands `ms` after the line on a picture `rows` tall, none of them off it, each edge before the core that goes over it. */
export function streaksAt(ms: number, stages: number, rows: number): readonly Band[] {
  if (ms < 0 || ms >= STREAKS_MS || stages === 0) {
    return [];
  }
  const count = Math.abs(stages) > 1 ? 4 : 3;
  // From one end to the other, all of them, by the time it is over.
  const way = rows + BAND + (count - 1) * APART;
  const gone = (ms / STREAKS_MS) * way;
  const bands: Band[] = [];
  for (let index = 0; index < count; index += 1) {
    const along = Math.round(gone - index * APART);
    const top = stages > 0 ? rows - along : along - BAND;
    for (const [part, inset] of [['edge', 0], ['core', EDGE]] as const) {
      const from = Math.max(0, top + inset);
      const to = Math.min(rows, top + BAND - inset);
      if (to > from) {
        bands.push({ top: from, rows: to - from, part });
      }
    }
  }
  return bands;
}

/** How strong they are: in at once, and going as they go. */
export const streakStrength = (ms: number): number => (ms < STREAKS_MS * 0.7 ? 0.85 : 0.55);
