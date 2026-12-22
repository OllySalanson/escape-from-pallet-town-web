import { describe, expect, it } from 'vitest';
import { DIRECTION_DELTAS, type GridPosition } from '../movement/gridMovement';
import {
  ARENA_CENTRE,
  ARENA_MAT,
  ARENA_TELESCOPES,
  ARENA_TILE,
  PIT_TREAD,
  PODIUM_PARALLAX,
  TIER_PARALLAX,
  arenaCollision,
  cameraLean,
  isArenaFence,
  parallaxShift,
} from './arenaHall';
import { RING_MARGIN } from './arenaPit';
import { slideRound } from './arenaWalk';
import {
  PEEK_AFTER_MS,
  deepened,
  drawnLean,
  hallFrame,
  hallViewAt,
  peekDepth,
  peekLean,
  peekWay,
  withinReach,
  type HallView,
} from './hallCamera';
import { GATEWAY, isGateTile } from './railGate';
import { ringWalk, viewSmoothness, walkFrames, type WalkFrame } from './railWalk.testkit';

const SOLID = arenaCollision();
const FRAME_MS = 1000 / 60;
const VIEWS = [
  { width: 400, height: 256 },
  { width: 640, height: 360 },
];
type Point = { readonly x: number; readonly y: number };
type View = { readonly width: number; readonly height: number };

const open = (tile: GridPosition): boolean => SOLID[tile.y]?.[tile.x] === false;
const middleOf = (tile: GridPosition): Point => ({ x: (tile.x + 0.5) * ARENA_TILE, y: (tile.y + 0.5) * ARENA_TILE });
const standing = (tile: GridPosition, ms: number): WalkFrame[] =>
  Array.from({ length: Math.round(ms / FRAME_MS) }, () => ({ middle: middleOf(tile), tile, from: tile, stepping: false }));

/**
 * The camera frame by frame at 60fps through `frames`, as `BaseScene` asks it:
 * settled where it would be on the first frame, then `peeking` on the frames it
 * says. Gives back what the testkit measures - the view's whole-pixel lean from
 * the player's middle, per frame - and the camera's own state on each.
 */
function drive(frames: readonly WalkFrame[], view: View, peeking: (at: number) => boolean = () => false) {
  let camera: HallView = hallViewAt(cameraLean(frames[0].middle, view));
  const lean: Point[] = [];
  const states: HallView[] = [];
  frames.forEach((frame, at) => {
    camera = hallFrame(camera, {
      player: frame.middle,
      seen: view,
      shift: { x: 0, y: 0 },
      lookedAt: null,
      peeking: peeking(at),
      deltaMs: FRAME_MS,
      cut: false,
    });
    lean.push(drawnLean(camera));
    states.push(camera);
  });
  return { lean, states };
}

/** Every tile the player leans over the fence from, with the key that does it. */
const PEEKS = SOLID.flatMap((row, y) =>
  row.flatMap((blocked, x) => {
    const way = blocked ? null : peekWay({ x, y });
    return way ? [{ tile: { x, y }, way }] : [];
  }),
);

/** From a tile at the fence, straight away from the pit for up to `steps` tiles of floor. */
function backFrom(tile: GridPosition, steps: number): GridPosition[] {
  const way = DIRECTION_DELTAS[peekWay(tile)!];
  const path = [tile];
  for (let step = 0; step < steps; step += 1) {
    const last = path[path.length - 1];
    const next = { x: last.x - way.x, y: last.y - way.y };
    if (!open(next)) {
      break;
    }
    path.push(next);
  }
  return path;
}

/** The fence tile nearest straight out from the middle at an angle (0 east, down the screen positive). */
const peekNearest = (angle: number): GridPosition =>
  PEEKS.reduce((best, each) => {
    const off = (tile: GridPosition) => {
      const { x, y } = middleOf(tile);
      return Math.abs(Math.atan2(Math.sin(Math.atan2(y - ARENA_CENTRE.y, x - ARENA_CENTRE.x) - angle), Math.cos(Math.atan2(y - ARENA_CENTRE.y, x - ARENA_CENTRE.x) - angle)));
    };
    return off(each.tile) < off(best.tile) ? each : best;
  }).tile;

