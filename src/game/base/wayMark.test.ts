import { describe, expect, it, vi } from 'vitest';
import { ARROW_CALLS_MS, YardWayMark, arrowCalls, edgeArrowScale, gateArrow, RunnerWayMarks, runnerArrows, wayMarkAt, wayMarkAtZoom, whereTheWalkLeaves } from './wayMark';
import { CHARACTER_FEET_PIXEL_Y, CHARACTER_HEAD_PIXEL_Y } from '../playerFrames';
import { ARENA_MAT, ARENA_TILE } from './arenaHall';
import { GATEWAY } from './railGate';

const VIEW = { left: 100, top: 200, width: 400, height: 256 };
/** The edge arrow's half, along the edge and out from it, and how far in from the edge it stands. */
const HALF = { long: 5, short: 3 };
const EDGE_CLEAR = 16;
/** The ground it keeps between itself and whatever it slid off. */
const GAP = 4;

describe('the way shown in the harbour', () => {
  it("lies on the spot's own tile while that is on the screen, pointing the way to face there", () => {
    for (const [face, angle] of [
      ['up', 0],
      ['right', 90],
      ['down', 180],
      ['left', 270],
    ] as const) {
      const at = wayMarkAt({ x: 312, y: 328 }, face, VIEW, { x: 300, y: 360 }, 0);
      expect(at).toEqual({ on: 'floor', x: 312, y: 328, angle, shown: true });
    }
  });

  it('blinks as an exit mat does, and holds still for anybody who asked for less movement', () => {
    const shown = new Set<boolean>();
    for (let ms = 0; ms < 2100; ms += 50) {
      const at = wayMarkAt({ x: 312, y: 328 }, 'left', VIEW, { x: 300, y: 360 }, ms);
      shown.add(at.on === 'floor' && at.shown);
    }
    expect([...shown].sort()).toEqual([false, true]);
    for (let ms = 0; ms < 2100; ms += 50) {
      expect(wayMarkAt({ x: 312, y: 328 }, 'left', VIEW, { x: 300, y: 360 }, ms, [], true)).toMatchObject({ on: 'floor', shown: true });
    }
  });

  it('is never on a keeper nor their thought: it is on the floor, wherever they stand (the mid-game look, 9 Dec 2026)', () => {
    // The READER on THE GREEN, spoken to from the tile on her right, her book over her head.
    const spot = { x: 312, y: 328 };
    const reader = { left: 288, top: 314, width: 16, height: 23 };
    const thought = { left: 291, top: 289, width: 20, height: 25 };
    expect(wayMarkAt(spot, 'left', VIEW, { x: 312, y: 344 }, 0, [reader, thought])).toEqual({ on: 'floor', x: 312, y: 328, angle: 270, shown: true });
  });

  it('is the edge arrow while any of the floor arrow would be off the screen', () => {
    // Two pixels in from the bottom edge: the arrow would be cut by it.
    expect(wayMarkAt({ x: 300, y: VIEW.top + VIEW.height - 2 }, 'up', VIEW, { x: 300, y: 320 }, 0).on).toBe('edge');
    expect(wayMarkAt({ x: 300, y: VIEW.top + VIEW.height - 8 }, 'up', VIEW, { x: 300, y: 320 }, 0).on).toBe('floor');
  });

  it('stands at the edge of the screen pointing at it when it is off the screen', () => {
    const west = wayMarkAt({ x: 0, y: 320 }, 'up', VIEW, { x: 300, y: 320 }, 0);
    expect(west).toMatchObject({ on: 'edge', angle: 270 });
    expect(west.x).toBeLessThan(40);
    const east = wayMarkAt({ x: 900, y: 320 }, 'up', VIEW, { x: 300, y: 320 }, 0);
    expect(east).toMatchObject({ on: 'edge', angle: 90 });
    expect(east.x).toBeGreaterThan(VIEW.width - 40);
    expect(wayMarkAt({ x: 300, y: 0 }, 'down', VIEW, { x: 300, y: 320 }, 0)).toMatchObject({ on: 'edge', angle: 0 });
    expect(wayMarkAt({ x: 300, y: 9000 }, 'down', VIEW, { x: 300, y: 320 }, 0)).toMatchObject({ on: 'edge', angle: 180 });
  });

  it("stands at the screen's own edge, beside the player where they are drawn, in a room drawn twice over", () => {
    // A view of 200 by 128 of the world's pixels fills a screen of 400 by 256.
    const half = { left: 100, top: 200, width: 200, height: 128 };
    const east = wayMarkAtZoom(2, { x: 900, y: 260 }, 'up', half, { x: 150, y: 260 }, 0);
    expect(east).toMatchObject({ on: 'edge', angle: 90, y: 120 });
    expect(east.x).toBeGreaterThan(400 - 40);
    // On the floor, it is in the world's pixels, as it always was.
    expect(wayMarkAtZoom(2, { x: 200, y: 260 }, 'up', half, { x: 150, y: 260 }, 0)).toMatchObject({ on: 'floor', x: 200, y: 260 });
    // And once over, what it always said.
    expect(wayMarkAtZoom(1, { x: 900, y: 320 }, 'up', VIEW, { x: 300, y: 320 }, 0)).toEqual(wayMarkAt({ x: 900, y: 320 }, 'up', VIEW, { x: 300, y: 320 }, 0));
  });

  it('is drawn twice over at the edge of a room drawn twice over, and once over anywhere else', () => {
    // The launch rounds, 11 Dec 2026: nine pixels wide on a phone's 390, the
    // one thing saying where to go was a quarter of the player's size.
    const half = { left: 100, top: 200, width: 200, height: 128 };
    expect(wayMarkAtZoom(2, { x: 900, y: 260 }, 'up', half, { x: 150, y: 260 }, 0)).toMatchObject({ on: 'edge', scale: 2 });
    expect(wayMarkAtZoom(1, { x: 900, y: 320 }, 'up', VIEW, { x: 300, y: 320 }, 0)).toMatchObject({ on: 'edge', scale: 1 });
    expect(wayMarkAt({ x: 900, y: 320 }, 'up', VIEW, { x: 300, y: 320 }, 0)).toMatchObject({ on: 'edge', scale: 1 });
    expect(edgeArrowScale(0.5)).toBe(1);
    expect(edgeArrowScale(2)).toBe(2);
  });

  it('keeps the bigger arrow as clear of a caption as the small one, and whole on the screen', () => {
    const half = { left: 100, top: 200, width: 200, height: 128 };
    // A caption at the right edge of the screen at the player's height, in the world's pixels.
    const caption = { left: 280, top: 254, width: 20, height: 12 };
    for (const ms of [0, 260]) {
      const at = wayMarkAtZoom(2, { x: 900, y: 260 }, 'up', half, { x: 150, y: 260 }, ms, [caption]);
      expect(at.on).toBe('edge');
      // The caption on the screen: 108 to 132 down it. Twice over, the arrow is 10 either way along the edge.
      const clearAbove = at.y + 10 <= (caption.top - half.top) * 2;
      const clearBelow = at.y - 10 >= (caption.top + caption.height - half.top) * 2;
      expect(clearAbove || clearBelow).toBe(true);
      // Six pixels out from where it stands, and its hop, and still on the screen.
      expect(at.x + 6).toBeLessThanOrEqual(400);
    }
  });

  describe('with the walk to the spot known', () => {
    // FOSSIL AVENUE, the launch rounds, 11 Dec 2026: the spot is a long way
    // east and a little south, and the only way to it is down the carpet first.
    const player = { x: 300, y: 320 };
    const spot = { x: 900, y: 420 };
    const down = Array.from({ length: 12 }, (_, step) => ({ x: 18, y: 20 + step }));
    const walk = [...down, ...Array.from({ length: 38 }, (_, step) => ({ x: 19 + step, y: 31 }))];

    it('finds where the walk leaves the screen: the middle of its first tile off it', () => {
      // The view's foot is at 456: row 28's middle is on it, and row 29's at 472 is off.
      expect(whereTheWalkLeaves(walk, VIEW, 16)).toEqual({ x: 18 * 16 + 8, y: 29 * 16 + 8 });
      // A walk that never leaves it has nowhere to stand the arrow.
      expect(whereTheWalkLeaves(down.slice(0, 5), VIEW, 16)).toBeNull();
      expect(whereTheWalkLeaves([], VIEW, 16)).toBeNull();
    });

    it('stands where the walk leaves the screen and points out of it, not at the spot through a wall', () => {
      // As the crow flies the spot is east, at the player's height.
      expect(wayMarkAt(spot, 'up', VIEW, player, 0)).toMatchObject({ on: 'edge', angle: 90, y: player.y - VIEW.top });
      // The walk goes off the foot of the screen, in the carpet's column.
      const leaves = whereTheWalkLeaves(walk, VIEW, 16);
      const at = wayMarkAt(spot, 'up', VIEW, player, 0, [], false, 1, leaves);
      expect(at).toMatchObject({ on: 'edge', angle: 180, x: 18 * 16 + 8 - VIEW.left });
      expect(at.y).toBeGreaterThan(VIEW.height - 40);
    });

    it('moves to the side the walk turns out of, at the height it leaves by', () => {
      // Further down the carpet the walk's first tile off the screen is east, on the street's row.
      const lower = { ...VIEW, top: VIEW.top + 176 };
      const leaves = whereTheWalkLeaves(walk.slice(11), lower, 16);
      // The view's right edge is at 500: column 31's middle, at 504, is the first past it.
      expect(leaves).toEqual({ x: 31 * 16 + 8, y: 31 * 16 + 8 });
      const at = wayMarkAt(spot, 'up', lower, { x: 296, y: 496 }, 0, [], false, 1, leaves);
      expect(at).toMatchObject({ on: 'edge', angle: 90, y: 31 * 16 + 8 - lower.top });
      expect(at.x).toBeGreaterThan(VIEW.width - 40);
    });

    it('is the floor arrow once the spot is on the screen, whatever the walk', () => {
      expect(wayMarkAt({ x: 312, y: 328 }, 'left', VIEW, player, 0, [], false, 1, { x: 9000, y: 9000 })).toMatchObject({ on: 'floor', x: 312, y: 328 });
    });

    it('stands at the same place on a screen drawn twice over', () => {
      const half = { left: 100, top: 200, width: 200, height: 128 };
      // Off the foot of the half-sized view, at x 150 of the world: 100 across a screen of 400.
      const at = wayMarkAtZoom(2, { x: 900, y: 260 }, 'up', half, { x: 150, y: 260 }, 0, [], false, { x: 150, y: 340 });
      expect(at).toMatchObject({ on: 'edge', angle: 180, x: 100, scale: 2 });
    });
  });

  it('slides along the edge off a sign it would stand over, and stays put with none there (playtest 51, finding 12)', () => {
    const plain = wayMarkAt({ x: 0, y: 320 }, 'up', VIEW, { x: 300, y: 320 }, 0);
    // THE DIG's sign, at the left edge of the screen at the player's height.
    const sign = { left: VIEW.left + 4, top: 300, width: 32, height: 32 };
    const clear = wayMarkAt({ x: 0, y: 320 }, 'up', VIEW, { x: 300, y: 320 }, 0, [sign]);
    expect(clear.angle).toBe(plain.angle);
    expect(clear.x).toBe(plain.x);
    const top = clear.y + VIEW.top;
    expect(top + HALF.long + GAP <= sign.top || top - HALF.long - GAP >= sign.top + sign.height).toBe(true);
    expect(clear.y).toBeGreaterThanOrEqual(0);
    expect(clear.y).toBeLessThanOrEqual(VIEW.height);
    // A sign somewhere else on the screen moves nothing.
    expect(wayMarkAt({ x: 0, y: 320 }, 'up', VIEW, { x: 300, y: 320 }, 0, [{ ...sign, left: VIEW.left + 200 }])).toEqual(plain);
  });

  it('slides along the edge off a caption seated there, so it never stands on its first letter', () => {
    // THE WAREHOUSES' caption as the harbour seated it: against the left edge
    // of the screen at the player's height, most of the way to the player.
    const caption = { left: VIEW.left + 10, top: 306, width: 176, height: 33 };
    for (let ms = 0; ms < 2000; ms += 37) {
      const at = wayMarkAt({ x: 0, y: 320 }, 'up', VIEW, { x: 300, y: 320 }, ms, [caption]);
      const top = at.y + VIEW.top;
      expect(at.angle).toBe(270);
      expect(top + HALF.long + GAP <= caption.top || top - HALF.long - GAP >= caption.top + caption.height, `${ms}ms: at ${top}`).toBe(true);
      // Still beside the player's row: a caption's height away, not across the screen.
      expect(Math.abs(top - 320)).toBeLessThanOrEqual(caption.height + HALF.long + GAP);
    }
  });

  it('does not slide along the edge and back with its hop, beside a caption it only just reaches', () => {
    // Where its edge reaches at the top of its hop and not at the bottom.
    const caption = { left: VIEW.left + EDGE_CLEAR + HALF.short + GAP, top: 306, width: 176, height: 33 };
    const heights = new Set<number>();
    const across = new Set<number>();
    for (let ms = 0; ms < 2000; ms += 17) {
      const at = wayMarkAt({ x: 0, y: 320 }, 'up', VIEW, { x: 300, y: 320 }, ms, [caption]);
      heights.add(at.y);
      across.add(at.x);
    }
    expect(heights.size).toBe(1);
    // And it still hops.
    expect(across.size).toBeGreaterThan(1);
  });

  it('keeps a few pixels of ground between itself and a plate it slid off, never touching its outline', () => {
    // The keys line, as it stands at the foot of the screen under the player's column.
    const plate = { left: VIEW.left + 150, top: VIEW.top + VIEW.height - 24, width: 120, height: 18 };
    for (let ms = 0; ms < 2000; ms += 37) {
      const at = wayMarkAt({ x: 300, y: 9000 }, 'down', VIEW, { x: 300, y: 320 }, ms, [plate]);
      const left = at.x + VIEW.left;
      expect(left + HALF.long + GAP <= plate.left || left - HALF.long - GAP >= plate.left + plate.width, `${ms}ms: at ${left}`).toBe(true);
    }
  });

  it('is always whole pixels and on the screen', () => {
    for (let ms = 0; ms < 2000; ms += 37) {
      const at = wayMarkAt({ x: 0, y: 9000 }, 'up', VIEW, { x: 300, y: 320 }, ms);
      expect(Number.isInteger(at.x) && Number.isInteger(at.y)).toBe(true);
      expect(at.x).toBeGreaterThanOrEqual(0);
      expect(at.y).toBeLessThanOrEqual(VIEW.height);
    }
  });
});

