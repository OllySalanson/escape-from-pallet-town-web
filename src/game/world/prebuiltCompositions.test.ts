import { afterEach, describe, expect, it, vi } from 'vitest';
import { pitHeld } from '../base/pitHeldCloud';
import { RAID_CONTRACTS } from '../objectives/contracts';
import {
  dealtStandingBoard,
  forgetStandingBoards,
  standingBoard,
  standingBoardProgressOf,
  type StandingBoardProgress,
} from '../objectives/standingBoard';
import { DEFAULT_RAID_PROGRESS } from '../save/SaveManager';
import { CompositionUnpacker, packComposition, transferredBuffers, type PackedComposition } from './composedTransfer';
import { gateKey, gatesForMap, NIGHT_KEY } from './gates';
import { composeMapFile, composesAlike, compositionSeed, type ComposedMap, type CompositionSeed } from './mapAreas';
import { builtInFileMap } from './playerMaps';
import {
  forgetPrebuiltCompositions,
  isPrebuildPending,
  offerPrebuiltBoard,
  offerPrebuiltComposition,
  prebuildPitFloor,
  prebuildStandingBoard,
  savedOpenedDoors,
  startPrebuilding,
  takePrebuiltBoard,
  takePrebuiltComposition,
  takePrebuiltPitHeld,
  whenPrebuiltSettle,
  type NewGameFloor,
  type PrebuildAnswer,
} from './prebuiltCompositions';

/**
 * Greystone Vale composed off the page (`valeWorker.ts`) and handed over
 * packed (`composedTransfer.ts`) must be the vale the page would have
 * composed, cell for cell, whatever doors it is then asked for - and a grid
 * for doors that do not compose alike must never be taken.
 */

const VALE = 'greystone-vale';

/** A save whose authored chain is finished, so the harbour deals it a standing board. */
const boardProgress = (overrides: Partial<StandingBoardProgress> = {}): StandingBoardProgress => ({
  completedContracts: RAID_CONTRACTS.map((contract) => contract.id),
  standingContractsBanked: 0,
  defeatedBosses: [],
  workshopUpgrades: [],
  unlockedInsertions: [],
  reachedInsertions: [],
  firstWordsHeard: ['stakes'],
  ...overrides,
});

/** A worker that answers nothing by itself: a test answers for it through `onmessage`. */
function heldWorker() {
  const worker = {
    onmessage: null as ((event: { data: PrebuildAnswer }) => void) | null,
    onerror: null,
    onmessageerror: null,
    postMessage: vi.fn(),
    terminate: vi.fn(),
  };
  vi.stubGlobal('Worker', class {});
  startPrebuilding(null, () => worker as unknown as Worker);
  const answer = (data: PrebuildAnswer): void => worker.onmessage!({ data });
  return { worker, answer };
}

/** The vale's file, as an object no grid has been composed for yet. */
function valeFile() {
  return structuredClone(builtInFileMap(VALE)!.file);
}

/** As it would arrive from the worker: its buffers given over, everything else copied. */
function sent(packed: PackedComposition): PackedComposition {
  return structuredClone(packed, { transfer: transferredBuffers(packed) });
}

/** Every grid of a composition, by name. */
function gridsOf(composed: Omit<ComposedMap, 'tileset'>): [string, readonly (readonly unknown[])[]][] {
  const grids: [string, readonly (readonly unknown[])[]][] = [['terrain', composed.terrain]];
  for (const [name, layer] of Object.entries(composed.layers)) {
    if (Array.isArray(layer)) {
      grids.push([name, layer]);
    } else {
      for (const [part, grid] of Object.entries(layer as Record<string, readonly (readonly unknown[])[]>)) {
        grids.push([`${name}.${part}`, grid]);
      }
    }
  }
  return grids;
}

/** The first cell two compositions disagree on, or nothing. */
function firstDifference(got: Omit<ComposedMap, 'tileset'>, want: Omit<ComposedMap, 'tileset'>): string | undefined {
  if (got.width !== want.width || got.height !== want.height) {
    return `size ${got.width}x${got.height} against ${want.width}x${want.height}`;
  }
  const theirs = new Map(gridsOf(want));
  for (const [name, grid] of gridsOf(got)) {
    const other = theirs.get(name);
    if (other === undefined) {
      return `${name} is not in both`;
    }
    for (let y = 0; y < want.height; y += 1) {
      for (let x = 0; x < want.width; x += 1) {
        if (!Object.is(grid[y][x], other[y][x])) {
          return `${name} at ${x},${y}: ${String(grid[y][x])} against ${String(other[y][x])}`;
        }
      }
    }
  }
  return gridsOf(got).length === theirs.size ? undefined : 'a grid is missing';
}

