import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Math: { Vector2: class { public x = 0; public y = 0; } },
    Geom: { Rectangle: class { public static Contains = () => true; } },
    Input: { Keyboard: { KeyCodes: {}, JustDown: () => false }, Events: {} },
    Scenes: { Events: { SHUTDOWN: 'shutdown', UPDATE: 'update' } },
    Scale: { Events: { RESIZE: 'resize' } },
    BlendModes: { ADD: 1 },
    Cameras: { Scene2D: { Events: { FADE_OUT_COMPLETE: 'camerafadeoutcomplete' } } },
    GameObjects: { Container: class {}, Sprite: class {}, Rectangle: class {}, Text: class {} },
  },
}));

import { BANK_MISSIONS } from '../base/bankMissions';
import { ARENA_MAT } from '../base/arenaHall';
import { isLearnableKey } from '../input/keyBindings';
import type { GridPosition } from '../movement/gridMovement';
import { ARENA_RIM, RUNNER_AT_THE_RAIL } from '../base/arenaRim';
import { beforeTheGate } from '../base/railGate';
import { atTheBallTaken } from '../base/rivalGoesFirst';
import { BaseScene, GATE_HINT, RAIL_HINT, RAIL_HINT_DRAWN_THROUGH_RAIDS, RAIL_STOOD_MS } from './BaseScene';

/** Somewhere along the rail that is not the gate. */
const ALONG_THE_RAIL = ARENA_RIM.find((tile) => !beforeTheGate(tile))!;

/**
 * The fresh-player playtest of 2 Dec 2026: a player whose first jump Oak had
 * taken them over stood at the rail of their second raid, and nothing anywhere
 * said SPACE looks down into the pit - the harbour names no key on screen, and
 * the controls bar leaves SPACE to the touch pad's OK button.
 */
function momentAtTheRail(keysLearned: readonly string[], deployed = 0, said: string = RAIL_HINT, stood: { readonly ms: number; readonly at: GridPosition } = { ms: 0, at: ALONG_THE_RAIL }): { readonly said: string; readonly drawn: string } {
  const scene = Object.create(BaseScene.prototype) as Record<string, unknown>;
  const showHint = vi.fn();
  Object.assign(scene, {
    choosing: false,
    place: {},
    currentTile: stood.at,
    railStandMs: stood.ms,
    savedGame: { raidProgress: { keysLearned, raidRecord: { 'greystone-vale': { deployed } } } },
    hintHere: () => said,
    showHint,
  });
  (scene as unknown as { showMoment(): void }).showMoment();
  const [shown, drawn] = showHint.mock.lastCall as [string, boolean | string];
  return { said: shown, drawn: drawn === true ? shown : drawn || '' };
}

