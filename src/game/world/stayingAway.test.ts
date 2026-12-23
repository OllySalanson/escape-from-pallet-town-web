import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

import { generateRunPlan } from '../run/runGeneration';
import { SaveManager } from '../save/SaveManager';
import { Stash } from '../stash';
import { Bag } from '../items';
import { PokemonParty } from '../pokemon';
import { WorldScene } from '../scenes/WorldScene';
import { getWorldMap } from '../worldMap';
import type { WorldEntity } from './npcs';
import { stayingAwayNext } from './stayingAway';

const VALE = 'greystone-vale';
const entities = getWorldMap(VALE).entities;
/** Somebody who only stands by the road and fights. */
const roadside = entities.filter((entity) => entity.pokemon && entity.wildLevel !== undefined && !entity.guards && !entity.legendary && !entity.secret);

class MemoryStorage {
  private readonly held = new Map<string, string>();
  public getItem(key: string): string | null {
    return this.held.get(key) ?? null;
  }
  public setItem(key: string, value: string): void {
    this.held.set(key, value);
  }
  public removeItem(key: string): void {
    this.held.delete(key);
  }
}

const ENDING = { kind: 'out', line: 'OUT BY MILL LANE' } as const;

function freshSave(): SaveManager {
  const saves = new SaveManager(new MemoryStorage());
  saves.save({ party: new PokemonParty(), mapId: 'pallet-town', position: { x: 6, y: 8 }, bag: new Bag(), stash: new Stash() });
  return saves;
}

describe('a wild Pokemon beaten by the road', () => {
  it('is one that only stands there and fights: never a guard, a legend, a secret or one that never fights', () => {
    const next = stayingAwayNext(entities, entities.map(({ id }) => id));
    const kinds = entities.filter(({ id }) => next.includes(id));
    expect(next.length).toBeGreaterThan(0);
    expect(kinds.some((entity) => entity.guards || entity.legendary || entity.secret || entity.wildLevel === undefined)).toBe(false);
    // Whoever was not met is there as ever.
    expect(stayingAwayNext(entities, [roadside[0].id])).toEqual([roadside[0].id]);
    expect(stayingAwayNext(entities)).toEqual([]);
  });

  it('is away for the next raid and back for the one after, however the raids end', () => {
    const saves = freshSave();
    const [first, second] = roadside;
    const ends = (outcome: 'extracted' | 'wiped', beaten: readonly string[]) =>
      saves.recordRaidEnded(VALE, outcome, undefined, { walk: undefined, ending: ENDING, beaten });

    expect(ends('extracted', [first.id])).toBe(true);
    expect(saves.load()!.raidProgress.stayingAway).toEqual([first.id]);
    // The next raid is lost, and beats another: that one is away now, and the first is back.
    expect(ends('wiped', [second.id])).toBe(true);
    expect(saves.load()!.raidProgress.stayingAway).toEqual([second.id]);
    expect(ends('extracted', [])).toBe(true);
    expect(saves.load()!.raidProgress.stayingAway).toBeUndefined();
  });

  it('is not standing on the raid that was told so, and everybody else is', () => {
    const [away, there] = roadside;
    const plan = generateRunPlan(7, undefined, VALE, undefined, undefined, [], { stayingAway: [away.id] });
    const scene = Object.create(WorldScene.prototype) as WorldScene;
    Object.assign(scene as object, { runSession: { plan }, currentMap: getWorldMap(VALE), caughtLegends: [] });
    const standing = scene as unknown as { wasMet(entity: WorldEntity): boolean };
    expect(standing.wasMet(away)).toBe(true);
    expect(standing.wasMet(there)).toBe(false);
    expect(generateRunPlan(7, undefined, VALE).stayingAway).toBeUndefined();
  });

  it('leaves everything else about the raid as it was drawn', () => {
    const away = [roadside[0].id];
    expect(generateRunPlan(7, undefined, VALE, undefined, undefined, [], { stayingAway: away })).toEqual({
      ...generateRunPlan(7, undefined, VALE),
      stayingAway: away,
    });
  });
});
