/**
 * PALLET BLOCKS playing itself on the telly before anybody sits down to it
 * (`base/consoleRoomArt.ts` draws it): a real game with real rules, worked out
 * once and played round and round, so its rows are really filled and really go.
 * Phaser-free, and the same every time.
 */

export type BlockKind = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';
export const DEMO_COLUMNS = 10;
export const DEMO_ROWS = 16;

/** One block of a piece: along, and down. */
type Cell = readonly [number, number];
type Well = readonly (readonly (BlockKind | null)[])[];

/** What is on the telly on one beat. */
export interface DemoMoment {
  readonly well: Well;
  /** The piece on its way down, if there is one. */
  readonly falling: { readonly kind: BlockKind; readonly cells: readonly Cell[] } | undefined;
  /** The rows that are full, alight and about to go. */
  readonly clearing: readonly number[];
  readonly next: BlockKind;
}

const SHAPES: Readonly<Record<BlockKind, readonly Cell[]>> = {
  I: [[0, 0], [1, 0], [2, 0], [3, 0]],
  O: [[0, 0], [1, 0], [0, 1], [1, 1]],
  T: [[0, 0], [1, 0], [2, 0], [1, 1]],
  S: [[1, 0], [2, 0], [0, 1], [1, 1]],
  Z: [[0, 0], [1, 0], [1, 1], [2, 1]],
  J: [[0, 0], [1, 0], [2, 0], [2, 1]],
  L: [[0, 0], [1, 0], [2, 0], [0, 1]],
};
const KINDS = Object.keys(SHAPES) as BlockKind[];
/** So many pieces, and then the well is swept from the top down and it starts again. */
const PIECES = 90;
/** Rows a piece comes down before it is let go, and the beats a full row is alight for. */
const STEERED = 6;
const ALIGHT = 4;

function turned(cells: readonly Cell[]): Cell[] {
  const round = cells.map(([x, y]): Cell => [-y, x]);
  const [left, top] = [Math.min(...round.map(([x]) => x)), Math.min(...round.map(([, y]) => y))];
  return round.map(([x, y]): Cell => [x - left, y - top]);
}
const TURNS = Object.fromEntries(
  KINDS.map((kind) => {
    const turns: Cell[][] = [[...SHAPES[kind]]];
    for (let turn = 1; turn < 4; turn += 1) {
      turns.push(turned(turns[turn - 1]));
    }
    return [kind, turns];
  }),
) as Record<BlockKind, Cell[][]>;

const wide = (cells: readonly Cell[]): number => Math.max(...cells.map(([x]) => x)) + 1;
const at = (cells: readonly Cell[], x: number, y: number): Cell[] => cells.map(([along, down]): Cell => [along + x, down + y]);
const fits = (well: Well, cells: readonly Cell[]): boolean => cells.every(([x, y]) => y < DEMO_ROWS && (y < 0 || well[y][x] === null));

function landed(well: Well, cells: readonly Cell[], x: number): number {
  let y = -2;
  while (fits(well, at(cells, x, y + 1))) {
    y += 1;
  }
  return y;
}

const withPiece = (well: Well, kind: BlockKind, cells: readonly Cell[]): Well =>
  well.map((row, y) => row.map((each, x) => (cells.some(([along, down]) => along === x && down === y) ? kind : each)));
const fullRows = (well: Well): number[] => well.flatMap((row, y) => (row.every((each) => each !== null) ? [y] : []));
const EMPTY_ROW: readonly null[] = Array.from({ length: DEMO_COLUMNS }, () => null);
const without = (well: Well, rows: readonly number[]): Well => [...rows.map(() => EMPTY_ROW), ...well.filter((_row, y) => !rows.includes(y))];

/** How good a well is to be left with: low, level, and nothing buried. */
function worth(well: Well, cleared: number): number {
  const tops = Array.from({ length: DEMO_COLUMNS }, (_, x) => {
    const top = well.findIndex((row) => row[x] !== null);
    return top < 0 ? 0 : DEMO_ROWS - top;
  });
  const buried = tops.reduce((sum, tall, x) => sum + tall - well.filter((row) => row[x] !== null).length, 0);
  const steps = tops.slice(1).reduce((sum, tall, x) => sum + Math.abs(tall - tops[x]), 0);
  return cleared * 0.76 - tops.reduce((sum, tall) => sum + tall, 0) * 0.51 - buried * 0.7 - steps * 0.18;
}

function bestPlace(well: Well, kind: BlockKind): { readonly cells: readonly Cell[]; readonly x: number; readonly y: number } {
  let best: { cells: readonly Cell[]; x: number; y: number; worth: number } | undefined;
  for (const cells of TURNS[kind]) {
    for (let x = 0; x <= DEMO_COLUMNS - wide(cells); x += 1) {
      const y = landed(well, cells, x);
      const after = withPiece(well, kind, at(cells, x, y));
      const full = fullRows(after);
      const how = worth(without(after, full), full.length) - (y < 0 ? 100 : 0);
      if (!best || how > best.worth) {
        best = { cells, x, y, worth: how };
      }
    }
  }
  return best!;
}

/** Every piece in turn, as the game deals them: one of each before any comes again. */
function dealt(count: number): BlockKind[] {
  let seed = 151;
  const pieces: BlockKind[] = [];
  while (pieces.length < count) {
    const bag = [...KINDS];
    while (bag.length > 0) {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      pieces.push(...bag.splice(Math.floor((seed / 2147483648) * bag.length), 1));
    }
  }
  return pieces;
}

function played(): DemoMoment[] {
  const moments: DemoMoment[] = [];
  const pieces = dealt(PIECES + 1);
  let well: Well = Array.from({ length: DEMO_ROWS }, () => EMPTY_ROW);
  for (let turn = 0; turn < PIECES; turn += 1) {
    const [kind, next] = [pieces[turn], pieces[turn + 1]];
    const { cells, x, y } = bestPlace(well, kind);
    const from = Math.floor((DEMO_COLUMNS - wide(cells)) / 2);
    // Down a row and along a column or two a beat, and let go once it is over its place.
    for (let step = 0; step < STEERED && step < y; step += 1) {
      const along = Math.round(from + (x - from) * Math.min(1, step / (STEERED - 2)));
      const here = at(cells, along, step);
      moments.push({ well, falling: { kind, cells: fits(well, here) ? here : at(cells, x, step) }, clearing: [], next });
    }
    const after = withPiece(well, kind, at(cells, x, y));
    const full = fullRows(after);
    moments.push(...Array.from({ length: full.length > 0 ? ALIGHT : 2 }, () => ({ well: after, falling: undefined, clearing: full, next })));
    well = without(after, full);
  }
  const swept = well;
  const next = pieces[0];
  moments.push(...swept.map((_row, down) => ({ well: swept.map((row, y) => (y <= down ? EMPTY_ROW : row)), falling: undefined, clearing: [], next })));
  return moments;
}

let game: readonly DemoMoment[] | undefined;
/** It is some way into its game as the telly comes on, with something in the well. */
const BEGUN = 150;

/** What is on the telly, so many beats after it came on. */
export function blocksDemo(beat: number): DemoMoment {
  game ??= played();
  return game[(BEGUN + beat) % game.length];
}