afterEach(() => {
  forgetPrebuiltCompositions();
  vi.unstubAllGlobals();
});

describe('a composition handed over packed', () => {
  it('comes back as it went, a few rows at a time', () => {
    const seed = compositionSeed(valeFile(), [], VALE);
    const packed = packComposition(VALE, [], seed);
    // Every grid travels as an array of its own.
    expect(packed.grids).toHaveLength(gridsOf(seed.composed).length);
    const unpacker = new CompositionUnpacker(sent(packed));
    let slices = 0;
    let rows = 0;
    while (!unpacker.step(() => (rows += 1) % 500 === 0)) {
      slices += 1;
    }
    expect(slices).toBeGreaterThan(10);
    const back = unpacker.finish();
    expect(firstDifference(back.composed, seed.composed)).toBeUndefined();
    const withoutGrids = (composed: Omit<ComposedMap, 'tileset'>) => ({ ...composed, layers: null, terrain: null });
    expect(withoutGrids(back.composed)).toEqual(withoutGrids(seed.composed));
    expect(back.under).toEqual(seed.under);
    // In the same order of keys, so it hashes as the page's own would.
    expect(Object.keys(back.composed)).toEqual(Object.keys(seed.composed));
    expect(Object.keys(back.composed.layers)).toEqual(Object.keys(seed.composed.layers));
  });

  it('carries a grid it cannot pack as it is', () => {
    const seed = {
      composed: {
        width: 2,
        height: 2,
        layers: {
          ground: { tiles: [[1, 2], [3, 4.5]], tints: [[-1, -1], [0, 0xffffff]], flips: [[true, false], [false, true]] },
          brimDepth: [[0, -0], [0, 0]],
          collision: [[true, undefined], [false, false]],
          crowned: [[false, false], [true, false]],
        },
        terrain: [['grass', 'water'], ['grass', 'sand']],
        areas: [],
        doorways: [],
      },
      under: [],
    } as unknown as CompositionSeed;
    const packed = packComposition(VALE, [], seed);
    expect(packed.grids.map((grid) => grid.path.join('.')).sort()).toEqual([
      'composed.layers.crowned',
      'composed.layers.ground.flips',
      'composed.layers.ground.tints',
      'composed.terrain',
    ]);
    const back = new CompositionUnpacker(sent(packed)).finish();
    expect(back).toEqual(seed);
    expect(Object.is(back.composed.layers.brimDepth[0][1], -0)).toBe(true);
  });

  it('keeps what is shared shared, as the page built it', () => {
    const end = { area: 'hall', x: 3, y: 4 };
    const seed = {
      composed: {
        width: 1,
        height: 1,
        layers: { collision: [[false]] },
        terrain: [['grass']],
        areas: [],
        doorways: [{ from: end, to: { area: 'yard', x: 0, y: 0 } }, { from: { area: 'yard', x: 1, y: 0 }, to: end }],
      },
      under: [],
    } as unknown as CompositionSeed;
    const back = new CompositionUnpacker(sent(packComposition(VALE, [], seed))).finish();
    const doorways = back.composed.doorways as unknown as { from: unknown; to: unknown }[];
    expect(doorways[0].from).toBe(doorways[1].to);
    expect(doorways[0].from).toEqual(end);
  });
});

