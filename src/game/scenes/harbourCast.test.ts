import { beforeEach, describe, expect, it, vi } from 'vitest';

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


const seen = vi.hoisted(() => [] as string[]);

vi.mock('../audio/AudioManager', () => ({ audioManager: new Proxy({}, { get: () => (name?: string) => { if (name === 'fishBite' || name === 'rodCast') seen.push(name); } }) }));

vi.mock('../ui/TheCast', () => ({
  TheCast: class {
    public readonly landed = { x: 7, y: 9 };
    public constructor(_scene: unknown, from: { rod: string; far: number }) {
      seen.push(`${from.rod} cast ${from.far} out`);
    }
    public update = (): boolean => true;
    public bites = (species: string): void => void seen.push(`${species} on it`);
    public comesIn = (missedBy?: string): void => void seen.push(missedBy ? `wound in, and a ${missedBy} down there` : 'wound in');
    public destroy = (): void => undefined;
  },
}));

vi.mock('../ui/ReeledIn', () => ({
  ReeledIn: class {
    public constructor(_scene: unknown, caught: { species: string; isNew: boolean; water: { x: number } }) {
      seen.push(`${caught.species} held up${caught.isNew ? ' in the light' : ''}, from ${caught.water.x}`);
    }
    public letGo = (): void => void seen.push('let go');
    public destroy = (): void => undefined;
  },
}));

import { NOT_EVEN_A_NIBBLE, ON_THE_HOOK } from '../world/fishing';
import { BaseScene } from './BaseScene';

/** What each seat the box took was to keep clear of. */
const keptClearOf: unknown[] = [];

interface Driven {
  fishing: object | null;
  castInto(tile: { x: number; y: number }): void;
  advanceFishing(deltaMs: number): void;
}

/** A cast off the quay with the ANGLER's rod, answered and every line of it read. */
function cast({ bites = true, isNew = true, rods = {}, art = true }: { readonly bites?: boolean; readonly isNew?: boolean; readonly rods?: Readonly<Record<string, number>>; readonly art?: boolean } = {}): void {
  vi.spyOn(Math, 'random').mockReturnValue(bites ? 0.1 : 0.9);
  const scene = Object.create(BaseScene.prototype) as Driven;
  Object.assign(scene, {
    currentTile: { x: 5, y: 4 },
    facing: 'down',
    still: false,
    fishing: null,
    // Open water in front, two tiles of it.
    fishable: Array.from({ length: 12 }, (_row, y) => Array.from({ length: 12 }, () => y === 5 || y === 6)),
    partner: null,
    player: { stop: () => undefined, setFrame: () => undefined },
    textures: { exists: () => art },
    cameras: { main: { shake: () => undefined } },
    dialogBox: { showProgress: () => undefined },
    savedGame: { raidProgress: { harbourCatches: [] }, stash: { itemCount: (itemId: string) => rods[itemId] ?? 0 } },
    saveManager: { recordHarbourCatch: () => isNew },
    showHint: () => undefined,
    seatSpeech: (about: unknown) => void keptClearOf.push(about),
    say: (lines: readonly string[], about: unknown, then?: () => void, onLine?: (index: number) => void) => {
      keptClearOf.push(about);
      lines.forEach((line, index) => {
        seen.push(line);
        onLine?.(index);
      });
      then?.();
    },
  });
  scene.castInto({ x: 5, y: 5 });
  for (let spent = 0; scene.fishing && spent < 10_000; spent += 50) {
    scene.advanceFishing(50);
  }
  expect(scene.fishing).toBeNull();
}

describe('fishing off the quay', () => {
  beforeEach(() => {
    seen.length = 0;
    keptClearOf.length = 0;
    vi.restoreAllMocks();
  });

  it('casts his rod as far as there is water, and holds up what it was on the line that names it', () => {
    cast();
    expect(seen.slice(0, 7)).toEqual([
      'old-rod cast 2 out',
      'magikarp on it',
      'fishBite',
      ON_THE_HOOK,
      'You reeled in a Lv 5 MAGIKARP! It slips back into the harbour.',
      'wound in',
      'magikarp held up in the light, from 7',
    ]);
    expect(seen[7]).toContain("A new one for the ANGLER's book");
    expect(seen.slice(8)).toEqual(['wound in', 'let go']);
  });

  it('keeps the box off the float while something is on it, and off the catch once it is up', () => {
    cast();
    const water = [{ x: 5, y: 5 }, { x: 5, y: 6 }];
    expect(keptClearOf).toEqual([water, water, [{ x: 5, y: 3 }]]);
  });

  it('holds one the book already has up without the light', () => {
    cast({ isNew: false });
    expect(seen).toContain('magikarp held up, from 7');
  });

  it('casts a better rod of their own', () => {
    cast({ rods: { 'good-rod': 1 } });
    expect(seen[0]).toBe('good-rod cast 2 out');
  });

  it('is wound in on nothing', () => {
    cast({ bites: false });
    expect(seen).toEqual(['old-rod cast 2 out', 'wound in, and a magikarp down there', NOT_EVEN_A_NIBBLE]);
  });

  it('is the words alone when there is no picture of it to hold up', () => {
    cast({ art: false });
    expect(seen.some((each) => each.includes('held up'))).toBe(false);
    expect(seen).toContain('You reeled in a Lv 5 MAGIKARP! It slips back into the harbour.');
  });
});
