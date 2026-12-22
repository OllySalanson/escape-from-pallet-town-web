import { describe, expect, it } from 'vitest';
import { ARENA_FENCE, ARENA_MAT, ARENA_TORCHES, arenaCollision, isArenaFence } from './arenaHall';
import { ARENA_RIM, RUNNER_AT_THE_RAIL, fenceBeside, isAtRim } from './arenaRim';
import {
  GATEWAY,
  GATE_BOX,
  GATE_FRAMES,
  GATE_MIDDLE_X,
  GATE_PASSABLE,
  GATE_SWING_MS,
  beforeTheGate,
  gateSwing,
  gateTint,
  gateWantsOpen,
  isGateTile,
  paintGateLeaves,
} from './railGate';
import { ballsLeftFor, ballTile } from './starterTable';

const gateTiles = Array.from({ length: GATEWAY.width }, (_, step) => ({ x: GATEWAY.x + step, y: GATEWAY.y }));

/** Every painted pixel of one step of the swing, as `x,y` in hall pixels to its ink. */
function leaves(swing: number): ReadonlyMap<string, string> {
  const painted = new Map<string, string>();
  paintGateLeaves((x, y, ink) => painted.set(`${GATE_BOX.left + x},${GATE_BOX.top + y}`, ink.join()), swing);
  return painted;
}

describe('the gate in the rail', () => {
  it('stands at the head of the runner, square on it, in a gap in the fence the player can walk into', () => {
    const solid = arenaCollision();
    for (const tile of gateTiles) {
      expect(isGateTile(tile)).toBe(true);
      expect(isArenaFence(tile), `${tile.x}`).toBe(false);
      expect(solid[tile.y][tile.x], `${tile.x}`).toBe(false);
      // One step further is the pit, and nobody walks into that.
      expect(solid[tile.y - 1][tile.x], `${tile.x}`).toBe(true);
    }
    expect(GATEWAY.x + 1).toBe(ARENA_MAT.x);
    expect(GATE_MIDDLE_X).toBe((ARENA_MAT.x + 0.5) * 16);
    // The rail runs right up to it on either side.
    expect(ARENA_FENCE).toContainEqual({ x: GATEWAY.x - 1, y: GATEWAY.y });
    expect(ARENA_FENCE).toContainEqual({ x: GATEWAY.x + GATEWAY.width, y: GATEWAY.y });
  });

  it('is a place at the rail like any other: looked down from in it, and from the step before it', () => {
    for (const tile of [...gateTiles, RUNNER_AT_THE_RAIL]) {
      expect(isAtRim(tile), `${tile.x},${tile.y}`).toBe(true);
      expect(fenceBeside(tile), `${tile.x},${tile.y}`).toEqual({ x: tile.x, y: tile.y - 1 });
    }
  });

  it('knows who is before it: anybody in the gateway or a step short of it, and nobody else at the rail', () => {
    for (const tile of gateTiles) {
      expect(beforeTheGate(tile)).toBe(true);
      expect(beforeTheGate({ x: tile.x, y: tile.y + 1 })).toBe(true);
      expect(beforeTheGate({ x: tile.x, y: tile.y + 2 })).toBe(false);
    }
    expect(ARENA_RIM.filter((tile) => beforeTheGate(tile))).toHaveLength(GATEWAY.width * 2);
  });

  it('has a fire on each of its two posts', () => {
    const fires = ARENA_TORCHES.filter((torch) => torch.on === 'gate');
    expect(fires).toHaveLength(2);
    expect(fires[0].x + fires[1].x).toBe(GATE_MIDDLE_X * 2);
    expect(fires[0].y).toBe(fires[1].y);
  });

  it('is open before anybody walking up the runner reaches it, and shuts behind them', () => {
    // A step costs 150ms, so from the first tile that opens it a walker is there no sooner than this.
    const first = [...Array(20).keys()].map((step) => GATEWAY.y + step).reverse().find((y) => gateWantsOpen({ x: ARENA_MAT.x, y }))!;
    const walk = (first - GATEWAY.y - 1) * 150;
    expect(gateSwing(0, true, walk)).toBeGreaterThanOrEqual(GATE_PASSABLE);
    expect(gateWantsOpen({ x: ARENA_MAT.x, y: first + 1 })).toBe(false);
    expect(gateSwing(1, false, GATE_SWING_MS)).toBe(0);
    expect(gateSwing(0.5, true, Number.POSITIVE_INFINITY)).toBe(1);
    // Nobody going by on the far side of the hall sets it off.
    expect(gateWantsOpen({ x: ARENA_MAT.x, y: 14 })).toBe(false);
  });

  it('stands dim behind the balls a new game chooses from, and comes up to the hall\'s own light', () => {
    expect(gateTint(0xffffff, 1)).toBe(0xffffff);
    expect(gateTint(0x808080, 1)).toBe(0x808080);
    expect(gateTint(0xffffff, 0) & 0xff).toBeLessThan(0xa0);
    expect(gateTint(0xffffff, 0.5) & 0xff).toBeGreaterThan(gateTint(0xffffff, 0) & 0xff);
  });

  it('is a whole Poké Ball shut, and leaves the gateway clear thrown back', () => {
    const shut = leaves(0);
    // Red over white, split down the middle of the runner.
    const reds = [...shut].filter(([, ink]) => ink === '216,48,48').map(([at]) => Number(at.split(',')[1]));
    const whites = [...shut].filter(([, ink]) => ink === '248,248,240').map(([at]) => Number(at.split(',')[1]));
    expect(reds.length).toBeGreaterThan(40);
    expect(Math.min(...reds)).toBeLessThan(Math.min(...whites.filter((y) => y > Math.max(...reds))));
    const open = leaves(1);
    const inTheWay = [...open.keys()].filter((at) => Math.abs(Number(at.split(',')[0]) + 0.5 - GATE_MIDDLE_X) < 24);
    expect(inTheWay).toEqual([]);
  });

  it('paints every step of its swing inside its own canvas', () => {
    for (let frame = 0; frame < GATE_FRAMES; frame += 1) {
      for (const at of leaves(frame / (GATE_FRAMES - 1)).keys()) {
        const [x, y] = at.split(',').map(Number);
        expect(x - GATE_BOX.left, `${frame}: ${at}`).toBeGreaterThanOrEqual(0);
        expect(x - GATE_BOX.left, `${frame}: ${at}`).toBeLessThan(GATE_BOX.width);
        expect(y - GATE_BOX.top, `${frame}: ${at}`).toBeGreaterThanOrEqual(0);
        expect(y - GATE_BOX.top, `${frame}: ${at}`).toBeLessThan(GATE_BOX.height);
      }
    }
  });

  it('has the three Poké Balls of a new game on its sill, one to each of its tiles', () => {
    const starters = ['bulbasaur', 'charmander', 'squirtle'] as const;
    expect(starters.map((each) => ballTile(each)).sort((a, b) => a.x - b.x)).toEqual(gateTiles);
    // Once one is chosen and BLUE has his, Oak takes the last, so nothing is left lying in the way.
    for (const each of starters) {
      expect(ballsLeftFor(each)).toHaveLength(1);
    }
  });
});
