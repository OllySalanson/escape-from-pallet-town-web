import { describe, expect, it } from 'vitest';
import { DIRECTION_DELTAS, type Direction, type GridPosition } from '../movement/gridMovement';
import { STEP_DURATION_MS } from '../movement/stepClock';
import { HOP_MS, NOSE_TO_NOSE, creep, foundAt, heelsOf, inTheAir, isAtTheirHeels, isCaught, isTooClose, isWatched, tilesApart, type Creeper, type Followed } from './planetCreep';

const FRAME = 1000 / 60;
const DIRECTIONS = Object.keys(DIRECTION_DELTAS) as Direction[];
const everywhere = (): boolean => true;

/** So long of whoever it is standing or walking that way, and where the two of them have got to by then. */
function play(crows: readonly [Creeper, Creeper], from: GridPosition, legs: readonly { readonly facing: Direction; readonly steps?: number; readonly ms?: number }[], open = everywhere) {
  let [her, him] = crows;
  let at = from;
  let facing: Direction = 'down';
  const moved: string[] = [];
  for (const leg of legs) {
    facing = leg.facing;
    const lasts = leg.steps ? leg.steps * STEP_DURATION_MS : (leg.ms ?? 0);
    const start = at;
    for (let ms = 0; ms < lasts; ms += FRAME) {
      const steps = leg.steps ? Math.min(leg.steps, Math.floor(ms / STEP_DURATION_MS) + 1) : 0;
      at = { x: start.x + DIRECTION_DELTAS[facing].x * steps, y: start.y + DIRECTION_DELTAS[facing].y * steps };
      const whom: Followed = { at, facing, open };
      const [hers, his] = [her, him];
      her = creep(her, 0, whom, him, FRAME);
      him = creep(him, 1, whom, her, FRAME);
      if (!hers.to && her.to && isWatched(hers.at, whom)) moved.push('she set off in front of them');
      if (!his.to && him.to && isWatched(his.at, whom)) moved.push('he set off in front of them');
      if (!her.to && !him.to && her.hops > 0 && him.hops > 0 && tilesApart(her.at, him.at) < 2) moved.push('one is on top of the other');
      for (const crow of [her, him]) if (crow.hops > 0 && !crow.to && leg.ms && !open(crow.at)) moved.push('one is stood in something');
    }
  }
  return { her, him, at, facing, moved };
}

describe('two scarecrows that come after whoever is not looking', () => {
  const found = foundAt({ x: 10, y: 10 });

  it('has them where they were found until somebody looks away', () => {
    expect(found.map(({ at }) => at.x)).toEqual([10.5, 12.5]);
    const looking = play(found, { x: 11, y: 14 }, [{ facing: 'up', ms: 4000 }]);
    expect([looking.her, looking.him]).toEqual([...found]);
    const away = play(found, { x: 11, y: 14 }, [{ facing: 'down', ms: 4000 }]);
    expect(away.her.hops).toBeGreaterThan(0);
    expect(away.him.hops).toBeGreaterThan(0);
  });

  it('is at the heels of whoever walks off with the can, and never moves in front of them', () => {
    for (const facing of DIRECTIONS) {
      const after = play(found, { x: 11, y: 11 }, [{ facing, steps: 12 }, { facing, ms: 600 }]);
      expect(after.moved).toEqual([]);
      expect(heelsOf(after, 0)).toEqual(after.her.at);
      expect(heelsOf(after, 1)).toEqual(after.him.at);
      expect([after.her, after.him].every((crow) => isAtTheirHeels(crow, after))).toBe(true);
      // Neither is on them, nor on the friend at their heels.
      const { x, y } = DIRECTION_DELTAS[facing];
      for (const { at } of [after.her, after.him]) {
        expect(tilesApart(at, after.at)).toBeGreaterThan(1);
        expect(at).not.toEqual({ x: after.at.x - x, y: after.at.y - y });
      }
    }
  });

  it('is nose to nose with whoever turns round, and stock still', () => {
    for (const facing of DIRECTIONS) {
      const back = { up: 'down', down: 'up', left: 'right', right: 'left' }[facing] as Direction;
      const behind = play(found, { x: 11, y: 11 }, [{ facing, steps: 12 }, { facing, ms: 600 }]);
      const turned = play([behind.her, behind.him], behind.at, [{ facing: back, ms: 1500 }]);
      expect(turned.her).toEqual(behind.her);
      expect(isCaught(turned.her, turned)).toBe(true);
      expect(isCaught(behind.her, behind)).toBe(false);
    }
  });

  it('comes down from a hop it was in the middle of, whoever turns round', () => {
    const up = creep(found[0], 0, { at: { x: 11, y: 14 }, facing: 'down', open: everywhere }, found[1], FRAME);
    expect(up.to).not.toBeNull();
    const seen = { at: { x: 11, y: 14 }, facing: 'up' as const, open: everywhere };
    expect(inTheAir(creep(up, 0, seen, found[1], HOP_MS / 2)).high).toBeGreaterThan(8);
    expect(creep(creep(up, 0, seen, found[1], HOP_MS / 2), 0, seen, found[1], HOP_MS)).toMatchObject({ to: null, hops: 1 });
  });

  it('never comes down in a wall or the water, and hops over one a tile thick', () => {
    const wall = ({ x, y }: GridPosition): boolean => y !== 13 && x > 4 && x < 18;
    const over = play(found, { x: 11, y: 14 }, [{ facing: 'down', steps: 8 }, { facing: 'down', ms: 1500 }], wall);
    expect(over.moved).toEqual([]);
    expect(over.her.at.y).toBeGreaterThan(13);
    const river = ({ y }: GridPosition): boolean => y < 13 || y > 16;
    const stuck = play(found, { x: 11, y: 17 }, [{ facing: 'down', ms: 4000 }], river);
    expect(stuck.her.at.y).toBeLessThan(13);
    expect(stuck.moved).toEqual([]);
  });

  it('is not caught before it has come anywhere, and is too close to be a scarecrow to anybody walking into it', () => {
    expect(isCaught(found[0], { at: { x: 11, y: 12 }, facing: 'up' })).toBe(false);
    expect(isTooClose({ ...found[0], at: { x: 10, y: 11 }, hops: 1 }, { at: { x: 11, y: 12 } })).toBe(true);
    expect(isTooClose({ ...found[0], at: { x: 10, y: 9 }, hops: 1 }, { at: { x: 11, y: 12 } })).toBe(false);
    expect(NOSE_TO_NOSE).toBeGreaterThanOrEqual(tilesApart(heelsOf({ at: { x: 0, y: 0 }, facing: 'left' }, 0), { x: 0, y: 0 }));
  });
});
