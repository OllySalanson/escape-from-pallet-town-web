/**
 * A win you can see going in, and a level that lights up. Experience was a line
 * to read and so was the level it bought: "CHARMANDER grew to LV. 8!" over a
 * CHARMANDER that had not moved.
 *
 * The bar along the foot of the player's own plate is FireRed's: it fills as the
 * line says what was earned, and carries on where it left off in the next fight.
 * A level fills it to the end, and then light goes up through the Pokémon, it
 * crouches and springs, its plate's number ticks over, and the bar begins again
 * from nothing.
 *
 * Nothing waits for any of it: a press reads on, and the bar is drawn where it
 * got to. Pure: `BattleScene` draws it. `LEVEL_UP` false is the lines alone.
 */
export const LEVEL_UP = true;

/** One run of the bar, as shares of its width. */
export interface ExpFill {
  readonly from: number;
  readonly to: number;
}

/**
 * The runs one win makes: up from where it was, to the end for every level
 * gained, and up from nothing to where it stands. The first goes with the line
 * that says what was earned, and one more with each level's own line.
 */
export function expFills(before: number, after: number, levels: number): readonly ExpFill[] {
  if (levels === 0) {
    return [{ from: before, to: after }];
  }
  return [
    { from: before, to: 1 },
    ...Array.from({ length: levels }, (_level, index) => ({ from: 0, to: index === levels - 1 ? after : 1 })),
  ];
}

/** How long a run takes: the same pace however far, and never a crawl. */
export function fillMs({ from, to }: ExpFill): number {
  return Math.round(180 + 520 * Math.max(0, to - from));
}

/** FireRed's own blue, and the dark it fills. */
export const EXP_INK = { fill: 0x40c8f8, full: 0xe8fcff, track: 0x485860 } as const;

export const LEVEL_LIGHT_MS = 640;
/** How long the Pokémon stands white as it begins. */
export const LEVEL_FLASH_MS = 120;

export interface Streak {
  /** From the Pokémon's middle across, and from its feet up, in whole pixels. */
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  /** 0 to 1. */
  readonly strength: number;
}

const STREAKS = [
  { x: -36, late: 0.16, tall: 24 },
  { x: -28, late: 0.06, tall: 40 },
  { x: -20, late: 0.2, tall: 30 },
  { x: -12, late: 0, tall: 54 },
  { x: -3, late: 0.12, tall: 38 },
  { x: 5, late: 0.03, tall: 60 },
  { x: 13, late: 0.18, tall: 34 },
  { x: 21, late: 0.05, tall: 48 },
  { x: 29, late: 0.22, tall: 28 },
  { x: 37, late: 0.1, tall: 36 },
] as const;
const CLIMB_PX = 92;

/** The light going up through it, `sinceMs` after its level is said. */
export function levelLight(sinceMs: number): readonly Streak[] {
  return STREAKS.flatMap(({ x, late, tall }) => {
    const share = (sinceMs / LEVEL_LIGHT_MS - late) / (1 - late - 0.05);
    if (share < 0 || share >= 1) {
      return [];
    }
    const foot = Math.round(CLIMB_PX * share ** 1.3);
    const height = Math.round(tall * Math.min(1, share * 4) * (1 - share * 0.5));
    return height < 1 ? [] : [{ x, y: foot, width: share < 0.6 ? 4 : 2, height, strength: Math.min(1, (1 - share) * 2) }];
  });
}

/**
 * The spring it gives, in pixels down from its seat: a crouch, up out of it as
 * the light climbs, and a small one after. Down and never up: a Pokémon seen
 * from the back ends in a straight cut, and the message box is what hides it.
 */
export function levelSpring(sinceMs: number): number {
  if (sinceMs < 0 || sinceMs >= 460) {
    return 0;
  }
  return sinceMs < 280 ? Math.round(9 * Math.sin((Math.PI * sinceMs) / 280)) : Math.round(3 * Math.sin((Math.PI * (sinceMs - 280)) / 180));
}
