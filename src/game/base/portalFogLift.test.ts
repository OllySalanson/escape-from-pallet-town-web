import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {}, Graphics: class {}, Image: class {} },
    Math: { Clamp: (value: number, min: number, max: number) => Math.min(max, Math.max(min, value)) },
  },
}));

import { ArenaView } from './arenaView';
import { ArenaPortalView, type LiftedStep, type PortalSource } from './arenaPortalView';
import { portalShapeFor } from './arenaPortal';

/** The browser's ImageData, as far as the portal uses it. */
class StandInImageData {
  public readonly data: Uint8ClampedArray;
  public readonly width: number;
  public readonly height: number;

  public constructor(dataOrWidth: Uint8ClampedArray | number, width: number, height?: number) {
    if (typeof dataOrWidth === 'number') {
      this.width = dataOrWidth;
      this.height = width;
      this.data = new Uint8ClampedArray(dataOrWidth * width * 4);
    } else {
      this.data = dataOrWidth;
      this.width = width;
      this.height = height ?? dataOrWidth.length / 4 / width;
    }
  }
}
vi.stubGlobal('ImageData', StandInImageData);

/** A seeded run of numbers from 0 to 1. */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
}

const FLOOR = 160;

/** The pit's floor canvas: seeded ground, read by `getImageData` as a canvas is. */
function floorCanvas(): { readonly width: number; readonly height: number; getContext(): { getImageData(): ImageData } } {
  const next = seeded(3);
  const data = new Uint8ClampedArray(FLOOR * FLOOR * 4);
  for (let at = 0; at < data.length; at += 1) {
    data[at] = at % 4 === 3 ? 255 : Math.floor(next() * 256);
  }
  return {
    width: FLOOR,
    height: FLOOR,
    getContext: () => ({ getImageData: () => new ImageData(data.slice(), FLOOR, FLOOR) }),
  };
}

interface Lifting {
  thinTheFog(steps: number): LiftedStep | null;
  liftTheRest(): LiftedStep | null;
  liftingPatch(): { readonly pixels: ImageData; readonly left: number; readonly top: number } | null;
}

/** An arena with old cloud over part of its floor, each pixel of it going at its own share of the way through. */
function arenaLifting(): Lifting {
  const next = seeded(5);
  const width = 90;
  const height = 70;
  const pixels = new ImageData(width, height);
  const goneAt = new Float32Array(width * height);
  for (let at = 0; at < goneAt.length; at += 1) {
    // Some of the patch was never cloud, as the patch is a box round what was.
    pixels.data.set([180, 184, 200, next() < 0.85 ? 255 : 0], at * 4);
    // A few go only with the last step, as a pixel scattered to the very end of the thinning does.
    goneAt[at] = next() < 0.03 ? 1 : next();
  }
  const arena = Object.create(ArenaView.prototype) as Record<string, unknown>;
  Object.assign(arena, {
    scene: { textures: { remove: () => undefined } },
    lifting: {
      image: { destroy: () => undefined },
      texture: { context: { putImageData: () => undefined }, refresh: () => undefined },
      pixels,
      goneAt,
      left: 30,
      top: 44,
      step: 0,
    },
  });
  return arena as unknown as Lifting;
}

interface Portal {
  refreshFloor(glint?: boolean, lifted?: LiftedStep | null): void;
  readonly glints: Map<number, number>;
  readonly shown: Uint8ClampedArray[];
}

/** A portal open over the floor, its picture caught each time it is put on its canvas. */
function portalOver(canvas: ReturnType<typeof floorCanvas>, arena: Lifting): Portal {
  const shape = portalShapeFor({ left: 0, top: 0, width: 390, height: 600 })!;
  const shown: Uint8ClampedArray[] = [];
  const source = { floorTexture: 'floor', mapSpan: 130, lifting: () => arena.liftingPatch() } as unknown as PortalSource;
  const view = Object.create(ArenaPortalView.prototype) as Record<string, unknown>;
  Object.assign(view, {
    scene: { textures: { get: () => ({ getSourceImage: () => canvas }) } },
    source,
    shape,
    glints: new Map<number, number>(),
    mistPixels: null,
    drawn: null,
    square: null,
    shown,
    floorCanvas: { context: { putImageData: (picture: ImageData) => shown.push(picture.data.slice()) }, refresh: () => undefined },
  });
  const opened = view as unknown as { condensedFloor(source: PortalSource, shape: unknown): ImageData; floorBase: ImageData | null };
  opened.floorBase = opened.condensedFloor(source, shape);
  return view as unknown as Portal;
}

describe('the portal while the cloud lifts off the floor under it', () => {
  it.each([false, true])(
    'shows each step laid on the floor it read what reading the whole floor again shows (glint %s)',
    (glint) => {
      const canvas = floorCanvas();
      const arena = arenaLifting();
      const relaid = portalOver(canvas, arena);
      const read = portalOver(canvas, arena);
      const steps = 12;
      let laid = 0;
      for (let step = 0; step < steps; step += 1) {
        const lifted = arena.thinTheFog(steps);
        laid += lifted ? 1 : 0;
        relaid.refreshFloor(glint, lifted);
        read.refreshFloor(glint, null);
        expect(relaid.shown.at(-1)).toEqual(read.shown.at(-1));
        expect([...relaid.glints]).toEqual([...read.glints]);
      }
      // Every step is laid on, the last taking whatever was left.
      expect(laid).toBe(steps);
      expect(arena.liftingPatch()).toBeNull();
      // And something was lifted that the eye can see.
      expect(read.shown[0]).not.toEqual(read.shown.at(-1));
    },
  );

  it('shows the floor with no cloud on it once a lift cut short takes the rest at once', () => {
    const canvas = floorCanvas();
    const arena = arenaLifting();
    const relaid = portalOver(canvas, arena);
    const read = portalOver(canvas, arena);
    for (let step = 0; step < 5; step += 1) {
      relaid.refreshFloor(false, arena.thinTheFog(12));
    }
    relaid.refreshFloor(false, arena.liftTheRest());
    expect(arena.liftingPatch()).toBeNull();
    expect(arena.liftTheRest()).toBeNull();
    read.refreshFloor(false, null);
    expect(relaid.shown.at(-1)).toEqual(read.shown.at(-1));
  });
});