// "You're free to explore now!", and for the first time nobody to follow: the
// newcomer looked round for ten seconds (22 Dec 2026, finding 7).
describe('the edge arrow as it comes on', () => {
  const spot = { x: 0, y: 320 };
  const player = { x: 300, y: 320 };
  const called = (ms: number, view = VIEW, still = false, keepOff: { left: number; top: number; width: number; height: number }[] = []) =>
    wayMarkAt(spot, 'up', view, player, ms, keepOff, still, 1, null, true);

  it('is twice its size and bounces, in whole pixels, and whole on the screen', () => {
    const across = new Set<number>();
    for (let ms = 0; ms < 2000; ms += 17) {
      const at = called(ms);
      expect(at).toMatchObject({ on: 'edge', angle: 270, scale: 2 });
      expect(Number.isInteger(at.x) && Number.isInteger(at.y)).toBe(true);
      expect(at.x - HALF.short * 2).toBeGreaterThanOrEqual(0);
      across.add(at.x);
    }
    expect(Math.max(...across) - Math.min(...across)).toBeGreaterThanOrEqual(5);
    // Its usual self hops a pixel.
    const usual = new Set(Array.from({ length: 100 }, (_each, step) => wayMarkAt(spot, 'up', VIEW, player, step * 20).x));
    expect(Math.max(...usual) - Math.min(...usual)).toBe(1);
  });

  it('is twice what it would be on a phone too, and holds still for anybody who asked for less movement', () => {
    const half = { left: 100, top: 200, width: 200, height: 128 };
    expect(wayMarkAtZoom(2, { x: 900, y: 260 }, 'up', half, { x: 150, y: 260 }, 0, [], false, null, true)).toMatchObject({ on: 'edge', scale: 4 });
    expect(new Set(Array.from({ length: 100 }, (_each, step) => called(step * 20, VIEW, true).x)).size).toBe(1);
  });

  it('keeps off a caption at its bigger size, and does not slide back and forth with its bounce', () => {
    const caption = { left: VIEW.left + 10, top: 306, width: 176, height: 33 };
    const heights = new Set<number>();
    for (let ms = 0; ms < 2000; ms += 17) {
      const top = called(ms, VIEW, false, [caption]).y + VIEW.top;
      expect(top + HALF.long * 2 + GAP <= caption.top || top - HALF.long * 2 - GAP >= caption.top + caption.height).toBe(true);
      heights.add(top);
    }
    expect(heights.size).toBe(1);
  });

  it('calls for four seconds, and until they have set off', () => {
    expect(arrowCalls(0, false)).toBe(true);
    expect(arrowCalls(ARROW_CALLS_MS - 1, true)).toBe(true);
    expect(arrowCalls(ARROW_CALLS_MS, true)).toBe(false);
    expect(arrowCalls(ARROW_CALLS_MS * 5, false)).toBe(true);
  });

  it('counts from when it is first seen, not from under the last box, and is its usual size once they are away', () => {
    const scales: number[] = [];
    const image = { visible: true, setDepth: () => image, setVisible: () => image, setScrollFactor: () => image, setPosition: () => image, setAngle: () => image, setScale: (scale: number) => (scales.push(scale), image), setOrigin: () => image, destroy: () => undefined };
    const scene = {
      textures: { exists: () => true },
      add: { image: () => image },
      cameras: { main: { zoom: 1, worldView: { left: 100, top: 200, x: 100, y: 200, width: 400, height: 256 } } },
    } as unknown as ConstructorParameters<typeof YardWayMark>[0];
    const mark = new YardWayMark(scene, { x: 0, y: 20 }, 'up', 16, false);
    const at = (ms: number, x: number, hidden = false): number | undefined => {
      scales.length = 0;
      mark.frame(ms, { x, y: 320 }, hidden, [], () => null);
      return scales.at(-1);
    };
    // Ten seconds of a box being read, and it has not been seen yet.
    at(0, 300, true);
    at(10_000, 300, true);
    expect(at(10_100, 300)).toBe(2);
    expect(at(10_100 + ARROW_CALLS_MS + 500, 300)).toBe(2);
    expect(at(10_100 + ARROW_CALLS_MS + 600, 284)).toBe(1);
    // Stopped again, it does not start over.
    expect(at(10_100 + ARROW_CALLS_MS * 4, 284)).toBe(1);
  });
});

