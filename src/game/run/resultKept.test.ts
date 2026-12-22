import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Math: { Vector2: class { public x = 0; public y = 0; }, Linear: (from: number, to: number, t: number) => from + (to - from) * t },
    Geom: { Rectangle: class { public static Contains = () => true; } },
    Input: { Keyboard: { KeyCodes: {}, JustDown: () => false }, Events: {} },
    Scenes: { Events: { SHUTDOWN: 'shutdown', UPDATE: 'update' } },
    Scale: { Events: { RESIZE: 'resize' } },
    BlendModes: { ADD: 1 },
    Cameras: { Scene2D: { Events: { FADE_OUT_COMPLETE: 'camerafadeoutcomplete' } } },
    GameObjects: { Container: class {}, Sprite: class {}, Rectangle: class {}, Text: class {} },
  },
}));

import { baseGame } from '../base/baseGames.testkit';
import { Pokemon, CHARMANDER, PIDGEY } from '../pokemon';
import { RAID_RESULT_SUFFIX, SAVE_KEY, SaveManager, type StorageLike } from '../save/SaveManager';
import { BaseScene } from '../scenes/BaseScene';
import { buildExtractionReport, type ExtractionReport } from './extractionReport';
import { createRaidInFlight } from './raidInFlight';
import type { RaidLogEntry } from './raidLog';
import { keepResult, resultRead, unreadResult } from './resultKept';
import { RunManager } from './RunManager';

/**
 * A raid's result is kept until its card is put away, so a game closed on the
 * ride home or on the card opens on the card (`tools/playtest/closeEverywhere.mjs`,
 * 22 Dec 2026).
 */

class MemoryStorage implements StorageLike {
  public readonly values = new Map<string, string>();

  public getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  public setItem(key: string, value: string): void {
    this.values.set(key, value);
  }

  public removeItem(key: string): void {
    this.values.delete(key);
  }
}

const KEY = `${SAVE_KEY}${RAID_RESULT_SUFFIX}`;
const logged = (at: string): RaidLogEntry => ({
  at,
  mapId: 'greystone-vale',
  ending: 'out',
  took: { pokemon: [], items: {} },
  home: { pokemon: [], items: {} },
  lost: { pokemon: [], items: {} },
});

let storage: MemoryStorage;
let saves: SaveManager;

/** A save whose last raid settled `at`. */
function lastRaidEnded(at: string): void {
  const game = saves.load() ?? baseGame();
  expect(saves.save({ ...game, raidProgress: { ...game.raidProgress, raidLog: [...(game.raidProgress.raidLog ?? []), logged(at)] } })).toBe(true);
}

function report(outcome: 'ESCAPED' | 'WIPED', extra: { saved?: boolean; settledElsewhere?: true } = {}): ExtractionReport {
  const party = [new Pokemon(CHARMANDER, 12)];
  const manager = new RunManager();
  manager.startRun({ party, items: [{ itemId: 'potion', quantity: 2 }] }, { mapId: 'greystone-vale', durationMs: 300_000 }, {});
  manager.tick(90_000);
  const caught = new Pokemon(PIDGEY, 4);
  manager.registerCaughtPokemon(caught);
  return buildExtractionReport({
    outcome,
    ...(outcome === 'WIPED' ? { cause: 'timer' as const, lost: { pokemon: [caught], items: [{ itemId: 'potion', quantity: 2 }] } } : { banked: { pokemon: [caught], items: [{ itemId: 'oaks-parcel', quantity: 1 }] }, exitLabel: 'WESTWARD ROAD' }),
    snapshot: manager.snapshot(),
    durationMs: 300_000,
    saved: true,
    ...extra,
  });
}

beforeEach(() => {
  storage = new MemoryStorage();
  saves = new SaveManager(storage);
  lastRaidEnded('2026-12-22T10:00:00.000Z');
});

describe('a raid’s result nobody has put away', () => {
  it.each(['ESCAPED', 'WIPED'] as const)('is come back to whole, once drawn or not at all: %s', (outcome) => {
    const card = report(outcome);
    keepResult(saves, card);
    expect(unreadResult(saves)).toEqual(card);
    // Taken away as it is read: one that cannot be drawn is not met at every CONTINUE.
    expect(unreadResult(saves)).toBeNull();
  });

  it('is nobody’s once it is put away', () => {
    keepResult(saves, report('ESCAPED'));
    resultRead(saves);
    expect(unreadResult(saves)).toBeNull();
    expect(storage.values.has(KEY)).toBe(false);
  });

  it('is only ever the save’s last raid’s: not a new game’s, nor another window’s raid since', () => {
    keepResult(saves, report('ESCAPED'));
    lastRaidEnded('2026-12-22T10:05:00.000Z');
    expect(unreadResult(saves)).toBeNull();
    keepResult(saves, report('ESCAPED'));
    saves.save(baseGame());
    expect(unreadResult(saves)).toBeNull();
  });

  it('waits while a raid is on, and is not kept for one that settled nothing here', () => {
    keepResult(saves, report('ESCAPED'));
    const game = saves.load()!;
    saves.save({ ...game, raidInFlight: createRaidInFlight('greystone-vale', [], [], undefined) });
    expect(unreadResult(saves)).toBeNull();
    expect(storage.values.has(KEY)).toBe(true);
    resultRead(saves);
    keepResult(saves, report('ESCAPED', { saved: false }));
    keepResult(saves, report('ESCAPED', { settledElsewhere: true }));
    expect(storage.values.has(KEY)).toBe(false);
  });

  it('is let go of when it cannot be read, or carries markup somebody else wrote', () => {
    keepResult(saves, report('ESCAPED'));
    const kept = storage.values.get(KEY)!;
    for (const broken of ['', 'no', '{}', kept.slice(0, -4), kept.replace('"v":1', '"v":2'), kept.replace('"headline":"', '"headline":"<img src=x onerror=alert(1)>'), kept.replace('"ledger":{', '"ledger":7,"was":{')]) {
      storage.values.set(KEY, broken);
      expect(unreadResult(saves), broken.slice(0, 40)).toBeNull();
      expect(storage.values.has(KEY)).toBe(false);
    }
  });

  it('is where CONTINUE opens, before the harbour is, and nowhere else is', () => {
    const open = (data: Record<string, unknown>): ReturnType<typeof vi.fn> => {
      const start = vi.fn();
      const scene = Object.create(BaseScene.prototype) as BaseScene;
      Object.assign(scene as object, { saveManager: saves, scene: { start } });
      try {
        scene.create(data);
      } catch {
        // The harbour itself, which nothing here stands up.
      }
      return start;
    };
    const card = report('WIPED');
    keepResult(saves, card);
    expect(open({ arrival: 'raid' })).not.toHaveBeenCalledWith('extraction', expect.anything());
    expect(open({ continued: true })).toHaveBeenCalledWith('extraction', { report: card, again: true });
    expect(open({ continued: true })).not.toHaveBeenCalledWith('extraction', expect.anything());
  });
});