describe("SPACE at THE RAID ARENA's rail", () => {
  it('is drawn on screen until the save has looked down once', () => {
    expect(momentAtTheRail([])).toEqual({ said: RAIL_HINT, drawn: RAIL_HINT });
  });

  // Drawn only until the first press, it had gone by the second rail: Mo pressed
  // SPACE there from memory, and Bev said a newcomer who forgot would be stuck
  // (usability retest, 15 Dec 2026).
  it('is still drawn at the rail of the second raid, though it was pressed for the first', () => {
    expect(RAIL_HINT_DRAWN_THROUGH_RAIDS).toBe(2);
    expect(momentAtTheRail(['walk', 'rail'], 1)).toEqual({ said: RAIL_HINT, drawn: RAIL_HINT });
  });

  it('is left to the controls bar on the way up to the rail from the third, as every other SPACE in the harbour is', () => {
    expect(momentAtTheRail(['walk', 'rail'], 2)).toEqual({ said: RAIL_HINT, drawn: '' });
  });

  // The phone tester of 22 Dec 2026, finding 7: on the third jump the rail was
  // bare, and they tapped about it to find out what to press.
  it('is drawn again on any raid for somebody who has stood there a moment with nothing pressed', () => {
    for (const deployed of [2, 3, 20]) {
      expect(momentAtTheRail(['walk', 'rail'], deployed, RAIL_HINT, { ms: RAIL_STOOD_MS - 1, at: ALONG_THE_RAIL }).drawn).toBe('');
      expect(momentAtTheRail(['walk', 'rail'], deployed, RAIL_HINT, { ms: RAIL_STOOD_MS, at: ALONG_THE_RAIL }).drawn).toBe(RAIL_HINT);
    }
  });

  // The arrow was all that said go, and only from the carpet: a new phone player who took the left ball
  // waited 14 seconds with nothing on the screen at all (22 Dec 2026).
  it('is JUMP in front of the gate, drawn for the first two raids whichever ball was taken, and left to the arrow from the third', () => {
    for (const at of [RUNNER_AT_THE_RAIL, atTheBallTaken('bulbasaur'), atTheBallTaken('charmander'), atTheBallTaken('squirtle')]) {
      for (const deployed of [0, 1]) {
        expect(momentAtTheRail([], deployed, GATE_HINT, { ms: 0, at })).toEqual({ said: GATE_HINT, drawn: GATE_HINT });
        expect(momentAtTheRail(['walk', 'rail'], deployed, GATE_HINT, { ms: 0, at }).drawn).toBe(GATE_HINT);
      }
      for (const keys of [[], ['walk', 'rail']]) {
        expect(momentAtTheRail(keys, 2, GATE_HINT, { ms: 60_000, at })).toEqual({ said: GATE_HINT, drawn: '' });
      }
    }
  });

  // Two of the three balls are taken from a tile beside the runner, where neither
  // the words nor the arrow stood: "So... what do I press?" (a new phone player, 22 Dec 2026).
  it('leaves a newcomer the arrow anywhere in front of the gate, on the runner or beside it', () => {
    const arrowFrom = (at: GridPosition, rivalAtTheRail: object | null = null): boolean => {
      const scene = Object.create(BaseScene.prototype) as Record<string, unknown>;
      Object.assign(scene, { currentTile: at, railStandMs: 0, ledToTheRail: false, rivalAtTheRail, savedGame: { raidProgress: { raidRecord: {} } } });
      return (scene as unknown as { runnerShowsTheWay(): boolean }).runnerShowsTheWay();
    };
    for (const starter of ['bulbasaur', 'charmander', 'squirtle'] as const) {
      expect(beforeTheGate(atTheBallTaken(starter)), starter).toBe(true);
      expect(arrowFrom(atTheBallTaken(starter)), starter).toBe(true);
      expect(arrowFrom(atTheBallTaken(starter), {}), `${starter}, BLUE still going in`).toBe(false);
    }
    expect(arrowFrom(ALONG_THE_RAIL), 'the rail says its own key there').toBe(false);
  });

  // "Arena bottom: no arrow, buttons do nothing" (two new players on phones, 22 Dec 2026).
  it('lights the runner all the way to the rail for anybody with one of the first six missions to go on', () => {
    const lit = (home: number, more: { told?: boolean; thingHome?: boolean; at?: GridPosition; stoodMs?: number } = {}): boolean => {
      const { errand } = BANK_MISSIONS[home];
      const scene = Object.create(BaseScene.prototype) as Record<string, unknown>;
      Object.assign(scene, {
        currentTile: more.at ?? { x: ARENA_MAT.x, y: ARENA_MAT.y - 1 },
        railStandMs: more.stoodMs ?? 0,
        ledToTheRail: false,
        rivalAtTheRail: null,
        favourHere: () => (more.thingHome ? { kind: 'thanks' } : undefined),
        savedGame: {
          raidProgress: {
            raidRecord: { 'greystone-vale': { deployed: 9 } },
            cloudEarned: home,
            cloudLifted: home,
            errands: [{ id: errand.id, status: 'started', found: 0, lossesHeard: 0, ...(more.told === false ? {} : { told: true }) }],
          },
        },
      });
      return (scene as unknown as { runnerShowsTheWay(): boolean }).runnerShowsTheWay();
    };
    for (let home = 0; home < 6; home += 1) {
      expect(lit(home), `mission ${home + 1}`).toBe(true);
    }
    expect(lit(6)).toBe(false);
    expect(lit(2, { at: { x: ARENA_MAT.x + 3, y: ARENA_MAT.y - 1 } }), 'off the runner').toBe(false);
    // Whoever has something to say about it comes first; the first two are told on the way.
    expect(lit(2, { told: false })).toBe(false);
    expect(lit(2, { thingHome: true })).toBe(false);
    expect(lit(0, { told: false })).toBe(true);
    // In the gate it is as it was: for somebody stood there a moment.
    expect(lit(2, { at: RUNNER_AT_THE_RAIL })).toBe(false);
    expect(lit(2, { at: RUNNER_AT_THE_RAIL, stoodMs: RAIL_STOOD_MS })).toBe(true);
  });

  it("draws only its own key when a coin's is offered beside it, which is found rather than advertised", () => {
    const withCoin = `${RAIL_HINT}   [C] TOSS A COIN`;
    expect(momentAtTheRail(['walk', 'rail'], 1, withCoin)).toEqual({ said: withCoin, drawn: RAIL_HINT });
    expect(momentAtTheRail(['walk', 'rail'], 2, withCoin)).toEqual({ said: withCoin, drawn: '' });
  });

  it('is a key a save can keep', () => {
    expect(isLearnableKey('rail')).toBe(true);
  });
});
