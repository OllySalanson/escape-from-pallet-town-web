import { describe, expect, it, vi } from 'vitest';
import { RunManager } from '../run';
import { Pokemon, BULBASAUR } from '../pokemon';
import { FIRST_CONTRACT } from '../objectives/contracts';
import { OAK_RING_SHAKE_MS, type OakNews } from '../objectives/oakRings';
import { HUNTER_WARNING_ARRIVAL_MS, HUNTER_WARNING_DISTANCE } from '../world/hunterWarning';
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
// Nor is how his call is drawn (`ui/oakCall.ts`): a stand-in that keeps what it was told.
vi.mock('../ui/oakCall', () => ({
  OakCall: class {
    public mode: 'down' | 'ringing' | 'saying' = 'down';
    public line: unknown = null;
    get saying(): boolean {
      return this.mode === 'saying';
    }
    get ringing(): boolean {
      return this.mode === 'ringing';
    }
    ring(): void {
      this.mode = 'ringing';
    }
    say(line: unknown): void {
      this.mode = 'saying';
      this.line = line;
    }
    dismiss(): void {
      this.mode = 'down';
    }
    hide(): void {
      this.mode = 'down';
    }
    update(): void {}
  },
}));
vi.mock('../objectives/oakWireless', async (original) => ({
  ...(await original<typeof OakWirelessModule>()),
  buildWireless: () => ON_THE_SET,
}));

const ON_THE_SET = [
  { id: 'job', name: 'THE CASE', tone: 'gold', say: 'Up the road.' },
  { id: 'home', name: 'WAY HOME', tone: 'green', icon: 'ride-bike', say: 'A bike, to the west. Hop on!' },
  { id: 'hunter', name: 'A HUNTER', tone: 'red', unmet: true, say: "Far off, east. Hasn't seen you yet." },
  { id: 'you', name: 'YOU', figure: 'player', say: 'Under a minute left. Get home!' },
];

interface Driven {
  listenForOakNews(remainingMs: number, contractSteps: readonly string[]): void;
  touchShortcuts(): readonly TouchShortcut[];
  callOak(): void;
  answerOaksRing(): boolean;
  tendOaksCall(deltaMs: number): void;
  oakCall?: { readonly mode: string; readonly line: unknown };
  runSession: { oak?: { calls: number; asked?: string; follows?: string; rang?: readonly OakNews[]; ringing?: OakNews } };
  wireless: unknown;
  time: { now: number };
  packCameOutAtMs: number;
  moment?: unknown;
  hunterStepsAway: () => number | null;
  hunterLostYou: () => boolean;
  cutscene?: unknown;
}

/** The real scene mid-raid on a five-minute clock, with a pack that has or has not come out. */
function raiding(pack: { cameOut: boolean } | undefined = { cameOut: false }): Driven {
  const manager = new RunManager();
  manager.startRun({ party: [new Pokemon(BULBASAUR, 5)], items: [] }, { mapId: 'greystone-vale', durationMs: 300_000 });
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  Object.assign(scene as object, {
    currentMap: { id: 'greystone-vale' },
    runSession: { manager, plan: { contract: FIRST_CONTRACT } },
    hunterPackHere: () => pack,
    hunterArrived: null,
    oakRangAtMs: Number.NEGATIVE_INFINITY,
    packCameOutAtMs: Number.NEGATIVE_INFINITY,
    hunterState: { defeated: false },
    hunterStepsAway: () => null,
    hunterLostYou: () => false,
    time: { now: 5_000 },
    dialogBox: { visible: false },
    momentLine: '',
    wirelessContext: () => ({ compassOut: false, mast: false }),
    showIdlePose: () => undefined,
    walkingTexture: () => 'player',
  });
  return scene as unknown as Driven;
}

const oakKey = (scene: Driven): TouchShortcut | undefined => scene.touchShortcuts().find((key) => key.code === 'KeyO');

