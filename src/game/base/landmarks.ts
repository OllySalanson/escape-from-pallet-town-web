import type { GridPosition } from '../movement/gridMovement';
import type { BaseProp } from './fixtures';

/**
 * The harbour's own landmarks: what makes it a harbour rather than a yard with
 * water at the bottom of it, and what a player names when they describe it.
 *
 * A fixture (`fixtures.ts`) is something the player built and stands only once
 * its rung is paid for; a landmark is always here. Each is planted, captioned
 * by name as a door is, and read by facing it exactly as a fixture is - so an
 * `at` is a solid tile with walkable ground beside it (`baseMap.test.ts`).
 *
 * They are FireRed's own: the Seagallop ferry from the Sevii Islands, tied up
 * at the jetty a raid comes home to, because that is the boat a raid goes out
 * and comes back on; the S.S. Anne at the end of Vermilion's long pier, which
 * is the biggest thing in Kanto that floats and the reason a harbour is worth
 * walking down to; and a row of brick warehouses on the quay front, which is
 * what a working waterfront is made of.
 */
export interface HarbourLandmark {
  readonly id: string;
  /** What the caption over it says. */
  readonly name: string;
  /** The line under it, and what facing it says. */
  readonly note: string;
  /** What is planted, in drawing order. */
  readonly props: readonly BaseProp[];
  /** The tile of it the player faces to read it. */
  readonly at: GridPosition;
  /** The tiles its caption speaks from (`captionReveal.ts`); `at` when absent. */
  readonly near?: readonly GridPosition[];
  /**
   * Every tile of it that answers when faced, `at` among them; `at` alone when
   * absent. A board three tiles wide answers from under either post as well as
   * the middle (playtest 51, finding 8).
   */
  readonly faced?: readonly GridPosition[];
  /**
   * A boat rides the swell (`floatingBoats.ts`): how long one rise and fall
   * takes under it, and whether it is the one a raid comes home on.
   */
  readonly floats?: { readonly swellMs: number; readonly bringsRaidsHome?: true };
}

const LANDMARKS: readonly HarbourLandmark[] = [
  {
    id: 'seagallop',
    name: 'THE SEAGALLOP',
    note: 'The islands ferry',
    // Tied up against the west side of the jetty, with her stern to the quay.
    props: [{ name: 'raidFerry', x: 7, y: 44 }],
    at: { x: 10, y: 45 },
    // Named from the jetty she is tied to, which is where a raid lands.
    near: [44, 45].flatMap((y) => [11, 12, 13, 14].map((x) => ({ x, y }))),
    floats: { swellMs: 1_900, bringsRaidsHome: true },
  },
  {
    id: 'ss-anne',
    name: 'S.S. ANNE',
    note: 'In from Vermilion, and staying',
    // At the end of the long pier, her bow against the walkway.
    props: [{ name: 'ssAnne', x: 30, y: 48 }],
    at: { x: 30, y: 50 },
    // Named the length of the walkway she lies along.
    near: [48, 49, 50, 51].flatMap((y) => [27, 28, 29].map((x) => ({ x, y }))),
    // A big ship rides a long, slow swell.
    floats: { swellMs: 3_700 },
  },
  {
    id: 'warehouses',
    name: 'THE WAREHOUSES',
    note: 'What the boats bring in waits here',
    // On the quay front's building line, their roofs backing onto KEEPERS'
    // ROW and their west gable closing HARBOUR SQUARE: the quay along their
    // front is three tiles deep, the row against the wall the fish stall's
    // and the two along the water the way to THE COVE. They stood two rows
    // nearer the water, with a lawn nobody walked behind them.
    props: [{ name: 'warehouses', x: 36, y: 38 }],
    // Read at their west door: the stall and its gear stand along the rest.
    at: { x: 37, y: 41 },
    // Named along their front, which is where the quay is walked, from their
    // west gable to their east door - and no further, or they spoke on the
    // boutique's step, over the boutique's own name, in the biggest words on
    // the screen (playtest, 14 Nov 2026). Five steps from here still reaches
    // the drying net at their east end.
    near: Array.from({ length: 7 }, (_, index) => ({ x: 36 + index, y: 43 })),
  },
  // THE POINT, at THE PROMENADE's east end: THE FIELD-MOVE COURSE's gate, COURSE painted
  // over it with the four field moves it asks for, and the chalk board its
  // times are kept on (`minigames/fieldCourse.ts`). Facing either runs or
  // reads the course rather than saying the note (`BaseScene`).
  {
    id: 'field-course',
    name: 'FIELD-MOVE COURSE',
    note: 'CUT, SMASH, PUSH and SURF it',
    props: [{ name: 'courseGate', x: 117, y: 29 }],
    at: { x: 118, y: 31 },
    near: [116, 117, 118, 119].map((x) => ({ x, y: 32 })),
  },
  {
    id: 'time-board',
    name: 'TIME BOARD',
    note: "The course's best times",
    // Flush with the gate's top, so no lawn is left shut in behind it.
    props: [{ name: 'timeBoard', x: 116, y: 29 }],
    at: { x: 116, y: 30 },
    near: [
      { x: 115, y: 31 },
      { x: 116, y: 31 },
    ],
  },
];