describe("THE RAID ARENA's camera", () => {
  describe('walking', () => {
    it.each(VIEWS)('goes once round the fence without a snap, a kick or a turn ($width x $height)', (view) => {
      const frames = walkFrames(ringWalk());
      const { lean } = drive(frames, view);
      const smoothness = viewSmoothness(frames, lean, view);
      expect(smoothness).toMatchObject({ kicks: 0, lost: false, smooth: true });
      expect(smoothness.reversals).toBe(0);
    });

    it.each(VIEWS)('walks straight on to the rail and off it again, from every side, gently ($width x $height)', (view) => {
      for (const angle of [Math.PI / 2, 0, -Math.PI / 2, Math.PI, Math.PI / 4, (-3 * Math.PI) / 4]) {
        const rail = peekNearest(angle);
        const back = backFrom(rail, 6);
        for (const [name, path] of [
          ['on', [...back].reverse()],
          ['off', back],
        ] as const) {
          const frames = [...standing(path[0], 1500), ...walkFrames(path, { standMs: 1500 })];
          const { lean } = drive(frames, view);
          expect(viewSmoothness(frames, lean, view), `${name} at ${rail.x},${rail.y}`).toMatchObject({ kicks: 0, reversals: 0, smooth: true });
        }
      }
    });

    it.each(VIEWS)('goes three steps back off the rail and on again without a jolt ($width x $height)', (view) => {
      for (const angle of [Math.PI / 2, Math.PI / 4]) {
        const rail = peekNearest(angle);
        const back = backFrom(rail, 3);
        const frames = [...walkFrames(back, { standMs: 500 }), ...walkFrames([...back].reverse(), { standMs: 1500 })];
        const { lean } = drive(frames, view);
        // Out, in and out again is the walk turning round twice, and the view with it.
        const smoothness = viewSmoothness(frames, lean, view);
        expect(smoothness, `${rail.x},${rail.y}`).toMatchObject({ kicks: 0, lost: false });
        expect(smoothness.fastest).toBeLessThan(4.5);
        expect(smoothness.reversals).toBeLessThanOrEqual(2);
      }
    });

    it('comes round to whatever else it is asked to look at gently, and arrives, and comes back', () => {
      const view = VIEWS[0];
      const tile = { x: ARENA_MAT.x, y: ARENA_TELESCOPES[0].stance.y };
      const player = middleOf(tile);
      // The crowd's look round from the south rail, as far as keeps the player on.
      const looked = withinReach({ x: 0, y: 400 }, view);
      const lookedAt = { x: player.x + looked.x, y: player.y + looked.y };
      let camera = hallViewAt(cameraLean(player, view));
      const lean: Point[] = [];
      for (let at = 0; at < 240; at += 1) {
        camera = hallFrame(camera, { player, seen: view, shift: { x: 0, y: 0 }, lookedAt: at < 120 ? lookedAt : null, peeking: false, deltaMs: FRAME_MS, cut: false });
        lean.push(drawnLean(camera));
      }
      const frames = standing(tile, 240 * FRAME_MS);
      expect(viewSmoothness(frames, lean, view)).toMatchObject({ kicks: 0, lost: false, smooth: true });
      expect(lean[119]).toEqual(looked);
      expect(lean[239]).toEqual(cameraLean(player, view));
    });

    it('never leans the rings of steps while walking: only a peek does', () => {
      const { states } = drive(walkFrames(ringWalk()), VIEWS[0]);
      expect(states.every((state) => peekDepth(state) === 0)).toBe(true);
    });
  });

  describe('the peek', () => {
    const RAIL = { x: ARENA_MAT.x, y: ARENA_TELESCOPES[0].stance.y };

    /** Stood at the rail, the key held towards the pit for three seconds after a moment, then let go. */
    const peekAt = (tile: GridPosition) => {
      const frames = standing(tile, 500 + 3000 + 2500);
      const from = Math.round(500 / FRAME_MS);
      const to = from + Math.round(3000 / FRAME_MS);
      return { frames, held: (at: number) => at >= from && at < to, from, to };
    };

    it.each(VIEWS)('glides out over the pit on a held key, holds there, and glides back when let go ($width x $height)', (view) => {
      for (const tile of [RAIL, peekNearest(0), peekNearest(-Math.PI / 2), peekNearest(Math.PI), peekNearest(Math.PI / 4)]) {
        const { frames, held, from, to } = peekAt(tile);
        const { lean, states } = drive(frames, view, held);
        const where = `${tile.x},${tile.y} in ${view.width}x${view.height}`;
        // Out and back is one turn, and nothing else is.
        expect(viewSmoothness(frames, lean, view), where).toMatchObject({ kicks: 0, lost: false, smooth: true });
        // All the way out by the end of the hold, the player just inside the screen's edge...
        const out = peekLean(middleOf(tile), view);
        expect(Math.hypot(lean[to - 1].x - out.x, lean[to - 1].y - out.y), where).toBeLessThanOrEqual(1);
        expect(peekDepth(states[to - 1]), where).toBeGreaterThan(0.99);
        // ...and all the way back after.
        const home = cameraLean(middleOf(tile), view);
        expect(lean[lean.length - 1], where).toEqual(home);
        expect(peekDepth(states[states.length - 1]), where).toBeLessThan(0.01);
        // It answers the key: moving by the time the figure leans, which is when a tap has become a hold.
        const moved = lean.findIndex((each, at) => at >= from && (each.x !== lean[from - 1].x || each.y !== lean[from - 1].y));
        expect(moved - from, where).toBeLessThanOrEqual(Math.round(PEEK_AFTER_MS / FRAME_MS));
      }
    });

    it.each(VIEWS)('leans over from anywhere round the fence and comes back, smoothly ($width x $height)', (view) => {
      const faults: string[] = [];
      for (const { tile } of PEEKS) {
        const { frames, held } = peekAt(tile);
        const { lean } = drive(frames, view, held);
        const smoothness = viewSmoothness(frames, lean, view);
        if (!smoothness.smooth) {
          faults.push(`${tile.x},${tile.y}: ${JSON.stringify(smoothness)}`);
        }
      }
      expect(faults).toEqual([]);
    });

    it.each(VIEWS)('let go and walked straight off along the rail, comes back without a jolt ($width x $height)', (view) => {
      const along = ringWalk(0.12);
      const start = along[0];
      const frames = [...standing(start, 500 + 2000), ...walkFrames(along, { standMs: 1500 })];
      const held = (at: number) => at * FRAME_MS >= 500 && at * FRAME_MS < 500 + 2000;
      const { lean } = drive(frames, view, held);
      expect(viewSmoothness(frames, lean, view)).toMatchObject({ kicks: 0, lost: false, smooth: true });
    });

    it('opens the pit up as it goes out: the rings slide apart, deeper the further in', () => {
      const { frames, held, to } = peekAt(RAIL);
      const { states } = drive(frames, VIEWS[0], held);
      const depths = states.map(peekDepth);
      expect(Math.max(...depths)).toBeGreaterThan(0.99);
      expect(depths[to - 1]).toBeGreaterThan(0.99);
      expect(deepened(0.064, 0)).toBe(0.064);
      expect(deepened(0.064, 1)).toBeCloseTo(0.192);
      expect(deepened(0.064, 0.5)).toBeGreaterThan(deepened(0.016, 0.5));
    });

    it('never parts a ring of steps from the fence, or from the ring above it, however far over the player leans', () => {
      // Each ring is only seen through the hole of the one above it (the hall's
      // own floor, for the top one), and its picture runs `RING_MARGIN` under
      // that: slid further apart than that, the dark would show between them.
      const amounts = [0, ...TIER_PARALLAX, PODIUM_PARALLAX];
      for (const { tile } of PEEKS) {
        for (let ring = 1; ring < amounts.length; ring += 1) {
          const shift = (amount: number) => parallaxShift(deepened(amount, 1), middleOf(tile));
          const apart = Math.hypot(shift(amounts[ring]).x - shift(amounts[ring - 1]).x, shift(amounts[ring]).y - shift(amounts[ring - 1]).y);
          expect(apart, `${tile.x},${tile.y} ring ${ring}`).toBeLessThan(RING_MARGIN + (ring - 1 === 0 ? 0 : PIT_TREAD) - 4);
        }
      }
    });

    it('is a cut out and a cut back with reduced motion', () => {
      const view = VIEWS[0];
      const ask = { player: middleOf(RAIL), seen: view, shift: { x: 0, y: 0 }, lookedAt: null, deltaMs: FRAME_MS, cut: true };
      const out = hallFrame(hallViewAt(cameraLean(middleOf(RAIL), view)), { ...ask, peeking: true });
      expect(drawnLean(out)).toEqual(peekLean(middleOf(RAIL), view));
      expect(peekDepth(out)).toBe(1);
      const back = hallFrame(out, { ...ask, peeking: false });
      expect(drawnLean(back)).toEqual(cameraLean(middleOf(RAIL), view));
      expect(peekDepth(back)).toBe(0);
    });
  });

  describe('how far out a peek goes', () => {
    it('goes as far over the pit as keeps the player and the hint under them on the screen, and no further', () => {
      for (const view of VIEWS) {
        for (const { tile } of PEEKS) {
          const player = middleOf(tile);
          const lean = peekLean(player, view);
          const usual = cameraLean(player, view);
          const where = `${tile.x},${tile.y} in ${view.width}x${view.height}`;
          // Further out than walking, and the same way: in towards the middle.
          expect(Math.hypot(lean.x, lean.y), where).toBeGreaterThanOrEqual(Math.hypot(usual.x, usual.y));
          expect(lean.x * (ARENA_CENTRE.x - player.x), where).toBeGreaterThanOrEqual(0);
          expect(lean.y * (ARENA_CENTRE.y - player.y), where).toBeGreaterThanOrEqual(0);
          // The player stays on, their tile and the hint under it clear of the edge...
          expect(Math.abs(lean.x), where).toBeLessThanOrEqual(view.width / 2 - 56);
          expect(Math.abs(lean.y), where).toBeLessThanOrEqual(view.height / 2 - (lean.y < 0 ? 44 : 56));
          // ...and right at it: one way or the other there is no more room to lean.
          expect(Math.abs(lean.x) === view.width / 2 - 56 || Math.abs(lean.y) === view.height / 2 - (lean.y < 0 ? 44 : 56), where).toBe(true);
        }
      }
    });

    it('stands a window bigger than the pit in its middle, never looking out the far side', () => {
      const player = middleOf(PEEKS[0].tile);
      const lean = peekLean(player, { width: 4000, height: 4000 });
      expect(player.x + lean.x).toBe(ARENA_CENTRE.x);
      expect(player.y + lean.y).toBe(ARENA_CENTRE.y);
    });

    it('changes by less than a step for every step along the rail, so no two tiles of a curve disagree', () => {
      for (const view of VIEWS) {
        const walk = ringWalk();
        for (let at = 1; at < walk.length; at += 1) {
          const before = peekLean(middleOf(walk[at - 1]), view);
          const after = peekLean(middleOf(walk[at]), view);
          expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeLessThanOrEqual(ARENA_TILE);
        }
      }
    });

    it('keeps any look round in what leaves the player on the screen', () => {
      const view = VIEWS[0];
      expect(withinReach({ x: 0, y: 500 }, view)).toEqual({ x: 0, y: view.height / 2 - 56 });
      expect(withinReach({ x: -900, y: -500 }, view)).toEqual({ x: -(view.width / 2 - 56), y: -(view.height / 2 - 44) });
    });
  });

  describe('which key is a peek', () => {
    const [west, east] = ARENA_TELESCOPES;
    const RAIL = { x: ARENA_MAT.x, y: west.stance.y };

    it('is up in the gate at the head of the runner, where the door brings everybody, and a step into it from the tile before', () => {
      expect(peekWay({ x: ARENA_MAT.x, y: GATEWAY.y })).toBe('up');
      expect(peekWay(RAIL)).toBeNull();
      expect(open({ x: ARENA_MAT.x, y: GATEWAY.y })).toBe(true);
    });

    it('is the way into the pit on each side of it', () => {
      expect(peekWay(peekNearest(0))).toBe('left');
      expect(peekWay(peekNearest(Math.PI))).toBe('right');
      expect(peekWay(peekNearest(-Math.PI / 2))).toBe('down');
      expect(peekWay(peekNearest(Math.PI / 2))).toBe('up');
    });

    it('is always into the fence, and the way of the four most nearly towards the middle', () => {
      for (const { tile, way } of PEEKS) {
        const ahead = { x: tile.x + DIRECTION_DELTAS[way].x, y: tile.y + DIRECTION_DELTAS[way].y };
        expect(isArenaFence(ahead) || isGateTile(tile), `${tile.x},${tile.y}`).toBe(true);
        const toMiddle = { x: ARENA_CENTRE.x - middleOf(tile).x, y: ARENA_CENTRE.y - middleOf(tile).y };
        const along = (each: GridPosition) => each.x * toMiddle.x + each.y * toMiddle.y;
        for (const other of Object.values(DIRECTION_DELTAS)) {
          expect(along(DIRECTION_DELTAS[way]), `${tile.x},${tile.y}`).toBeGreaterThanOrEqual(along(other));
        }
      }
    });

    it('is there all the way round the fence, on every side and every curve', () => {
      const quarters = new Set(
        PEEKS.map(({ tile }) => {
          const { x, y } = middleOf(tile);
          return `${Math.round((Math.atan2(y - ARENA_CENTRE.y, x - ARENA_CENTRE.x) / Math.PI) * 4)}`;
        }),
      );
      // Every eighth of the way round, straights and curves.
      expect(quarters.size).toBeGreaterThanOrEqual(8);
      expect(PEEKS.length).toBeGreaterThan(40);
    });

    it('is nowhere but beside the fence, nor at a telescope', () => {
      expect(peekWay(ARENA_MAT)).toBeNull();
      for (const telescope of ARENA_TELESCOPES) {
        expect(peekWay(telescope.stance)).not.toBe('up');
      }
      expect(peekWay({ x: east.stance.x + 1, y: 2 })).toBeNull();
    });

    it('never takes the key that walks round a curve: the other key into the fence still slides', () => {
      // The stair of the south-east curve `scenes/arenaWalk.test.ts` presses right against.
      const stair = { x: 52, y: 55 };
      const blocked = (tile: GridPosition) => SOLID[tile.y]?.[tile.x] ?? true;
      expect(slideRound(stair, 'right', blocked)).not.toBeNull();
      expect(peekWay(stair)).not.toBe('right');
    });
  });
});