describe('the page composing on a grid composed elsewhere', () => {
  it('composes the vale it would have composed, and takes no grid for doors that compose otherwise', () => {
    const elsewhere = valeFile();
    const keepers = gatesForMap(VALE)
      .filter((gate) => gate.bossId !== undefined)
      .map(gateKey);
    // Keepers' doors only lay landmarks, so a grid with none open serves them;
    // night changes the ground, so it does not.
    expect(keepers.length).toBeGreaterThan(0);
    expect(composesAlike(elsewhere, VALE, [], keepers)).toBe(true);
    expect(composesAlike(elsewhere, VALE, [], [NIGHT_KEY])).toBe(false);

    // The night's first, so the keepers' doors have to pass over it.
    offerPrebuiltComposition(sent(packComposition(VALE, [NIGHT_KEY], compositionSeed(elsewhere, [NIGHT_KEY], VALE))));
    offerPrebuiltComposition(sent(packComposition(VALE, [], compositionSeed(elsewhere, [], VALE))));

    const byKeepers = composeMapFile(valeFile(), keepers, VALE);
    expect(takePrebuiltComposition(VALE, (opened) => opened.length === 0)).toBeUndefined();
    const byNight = composeMapFile(valeFile(), [NIGHT_KEY], VALE);
    expect(takePrebuiltComposition(VALE, () => true)).toBeUndefined();

    const keepersHere = composeMapFile(valeFile(), keepers, VALE);
    expect(firstDifference(byKeepers, keepersHere)).toBeUndefined();
    // The page's own sheets and catalogues, never copies of them.
    expect(byKeepers.tileset.sources).toHaveLength(keepersHere.tileset.sources.length);
    byKeepers.tileset.sources.forEach((source, index) => expect(source).toBe(keepersHere.tileset.sources[index]));
    expect(byKeepers.tileset.materials).toBe(keepersHere.tileset.materials);
    expect(byKeepers.tileset.props).toBe(keepersHere.tileset.props);
    expect(byKeepers.areas).toEqual(keepersHere.areas);
    expect(byKeepers.doorways).toEqual(keepersHere.doorways);
    expect(firstDifference(byNight, composeMapFile(valeFile(), [NIGHT_KEY], VALE))).toBeUndefined();
  }, 240_000);
});