/**
 * THE PROMENADE's three outdoor games, each a landmark whose board says what
 * it is (`scripts/draw-promenade.mjs`): facing it plays it rather than saying
 * the note (`BaseScene`, `OUTDOOR_GAME_SPOTS`).
 */
export const OUTDOOR_GAME_LANDMARKS: readonly HarbourLandmark[] = [
  {
    // Over the race's start and finish line, where THE GREEN meets the stone.
    id: 'derby',
    name: 'PROMENADE DERBY',
    note: 'Six run the front: pier, bay or sky',
    props: [{ name: 'derbyBoard', x: 61, y: 33 }],
    at: { x: 62, y: 35 },
    near: [61, 62, 63].map((x) => ({ x, y: 36 })),
    faced: [61, 62, 63].map((x) => ({ x, y: 35 })),
  },
  {
    // On the sand in front of the blue and green huts, beside the first steps
    // down from the boardwalk rather than at their foot.
    id: 'dig',
    name: 'THE DIG',
    note: 'Ten digs: berries and an ornament go home',
    props: [{ name: 'digSign', x: 70, y: 43 }],
    at: { x: 70, y: 43 },
    near: [{ x: 69, y: 43 }, { x: 69, y: 44 }, { x: 70, y: 45 }, { x: 71, y: 45 }],
    faced: [70, 71].flatMap((x) => [{ x, y: 43 }, { x, y: 44 }]),
  },
  {
    // At the pier head on the pier's own line, so the view down it from THE
    // GAME CORNER's door ends on it - and where the deep water is.
    id: 'fishing-derby',
    name: 'FISHING DERBY',
    note: 'Two minutes off the deep end',
    props: [{ name: 'fishingBoard', x: 84, y: 53 }],
    at: { x: 85, y: 54 },
    near: [86, 87].flatMap((x) => [{ x, y: 53 }, { x, y: 54 }]),
    faced: [84, 85].flatMap((x) => [{ x, y: 53 }, { x, y: 54 }]),
  },
];

/** Which outdoor game a faced tile plays: its landmark's tiles, from in front. */
export type OutdoorGameId = 'derby' | 'dig' | 'fishing-derby';

/** The gate's front tiles: facing any of them from below runs the course. */
export const COURSE_GATE_FRONT: readonly GridPosition[] = [117, 118, 119].map((x) => ({ x, y: 31 }));

/** Whether facing `tile` is facing the landmark: any tile of it that answers. */
export function landmarkFaced(landmark: HarbourLandmark, tile: GridPosition): boolean {
  return (landmark.faced ?? [landmark.at]).some((each) => each.x === tile.x && each.y === tile.y);
}

/** Every landmark the harbour stands, the outdoor games' among them. */
export const HARBOUR_LANDMARKS: readonly HarbourLandmark[] = [...LANDMARKS, ...OUTDOOR_GAME_LANDMARKS];

/**
 * The yard's hint line facing `tile`: `[SPACE] THE DIG` at a landmark, and the
 * course at its gate, since SPACE answers at both. THE DIG's sign was walked
 * round by AI playtesters pressing SPACE everywhere but at it, because the
 * line under them said only [ARROWS] WALK (22 Nov 2026).
 */
export function landmarkHint(tile: GridPosition): string | undefined {
  if (COURSE_GATE_FRONT.some((each) => each.x === tile.x && each.y === tile.y)) {
    return '[SPACE] FIELD-MOVE COURSE';
  }
  const landmark = HARBOUR_LANDMARKS.find((each) => landmarkFaced(each, tile));
  return landmark ? `[SPACE] ${landmark.name}` : undefined;
}
