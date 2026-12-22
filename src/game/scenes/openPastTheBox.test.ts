import { describe, expect, it, vi } from 'vitest';
import type { TouchShortcut } from '../input/touchShortcuts';
import { WorldScene } from './WorldScene';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

type Opener = 'bag' | 'party' | 'map';

interface Driven {
  touchShortcuts(): readonly TouchShortcut[];
  openPastTheBox(): boolean;
}

/**
 * The real scene mid-raid with a line of Oak's up - "CHARMANDER's hurt! PACK
 * has a POTION." - and `pressed` the one key pressed this frame. `waiting` is
 * what else stands on the scene: a fight behind the box, a beat, a cast.
 */
function underABox(pressed: Opener | undefined, waiting: Record<string, unknown> = {}) {
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  const controls = { bag: { id: 'bag' }, party: { id: 'party' }, map: { id: 'map' } };
  const done: string[] = [];
  Object.assign(scene as object, {
    runSession: {},
    currentMap: { id: 'greystone-vale' },
    time: { now: 5_000 },
    oakRangAtMs: Number.NEGATIVE_INFINITY,
    momentLine: '',
    controls,
    keyPresses: { justPressed: (key: { id: string }) => key.id === pressed },
    spentPresses: { spendHeld: () => undefined },
    dialogBox: {
      visible: true,
      dismiss() {
        this.visible = false;
        done.push('box down');
      },
    },
    seatDialog: () => undefined,
    learnKey: (key: string) => done.push(`learnt ${key}`),
    openBag: () => done.push('PACK open'),
    openParty: () => done.push('TEAM open'),
    openMap: () => done.push('MAP open'),
    targetTile: null,
    ...waiting,
  });
  return { scene: scene as unknown as Driven, done };
}

const live = (scene: Driven): string[] => scene.touchShortcuts().filter((key) => !key.inert).map((key) => key.label);

describe('PACK, TEAM and MAP under a line of words', () => {
  /** The first-hour tester, 7 Dec 2026: Oak named PACK and greyed out the very key he named. */
  it('are live under a box that is only words', () => {
    expect(live(underABox(undefined).scene)).toEqual(['OAK', 'LOOK', 'PACK', 'TEAM', 'MAP']);
  });

  it('take the box down and open what they name', () => {
    for (const [key, opened] of [['bag', 'PACK open'], ['party', 'TEAM open'], ['map', 'MAP open']] as const) {
      const { scene, done } = underABox(key);
      expect(scene.openPastTheBox()).toBe(true);
      expect(done).toEqual(['box down', `learnt ${key}`, opened]);
    }
  });

  it('leave the box alone when none of them is pressed', () => {
    const { scene, done } = underABox(undefined);
    expect(scene.openPastTheBox()).toBe(false);
    expect(done).toEqual([]);
  });

  it('open the map at the end of a step under way, as M mid-step does', () => {
    const { scene, done } = underABox('map', { targetTile: { x: 4, y: 5 } });
    expect(scene.openPastTheBox()).toBe(true);
    expect(done).toEqual(['box down', 'learnt map']);
    expect((scene as unknown as { mapDue: boolean }).mapDue).toBe(true);
  });

  /** A press that took the box down would start the fight, the beat or the walk home, never open the pack. */
  it.each([
    ['a wild fight behind the line', { pendingWildBattle: { species: 'PIDGEY' } }],
    ['a trainer fight behind the line', { pendingTrainerBattle: { trainer: {}, isHunter: false } }],
    ['the result behind the line', { pendingResultScreen: true }],
    ['the walk home behind the line', { pendingHubTransition: true }],
    ['a nickname to ask', { pendingGiftNickname: {} }],
    ['a race to ask', { pendingRaceAsk: {} }],
    ['a purse to pick', { pendingRacePurse: true }],
    ['an authored beat', { cutscene: {} }],
    ['a cast', { fishing: {} }],
    ['a question', { trainerPrompt: {} }],
  ])('are dead, and take nothing down, with %s', (_what, waiting) => {
    const { scene, done } = underABox('bag', waiting);
    expect(live(scene)).toEqual(['OAK', 'LOOK']);
    expect(scene.openPastTheBox()).toBe(false);
    expect(done).toEqual([]);
  });

  /** "Fight BLUE for your POTION?" has no box of words under it, and left all three lit with nothing behind them. */
  it('are dead under a question on its own', () => {
    const { scene } = underABox(undefined, { trainerPrompt: {}, dialogBox: { visible: false } });
    expect(live(scene)).toEqual(['OAK', 'LOOK']);
  });
});