describe('the way up the runner to the rail', () => {
  it('lies on every other tile from the rail to the one ahead of the player, and no further', () => {
    expect(runnerArrows(500, 1000, 840).map(({ y }) => y)).toEqual([840, 872, 904, 936, 968]);
    // Painted on the floor: walking up takes the ones behind away and moves none of the rest.
    expect(runnerArrows(500, 936, 840).map(({ y }) => y)).toEqual([840, 872, 904]);
  });

  it('has a light running up it to the rail, the rest unlit but never gone', () => {
    const litAt = [0, 160, 320, 480].map((ms) =>
      runnerArrows(ms, 1000, 840)
        .filter(({ lit }) => lit)
        .map(({ y }) => y),
    );
    // Each beat the light is on the arrow a step nearer the rail than the last.
    expect(litAt).toEqual([[840, 968], [936], [904], [872]]);
    // Every arrow is there whether or not the light is on it.
    expect(runnerArrows(160, 1000, 840)).toHaveLength(5);
  });

  // The newcomer of 22 Dec 2026, finding 3: a partner chosen, stood before the
  // gate, the arrow in it was under their own hair and their own green mark.
  describe('the arrow in the gate, the last of them', () => {
    const rail = 840;
    const before = rail + 16;
    /** Where the top of the player's hair is, their tile's middle being here. */
    const hair = (playerY: number): number => playerY + 8 - (CHARACTER_FEET_PIXEL_Y - CHARACTER_HEAD_PIXEL_Y);

    it('is all of it over the hair of somebody stood before the gate, on whole pixels, and in the gate still', () => {
      const { y } = gateArrow(0, before, rail);
      // Eight pixels tall, about its middle.
      expect(y + 4).toBeLessThan(hair(before));
      expect(y - 4).toBeGreaterThanOrEqual(rail - 8);
      // Pushed ahead of them as they walk up, never drawn between two pixels.
      for (let playerY = before; playerY <= before + 16; playerY += 0.7) {
        const at = gateArrow(0, playerY, rail).y;
        expect(Number.isInteger(at)).toBe(true);
        expect(at).toBeLessThanOrEqual(rail);
        expect(at + 4).toBeLessThan(hair(playerY));
      }
    });

    it('is lit most of the time, where the light on the runner came round one beat in four', () => {
      const lit = Array.from({ length: 700 }, (_each, step) => gateArrow(step * 10, before, rail).lit).filter(Boolean).length / 700;
      expect(lit).toBeGreaterThan(0.6);
      expect(lit).toBeLessThan(1);
      expect(Array.from({ length: 70 }, (_each, step) => gateArrow(step * 10, before, rail, true).lit)).not.toContain(false);
    });

    const middle = (column: number): number => column * ARENA_TILE + ARENA_TILE / 2;
    const drawn = () => {
      const at = { x: Number.NaN };
      const image = {
        setDepth: () => image,
        setVisible: () => image,
        setPosition: (x: number) => {
          at.x = x;
          return image;
        },
        setTexture: () => image,
        destroy: vi.fn(),
      };
      const scene = { textures: { exists: () => true }, add: { image: () => image } } as unknown as ConstructorParameters<typeof RunnerWayMarks>[0];
      return { at, marks: new RunnerWayMarks(scene, rail, false) };
    };

    it("has the player's own mark give way to it there, and nowhere further down the runner nor with nothing shown", () => {
      const { marks } = drawn();
      const x = middle(ARENA_MAT.x);
      marks.frame(0, { x, y: before }, false);
      expect(marks.overThePlayer).toBe(true);
      marks.frame(0, { x, y: before }, true);
      expect(marks.overThePlayer).toBe(false);
      marks.frame(0, { x, y: before + 16 }, false);
      expect(marks.overThePlayer).toBe(false);
    });

    it('is straight ahead of whoever stands before any of its three tiles, and on the runner until then', () => {
      const { at, marks } = drawn();
      for (let column = GATEWAY.x; column < GATEWAY.x + GATEWAY.width; column += 1) {
        marks.frame(0, { x: middle(column), y: before }, false);
        expect(at.x).toBe(middle(column));
      }
      // Stepping across between two of them, never drawn between two pixels.
      marks.frame(0, { x: middle(GATEWAY.x) + 4.4, y: before }, false);
      expect(at.x).toBe(middle(GATEWAY.x) + 4);
      marks.frame(0, { x: middle(GATEWAY.x), y: before + 16 }, false);
      expect(at.x).toBe(middle(ARENA_MAT.x));
    });
  });

  it('holds still for anybody who asked for less movement', () => {
    expect(runnerArrows(500, 1000, 840, true)).toEqual(runnerArrows(9000, 1000, 840, true));
    expect(runnerArrows(500, 1000, 840, true).every(({ lit }) => lit)).toBe(true);
  });
});