describe('Oak rings (objectives/oakRings.ts)', () => {
  it('does not ring while there is no news', () => {
    const scene = raiding();
    scene.listenForOakNews(240_000, []);
    expect(scene.runSession.oak).toBeUndefined();
    expect(oakKey(scene)?.ringing).toBeUndefined();
  });

  it("lets the hunters come out first: no light and no ring until the screen's edge has done with its red", () => {
    const pack = { cameOut: false };
    const scene = raiding(pack);
    pack.cameOut = true;
    scene.packCameOutAtMs = scene.time.now;
    scene.listenForOakNews(240_000, []);
    scene.time.now += HUNTER_WARNING_ARRIVAL_MS - 1;
    scene.listenForOakNews(238_300, []);
    expect(scene.runSession.oak).toBeUndefined();
    expect(oakKey(scene)?.ringing).toBeUndefined();
    scene.time.now += 1;
    scene.listenForOakNews(238_200, []);
    expect(scene.runSession.oak).toEqual({ calls: 0, rang: ['hunter'], ringing: 'hunter' });
    // Lit, and shaking for the length of the ring.
    expect(oakKey(scene)?.ringing).toBe('ring');
    scene.time.now += OAK_RING_SHAKE_MS;
    expect(oakKey(scene)?.ringing).toBe('lit');
    // Asked again, it has already rung.
    scene.listenForOakNews(237_000, []);
    expect(oakKey(scene)?.ringing).toBe('lit');
  });

  it('keeps any news while a hunter is being looked at or is close behind, and gives it once they are not', () => {
    const scene = raiding({ cameOut: true });
    const quiet = (): void => {
      scene.listenForOakNews(60_000, []);
      expect(scene.runSession.oak).toBeUndefined();
    };
    scene.moment = {};
    quiet();
    scene.moment = null;
    scene.hunterStepsAway = () => HUNTER_WARNING_DISTANCE;
    quiet();
    // Somebody is talking: his plate would only wait under the box.
    scene.hunterStepsAway = () => null;
    scene.cutscene = {};
    quiet();
    scene.cutscene = undefined;
    // Shaken off, as near as ever.
    scene.hunterStepsAway = () => 2;
    scene.hunterLostYou = () => true;
    scene.listenForOakNews(60_000, []);
    expect(scene.runSession.oak?.ringing).toBe('clock');
  });

  it('goes down for a hunter who comes while he rings, key and all, and is back once they are gone', () => {
    const scene = raiding();
    scene.listenForOakNews(240_000, FIRST_CONTRACT.markers.map((marker) => marker.id));
    expect(scene.oakCall?.mode).toBe('ringing');
    scene.hunterStepsAway = () => 5;
    scene.tendOaksCall(16);
    expect(scene.oakCall?.mode).toBe('down');
    expect(oakKey(scene)?.ringing).toBeUndefined();
    // Still answered by O, for whoever saw it.
    expect(scene.runSession.oak?.ringing).toBe('job');
    scene.hunterStepsAway = () => null;
    scene.tendOaksCall(16);
    expect(scene.oakCall?.mode).toBe('ringing');
    expect(oakKey(scene)?.ringing).toBeDefined();
  });

  it('does not come up again for news that was answered while the hunter was there', () => {
    const scene = raiding();
    scene.listenForOakNews(240_000, FIRST_CONTRACT.markers.map((marker) => marker.id));
    scene.hunterStepsAway = () => 5;
    scene.tendOaksCall(16);
    expect(scene.answerOaksRing()).toBe(true);
    scene.hunterStepsAway = () => null;
    scene.tendOaksCall(16);
    expect(scene.oakCall?.mode).toBe('saying');
  });

  it('rings once for a job that is done and once for the last minute, one after the other', () => {
    const scene = raiding();
    scene.listenForOakNews(240_000, FIRST_CONTRACT.markers.map((marker) => marker.id));
    expect(scene.runSession.oak?.ringing).toBe('job');
    scene.listenForOakNews(60_000, FIRST_CONTRACT.markers.map((marker) => marker.id));
    expect(scene.runSession.oak).toEqual({ calls: 0, rang: ['job', 'clock'], ringing: 'clock' });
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

  it('brings his face up with the ring', () => {
    const scene = raiding({ cameOut: true });
    scene.listenForOakNews(240_000, []);
    expect(scene.oakCall?.mode).toBe('ringing');
  });

  it('answered while he rings, says his one line and stops nothing: no set, and the light goes out', () => {
    const scene = raiding({ cameOut: true });
    scene.listenForOakNews(240_000, []);
    expect(scene.answerOaksRing()).toBe(true);
    expect(scene.wireless).toBeUndefined();
    expect(scene.oakCall?.mode).toBe('saying');
    expect(scene.oakCall?.line).toEqual({ name: 'A HUNTER', tone: 'red', picture: { pin: 'red' }, say: "Far off, east. Hasn't seen you yet." });
    // The set has not been called: its first call still sweeps the dial, and it opens on what he said.
    expect(scene.runSession.oak).toEqual({ calls: 0, asked: 'hunter', rang: ['hunter'] });
    expect(oakKey(scene)?.ringing).toBeUndefined();
    // O again puts his line away, and after that O is the set's.
    expect(scene.answerOaksRing()).toBe(true);
    expect(scene.oakCall?.mode).toBe('down');
    expect(scene.answerOaksRing()).toBe(false);
  });

  it("heads the way home with its name and the clock with the player's own face", () => {
    const scene = raiding();
    scene.listenForOakNews(240_000, FIRST_CONTRACT.markers.map((marker) => marker.id));
    scene.answerOaksRing();
    expect(scene.oakCall?.line).toMatchObject({ name: 'WAY HOME', tone: 'green', picture: { icon: 'ride-bike' } });
    scene.answerOaksRing();
    scene.listenForOakNews(60_000, FIRST_CONTRACT.markers.map((marker) => marker.id));
    scene.answerOaksRing();
    expect(scene.oakCall?.line).not.toHaveProperty('name');
    expect(scene.oakCall?.line).toMatchObject({ picture: { face: { key: 'player' } }, say: 'Under a minute left. Get home!' });
  });

  it("is not Oak's to answer under a box, where the box is what is being read", () => {
    const scene = raiding({ cameOut: true });
    scene.listenForOakNews(240_000, []);
    Object.assign(scene as object, { dialogBox: { visible: true } });
    expect(scene.answerOaksRing()).toBe(false);
    expect(scene.runSession.oak?.ringing).toBe('hunter');
  });

  it('with no news, O is the set\'s as it always was', () => {
    const scene = raiding();
    expect(scene.answerOaksRing()).toBe(false);
    expect(scene.oakCall).toBeUndefined();
  });

  it('leaves every other key as it was', () => {
    const scene = raiding({ cameOut: true });
    scene.listenForOakNews(240_000, []);
    expect(scene.touchShortcuts().filter((key) => key.ringing !== undefined).map((key) => key.code)).toEqual(['KeyO']);
  });
});
