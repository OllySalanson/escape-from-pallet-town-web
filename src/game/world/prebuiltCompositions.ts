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
 * (`takePrebuiltComposition`). The title waits for them before it starts the
 * game (`whenPrebuiltSettle`), while the portal's cloud drifts on.
 *
 * Nothing here is needed for the game to work: where there are no workers -
 * the tests - or the worker fails, or the doors asked for are not the ones
 * it composed, the page composes the map as it always has.
 *
 * This module is in the game's first script part, so it imports nothing that
 * composes a map.
 */
import { CompositionUnpacker, type PackedComposition } from './composedTransfer';
import type { CompositionSeed } from './mapAreas';

/** The map composed ahead: the one map a save is offered (`mapRoster.ts`). */
export const PREBUILT_MAP_ID = 'greystone-vale';

/**
 * How long the title waits for the worker at most. A phone at a quarter of a
 * laptop's speed composes the vale twice in about five seconds; a worker that
 * has not answered in this long is not going to, and the page composes.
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

/** What the worker is asked. */
export interface PrebuildRequest {
  readonly mapId: string;
  /** Each set of doors to compose for, in the order they are wanted; the worker composes once for sets that compose alike. */
  readonly openedLists: readonly (readonly string[])[];
}

/** What the worker answers: a grid, then that it has finished. */
export type PrebuildAnswer = { readonly packed: PackedComposition } | { readonly done: true };

const arriving: CompositionUnpacker[] = [];
const waiting: (() => void)[] = [];
let pending = false;
let slicing = false;
let worker: Worker | null = null;

/**
 * Starts composing the vale in a worker for a new game's doors and the save's.
 * Does nothing where there are no workers, or a second time.
 */
export function startPrebuilding(savedText: string | null, makeWorker: () => Worker): void {
  if (pending || worker !== null || typeof Worker === 'undefined') {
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
  pending = true;
  const giveUp = setTimeout(() => settleWorker(), MOST_WAIT_MS);
  worker.onmessage = (event: MessageEvent<PrebuildAnswer>) => {
    if ('packed' in event.data) {
      offerPrebuiltComposition(event.data.packed);
      return;
    }
    clearTimeout(giveUp);
    settleWorker();
  };
  const failed = (): void => {
    clearTimeout(giveUp);
    settleWorker();
  };
  worker.onerror = failed;
  worker.onmessageerror = failed;
  worker.postMessage(request);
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
 * unpacked, or the worker has failed or given up, and at most
 * `MOST_TITLE_WAIT_MS` after it asked: at once if nothing is still coming. A
 * grid that is here and unpacked but not yet taken is not still coming - it is
 * what the title was waiting for.
 */
export function whenPrebuiltSettle(then: () => void): void {
  if (!isPrebuildPending()) {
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
  const cap = setTimeout(() => {
    const index = waiting.indexOf(once);
    if (index >= 0) {
      waiting.splice(index, 1);
    }
    once();
  }, MOST_TITLE_WAIT_MS);
  waiting.push(once);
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

/** Whether a grid is still coming or still being unpacked. */
export function isPrebuildPending(): boolean {
  return pending || arriving.some((unpacker) => !unpacker.unpacked);
}

/** Every grid composed ahead put away, and the worker with it: for tests. */
export function forgetPrebuiltCompositions(): void {
  worker?.terminate();
  worker = null;
  pending = false;
  arriving.length = 0;
  settleIfDone();
}

function settleWorker(): void {
  worker?.terminate();
  worker = null;
  pending = false;
  settleIfDone();
}

function settleIfDone(): void {
  if (isPrebuildPending()) {
    return;
  }
  for (const then of waiting.splice(0)) {
    then();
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
