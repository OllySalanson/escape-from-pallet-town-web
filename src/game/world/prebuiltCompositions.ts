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
 * (`takePrebuiltBoard`). With no save to continue, it asks the worker instead
 * to paint the pit's floor as a new game first sees it (`prebuildPitFloor`):
 * the hall paints it as it opens, with the portal's cloud over it and the
 * vale's ground under it - a second more of NEW GAME's frame on such a phone -
 * and each is taken when its key is the page's (`takePrebuiltPitFloor`,
 * `takePrebuiltPitHeld`, `takePrebuiltGround`). The title waits for what its
 * choice needs before it starts the game (`whenPrebuiltSettle`), while the
 * portal's cloud drifts on.
 *
 * Nothing here is needed for the game to work: where there are no workers -
 * the tests - or the worker fails, or the doors asked for are not the ones
 * it composed, the page composes the map as it always has; and a board dealt
 * or a floor painted for another key is never taken, so the page makes its own.
 *
 * This module is in the game's first script part, so it imports nothing that
 * composes a map.
 */
import type { WindowLight } from '../base/homeClock';
import type { PitHeldField } from '../base/pitHeldCloud';
import type { RaidContract } from '../objectives/contracts';
import type { StandingBoardProgress } from '../objectives/standingBoard';
import type { RaidProgress } from '../save/SaveManager';
import { CompositionUnpacker, type PackedComposition } from './composedTransfer';
import type { CompositionSeed } from './mapAreas';
import type { Minimap, PaintedPicture } from './minimap';

/** The map composed ahead: the one map a save is offered (`mapRoster.ts`). */
export const PREBUILT_MAP_ID = 'greystone-vale';

/**
 * How long the page waits for the worker at most. A phone at a quarter of a
 * laptop's speed composes the vale and deals a board, or paints a floor, in
 * about seven seconds; a worker that has not answered in this long is not
 * going to, and the page composes and deals.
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

/**
 * What the worker is asked: to compose a map's grids, as the page boots, then
 * to deal a save's board or paint a new game's pit floor, once the title has
 * read the save.
 */
export type PrebuildRequest =
  | {
      readonly mapId: string;
      /** Each set of doors to compose for, in the order they are wanted; the worker composes once for sets that compose alike. */
      readonly openedLists: readonly (readonly string[])[];
    }
  | { readonly board: StandingBoardProgress }
  | { readonly floor: NewGameFloor };

/** What a new game's pit floor is painted from that the worker cannot know: the hour's light, and the progress a new game starts on. */
export interface NewGameFloor {
  readonly light: WindowLight;
  readonly progress: RaidProgress;
}

/**
 * A new game's pit floor painted in the worker, with what the hall makes on
 * the way to painting it: each under the key the page asks for it by.
 */
export interface PaintedFloor {
  /** What it was painted from, as `arenaPit.ts` `pitFloorKey` says it. */
  readonly key: string;
  readonly floor: PaintedPicture;
  /** The portal's cloud over it (`pitHeldCloud.ts`), under its own key; null where none lies. */
  readonly held: PitHeldField | null;
  /** The vale's ground under it, every tile (`wallMap.ts` `wallGroundPicture`), under `groundKey`. */
  readonly groundKey: string;
  readonly ground: Minimap;
}

/** What the title waits for before it starts the game: the grids, and the board for CONTINUE or the floor for NEW GAME. */
export type PrebuildNeed = 'grids' | 'board' | 'floor';

/** A standing board dealt in the worker, under the key the page remembers a board by (`standingBoard.ts`). */
export interface DealtBoard {
  readonly key: string;
  readonly offers: readonly RaidContract[];
}

/**
 * What the worker answers: each grid, that every grid is sent, the board when
 * asked - null when there is none to deal - and the floor when asked, null
 * when it could not paint one.
 */
export type PrebuildAnswer =
  | { readonly packed: PackedComposition }
  | { readonly composed: true }
  | { readonly board: DealtBoard | null }
  | { readonly floor: PaintedFloor | null };

