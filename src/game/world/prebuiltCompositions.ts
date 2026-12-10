/**
 * Greystone Vale composed in a worker while the title is up (`valeWorker.ts`),
 * so NEW GAME and CONTINUE do not compose it on the page. Composing the vale
 * whole was 2.4 s of one frame on a phone at a quarter of a laptop's speed,
 * at NEW GAME and again at CONTINUE (the phone hunt, 9 Dec 2026).
 *
 * The page starts the worker as it boots (`startPrebuilding`), for the doors
 * a new game has and the doors the save has opened. Each grid arrives packed
 * (`composedTransfer.ts`) and is unpacked a few milliseconds at a time, and
 * `composeMapFile` takes one when it is asked for doors it serves
 * (`takePrebuiltComposition`). Once the title has read the save it asks the
 * same worker to deal the save's standing board (`prebuildStandingBoard`),
 * which the harbour deals as it opens - 1.5 s more of that frame on such a
 * phone - and the board takes it when its key is the page's
 * (`takePrebuiltBoard`). The title waits for what its choice needs before it
 * starts the game (`whenPrebuiltSettle`), while the portal's cloud drifts on.
 *
 * Nothing here is needed for the game to work: where there are no workers -
 * the tests - or the worker fails, or the doors asked for are not the ones
 * it composed, the page composes the map as it always has; and a board dealt
 * for another key is never taken, so the page deals its own.
 *
 * This module is in the game's first script part, so it imports nothing that
 * composes a map.
 */
import type { RaidContract } from '../objectives/contracts';
import type { StandingBoardProgress } from '../objectives/standingBoard';
import { CompositionUnpacker, type PackedComposition } from './composedTransfer';
import type { CompositionSeed } from './mapAreas';

/** The map composed ahead: the one map a save is offered (`mapRoster.ts`). */
export const PREBUILT_MAP_ID = 'greystone-vale';

/**
 * How long the page waits for the worker at most. A phone at a quarter of a
 * laptop's speed composes the vale and deals a board in about seven seconds; a
 * worker that has not answered in this long is not going to, and the page
 * composes and deals.
 */
const MOST_WAIT_MS = 30_000;

/**
 * How long the title waits once it has asked, whatever else: a wait that is
 * wrong for any reason ends here and the page composes, rather than the
 * screen staying dark.
 */
const MOST_TITLE_WAIT_MS = 15_000;

/** How long one slice of unpacking may run before the page draws again. */
const SLICE_MS = 6;

/** What the worker is asked: to compose a map's grids, as the page boots, then to deal a save's board, once the title has read it. */
export type PrebuildRequest =
  | {
      readonly mapId: string;
      /** Each set of doors to compose for, in the order they are wanted; the worker composes once for sets that compose alike. */
      readonly openedLists: readonly (readonly string[])[];
    }
  | { readonly board: StandingBoardProgress };

/** A standing board dealt in the worker, under the key the page remembers a board by (`standingBoard.ts`). */
export interface DealtBoard {
  readonly key: string;
  readonly offers: readonly RaidContract[];
}

/** What the worker answers: each grid, that every grid is sent, and the board when asked - null when there is none to deal. */
export type PrebuildAnswer =
  | { readonly packed: PackedComposition }
  | { readonly composed: true }
  | { readonly board: DealtBoard | null };

const arriving: CompositionUnpacker[] = [];
const waiting: { readonly forBoard: boolean; readonly then: () => void }[] = [];
let gridsComing = false;
/** Undefined until the title has said whether it wants a board dealt; then whether one is still coming. */
let boardComing: boolean | undefined;
let dealtBoard: DealtBoard | undefined;
let slicing = false;
let worker: Worker | null = null;
let giveUp: ReturnType<typeof setTimeout> | undefined;

/**
 * Starts composing the vale in a worker for a new game's doors and the save's.
 * Does nothing where there are no workers, or a second time.
 */
export function startPrebuilding(savedText: string | null, makeWorker: () => Worker): void {
  if (gridsComing || worker !== null || typeof Worker === 'undefined') {
    return;
  }
  const saved = savedOpenedDoors(savedText);
  const request: PrebuildRequest = {
    mapId: PREBUILT_MAP_ID,
    openedLists: saved.length > 0 ? [[], saved] : [[]],
  };
  try {
    worker = makeWorker();
  } catch {
    worker = null;
    return;
  }
  gridsComing = true;
  boardComing = undefined;
  giveUp = setTimeout(() => settleWorker(), MOST_WAIT_MS);
  worker.onmessage = (event: MessageEvent<PrebuildAnswer>) => {
    const answer = event.data;
    if ('packed' in answer) {
      offerPrebuiltComposition(answer.packed);
      return;
    }
    if ('composed' in answer) {
      gridsComing = false;
    } else {
      boardComing = false;
      dealtBoard = answer.board ?? undefined;
    }
    settleWorkerIfDone();
  };
  worker.onerror = () => settleWorker();
  worker.onmessageerror = () => settleWorker();
  worker.postMessage(request);
}

/**
 * Asks the worker to deal the standing board for this save's progress
 * (`standingBoardProgressOf`), after its grids: the title asks once it has read
 * the save, and says none is wanted - a save in a raid, or with no board yet -
 * with undefined, which lets the worker go once its grids are sent. Only the
 * first ask counts, and only while the worker is there.
 */
export function prebuildStandingBoard(progress: StandingBoardProgress | undefined): void {
  if (worker === null || boardComing !== undefined) {
    return;
  }
  boardComing = progress !== undefined;
  if (progress !== undefined) {
    const request: PrebuildRequest = { board: progress };
    worker.postMessage(request);
  }
  settleWorkerIfDone();
}

