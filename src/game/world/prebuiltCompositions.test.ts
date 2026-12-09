import { afterEach, describe, expect, it, vi } from 'vitest';
import { CompositionUnpacker, packComposition, transferredBuffers, type PackedComposition } from './composedTransfer';
import { gateKey, gatesForMap, NIGHT_KEY } from './gates';
import { composeMapFile, composesAlike, compositionSeed, type ComposedMap, type CompositionSeed } from './mapAreas';
import { builtInFileMap } from './playerMaps';
import {
  forgetPrebuiltCompositions,
  isPrebuildPending,
  offerPrebuiltComposition,
  savedOpenedDoors,
  startPrebuilding,
  takePrebuiltComposition,
  whenPrebuiltSettle,
  type PrebuildAnswer,
} from './prebuiltCompositions';

/**
 * Greystone Vale composed off the page (`valeWorker.ts`) and handed over
 * packed (`composedTransfer.ts`) must be the vale the page would have
 * composed, cell for cell, whatever doors it is then asked for - and a grid
 * for doors that do not compose alike must never be taken.
 */

const VALE = 'greystone-vale';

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
  async function ask(mapId: string, openedLists: string[][]): Promise<PrebuildAnswer[]> {
    const answers: PrebuildAnswer[] = [];
    const scope: { onmessage?: (event: { data: unknown }) => void; postMessage: (message: PrebuildAnswer) => void } = {
      postMessage: (message) => answers.push(message),
    };
    vi.stubGlobal('self', scope);
    vi.resetModules();
    await import('./valeWorker');
    scope.onmessage!({ data: { mapId, openedLists } });
    return answers;
  }

  it('composes doors that compose alike once, then says it has finished', async () => {
    const answers = await ask(VALE, [[], ['vale-gym-misty']]);
    expect(answers.map((answer) => ('packed' in answer ? answer.packed.opened : 'done'))).toEqual([[], 'done']);
  }, 120_000);

  it('only says it has finished for a map that is not a shipped file', async () => {
    expect(await ask('pallet-town', [[]])).toEqual([{ done: true }]);
  });
});