const arriving: CompositionUnpacker[] = [];
const waiting: { readonly need: PrebuildNeed; readonly then: () => void }[] = [];
let gridsComing = false;
/** Undefined until the title has said whether it wants a board dealt; then whether one is still coming. */
let boardComing: boolean | undefined;
let dealtBoard: DealtBoard | undefined;
/** Undefined until the title has said whether it wants a floor painted; then whether one is still coming. */
let floorComing: boolean | undefined;
let paintedFloor: { readonly key: string; readonly floor: PaintedPicture } | undefined;
let heldMade: PitHeldField | undefined;
let groundMade: { readonly key: string; readonly ground: Minimap } | undefined;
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
  floorComing = undefined;
  giveUp = setTimeout(() => settleWorker(), MOST_WAIT_MS);
  worker.onmessage = (event: MessageEvent<PrebuildAnswer>) => {
    const answer = event.data;
    if ('packed' in answer) {
      offerPrebuiltComposition(answer.packed);
      return;
    }
    if ('composed' in answer) {
      gridsComing = false;
    } else if ('board' in answer) {
      boardComing = false;
      dealtBoard = answer.board ?? undefined;
    } else {
      floorComing = false;
      if (answer.floor !== null) {
        offerPrebuiltFloor(answer.floor);
      }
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

/**
 * Asks the worker to paint the pit's floor as a new game first sees it, after
 * its grids: the title asks once it has read the save and found none to
 * continue, and says none is wanted - there is a save - with undefined. Only
 * the first ask counts, and only while the worker is there.
 */
export function prebuildPitFloor(ask: NewGameFloor | undefined): void {
  if (worker === null || floorComing !== undefined) {
    return;
  }
  floorComing = ask !== undefined;
  if (ask !== undefined) {
    const request: PrebuildRequest = { floor: ask };
    worker.postMessage(request);
  }
  settleWorkerIfDone();
}

/** A floor handed over to be taken, with its cloud and ground: the worker's answer, or a test's. */
export function offerPrebuiltFloor(painted: PaintedFloor): void {
  paintedFloor = { key: painted.key, floor: painted.floor };
  heldMade = painted.held ?? undefined;
  groundMade = { key: painted.groundKey, ground: painted.ground };
}

/** The pit's floor painted ahead, if it was painted from what `key` names, and never handed out twice. */
export function takePrebuiltPitFloor(key: string): PaintedPicture | undefined {
  if (paintedFloor?.key !== key) {
    return undefined;
  }
  const { floor } = paintedFloor;
  paintedFloor = undefined;
  return floor;
}

/** The portal's cloud over the floor made ahead, if it is the cloud `key` names (`PitHeld.key`), and never handed out twice. */
export function takePrebuiltPitHeld(key: string): PitHeldField | undefined {
  if (heldMade?.key !== key) {
    return undefined;
  }
  const held = heldMade;
  heldMade = undefined;
  return held;
}

/** The vale's ground made ahead, if it is the ground `key` names (`wallMap.ts` `groundKey`), and never handed out twice. */
export function takePrebuiltGround(key: string): Minimap | undefined {
  if (groundMade?.key !== key) {
    return undefined;
  }
  const { ground } = groundMade;
  groundMade = undefined;
  return ground;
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
 * unpacked - and the board it was asked to deal, for CONTINUE, or the floor it
 * was asked to paint, for NEW GAME, has come - or the worker has failed or
 * given up, and at most `MOST_TITLE_WAIT_MS` after it asked: at once if
 * nothing is still coming. A grid that is here and unpacked but not yet taken
 * is not still coming - it is what the title was waiting for.
 */
export function whenPrebuiltSettle(then: () => void, need: PrebuildNeed = 'grids'): void {
  if (!isPrebuildPending(need)) {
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
  const entry = { need, then: once };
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

/** Whether a grid is still coming or still being unpacked, or what `need` names besides is still being made. */
export function isPrebuildPending(need: PrebuildNeed = 'grids'): boolean {
  return (
    gridsComing ||
    arriving.some((unpacker) => !unpacker.unpacked) ||
    (need === 'board' && boardComing === true) ||
    (need === 'floor' && floorComing === true)
  );
}

/** Every grid, board and floor made ahead put away, and the worker with it: for tests. */
export function forgetPrebuiltCompositions(): void {
  settleWorker();
  arriving.length = 0;
  dealtBoard = undefined;
  boardComing = undefined;
  paintedFloor = undefined;
  heldMade = undefined;
  groundMade = undefined;
  floorComing = undefined;
  settleIfDone();
}

/** Lets the worker go once its grids are sent and the title has had its board and its floor, or said it wants none. */
function settleWorkerIfDone(): void {
  if (!gridsComing && boardComing === false && floorComing === false) {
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
  if (floorComing === true) {
    floorComing = false;
  }
  settleIfDone();
}

function settleIfDone(): void {
  for (const entry of [...waiting]) {
    if (!isPrebuildPending(entry.need)) {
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