/** A board handed over to be taken: the worker's answer, or a test's. */
export function offerPrebuiltBoard(board: DealtBoard): void {
  dealtBoard = board;
}

/**
 * The board dealt ahead, if it was dealt under `key`, and never handed out
 * twice: the page's own deal remembers it from there. Undefined when none was,
 * or one was for another key.
 */
export function takePrebuiltBoard(key: string): readonly RaidContract[] | undefined {
  if (dealtBoard?.key !== key) {
    return undefined;
  }
  const { offers } = dealtBoard;
  dealtBoard = undefined;
  return offers;
}

/**
 * The doors a save has opened, as `openedDoors` lists them: every boss beaten
 * and every other gate opened. Read off the stored text here, without the save
 * code, because the boot reads it before that code has come; a save this
 * cannot read is one with no doors open, which only means the vale is composed
 * for the wrong doors and the page composes it again.
 */
export function savedOpenedDoors(savedText: string | null): string[] {
  try {
    const progress = (JSON.parse(savedText ?? 'null') as { raidProgress?: Record<string, unknown> } | null)?.raidProgress;
    const strings = (value: unknown): string[] =>
      Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
    return [...strings(progress?.defeatedBosses), ...strings(progress?.openedGates)];
  } catch {
    return [];
  }
}

/** A grid handed over to be unpacked and taken: the worker's answer, or a test's. */
export function offerPrebuiltComposition(packed: PackedComposition): void {
  arriving.push(new CompositionUnpacker(packed));
  sliceSoon();
}

/**
 * A grid composed ahead for `mapId` with doors `fits` accepts, unpacked now
 * if it had not finished, and never handed out twice. Undefined when none was.
 */
export function takePrebuiltComposition(
  mapId: string,
  fits: (opened: readonly string[]) => boolean,
): { readonly opened: readonly string[]; readonly seed: CompositionSeed } | undefined {
  const index = arriving.findIndex((unpacker) => unpacker.mapId === mapId && fits(unpacker.opened));
  if (index < 0) {
    return undefined;
  }
  const [unpacker] = arriving.splice(index, 1);
  const seed = unpacker.finish();
  settleIfDone();
  return { opened: unpacker.opened, seed };
}

/**
 * Runs `then` once every grid the worker is composing has arrived and been
 * unpacked - and, `forBoard`, the board it was asked to deal has come - or the
 * worker has failed or given up, and at most `MOST_TITLE_WAIT_MS` after it
 * asked: at once if nothing is still coming. A grid that is here and unpacked
 * but not yet taken is not still coming - it is what the title was waiting
 * for. NEW GAME has no use for the save's board and does not wait for it.
 */
export function whenPrebuiltSettle(then: () => void, forBoard = false): void {
  if (!isPrebuildPending(forBoard)) {
    then();
    return;
  }
  let ran = false;
  const once = (): void => {
    if (!ran) {
      ran = true;
      clearTimeout(cap);
      then();
    }
  };
  const entry = { forBoard, then: once };
  const cap = setTimeout(() => {
    const index = waiting.indexOf(entry);
    if (index >= 0) {
      waiting.splice(index, 1);
    }
    once();
  }, MOST_TITLE_WAIT_MS);
  waiting.push(entry);
}

/**
 * Puts away every grid composed for doors `keep` refuses: a new game started
 * on a device with a save has no use for the save's doors, and a grid of the
 * vale is tens of megabytes.
 */
export function forgetPrebuiltExcept(keep: (opened: readonly string[]) => boolean): void {
  for (let index = arriving.length - 1; index >= 0; index -= 1) {
    if (!keep(arriving[index].opened)) {
      arriving.splice(index, 1);
    }
  }
  settleIfDone();
}

/** Whether a grid is still coming or still being unpacked, or, `forBoard`, the board asked for is still being dealt. */
export function isPrebuildPending(forBoard = false): boolean {
  return gridsComing || arriving.some((unpacker) => !unpacker.unpacked) || (forBoard && boardComing === true);
}

/** Every grid and board made ahead put away, and the worker with it: for tests. */
export function forgetPrebuiltCompositions(): void {
  settleWorker();
  arriving.length = 0;
  dealtBoard = undefined;
  boardComing = undefined;
  settleIfDone();
}

/** Lets the worker go once its grids are sent and the title has had its board, or said it wants none. */
function settleWorkerIfDone(): void {
  if (!gridsComing && boardComing === false) {
    settleWorker();
  }
  settleIfDone();
}

function settleWorker(): void {
  clearTimeout(giveUp);
  worker?.terminate();
  worker = null;
  gridsComing = false;
  if (boardComing === true) {
    boardComing = false;
  }
  settleIfDone();
}

function settleIfDone(): void {
  for (const entry of [...waiting]) {
    if (!isPrebuildPending(entry.forBoard)) {
      waiting.splice(waiting.indexOf(entry), 1);
      entry.then();
    }
  }
}

/** Unpacks a slice at a time between frames, until every grid that has arrived is whole. */
function sliceSoon(): void {
  if (slicing) {
    return;
  }
  slicing = true;
  setTimeout(() => {
    slicing = false;
    const until = performance.now() + SLICE_MS;
    const next = arriving.find((unpacker) => !unpacker.unpacked);
    if (next === undefined) {
      settleIfDone();
      return;
    }
    next.step(() => performance.now() >= until);
    if (arriving.some((unpacker) => !unpacker.unpacked)) {
      sliceSoon();
    } else {
      settleIfDone();
    }
  }, 0);
}
