import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

import { Bag } from '../items';
import { SURE_CATCH_LINE } from '../pokemon/battle/battleFlow';
import type { WorldEntity } from '../world/npcs';
import { getWorldMap } from '../worldMap';
import { BattleScene } from './BattleScene';
import { WorldScene } from './WorldScene';

interface Tried {
  readonly tried: string[];
  readonly knockedOut?: boolean;
  readonly hangsOn?: true;
}

/** Up to a PIDGEY on the raid out for one, or on any other with the catch in it, after whatever came of the last. */
function meets(last: Tried | undefined, pidgeyMission = true): { readonly hangsOn: boolean; readonly remembered: boolean } {
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  const bag = new Bag();
  bag.add('poke-ball', 3);
  const runSession = {
    plan: { insertion: { position: { x: 0, y: 0 } }, conditions: {}, ...(pidgeyMission ? { pidgeyMission: true } : { catchLesson: true }) },
    manager: { snapshot: () => ({ elapsedMs: 0, caughtPokemon: [] }) },
    pokemonMet: [],
    firstCatch: last && { caughtBefore: 0, answered: true, caught: false, ...last },
  };
  Object.assign(scene as object, { runSession, bag, currentMap: getWorldMap('greystone-vale'), idleFigures: [], dialogBox: { showMessages: vi.fn() } });
  const world = scene as unknown as {
    meetPokemon(entity: WorldEntity, species: string, level: number, firstCatch: boolean): void;
    pendingWildBattle?: { hangsOn?: true };
  };
  world.meetPokemon({ id: 'pidgey-b', position: { x: 1, y: 0 }, dialogLines: ['PIDGEY: Pidg pidg!'] } as unknown as WorldEntity, 'pidgey', 2, true);
  return { hangsOn: world.pendingWildBattle?.hangsOn === true, remembered: runSession.firstCatch?.hangsOn === true };
}

/**
 * MISSION 1 filmed with a slow player who kept to FIGHT (22 Dec 2026): seven
 * PIDGEYs knocked out one after another, and five and a half minutes of it.
 */
describe('a PIDGEY to be caught, after one has been knocked out', () => {
  it('may be knocked out the first time', () => {
    expect(meets(undefined).hangsOn).toBe(false);
    // Run from, it is no weaker for it and nobody has been too rough.
    expect(meets({ tried: ['pidgey-a'], knockedOut: false }).hangsOn).toBe(false);
  });

  it('hangs on from the next one until one is caught, run from in between or not', () => {
    expect(meets({ tried: ['pidgey-a'], knockedOut: true })).toEqual({ hangsOn: true, remembered: true });
    expect(meets({ tried: ['pidgey-b'], knockedOut: false, hangsOn: true })).toEqual({ hangsOn: true, remembered: true });
  });

  it('is on MISSION 1 alone', () => {
    expect(meets({ tried: ['pidgey-a'], knockedOut: true }, false)).toEqual({ hangsOn: false, remembered: false });
  });
});

describe('the menu, with a PIDGEY to be caught', () => {
  const after = (enemyHp: number, foeHangsOn: boolean) => {
    const battle = Object.create(BattleScene.prototype) as BattleScene;
    const bag = new Bag();
    bag.add('poke-ball', 1);
    Object.assign(battle as object, {
      catchLesson: 'said',
      foeHangsOn,
      bag,
      state: { outcome: 'active', enemy: { currentHp: enemyHp, pokemon: { maxHp: 13 } } },
      runSession: { plan: { pidgeyMission: true } },
      lastMainCommand: 0,
      wildEscapeLabel: () => 'RUN',
    });
    const menu = battle as unknown as { catchLessonLine(): string[]; lastMainCommand: number; mainActions(): readonly { type: string }[] };
    const said = menu.catchLessonLine();
    return { said, on: menu.mainActions()[menu.lastMainCommand].type };
  };

  it('is back on BALL every time, and OAK says so', () => {
    expect(after(1, true)).toEqual({ said: [SURE_CATCH_LINE], on: 'choose-ball' });
  });

  it('and once OAK has said it, whichever PIDGEY it is and whatever was pressed last', () => {
    expect(after(6, true)).toEqual({ said: [], on: 'choose-ball' });
    expect(after(1, false)).toEqual({ said: [], on: 'choose-ball' });
  });
});
