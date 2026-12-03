import { describe, expect, it, vi } from 'vitest';
import { RunManager } from '../run';
import { Pokemon, BULBASAUR } from '../pokemon';
import { FIRST_CONTRACT } from '../objectives/contracts';
import { OAK_RING_AFTER_STING_MS, OAK_RING_SHAKE_MS, type OakNews } from '../objectives/oakRings';
import type * as OakWirelessModule from '../objectives/oakWireless';
import type { TouchShortcut } from '../input/touchShortcuts';
import { WorldScene } from './WorldScene';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));
// The set itself is not under test here: a stand-in that opens on the key it is told to.
vi.mock('../ui/OakWireless', () => ({
  OakWireless: class {
    private readonly options: { readonly things: readonly { readonly id: string }[]; readonly opensOn: string };
    constructor(_scene: unknown, options: { readonly things: readonly { readonly id: string }[]; readonly opensOn: string }) {
      this.options = options;
    }
    current(): { readonly id: string } | undefined {
      return this.options.things.find((thing) => thing.id === this.options.opensOn);
    }
    destroy(): void {}
  },
}));
vi.mock('../objectives/oakWireless', async (original) => ({
  ...(await original<typeof OakWirelessModule>()),
  buildWireless: () => ON_THE_SET,
}));

const ON_THE_SET = [
  { id: 'job', name: 'SEALED DISPATCH', tone: 'gold' },
  { id: 'home', name: 'WAY HOME', tone: 'green' },
  { id: 'hunter', name: 'A HUNTER', tone: 'red' },
  { id: 'you', name: 'YOU' },
];

interface Driven {
  listenForOakNews(remainingMs: number, contractSteps: readonly string[]): void;
  touchShortcuts(): readonly TouchShortcut[];
  callOak(): void;
  runSession: { oak?: { calls: number; asked?: string; follows?: string; rang?: readonly OakNews[]; ringing?: OakNews } };
  wireless: unknown;
  time: { now: number };
}

/** The real scene mid-raid on a five-minute clock, with a pack that has or has not come out. */
function raiding(pack: { cameOut: boolean } | undefined = { cameOut: false }): Driven & { readonly timers: { readonly delayMs: number; readonly run: () => void }[] } {
  const manager = new RunManager();
  manager.startRun({ party: [new Pokemon(BULBASAUR, 5)], items: [] }, { mapId: 'greystone-vale', durationMs: 300_000 });
  const timers: { delayMs: number; run: () => void }[] = [];
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  Object.assign(scene as object, {
    currentMap: { id: 'greystone-vale' },
    runSession: { manager, plan: { contract: FIRST_CONTRACT } },
    hunterPackHere: () => pack,
    hunterArrived: null,
    oakRangAtMs: Number.NEGATIVE_INFINITY,
    time: { now: 5_000, delayedCall: (delayMs: number, run: () => void) => timers.push({ delayMs, run }) },
    dialogBox: { visible: false },
    momentLine: '',
    wirelessContext: () => ({ compassOut: false, mast: false }),
    showIdlePose: () => undefined,
    walkingTexture: () => 'player',
    timers,
  });
  return scene as unknown as Driven & { readonly timers: { readonly delayMs: number; readonly run: () => void }[] };
}

const oakKey = (scene: Driven): TouchShortcut | undefined => scene.touchShortcuts().find((key) => key.code === 'KeyO');

describe('Oak rings (objectives/oakRings.ts)', () => {
  it('does not ring while there is no news', () => {
    const scene = raiding();
    scene.listenForOakNews(240_000, []);
    expect(scene.runSession.oak).toBeUndefined();
    expect(oakKey(scene)?.ringing).toBeUndefined();
    expect(scene.timers).toEqual([]);
  });

  it("lights Oak's key at once when the hunters come out, and rings and shakes it after their own sting", () => {
    const pack = { cameOut: false };
    const scene = raiding(pack);
    pack.cameOut = true;
    scene.listenForOakNews(240_000, []);
    expect(scene.runSession.oak).toEqual({ calls: 0, rang: ['hunter'], ringing: 'hunter' });
    expect(scene.timers.map((timer) => timer.delayMs)).toEqual([OAK_RING_AFTER_STING_MS]);
    // Lit now; shaking only once the ring sounds, and for the length of it.
    expect(oakKey(scene)?.ringing).toBe('lit');
    scene.time.now += OAK_RING_AFTER_STING_MS;
    expect(oakKey(scene)?.ringing).toBe('ring');
    scene.time.now += OAK_RING_SHAKE_MS;
    expect(oakKey(scene)?.ringing).toBe('lit');
    // Asked again the next frame, it has already rung.
    scene.listenForOakNews(239_900, []);
    expect(scene.timers).toHaveLength(1);
  });

  it('rings once for a job that is done and once for the last minute, with no wait', () => {
    const scene = raiding();
    scene.listenForOakNews(240_000, FIRST_CONTRACT.markers.map((marker) => marker.id));
    expect(scene.runSession.oak?.ringing).toBe('job');
    scene.listenForOakNews(60_000, FIRST_CONTRACT.markers.map((marker) => marker.id));
    expect(scene.runSession.oak).toEqual({ calls: 0, rang: ['job', 'clock'], ringing: 'clock' });
    expect(scene.timers.map((timer) => timer.delayMs)).toEqual([0, 0]);
    expect(oakKey(scene)?.ringing).toBe('ring');
  });

  it('keeps quiet while the set is up: Oak is already being asked', () => {
    const scene = raiding({ cameOut: true });
    scene.wireless = {};
    scene.listenForOakNews(240_000, []);
    expect(scene.runSession.oak).toBeUndefined();
  });

  it('answered, opens the set on what the news was about and puts the light out', () => {
    const scene = raiding({ cameOut: true });
    scene.listenForOakNews(240_000, []);
    scene.callOak();
    expect(scene.runSession.oak).toEqual({ calls: 1, asked: 'hunter', rang: ['hunter'] });
    expect(oakKey(scene)?.ringing).toBeUndefined();
  });

  it('leaves every other key as it was', () => {
    const scene = raiding({ cameOut: true });
    scene.listenForOakNews(240_000, []);
    expect(scene.touchShortcuts().filter((key) => key.ringing !== undefined).map((key) => key.code)).toEqual(['KeyO']);
  });
});
