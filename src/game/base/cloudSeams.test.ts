import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    BlendModes: { MULTIPLY: 2, ADD: 1 },
    Math: { Linear: (from: number, to: number, t: number) => from + (to - from) * t },
  },
}));

import { HARBOUR_CLOUD_DEPTH } from '../world/depths';
import { HarbourCloudView } from './harbourCloudView';

/** A picture drawn or destroyed, at a depth, as the view sets it. */
const drawn = (depth: number) => ({
  depth,
  destroyed: false,
  setDepth(next: number) {
    this.depth = next;
    return this;
  },
  destroy() {
    this.destroyed = true;
  },
});

interface Driven {
  breathe(banks: readonly number[], callbacks: { opened: () => void }): void;
  pictures: { bank: number; layers: { key: string; image: ReturnType<typeof drawn>; wash: ReturnType<typeof drawn> | null }[] }[];
  wobbling: unknown;
  breath: unknown;
}

/**
 * The harbour with `lifted` banks gone and the next two still shut, each a
 * picture painted for that count, and what painting does next written down.
 */
function harbour() {
  const painted: number[] = [];
  const order: string[] = [];
  const going = { bank: 2, layers: [{ key: 'going', image: drawn(HARBOUR_CLOUD_DEPTH), wash: drawn(HARBOUR_CLOUD_DEPTH + 0.001) }] };
  const shut = { bank: 3, layers: [{ key: 'shut', image: drawn(HARBOUR_CLOUD_DEPTH), wash: drawn(HARBOUR_CLOUD_DEPTH + 0.001) }] };
  const view = Object.create(HarbourCloudView.prototype) as HarbourCloudView;
  Object.assign(view as object, {
    scene: { textures: { get: () => null }, add: { graphics: () => ({ setDepth: () => undefined }) } },
    still: true,
    breath: null,
    freeze: null,
    callbacks: null,
    pictures: [going, shut],
    wobbling: shut,
    wobbleMs: 120,
    flags: { fall: () => undefined },
    paintBanks(lifted: number) {
      painted.push(lifted);
      order.push(`paint ${lifted}`);
      (this as unknown as Driven).pictures.push({ bank: 3, layers: [{ key: `shut-${lifted}`, image: drawn(HARBOUR_CLOUD_DEPTH), wash: null }] });
    },
  });
  return { view: view as unknown as Driven, going, shut, painted, order };
}

/**
 * The first session's look, 9 Dec 2026: as the lab's bank went off the square
 * under BROCK's quay, the quay's bank stood there as a square block of cloud -
 * painted against the lab's cloud, where the edge between two banks is a ruled
 * seam - and only billowed out over the open ground as the breath ended.
 */
describe('a breath opens the seams of the banks still shut as it starts', () => {
  it('paints the banks still shut against open ground at once, in place of their pictures painted against the banks going', () => {
    const { view, shut, painted } = harbour();

    view.breathe([2], { opened: () => undefined });

    expect(painted).toEqual([3]);
    expect(shut.layers[0].image.destroyed).toBe(true);
    expect(shut.layers[0].wash?.destroyed).toBe(true);
    expect(view.pictures.map((picture) => picture.layers[0].key)).toEqual(['going', 'shut-3']);
    expect(view.breath).not.toBeNull();
  });

  it('draws the banks going over them, so they thin away to show the billowing edge underneath', () => {
    const { view, going } = harbour();

    view.breathe([2], { opened: () => undefined });

    const under = view.pictures.find((picture) => picture.layers[0].key === 'shut-3')!.layers[0].image.depth;
    expect(going.layers[0].image.depth).toBeGreaterThan(under);
    expect(going.layers[0].wash.depth).toBeGreaterThan(going.layers[0].image.depth);
    expect(going.layers[0].wash.depth).toBeLessThan(HARBOUR_CLOUD_DEPTH + 0.004);
  });

  it('lets go of a wobble on a picture it took away', () => {
    const { view } = harbour();

    view.breathe([2], { opened: () => undefined });

    expect(view.wobbling).toBeNull();
  });

  it('spills the banks still shut over the first breath\'s grey as it is laid, after they are painted again', () => {
    const { view, order } = harbour();
    const freeze = { layers: [], over: [], origin: { x: 0, y: 0 }, reach: 1, flash: null };
    Object.assign(view as object, {
      pictures: [],
      wobbling: null,
      layFreeze: () => {
        order.push('freeze');
        return freeze;
      },
      spillOverTheGrey: (laid: unknown, stillShut: number) => order.push(`spill ${laid === freeze ? 'over the grey' : '?'} from ${stillShut}`),
    });

    view.breathe([0], { opened: () => undefined });

    expect(order).toEqual(['paint 1', 'freeze', 'spill over the grey from 1']);
  });
});
