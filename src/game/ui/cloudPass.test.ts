import { readFile } from 'node:fs/promises';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Core: { Events: { POST_RENDER: 'postrender' } } },
}));

import { CLOUD_PASS_CLASS, CLOUD_PASS_OUT_MS, cloudPassLanded, cloudPassUp, passThroughCloud } from './cloudPass';

/** A page element as far as the pass uses one: its style, its children and its animations. */
class FakeElement {
  readonly style: Record<string, string> = {};
  readonly children: FakeElement[] = [];
  readonly animations: { keyframes: unknown; options: Record<string, unknown>; finish: () => void }[] = [];
  className = '';
  width = 0;
  height = 0;
  parent: FakeElement | null = null;

  get parentElement(): FakeElement | null {
    return this.parent;
  }

  setAttribute(): void {}

  append(...children: FakeElement[]): void {
    for (const child of children) {
      child.parent = this;
      this.children.push(child);
    }
  }

  remove(): void {
    if (this.parent) {
      this.parent.children.splice(this.parent.children.indexOf(this), 1);
      this.parent = null;
    }
  }

  animate(keyframes: unknown, options: Record<string, unknown>): { finished: Promise<void> } {
    let finish = (): void => {};
    const finished = new Promise<void>((resolve) => {
      finish = resolve;
    });
    this.animations.push({ keyframes, options, finish });
    return { finished };
  }

  getContext(): object {
    return { putImageData() {}, createPattern: () => ({}), fillRect() {}, translate() {}, scale() {}, fillStyle: null };
  }
}

/** The game as the pass sees it: the canvas's box, the stage's size and zoom, and its post-render event. */
function fakeGame() {
  const app = new FakeElement();
  const canvas = new FakeElement();
  app.append(canvas);
  const listeners = new Set<() => void>();
  const game = {
    canvas,
    scale: { zoom: 3, width: 400, height: 240 },
    events: {
      on: (_event: string, listener: () => void) => listeners.add(listener),
      off: (_event: string, listener: () => void) => listeners.delete(listener),
    },
  };
  const draw = (): void => [...listeners].forEach((listener) => listener());
  const cloud = (): FakeElement | undefined => app.children.find((child) => child.className === CLOUD_PASS_CLASS);
  return { game: game as never, app, draw, cloud };
}

/** Lands the pass and lets it clear, so the next test starts with no cloud up. */
async function clearAway({ draw, cloud }: ReturnType<typeof fakeGame>): Promise<void> {
  const element = cloud();
  cloudPassLanded();
  draw();
  element?.animations.at(-1)?.finish();
  await vi.advanceTimersByTimeAsync(0);
}

describe('the cloud the title passes through', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('document', { createElement: () => new FakeElement() });
    vi.stubGlobal('HTMLElement', FakeElement);
    vi.stubGlobal('ImageData', class {});
  });

  afterEach(() => {
    expect(cloudPassUp()).toBe(false);
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('covers the game until the scene it went to has been built and drawn, then clears and is gone', async () => {
    const { game, app, draw, cloud } = fakeGame();
    expect(passThroughCloud(game, 'day', false)).toBe(true);
    const element = cloud();
    expect(element).toBeDefined();
    expect(cloudPassUp()).toBe(true);
    // Two layers of the sheet over the game's own box, coming in.
    expect(element?.children).toHaveLength(2);
    expect(element?.animations[0].keyframes).toEqual([{ opacity: 0 }, { opacity: 1 }]);

    // Frames drawn while the next scene is still being built change nothing.
    draw();
    await vi.advanceTimersByTimeAsync(5_000);
    expect(element?.animations).toHaveLength(1);
    expect(cloudPassUp()).toBe(true);

    // Built, but not drawn yet: still covered.
    cloudPassLanded();
    expect(element?.animations).toHaveLength(1);
    // Drawn under the cloud: it clears, and stays up until it has.
    draw();
    expect(element?.animations[1].keyframes).toEqual([{ opacity: 1 }, { opacity: 0 }]);
    expect(element?.animations[1].options.duration).toBe(CLOUD_PASS_OUT_MS);
    expect(cloudPassUp()).toBe(true);

    element?.animations[1].finish();
    await vi.advanceTimersByTimeAsync(0);
    expect(cloud()).toBeUndefined();
    expect(app.children).toHaveLength(1);
    expect(cloudPassUp()).toBe(false);
  });

  it('drifts in whole game pixels, a repeat of the sheet at a time, and not at all for a player who asked for less motion', async () => {
    const moving = fakeGame();
    passThroughCloud(moving.game, 'night', false);
    const [far, near] = moving.cloud()?.children ?? [];
    expect(far.animations[0].options).toMatchObject({ easing: 'steps(256)', iterations: Infinity });
    expect(far.animations[0].keyframes).toEqual([{ transform: 'translate(0px, 0px)' }, { transform: 'translate(-768px, 0px)' }]);
    expect(near.animations[0].keyframes).toEqual([{ transform: 'translate(0px, 0px)' }, { transform: 'translate(768px, 768px)' }]);
    // The layer is the screen and a repeat more, at the game's zoom.
    expect(far.width).toBe(400 + 256);
    expect(far.style.width).toBe(`${(400 + 256) * 3}px`);
    expect(far.style.imageRendering).toBe('pixelated');
    await clearAway(moving);
  });

  it('never stays over the game, even if the scene it went to never says it has landed', async () => {
    const { game, cloud } = fakeGame();
    passThroughCloud(game, 'dusk', true);
    const element = cloud();
    expect(element?.children.every((layer) => layer.animations.length === 0)).toBe(true);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(element?.animations.at(-1)?.keyframes).toEqual([{ opacity: 1 }, { opacity: 0 }]);
    element?.animations.at(-1)?.finish();
    await vi.advanceTimersByTimeAsync(0);
    expect(cloudPassUp()).toBe(false);
  });

  it('is nothing at all where the page cannot animate a layer', () => {
    vi.stubGlobal('HTMLElement', class {});
    const { game, app } = fakeGame();
    expect(passThroughCloud(game, 'day', false)).toBe(false);
    expect(app.children).toHaveLength(1);
    expect(cloudPassUp()).toBe(false);
    // Nor off a page at all, where the game is not asked anything.
    vi.stubGlobal('document', undefined);
    expect(passThroughCloud(undefined as never, 'day', false)).toBe(false);
  });

  it("is drawn from a sheet that brings none of the game with it, since the title draws it before the game's later part is here", async () => {
    const source = await readFile(new URL('../base/cloudSheet.ts', import.meta.url), 'utf8');
    const imports = [...source.matchAll(/^import (?!type).*from '([^']+)';$/gm)].map((match) => match[1]);
    expect(imports).toEqual(['./arenaHall']);
    // The hall reads its gate's numbers, and the gate reads nothing.
    const hall = await readFile(new URL('../base/arenaHall.ts', import.meta.url), 'utf8');
    expect([...hall.matchAll(/^import (?!type).*from '([^']+)';$/gm)].map((match) => match[1])).toEqual(['./railGate']);
    const gate = await readFile(new URL('../base/railGate.ts', import.meta.url), 'utf8');
    expect(gate).not.toMatch(/^import (?!type)/m);
  });
});