describe('waiting for the worker', () => {
  const small = (): PackedComposition =>
    packComposition(VALE, [], {
      composed: { width: 1, height: 2, layers: { collision: [[true], [false]] }, terrain: [['grass'], ['sand']], areas: [], doorways: [] },
      under: [],
    } as unknown as CompositionSeed);

  it('starts the game at once when nothing is coming', () => {
    const started = vi.fn();
    whenPrebuiltSettle(started);
    expect(started).toHaveBeenCalledTimes(1);
  });

  it('starts it once every grid that came is unpacked', async () => {
    offerPrebuiltComposition(sent(small()));
    expect(isPrebuildPending()).toBe(true);
    const started = vi.fn();
    whenPrebuiltSettle(started);
    expect(started).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(started).toHaveBeenCalledTimes(1));
    // Unpacked, and still there to be taken.
    expect(takePrebuiltComposition(VALE, () => true)?.seed.composed.terrain).toEqual([['grass'], ['sand']]);
  });

  it('starts it at once when it asks after every grid is unpacked, before one is taken', async () => {
    // The title asks as NEW GAME is pressed, long after the worker has answered:
    // a grid waiting to be taken is what it waited for, not one still coming.
    // Asked so, it once waited for ever on a dark screen.
    offerPrebuiltComposition(sent(small()));
    await vi.waitFor(() => expect(isPrebuildPending()).toBe(false));
    const started = vi.fn();
    whenPrebuiltSettle(started);
    expect(started).toHaveBeenCalledTimes(1);
  });

  it('never keeps the title waiting past its cap, nor starts it twice', () => {
    vi.useFakeTimers();
    try {
      // A worker that never answers.
      const terminate = vi.fn();
      const silent = { postMessage: vi.fn(), terminate } as unknown as Worker;
      vi.stubGlobal('Worker', class {});
      startPrebuilding(null, () => silent);
      expect(isPrebuildPending()).toBe(true);
      const started = vi.fn();
      whenPrebuiltSettle(started);
      vi.advanceTimersByTime(14_999);
      expect(started).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      expect(started).toHaveBeenCalledTimes(1);
      // The worker is given up later still, and the game is not started again.
      vi.advanceTimersByTime(30_000);
      expect(terminate).toHaveBeenCalled();
      expect(started).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("holds CONTINUE for the save's board, and never NEW GAME", () => {
    const { worker, answer } = heldWorker();
    const progress = boardProgress();
    prebuildStandingBoard(progress);
    prebuildPitFloor(undefined);
    expect(worker.postMessage).toHaveBeenLastCalledWith({ board: progress });
    const newGame = vi.fn();
    const carryOn = vi.fn();
    whenPrebuiltSettle(newGame, 'floor');
    whenPrebuiltSettle(carryOn, 'board');
    answer({ composed: true });
    expect(newGame).toHaveBeenCalledTimes(1);
    expect(carryOn).not.toHaveBeenCalled();
    expect(worker.terminate).not.toHaveBeenCalled();
    answer({ board: { key: 'the save', offers: [] } });
    expect(carryOn).toHaveBeenCalledTimes(1);
    expect(worker.terminate).toHaveBeenCalled();
  });

  it('lets the worker go once its grids are sent, when the title wants no board and no floor', () => {
    const { worker, answer } = heldWorker();
    answer({ composed: true });
    // The title has not read the save yet: the worker stays for the board and the floor.
    expect(worker.terminate).not.toHaveBeenCalled();
    prebuildStandingBoard(undefined);
    expect(worker.terminate).not.toHaveBeenCalled();
    prebuildPitFloor(undefined);
    expect(worker.terminate).toHaveBeenCalled();
    expect(worker.postMessage).toHaveBeenCalledTimes(1);
    const carryOn = vi.fn();
    whenPrebuiltSettle(carryOn, 'board');
    expect(carryOn).toHaveBeenCalledTimes(1);
  });

  it("holds NEW GAME for a new game's floor, and never CONTINUE", () => {
    const { worker, answer } = heldWorker();
    prebuildStandingBoard(undefined);
    const ask: NewGameFloor = { light: 'dusk', progress: DEFAULT_RAID_PROGRESS };
    prebuildPitFloor(ask);
    expect(worker.postMessage).toHaveBeenLastCalledWith({ floor: ask });
    const newGame = vi.fn();
    const carryOn = vi.fn();
    whenPrebuiltSettle(newGame, 'floor');
    whenPrebuiltSettle(carryOn, 'board');
    answer({ composed: true });
    expect(carryOn).toHaveBeenCalledTimes(1);
    expect(newGame).not.toHaveBeenCalled();
    expect(worker.terminate).not.toHaveBeenCalled();
    answer({ floor: null });
    expect(newGame).toHaveBeenCalledTimes(1);
    expect(worker.terminate).toHaveBeenCalled();
  });

  it('starts NEW GAME when the worker fails mid-paint, and takes nothing it did not send', () => {
    const { worker, answer } = heldWorker();
    prebuildStandingBoard(undefined);
    prebuildPitFloor({ light: 'day', progress: DEFAULT_RAID_PROGRESS });
    answer({ composed: true });
    const newGame = vi.fn();
    whenPrebuiltSettle(newGame, 'floor');
    (worker.onerror as unknown as () => void)();
    expect(newGame).toHaveBeenCalledTimes(1);
    expect(takePrebuiltPitHeld(pitHeld(VALE, 0)!.key)).toBeUndefined();
  });

  it('starts CONTINUE when the worker fails mid-deal, and deals nothing it did not send', () => {
    const { worker, answer } = heldWorker();
    prebuildStandingBoard(boardProgress());
    answer({ composed: true });
    const carryOn = vi.fn();
    whenPrebuiltSettle(carryOn, 'board');
    (worker.onerror as unknown as () => void)();
    expect(carryOn).toHaveBeenCalledTimes(1);
    expect(takePrebuiltBoard(dealtStandingBoard(boardProgress())!.key)).toBeUndefined();
  });
});

describe('a board dealt in the worker', () => {
  afterEach(() => forgetStandingBoards());

  it.each([
    ['a first board', boardProgress()],
    ['a board some rounds on, with keepers beaten and the workshop built', boardProgress({
      standingContractsBanked: 7,
      defeatedBosses: ['vale-gym-misty'],
      workshopUpgrades: ['workshop-1'],
      raidRecord: { [VALE]: { deployed: 9 } },
    })],
    ['a board before Oak has said what a survey stake is', boardProgress({ standingContractsBanked: 2, firstWordsHeard: [] })],
  ])('is the board the page deals, taken when its key is the page\'s: %s', (_, progress) => {
    // Dealt from the fields the title hands over, and copied as a message is.
    const dealt = structuredClone(dealtStandingBoard(standingBoardProgressOf(progress))!);
    forgetStandingBoards();
    const dealtHere = standingBoard(progress);
    expect(dealtHere.length).toBeGreaterThan(0);
    forgetStandingBoards();
    offerPrebuiltBoard(dealt);
    const taken = standingBoard(progress);
    expect(taken).toBe(dealt.offers);
    expect(taken).toEqual(dealtHere);
    expect(JSON.stringify(taken)).toBe(JSON.stringify(dealtHere));
    // Taken once: the page remembers it from there.
    expect(takePrebuiltBoard(dealt.key)).toBeUndefined();
  }, 120_000);

  it('is never taken for another save', () => {
    const dealt = structuredClone(dealtStandingBoard(boardProgress({ standingContractsBanked: 3 }))!);
    forgetStandingBoards();
    offerPrebuiltBoard(dealt);
    const other = standingBoard(boardProgress({ standingContractsBanked: 4 }));
    expect(other).not.toBe(dealt.offers);
    expect(takePrebuiltBoard(dealt.key)).toBe(dealt.offers);
  }, 120_000);

  it('carries every field the board reads, and nothing else of the save', () => {
    const progress = { ...boardProgress({ openedGates: ['cut-1'] }), raidLog: [{ long: 'history' }], look: { hat: 'cap' } };
    expect(Object.keys(standingBoardProgressOf(progress)).sort()).toEqual(
      ['completedContracts', 'defeatedBosses', 'firstWordsHeard', 'openedGates', 'reachedInsertions', 'standingContractsBanked', 'unlockedInsertions', 'workshopUpgrades'],
    );
  });

  it('is none for a save whose chain is unfinished', () => {
    expect(dealtStandingBoard(boardProgress({ completedContracts: [] }))).toBeUndefined();
  });
});

describe("the save's doors, read before the save code has come", () => {
  it('are every boss beaten and every gate opened', () => {
    const save = JSON.stringify({ raidProgress: { defeatedBosses: ['vale-gym-misty', 3], openedGates: ['cloud-the-vale'] } });
    expect(savedOpenedDoors(save)).toEqual(['vale-gym-misty', 'cloud-the-vale']);
  });

  it('are none for no save, or one that cannot be read', () => {
    expect(savedOpenedDoors(null)).toEqual([]);
    expect(savedOpenedDoors('{not a save')).toEqual([]);
    expect(savedOpenedDoors('[1, 2]')).toEqual([]);
  });
});

describe('the worker', () => {
  /** A worker of its own, with modules of its own, as a real one has: each message's answers, copied as they would be. */
  async function startWorker() {
    const answers: PrebuildAnswer[] = [];
    const scope: { onmessage?: (event: { data: unknown }) => void; postMessage: (message: PrebuildAnswer) => void } = {
      postMessage: (message) => answers.push(structuredClone(message)),
    };
    vi.stubGlobal('self', scope);
    vi.resetModules();
    await import('./valeWorker');
    return (data: unknown): PrebuildAnswer[] => {
      answers.length = 0;
      scope.onmessage!({ data });
      return [...answers];
    };
  }

  it('composes doors that compose alike once, then says every grid is sent', async () => {
    const ask = await startWorker();
    const answers = ask({ mapId: VALE, openedLists: [[], ['vale-gym-misty']] });
    expect(answers.map((answer) => ('packed' in answer ? answer.packed.opened : answer))).toEqual([[], { composed: true }]);
  }, 120_000);

  it('only says every grid is sent for a map that is not a shipped file', async () => {
    const ask = await startWorker();
    expect(ask({ mapId: 'pallet-town', openedLists: [[]] })).toEqual([{ composed: true }]);
  });

  it("deals the save's board, as its own modules deal it, once its grids are sent", async () => {
    const ask = await startWorker();
    ask({ mapId: VALE, openedLists: [[]] });
    const progress = boardProgress({ standingContractsBanked: 1 });
    const [answer] = ask({ board: progress });
    // Dealt again from nothing by the same modules the worker has.
    const board = await import('../objectives/standingBoard');
    board.forgetStandingBoards();
    expect(answer).toEqual({ board: board.dealtStandingBoard(progress) });
    expect('board' in answer && answer.board?.offers.length).toBeGreaterThan(0);
  }, 120_000);

  it('answers no board when it cannot deal one, so the page deals its own', async () => {
    // With the shipped roster every save's chain is finished, so it is a deal
    // that fails that answers none.
    const ask = await startWorker();
    expect(ask({ board: null })).toEqual([{ board: null }]);
  });

  it('answers no floor when it cannot paint one, so the hall paints its own', async () => {
    const ask = await startWorker();
    expect(ask({ floor: null })).toEqual([{ floor: null }]);
  });
});
