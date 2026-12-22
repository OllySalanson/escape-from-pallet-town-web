import { beforeEach, describe, expect, it, vi } from 'vitest';
import { audioManager } from '../audio/AudioManager';
import { onSkipPress } from '../cutscene/skipPresses';
import type { ExtractionReport } from '../run/extractionReport';
import { RideHomeScene } from './RideHomeScene';

vi.mock('phaser', () => ({
  default: { Scene: class {}, Scale: { Events: {} }, Scenes: { Events: { SHUTDOWN: 'shutdown' } }, GameObjects: { Container: class {} }, Input: { Keyboard: { JustDown: () => false } } },
}));

/**
 * The ride home is a treat and never a wait: it ends by itself, any key or press
 * ends it sooner, and whichever it was the same report reaches its card, once.
 */
const REPORT = { outcome: 'ESCAPED' } as unknown as ExtractionReport;
const PLACE = { the: 'place' };

interface Riding {
  readonly scene: RideHomeScene;
  readonly start: ReturnType<typeof vi.fn>;
  readonly painted: { ms: number; of: number }[];
  readonly key: (key: string, repeat?: boolean) => void;
  readonly press: () => void;
}

function riding({ pictures = true, paintMs = 0 } = {}): Riding {
  const scene = Object.create(RideHomeScene.prototype) as RideHomeScene;
  const start = vi.fn();
  const painted: { ms: number; of: number }[] = [];
  Object.assign(scene as unknown as Record<string, unknown>, {
    scene: { start },
    arrived: { report: REPORT, place: PLACE, ride: 'bike' },
    ms: 0,
    lit: 0,
    lengthMs: 2_500,
    lands: [1_100, 1_600, 2_100],
    leaving: false,
    seen: true,
    paintMs,
    rested: false,
    game: { loop: { rawDelta: 0 } },
    // The pictures need a browser: what is held here is when it ends and what it hands on.
    painter: pictures ? { comes: 3 } : null,
    canvas: null,
    draw: function draw(this: { ms: number; lengthMs: number }) {
      painted.push({ ms: this.ms, of: this.lengthMs });
    },
  });
  const heard = new Map<string, (event: { key: string; repeat: boolean }) => void>();
  const on = (name: string, call: (event: { key: string; repeat: boolean }) => void): void => void heard.set(name, call);
  Object.assign(scene as unknown as Record<string, unknown>, { input: { on, keyboard: { on } }, events: { once: vi.fn() } });
  onSkipPress(scene, () => (scene as unknown as { hurry(): void }).hurry());
  const send = (name: string, key = '', repeat = false): void => heard.get(name)?.({ key, repeat });
  return { scene, start, painted, key: (key, repeat) => send('keydown', key, repeat), press: () => send('pointerdown') };
}

const run = (scene: RideHomeScene, ms: number, step = 100): void => {
  (scene as unknown as { game: { loop: { rawDelta: number } } }).game.loop.rawDelta = step;
  for (let at = 0; at < ms; at += step) {
    scene.update();
  }
};

describe('the ride home', () => {
  const sounded: string[] = [];
  beforeEach(() => {
    sounded.length = 0;
    vi.spyOn(audioManager, 'play').mockImplementation((name) => {
      sounded.push(name);
      return true;
    });
  });

  it('ends by itself at the result, once, on frames as long as test mode’s', () => {
    const { scene, start } = riding();
    run(scene, 2_400);
    expect(start).not.toHaveBeenCalled();
    run(scene, 1_000);
    expect(start).toHaveBeenCalledExactlyOnceWith('extraction', { report: REPORT, place: PLACE });
  });

  it('sounds each light as it comes on, the last of them its own', () => {
    const { scene } = riding();
    run(scene, 3_000);
    expect(sounded).toEqual(['homeLight', 'homeLight', 'homeLightLast']);
  });

  it('ends on any key or press, with every light on in the picture the result stands before', () => {
    for (const end of [(on: Riding) => on.key('ArrowDown'), (on: Riding) => on.key(' '), (on: Riding) => on.press()]) {
      const on = riding();
      run(on.scene, 500);
      end(on);
      end(on);
      expect(on.start).toHaveBeenCalledTimes(1);
      expect(on.painted.at(-1)).toEqual({ ms: 2_500, of: 2_500 });
    }
  });

  it('does not end on the step that walked them out: a key held down, or one pressed as it opens; nor on F, which is FEEDBACK', () => {
    const { scene, start, key } = riding();
    run(scene, 200);
    key('ArrowLeft');
    run(scene, 300);
    key('ArrowLeft', true);
    key('f');
    expect(start).not.toHaveBeenCalled();
  });

  it('is as long on a slow phone as on a fast one, painting every other frame there', () => {
    const { scene, start, painted } = riding({ paintMs: 30 });
    run(scene, 2_400, 60);
    expect(start).not.toHaveBeenCalled();
    expect(painted.length).toBe(20);
    run(scene, 120, 60);
    expect(start).toHaveBeenCalledTimes(1);
    expect(painted.at(-1)).toEqual({ ms: 2_500, of: 2_500 });
  });

  it('begins at its beginning, however long it took to get ready', () => {
    const { scene, painted } = riding();
    Object.assign(scene as unknown as Record<string, unknown>, { seen: false });
    run(scene, 400, 400);
    expect(painted).toEqual([{ ms: 0, of: 2_500 }]);
    run(scene, 100);
    expect(painted.at(-1)).toEqual({ ms: 100, of: 2_500 });
  });

  it('goes straight on where there is nothing to paint it from', () => {
    const { scene, start } = riding({ pictures: false });
    scene.update();
    expect(start).toHaveBeenCalledExactlyOnceWith('extraction', { report: REPORT, place: PLACE });
  });
});
