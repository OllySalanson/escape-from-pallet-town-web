import { describe, expect, it } from 'vitest';
import type { GridPosition } from '../movement/gridMovement';
import { STEP_DURATION_MS } from '../movement/stepClock';
import { getWorldMap } from '../worldMap';
import { insertionsOn } from '../run/runGeneration';
import { districtsForMap } from './districts';
import { extractionPointsOn } from './extractionPoints';
import {
  HUNTER_ALERT_MS,
  HUNTER_IN_SIGHT_SET_OFF_MS,
  type ChaseShape,
  HUNTER_ARRIVAL_CLEARANCE,
  HUNTER_CHASE_STEP_MS,
  HUNTER_COME_FOR_MS,
  ENRAGE_REACH_MS,
  FIGHT_HEARD_MS,
  FIGHT_TRAMPLED_STEPS,
  ENRAGE_SEND_STEPS,
  HUNTER_ENRAGED_STEP_MS,
  HUNTER_FIGHT_CATCH_UP_STEPS,
  HUNTER_GRASS_SIGHT_STEPS,
  HUNTER_SIGHT_STEPS,
  HUNTER_TAIL_STEPS,
  HunterPack,
  canSee,
  createHunterPack,
  huntingGrounds,
  inGround,
  isTouching,
  rivalsForGrounds,
  hardHunterGround,
  HARD_HUNTER_NEAREST_GROUNDS,
  type HunterGround,
  type PackEvent,
  type PackHunter,
  type PackWorld,
} from './hunterPack';

/**
 * A grid drawn as text: `#` solid and opaque, `~` solid and see-through
 * (water), `,` tall grass, anything else open.
 */
function grid(rows: readonly string[]) {
  const height = rows.length;
  const width = rows[0].length;
  const at = (index: number): string => rows[(index / width) | 0][index % width];
  return {
    width,
    height,
    blocked: (index: number) => at(index) === '#' || at(index) === '~',
    opaque: (index: number) => at(index) === '#',
    grass: (tile: GridPosition) => rows[tile.y]?.[tile.x] === ',',
  };
}

type Grid = ReturnType<typeof grid>;

function worldOf(map: Grid, player: GridPosition, extra: Partial<PackWorld> = {}): PackWorld {
  return {
    width: map.width,
    height: map.height,
    blocked: map.blocked,
    opaque: map.opaque,
    player,
    heading: player,
    playerMoving: false,
    playerInGrass: map.grass(player),
    playerHidden: false,
    samePlace: () => true,
    enraged: false,
    ...extra,
  };
}

function groundOf(rect: { x: number; y: number; width: number; height: number }, post: GridPosition): HunterGround {
  return { id: 'patch', name: 'THE PATCH', rects: [rect], post, route: [post] };
}

function hunterIn(ground: HunterGround, changes: Partial<PackHunter>): { pack: HunterPack; hunter: PackHunter } {
  const hunters = createHunterPack([ground], ['blue']);
  Object.assign(hunters[0], changes);
  return { pack: new HunterPack(hunters), hunter: hunters[0] };
}

/**
 * A player walking a list of tiles at walking pace, the pack advanced every
 * 16 ms frame alongside, with `stopMs` stood still before the walk. Answers
 * the events and where the walk got to.
 */
function play(
  map: Grid,
  pack: HunterPack,
  walk: readonly GridPosition[],
  options: { readonly stopMs?: number; readonly world?: Partial<PackWorld> } = {},
): { readonly events: PackEvent[]; readonly at: GridPosition; readonly caught: boolean } {
  const events: PackEvent[] = [];
  let player = walk[0];
  let index = 0;
  let stepMs = 0;
  let stopMs = options.stopMs ?? 0;
  for (let frame = 0; frame < 2_000; frame += 1) {
    const next = index + 1 < walk.length && stopMs <= 0 ? walk[index + 1] : null;
    if (stopMs > 0) {
      stopMs -= 16;
    } else if (next) {
      stepMs += 16;
      if (stepMs >= STEP_DURATION_MS) {
        stepMs -= STEP_DURATION_MS;
        index += 1;
        player = walk[index];
      }
    }
    const heading = index + 1 < walk.length && stopMs <= 0 ? walk[index + 1] : player;
    const world = worldOf(map, player, {
      heading,
      playerMoving: heading !== player,
      ...options.world,
    });
    events.push(...pack.advance(world, 16));
    if (pack.catcher(player) && !world.playerMoving) {
      return { events, at: player, caught: true };
    }
    // Got there: what happens to a player who then stands still is another test.
    if (index === walk.length - 1 && stopMs <= 0 && walk.length > 1) {
      break;
    }
  }
  return { events, at: player, caught: false };
}

const line = (y: number, from: number, to: number): GridPosition[] =>
  Array.from({ length: Math.abs(to - from) + 1 }, (_, step) => ({ x: from + Math.sign(to - from) * step, y }));

const OPEN = grid([
  '........................................',
  '........................................',
  '........................................',
  '........................................',
  '........................................',
]);

describe('where the hunters are', () => {
  it('keeps one to each of Greystone Vale\'s nineteen districts, home off every landing and way out', () => {
    const map = getWorldMap('greystone-vale');
    const keepClear = [
      ...insertionsOn('greystone-vale').map((insertion) => insertion.position),
      ...extractionPointsOn('greystone-vale').map((point) => point.position),
    ];
    const grounds = huntingGrounds({
      width: map.width,
      height: map.height,
      collision: map.collision,
      links: map.links,
      outdoors: map.areas?.find((area) => area.kind === 'outdoors')?.rect ?? { x: 0, y: 0, width: map.width, height: map.height },
      districts: districtsForMap('greystone-vale'),
      keepClear,
    });
    expect(grounds).toHaveLength(19);
    for (const ground of grounds) {
      for (const tile of ground.route) {
        expect(map.collision[tile.y][tile.x], `${ground.name} stands on solid ground`).toBe(false);
        expect(inGround(ground, tile)).toBe(true);
        for (const clear of keepClear) {
          expect(Math.abs(clear.x - tile.x) + Math.abs(clear.y - tile.y), `${ground.name} stands on a landing`).toBeGreaterThan(3);
        }
      }
    }
  });

  it('gives the raid\'s own rival the district it lands in, and never one face to two districts side by side', () => {
    const at = (cx: number, cy: number): HunterGround =>
      groundOf({ x: cx * 64, y: cy * 64, width: 64, height: 64 }, { x: cx * 64 + 32, y: cy * 64 + 32 });
    const grounds = [0, 1, 2].flatMap((cy) => [0, 1, 2].map((cx) => at(cx, cy)));
    const rivals = rivalsForGrounds(grounds, 'agatha', { x: 64 + 10, y: 64 + 10 });
    expect(rivals[4]).toBe('agatha');
    grounds.forEach((ground, index) => {
      grounds.forEach((other, otherIndex) => {
        const touching =
          Math.abs(ground.post.x - other.post.x) <= 64 && Math.abs(ground.post.y - other.post.y) <= 64 && index !== otherIndex;
        if (touching) {
          expect(rivals[index]).not.toBe(rivals[otherIndex]);
        }
      });
    });
  });

  /**
   * From a save's fifth raid GIOVANNI keeps one patch (`hardHunterGround`):
   * one of the three nearest the landing's own, never it, picked by the seed,
   * and every other patch keeps the face the five would have given it.
   */
  it('gives GIOVANNI one patch beside the landing, never the landing, by the seed', () => {
    const at = (cx: number, cy: number): HunterGround =>
      groundOf({ x: cx * 64, y: cy * 64, width: 64, height: 64 }, { x: cx * 64 + 32, y: cy * 64 + 32 });
    const grounds = [0, 1, 2].flatMap((cy) => [0, 1, 2].map((cx) => at(cx, cy)));
    const landing = { x: 64 + 10, y: 64 + 10 };
    const plain = rivalsForGrounds(grounds, 'agatha', landing);
    const picked = new Set<number>();
    for (let seed = 0; seed < 12; seed += 1) {
      const rivals = rivalsForGrounds(grounds, 'agatha', landing, { rivalId: 'giovanni', seed });
      const his = rivals.flatMap((rival, index) => (rival === 'giovanni' ? [index] : []));
      expect(his).toHaveLength(1);
      expect(his[0]).toBe(hardHunterGround(grounds, landing, seed));
      expect(his[0]).not.toBe(4);
      // A patch next door: one of the four sharing a side with the landing's, post to post.
      expect(Math.abs(grounds[his[0]].post.x - grounds[4].post.x) + Math.abs(grounds[his[0]].post.y - grounds[4].post.y)).toBe(64);
      rivals.forEach((rival, index) => index !== his[0] && expect(rival).toBe(plain[index]));
      picked.add(his[0]);
    }
    expect(picked.size).toBe(HARD_HUNTER_NEAREST_GROUNDS);
    expect(hardHunterGround([grounds[4]], landing, 3)).toBeUndefined();
  });

  it('comes out of hiding never in sight of the player', () => {
    const ground = groundOf({ x: 0, y: 0, width: 40, height: 5 }, { x: 4, y: 2 });
    const pack = new HunterPack(createHunterPack([{ ...ground, route: [{ x: 4, y: 2 }, { x: 36, y: 2 }] }], ['blue']));
    expect(pack.arrive(worldOf(OPEN, { x: 6, y: 2 }))).toBe(true);
    const hunter = pack.hunters[0];
    expect(hunter.position).toEqual({ x: 36, y: 2 });
    expect(Math.hypot(hunter.position.x - 6, 0)).toBeGreaterThanOrEqual(HUNTER_ARRIVAL_CLEARANCE);
    // And with nowhere far enough, it waits.
    const cramped = new HunterPack(createHunterPack([ground], ['blue']));
    expect(cramped.arrive(worldOf(OPEN, { x: 6, y: 2 }))).toBe(false);
    expect(cramped.hunters[0].mode).toBe('waiting');
  });
});

describe('what makes one chase you', () => {
  const map = grid([
    '..........',
    '....#.....',
    '..........',
    '..........',
    '..........',
  ]);
  const world = (player: GridPosition, extra: Partial<PackWorld> = {}) => worldOf(map, player, extra);

  it('sees ahead in a quarter-turn cone, hears all round close by, and never through a wall', () => {
    const from = { x: 4, y: 4 };
    expect(canSee(from, 'up', { x: 4, y: 2 }, world({ x: 4, y: 2 }), false)).toBe(true);
    expect(canSee(from, 'up', { x: 1, y: 2 }, world({ x: 1, y: 2 }), false)).toBe(false);
    expect(canSee(from, 'up', { x: 4, y: 0 }, world({ x: 4, y: 0 }), false)).toBe(false);
    expect(canSee(from, 'down', { x: 4, y: 2 }, world({ x: 4, y: 2 }), false)).toBe(true);
    expect(canSee(from, 'left', { x: 8, y: 4 }, world({ x: 8, y: 4 }), false)).toBe(false);
    expect(canSee(from, 'left', { x: 8, y: 4 }, world({ x: 8, y: 4 }), true)).toBe(true);
    expect(canSee({ x: 0, y: 0 }, 'right', { x: HUNTER_SIGHT_STEPS + 1, y: 0 }, world({ x: 8, y: 0 }), false)).toBe(false);
  });

  it('loses you in tall grass past arm\'s length', () => {
    const grassy = grid(['..,,,,,,,,', '..........']);
    const at = { x: 6, y: 0 };
    expect(canSee({ x: 1, y: 0 }, 'right', at, worldOf(grassy, at), true)).toBe(false);
    const near = { x: 1 + HUNTER_GRASS_SIGHT_STEPS, y: 0 };
    expect(canSee({ x: 1, y: 0 }, 'right', near, worldOf(grassy, near), true)).toBe(true);
  });

  it('says "!" and stands a beat before it runs', () => {
    const ground = groundOf({ x: 0, y: 0, width: 40, height: 5 }, { x: 10, y: 2 });
    const { pack, hunter } = hunterIn(ground, { mode: 'patrol', position: { x: 10, y: 2 }, facing: 'right' });
    const events = pack.advance(worldOf(OPEN, { x: 15, y: 2 }), 16);
    expect(events.map((event) => event.kind)).toEqual(['noticed']);
    expect(hunter.mode).toBe('alerted');
    pack.advance(worldOf(OPEN, { x: 15, y: 2 }), HUNTER_ALERT_MS - 32);
    expect(hunter.position).toEqual({ x: 10, y: 2 });
    pack.advance(worldOf(OPEN, { x: 15, y: 2 }), 48);
    expect(hunter.mode).toBe('chase');
  });
});

describe('a chase', () => {
  const ground = groundOf({ x: 0, y: 0, width: 40, height: 5 }, { x: 0, y: 2 });

  it('never gains on a player who keeps walking: it runs exactly as fast', () => {
    const { pack, hunter } = hunterIn(ground, { mode: 'chase', position: { x: 2, y: 2 }, lastSeen: { x: 6, y: 2 } });
    const result = play(OPEN, pack, line(2, 6, 36));
    expect(result.caught).toBe(false);
    expect(result.at).toEqual({ x: 36, y: 2 });
    expect(hunter.position.x).toBeLessThanOrEqual(33);
  });

  it('catches a player who stops', () => {
    const { pack } = hunterIn(ground, { mode: 'chase', position: { x: 2, y: 2 }, lastSeen: { x: 6, y: 2 } });
    expect(play(OPEN, pack, line(2, 6, 6), { stopMs: 2_000 }).caught).toBe(true);
  });

  it('snags running flat out into a wall, for one tile, and only once in a while', () => {
    // A lane east that turns north at a wall: the hunter has to turn where it hits it.
    const lane = grid([
      '############.##',
      '############.##',
      '############.##',
      '############.##',
      '############.##',
      '.............##',
      '###############',
    ]);
    const patch = groundOf({ x: 0, y: 0, width: 15, height: 7 }, { x: 0, y: 5 });
    const walk = [...line(5, 4, 12), ...[4, 3, 2, 1, 0].map((y) => ({ x: 12, y }))];
    const { pack } = hunterIn(patch, { mode: 'chase', position: { x: 0, y: 5 }, facing: 'right', lastSeen: walk[0] });
    const snagged = play(lane, pack, walk).events.filter((event) => event.kind === 'snagged');
    expect(snagged).toHaveLength(1);
  });

  it('follows you out of its patch only while it is right on your tail', () => {
    const patch = groundOf({ x: 0, y: 0, width: 20, height: 5 }, { x: 0, y: 2 });
    const far = hunterIn(patch, { mode: 'chase', position: { x: 10, y: 2 }, lastSeen: { x: 17, y: 2 } });
    const away = play(OPEN, far.pack, line(2, 17, 30));
    expect(away.events.some((event) => event.kind === 'gave-up')).toBe(true);
    // Home already: it stopped at the edge of its patch.
    expect(['return', 'patrol']).toContain(far.hunter.mode);
    expect(inGround(patch, far.hunter.position)).toBe(true);

    const close = hunterIn(patch, { mode: 'chase', position: { x: 15, y: 2 }, lastSeen: { x: 18, y: 2 } });
    expect(18 - 15 - 1).toBeLessThanOrEqual(HUNTER_TAIL_STEPS);
    const tailed = play(OPEN, close.pack, line(2, 18, 30));
    expect(tailed.events.some((event) => event.kind === 'gave-up')).toBe(false);
    expect(close.hunter.position.x).toBeGreaterThan(20);
  });

  it('loses you out of sight: it runs to where it last saw you, looks about, and walks home', () => {
    const { pack, hunter } = hunterIn(ground, { mode: 'chase', position: { x: 4, y: 2 }, lastSeen: { x: 12, y: 2 } });
    // Gone under a roof: nothing to see, so it goes on what it last saw.
    const hidden = worldOf(OPEN, { x: 30, y: 2 }, { playerHidden: true });
    const events: PackEvent[] = [];
    for (let frame = 0; frame < 400; frame += 1) {
      events.push(...pack.advance(hidden, 16));
    }
    const kinds = events.map((event) => event.kind);
    expect(kinds).toContain('gave-up');
    expect(kinds).not.toContain('caught');
    // It got to where it lost you before it gave up, and it is going home now.
    expect(['return', 'patrol']).toContain(hunter.mode);
    expect(hunter.lastSeen).toBeNull();
  });

  it('keeps track of you round one corner', () => {
    const corner = grid([
      '..........#',
      '..........#',
      '#########..',
      '#########..',
    ]);
    const patch = groundOf({ x: 0, y: 0, width: 11, height: 4 }, { x: 0, y: 0 });
    const { pack, hunter } = hunterIn(patch, { mode: 'chase', position: { x: 4, y: 0 }, lastSeen: { x: 8, y: 0 } });
    const result = play(corner, pack, [...line(0, 8, 9), ...[1, 2, 3].map((y) => ({ x: 9, y }))]);
    expect(result.events.some((event) => event.kind === 'gave-up')).toBe(false);
    expect(hunter.mode).toBe('chase');
  });
});

describe('a fight it is not in', () => {
  const ground = groundOf({ x: 0, y: 0, width: 40, height: 5 }, { x: 0, y: 2 });

  it('costs the player ground but always leaves them a step', () => {
    for (const start of [3, 5, 8, 12]) {
      const { pack, hunter } = hunterIn(ground, { mode: 'chase', position: { x: 20 - start, y: 2 }, lastSeen: { x: 20, y: 2 } });
      pack.afterFight(worldOf(OPEN, { x: 20, y: 2 }));
      const gap = 20 - hunter.position.x;
      expect(gap).toBeGreaterThanOrEqual(2);
      expect(gap).toBeGreaterThanOrEqual(start - HUNTER_FIGHT_CATCH_UP_STEPS);
      expect(isTouching(hunter.position, { x: 20, y: 2 })).toBe(false);
      expect(hunter.lastSeen).toEqual({ x: 20, y: 2 });
    }
  });

  it('leaves a patrolling hunter where it was', () => {
    const { pack, hunter } = hunterIn(ground, { mode: 'patrol', position: { x: 2, y: 2 } });
    pack.afterFight(worldOf(OPEN, { x: 20, y: 2 }));
    expect(hunter.position).toEqual({ x: 2, y: 2 });
    expect(hunter.mode).toBe('patrol');
  });
});

describe('fled from, beaten and the enrage', () => {
  const ground = groundOf({ x: 0, y: 0, width: 40, height: 5 }, { x: 0, y: 2 });

  it('is blind and stands still for the search window, then walks home', () => {
    const { pack, hunter } = hunterIn(ground, { mode: 'chase', position: { x: 10, y: 2 } });
    pack.fledFrom(hunter, { x: 4, y: 2 }, 20_000);
    expect(pack.advance(worldOf(OPEN, { x: 6, y: 2 }), 19_000)).toEqual([]);
    expect(hunter.position).toEqual({ x: 4, y: 2 });
    expect(pack.hunterAt({ x: 4, y: 2 })).toBe(hunter);
    pack.advance(worldOf(OPEN, { x: 30, y: 2 }), 1_100);
    expect(hunter.mode).not.toBe('stunned');
  });

  it('is gone once beaten', () => {
    const { pack, hunter } = hunterIn(ground, { mode: 'chase', position: { x: 10, y: 2 } });
    pack.beaten(hunter);
    expect(pack.hunterAt({ x: 10, y: 2 })).toBeUndefined();
    expect(pack.advance(worldOf(OPEN, { x: 11, y: 2 }), 1_000)).toEqual([]);
  });

  it('turns a hunter already after you at the enrage, at twice your pace, and nowhere is out of its patch', () => {
    const small = groundOf({ x: 0, y: 0, width: 5, height: 5 }, { x: 0, y: 2 });
    const { pack, hunter } = hunterIn(small, { mode: 'chase', position: { x: 2, y: 2 }, facing: 'right' });
    const world = worldOf(OPEN, { x: 30, y: 2 }, { enraged: true });
    expect(pack.enrage(world, [])).toBeNull();
    expect(hunter.enraged).toBe(true);
    for (let frame = 0; frame < (10 * HUNTER_ENRAGED_STEP_MS) / 15; frame += 1) {
      pack.advance(world, 15);
    }
    expect(hunter.position.x).toBe(12);
    expect(HUNTER_ENRAGED_STEP_MS).toBe(HUNTER_CHASE_STEP_MS / 2);
  });
});

describe('the enrage sends one hunter from the same walk off, wherever you stand', () => {
  // The critic stood six tiles from an open gate through the enrage and
  // nothing came; walking, one was on the next tile the same second (review,
  // problem 14). Now one is sent, the same walk off, whatever the player did.
  const road = grid(Array.from({ length: 5 }, () => '.'.repeat(240)));
  const player = { x: 120, y: 2 };
  const gate = { x: 126, y: 2 };

  /** Frames of a still player until the enrage's hunter has them, in ms. */
  const msToCatch = (pack: HunterPack, world: PackWorld): number => {
    for (let ms = 0; ms <= 20_000; ms += 15) {
      pack.advance(world, 15);
      if (pack.catcher(world.player)) {
        return ms;
      }
    }
    return Number.POSITIVE_INFINITY;
  };

  it('sends the keeper of where you stand from far off, behind you from the way out, and it has a still player in about six seconds', () => {
    const { pack, hunter } = hunterIn(groundOf({ x: 0, y: 0, width: 240, height: 5 }, { x: 2, y: 2 }), { mode: 'patrol', position: { x: 2, y: 2 } });
    const world = worldOf(road, player, { enraged: true });
    const sent = pack.enrage(world, [gate]);
    expect(sent).toEqual({ hunter, back: false });
    expect(Math.abs(hunter.position.x - player.x) + Math.abs(hunter.position.y - player.y)).toBe(ENRAGE_SEND_STEPS);
    // The far side from the gate, so the run out is away from it.
    expect(hunter.position.x).toBeLessThan(player.x);
    const ms = msToCatch(pack, world);
    expect(ms).toBeGreaterThan(ENRAGE_REACH_MS - 500);
    expect(ms).toBeLessThan(ENRAGE_REACH_MS + 1_000);
  });

  it('comes for a hunter sixty tiles off just as for one beside you', () => {
    const near = hunterIn(groundOf({ x: 0, y: 0, width: 240, height: 5 }, { x: 118, y: 2 }), { mode: 'patrol', position: { x: 116, y: 2 } });
    const far = hunterIn(groundOf({ x: 0, y: 0, width: 240, height: 5 }, { x: 60, y: 2 }), { mode: 'patrol', position: { x: 60, y: 2 } });
    const world = worldOf(road, player, { enraged: true });
    near.pack.enrage(world, [gate]);
    far.pack.enrage(world, [gate]);
    expect(near.hunter.position).toEqual(far.hunter.position);
  });

  it('sends one even when the pack never came out, to a player who never left the landing', () => {
    const { pack, hunter } = hunterIn(groundOf({ x: 0, y: 0, width: 240, height: 5 }, { x: 2, y: 2 }), { mode: 'waiting' });
    const world = worldOf(road, player, { enraged: true });
    expect(pack.enrage(world, [gate])).toEqual({ hunter, back: false });
    expect(hunter.mode).toBe('chase');
    expect(Math.abs(hunter.position.x - player.x) + Math.abs(hunter.position.y - player.y)).toBe(ENRAGE_SEND_STEPS);
  });

  /**
   * BLUE says at the first catch who comes at 0:00, and a newcomer who stays to
   * see it can still get away (two new players, 22 Dec 2026).
   */
  describe("on a new save's first raid, where it comes in sight and at your own pace", () => {
    const sight = { left: player.x - 9, top: 0, right: player.x + 9, bottom: 4, covered: () => false };
    const beaten = () => hunterIn(groundOf({ x: 0, y: 0, width: 240, height: 5 }, { x: 2, y: 2 }), { mode: 'beaten' });

    it('stands on the screen, on the far side from the way out, and has a player who waits for it', () => {
      const { pack, hunter } = beaten();
      const world = worldOf(road, player, { enraged: true });
      expect(pack.enrage(world, [gate], { sight })).toEqual({ hunter, back: true });
      expect(hunter.position.x).toBeGreaterThanOrEqual(sight.left);
      expect(hunter.position.x).toBeLessThan(player.x);
      expect(hunter.enraged).toBeFalsy();
      expect(pack.lead(player)).toBe(hunter);
      const ms = msToCatch(pack, world);
      expect(ms).toBeGreaterThan(HUNTER_IN_SIGHT_SET_OFF_MS);
      expect(ms).toBeLessThan(6_000);
      expect(pack.enrage(world, [gate], { sight })).toBeNull();
    });

    it('never has one who runs for it', () => {
      const { pack } = beaten();
      const farGate = { x: 230, y: 2 };
      let at = { ...player };
      expect(pack.enrage(worldOf(road, at, { enraged: true }), [farGate], { sight })).not.toBeNull();
      for (let ms = 0; ms < 15_000; ms += 15) {
        if (ms > 0 && ms % STEP_DURATION_MS === 0) {
          at = { x: at.x + 1, y: at.y };
        }
        const world = worldOf(road, at, { enraged: true, playerMoving: true });
        pack.advance(world, 15);
        expect(pack.catcher(at)).toBeFalsy();
      }
    });

    it('is the rival who said he would come, whoever keeps this patch, and nobody else while he cannot see', () => {
      const ground = groundOf({ x: 0, y: 0, width: 240, height: 5 }, { x: 2, y: 2 });
      const pair = () => {
        const [lorelei, blue] = [hunterIn(ground, { rivalId: 'lorelei' }).hunter, hunterIn(ground, { rivalId: 'blue' }).hunter];
        Object.assign(blue, { id: `${lorelei.id}-2`, ground: groundOf({ x: 0, y: 4, width: 3, height: 1 }, { x: 1, y: 4 }) });
        return { pack: new HunterPack([lorelei, blue]), lorelei, blue };
      };
      const world = worldOf(road, player, { enraged: true });
      const kept = pair();
      expect(kept.pack.enrage(world, [gate])?.hunter).toBe(kept.lorelei);
      const promised = pair();
      expect(promised.pack.enrage(world, [gate], { sight, promised: 'blue' })?.hunter).toBe(promised.blue);

      const fled = pair();
      fled.blue.mode = 'stunned';
      expect(fled.pack.enrage(world, [gate], { sight, promised: 'blue' })).toBeNull();
      fled.blue.mode = 'patrol';
      expect(fled.pack.enrage(world, [gate], { sight, promised: 'blue' })?.hunter).toBe(fled.blue);
    });

    it('leaves one already after them at the pace it had', () => {
      const { pack, hunter } = hunterIn(groundOf({ x: 0, y: 0, width: 240, height: 5 }, { x: 2, y: 2 }), { mode: 'chase', position: { x: player.x - 8, y: 2 }, sees: true });
      expect(pack.enrage(worldOf(road, player, { enraged: true }), [gate], { sight })).toBeNull();
      expect(hunter.enraged).toBeFalsy();
      expect(hunter.position.x).toBe(player.x - 8);
    });
  });

  it('brings a beaten keeper back, once, and leaves one just fled from blind', () => {
    const { pack, hunter } = hunterIn(groundOf({ x: 0, y: 0, width: 240, height: 5 }, { x: 2, y: 2 }), { mode: 'beaten' });
    const world = worldOf(road, player, { enraged: true });
    expect(pack.enrage(world, [gate])).toEqual({ hunter, back: true });
    expect(hunter.mode).toBe('chase');
    expect(pack.enrage(world, [gate])).toBeNull();

    const fled = hunterIn(groundOf({ x: 0, y: 0, width: 240, height: 5 }, { x: 2, y: 2 }), { mode: 'chase', position: { x: 100, y: 2 } });
    fled.pack.fledFrom(fled.hunter, { x: 100, y: 2 }, 20_000);
    expect(fled.pack.enrage(world, [gate])).toBeNull();
    expect(fled.hunter.mode).toBe('stunned');
  });
});

describe('a new save\'s first raid has one hunter', () => {
  // The first-hour playtest of 2 Dec 2026 beat BLUE at Mill Square and met
  // LORELEI at THE CROSSING three minutes later.
  const road = grid(Array.from({ length: 5 }, () => '.'.repeat(240)));
  const player = { x: 120, y: 2 };
  const gate = { x: 126, y: 2 };
  const grounds = [
    { id: 'west', name: 'WEST', rects: [{ x: 0, y: 0, width: 120, height: 5 }], post: { x: 2, y: 2 }, route: [{ x: 2, y: 2 }] },
    { id: 'east', name: 'EAST', rects: [{ x: 120, y: 0, width: 120, height: 5 }], post: { x: 200, y: 2 }, route: [{ x: 200, y: 2 }] },
  ];

  it('sends the rest home once its hunter is beaten, chasing or still to come, and nobody else comes for the player', () => {
    const hunters = createHunterPack(grounds, ['blue', 'lorelei']);
    const [blue, lorelei] = hunters;
    Object.assign(blue, { mode: 'chase', position: { x: 60, y: 2 } });
    Object.assign(lorelei, { mode: 'chase', position: { x: 124, y: 2 } });
    const pack = new HunterPack(hunters);
    pack.beaten(blue);
    pack.standDown(blue);
    expect(lorelei.mode).toBe('beaten');
    expect(pack.abroad()).toEqual([]);
    expect(pack.comeFor(worldOf(road, player), [gate])).toEqual([]);
  });

  it('lets the enrage bring back only the hunter that was beaten, even standing in another keeper\'s patch', () => {
    const hunters = createHunterPack(grounds, ['blue', 'lorelei']);
    const [blue] = hunters;
    const pack = new HunterPack(hunters);
    pack.beaten(blue);
    pack.standDown(blue);
    expect(pack.enrage(worldOf(road, player, { enraged: true }), [gate])).toEqual({ hunter: blue, back: true });
  });
});

describe('a fight is loud', () => {
  // The critic trained in one patch of tall grass for 2:20, about thirty
  // fights, and no hunter came: the training spot was the hiding spot
  // (review, problem 13). Now the patch's keeper hears a fight and comes to
  // look, and the grass round it hides nobody for a minute.
  // The keeper stands further off than a chase is searched: it walks its patch to the fight.
  const field = grid(Array.from({ length: 9 }, () => `${'.'.repeat(54)}${','.repeat(12)}....`));
  const fightAt = { x: 60, y: 4 };
  const patch = groundOf({ x: 0, y: 0, width: 70, height: 9 }, { x: 2, y: 4 });

  /** A player standing in the grass at the fight, the pack advanced; ms until caught, or Infinity. */
  const msToCatch = (pack: HunterPack): number => {
    for (let ms = 0; ms <= 15_000; ms += 16) {
      const world = worldOf(field, fightAt, { playerInGrass: field.grass(fightAt) && pack.grassHides(fightAt) });
      pack.advance(world, 16);
      if (pack.catcher(fightAt)) {
        return ms;
      }
    }
    return Number.POSITIVE_INFINITY;
  };

  it('brings the keeper of the patch to the fight, and the grass no longer hides the player there', () => {
    const { pack, hunter } = hunterIn(patch, { mode: 'patrol', position: { x: 2, y: 4 }, facing: 'left' });
    expect(pack.heardFight(fightAt)).toEqual([{ kind: 'heard', hunter }]);
    expect(pack.grassHides(fightAt)).toBe(false);
    expect(msToCatch(pack)).toBeLessThan(12_000);
  });

  it('lets a player hide in the grass when no fight was heard', () => {
    const { pack } = hunterIn(patch, { mode: 'patrol', position: { x: 2, y: 4 }, facing: 'left' });
    expect(msToCatch(pack)).toBe(Number.POSITIVE_INFINITY);
  });

  it('tramples only the grass round the fight, and only for a minute', () => {
    const { pack } = hunterIn(patch, { mode: 'patrol', position: { x: 2, y: 4 } });
    pack.heardFight(fightAt);
    expect(pack.grassHides({ x: fightAt.x + FIGHT_TRAMPLED_STEPS, y: fightAt.y })).toBe(false);
    expect(pack.grassHides({ x: fightAt.x + FIGHT_TRAMPLED_STEPS + 1, y: fightAt.y })).toBe(true);
    expect(pack.trampledLeftMs(fightAt)).toBe(FIGHT_HEARD_MS);
    expect(pack.trampledLeftMs({ x: fightAt.x + FIGHT_TRAMPLED_STEPS + 1, y: fightAt.y })).toBeNull();
    pack.advance(worldOf(field, { x: 69, y: 0 }), FIGHT_HEARD_MS);
    expect(pack.grassHides(fightAt)).toBe(true);
  });

  it('leaves a keeper already after you, fled from or beaten as it was', () => {
    const fled = hunterIn(patch, { mode: 'chase', position: { x: 10, y: 4 } });
    fled.pack.fledFrom(fled.hunter, { x: 10, y: 4 }, 20_000);
    expect(fled.pack.heardFight(fightAt)).toEqual([]);
    expect(fled.hunter.mode).toBe('stunned');
    const beaten = hunterIn(patch, { mode: 'beaten' });
    expect(beaten.pack.heardFight(fightAt)).toEqual([]);
    expect(beaten.hunter.mode).toBe('beaten');
  });
});

describe('a hunter that comes for you', () => {
  const open = grid(Array.from({ length: 41 }, () => '.'.repeat(61)));
  const wholeMap = { x: 0, y: 0, width: 61, height: 41 };
  const middle = { x: 30, y: 20 };

  it('comes from out of sight, on the far side of you from the way out, and says so', () => {
    const { pack, hunter } = hunterIn(groundOf(wholeMap, { x: 2, y: 2 }), { mode: 'patrol' });
    const away = { x: 60, y: 20 };
    const events = pack.comeFor(worldOf(open, middle), [away]);
    expect(events.map((event) => event.kind)).toEqual(['noticed']);
    expect(hunter.mode).toBe('alerted');
    expect(Math.hypot(hunter.position.x - middle.x, hunter.position.y - middle.y)).toBeGreaterThanOrEqual(HUNTER_ARRIVAL_CLEARANCE);
    expect(hunter.position.x).toBeLessThan(middle.x);
  });

  it('comes from behind you by the walk out, not by the crow flies', () => {
    // A wall from the west edge most of the way across: the way out to the south-west
    // runs east first, round its end, so as the crow flies the far side of the
    // exit is the very road out.
    const walled = grid(Array.from({ length: 41 }, (_row, y) => (y === 22 ? `${'#'.repeat(56)}.....` : '.'.repeat(61))));
    const player = { x: 30, y: 18 };
    const { pack, hunter } = hunterIn(groundOf(wholeMap, { x: 2, y: 2 }), { mode: 'patrol' });
    pack.comeFor(worldOf(walled, player), [{ x: 0, y: 30 }]);
    expect(hunter.mode).toBe('alerted');
    expect(hunter.position.x).toBeLessThan(player.x);
  });

  it('sends nobody when one is already after you, or none is left', () => {
    const chasing = hunterIn(groundOf(wholeMap, { x: 2, y: 2 }), { mode: 'chase' });
    expect(chasing.pack.comeFor(worldOf(open, middle), [])).toEqual([]);
    const beaten = hunterIn(groundOf(wholeMap, { x: 2, y: 2 }), { mode: 'beaten' });
    expect(beaten.pack.comeFor(worldOf(open, middle), [])).toEqual([]);
    expect(beaten.hunter.mode).toBe('beaten');
  });

  it('waits where the player is too hemmed in for it to come from out of sight', () => {
    const cell = grid(['#####', '#...#', '#####']);
    const { pack, hunter } = hunterIn(groundOf({ x: 0, y: 0, width: 5, height: 3 }, { x: 1, y: 1 }), { mode: 'patrol' });
    expect(pack.comeFor(worldOf(cell, { x: 2, y: 1 }), [])).toEqual([]);
    expect(hunter.mode).toBe('patrol');
  });

  it('knows where you are out of sight and off its patch for a while', () => {
    const wall = grid(Array.from({ length: 41 }, (_row, y) => (y === 10 ? `${'#'.repeat(50)}...........` : '.'.repeat(61))));
    const patch = groundOf({ x: 0, y: 0, width: 30, height: 41 }, { x: 2, y: 2 });
    const { pack, hunter } = hunterIn(patch, { mode: 'patrol' });
    pack.comeFor(worldOf(wall, { x: 25, y: 5 }), []);
    // Off its patch and further than its tail: any other hunter would let them go.
    const elsewhere = { x: 34, y: 5 };
    pack.advance(worldOf(wall, elsewhere), HUNTER_ALERT_MS + 1);
    expect(hunter.mode).toBe('chase');
    expect(hunter.lastSeen).toEqual(elsewhere);
    expect(hunter.comingUntilMs).toBe(HUNTER_COME_FOR_MS);
  });

  it('leaves off once you are under a roof that hides you', () => {
    const { pack, hunter } = hunterIn(groundOf(wholeMap, { x: 2, y: 2 }), { mode: 'patrol' });
    pack.comeFor(worldOf(open, middle), []);
    const seenAt = hunter.lastSeen;
    pack.advance(worldOf(open, { x: 31, y: 20 }, { playerHidden: true }), HUNTER_ALERT_MS / 2);
    expect(hunter.lastSeen).toEqual(seenAt);
  });
});

/**
 * The lift's chase comes in sight (the first-session critic's round 4, 9 Dec
 * 2026): sent from out of sight, the hunter after the key was never once on
 * screen on either guided raid's walk to the ride, twenty and more steps behind
 * a quick player, and only the replay at home said it had been there.
 */
describe('a hunter that comes for you in sight', () => {
  // A road west to the way out, with the screen fifteen tiles across round the player.
  const road = grid(Array.from({ length: 9 }, (_row, y) => (y === 0 || y === 8 ? '#'.repeat(70) : `.${'.'.repeat(68)}#`)));
  const roadGround = groundOf({ x: 0, y: 0, width: 70, height: 9 }, { x: 66, y: 4 });
  const player = { x: 30, y: 4 };
  const way = { x: 0, y: 4 };
  const sight = { left: 23, top: 1, right: 37, bottom: 7 };
  const west = line(4, 30, 0);

  it('stands on the screen, on the far side of you from the way out, where it can see you', () => {
    const { pack, hunter } = hunterIn(roadGround, { mode: 'patrol' });
    expect(pack.comeFor(worldOf(road, player), [way], 3_000, sight).map((event) => event.kind)).toEqual(['noticed']);
    expect(hunter.mode).toBe('alerted');
    expect(hunter.holdsTillYouMove).toBe(true);
    expect(hunter.position.x).toBeGreaterThan(player.x + 3);
    expect(hunter.position.x).toBeLessThanOrEqual(sight.right);
    expect(hunter.position.y).toBeGreaterThanOrEqual(sight.top);
    expect(hunter.position.y).toBeLessThanOrEqual(sight.bottom);
  });

  it('never stands where something is drawn over it, as BLUE stood behind a berry tree', () => {
    // Where it comes in sight on an open road, then that same tile and every
    // other on its column covered: it comes in sight elsewhere, uncovered.
    const open = hunterIn(roadGround, { mode: 'patrol' });
    open.pack.comeFor(worldOf(road, player), [way], 3_000, sight);
    const chosen = { ...open.hunter.position };
    const covered = (tile: GridPosition) => tile.x === chosen.x;
    const { pack, hunter } = hunterIn(roadGround, { mode: 'patrol' });
    pack.comeFor(worldOf(road, player), [way], 3_000, { ...sight, covered });
    expect(hunter.holdsTillYouMove).toBe(true);
    expect(covered(hunter.position)).toBe(false);
    expect(hunter.position.x).toBeGreaterThan(player.x + 3);
    expect(hunter.position.x).toBeLessThanOrEqual(sight.right);
  });

  it('holds its "!" while you stand, and runs a moment after your first step', () => {
    const { pack, hunter } = hunterIn(roadGround, { mode: 'patrol' });
    pack.comeFor(worldOf(road, player), [way], 3_000, sight);
    const cameFrom = { ...hunter.position };
    pack.advance(worldOf(road, player), 2_500);
    expect(hunter.mode).toBe('alerted');
    expect(hunter.position).toEqual(cameFrom);
    // Set off: they see it start, not stand on the "!" forever, nor be on them at once.
    pack.advance(worldOf(road, player, { heading: { x: 29, y: 4 }, playerMoving: true }), 16);
    expect(hunter.holdsTillYouMove).toBe(false);
    expect(hunter.mode).toBe('alerted');
    expect(hunter.timerMs).toBeLessThanOrEqual(HUNTER_IN_SIGHT_SET_OFF_MS);
    pack.advance(worldOf(road, { x: 29, y: 4 }), HUNTER_IN_SIGHT_SET_OFF_MS);
    expect(hunter.mode).toBe('chase');
  });

  it('never holds longer than its head start, set off late or not', () => {
    const { pack, hunter } = hunterIn(roadGround, { mode: 'patrol' });
    pack.comeFor(worldOf(road, player), [way], 1_000, sight);
    pack.advance(worldOf(road, player), HUNTER_ALERT_MS + 900);
    pack.advance(worldOf(road, player, { heading: { x: 29, y: 4 }, playerMoving: true }), 16);
    expect(hunter.timerMs).toBeLessThanOrEqual(100);
  });

  it('runs anyway once the head start is out, on a player who never sets off', () => {
    const { pack, hunter } = hunterIn(roadGround, { mode: 'patrol' });
    pack.comeFor(worldOf(road, player), [way], 1_000, sight);
    pack.advance(worldOf(road, player), HUNTER_ALERT_MS + 1_000 + 16);
    expect(hunter.mode).toBe('chase');
  });

  it('is got away from by a walk straight to the way out, whenever it starts, and catches a stop on the way', () => {
    for (const stopMs of [0, 400, 2_500]) {
      const { pack } = hunterIn(roadGround, { mode: 'patrol' });
      pack.comeFor(worldOf(road, player), [way], 3_000, sight);
      expect(play(road, pack, west, { stopMs }).caught, `setting off after ${stopMs} ms`).toBe(false);
    }
    const halfway = () => {
      const { pack } = hunterIn(roadGround, { mode: 'patrol' });
      pack.comeFor(worldOf(road, player), [way], 3_000, sight);
      expect(play(road, pack, line(4, 30, 15)).caught).toBe(false);
      return pack;
    };
    // A look about half way along costs ground, and a real stop is caught.
    expect(play(road, halfway(), line(4, 15, 0), { stopMs: 1_000 }).caught).toBe(false);
    expect(play(road, halfway(), line(4, 15, 0), { stopMs: 3_000 }).caught).toBe(true);
  });

  /** `world/liftChase.ts`: not the same chase on every mission. */
  describe('shaped by the mission', () => {
    const come = (shape: Partial<ChaseShape>) => {
      const { pack, hunter } = hunterIn(roadGround, { mode: 'patrol' });
      const whole: ChaseShape = { from: 'behind', inSight: true, least: 4, most: 10, setsOffMs: 1_000, ...shape };
      pack.comeFor(worldOf(road, player), [way], whole.inSight ? 3_000 : whole.setsOffMs, whole.inSight ? sight : undefined, whole);
      return { pack, hunter, off: Math.abs(hunter.position.x - player.x) + Math.abs(hunter.position.y - player.y) };
    };

    it('comes from beside you, square on to the way home and never nearer to it than you are', () => {
      const { hunter } = come({ from: 'beside' });
      const across = Math.abs(hunter.position.y - player.y);
      const along = hunter.position.x - player.x;
      expect(across).toBeGreaterThan(Math.abs(along));
      expect(hunter.position.x + across).toBeGreaterThanOrEqual(player.x);
    });

    it('starts as near and as far off as the mission says', () => {
      expect(come({ least: 4, most: 5 }).off).toBeLessThanOrEqual(5);
      expect(come({ least: 7, most: 7 }).off).toBe(7);
    });

    it('runs as soon after your first step as the mission says', () => {
      const { pack, hunter } = come({ setsOffMs: 500 });
      pack.advance(worldOf(road, player, { heading: { x: 29, y: 4 }, playerMoving: true }), 16);
      expect(hunter.timerMs).toBeLessThanOrEqual(500);
      pack.advance(worldOf(road, { x: 29, y: 4 }), 500);
      expect(hunter.mode).toBe('chase');
    });

    it('is only heard where the mission says so: out of sight, and on its way at once', () => {
      const { pack, hunter } = come({ inSight: false, least: 14, most: 18, setsOffMs: 0 });
      expect(hunter.holdsTillYouMove).toBe(false);
      expect(Math.hypot(hunter.position.x - player.x, hunter.position.y - player.y)).toBeGreaterThanOrEqual(HUNTER_ARRIVAL_CLEARANCE);
      pack.advance(worldOf(road, player), HUNTER_ALERT_MS + 16);
      expect(hunter.mode).toBe('chase');
    });
  });

  it('comes from out of sight, as before, where no tile on screen will do', () => {
    const { pack, hunter } = hunterIn(roadGround, { mode: 'patrol' });
    pack.comeFor(worldOf(road, player), [way], 3_000, { left: 29, top: 3, right: 31, bottom: 5 });
    expect(hunter.mode).toBe('alerted');
    expect(hunter.holdsTillYouMove).toBe(false);
    expect(Math.hypot(hunter.position.x - player.x, hunter.position.y - player.y)).toBeGreaterThanOrEqual(HUNTER_ARRIVAL_CLEARANCE);
  });
});

/**
 * The second characters hunt of 11 Nov 2026: a newcomer's result read "OUT
 * WITH LANCE ON YOUR TAIL" about a Lance who never came on screen. The
 * hunter a raid got out with on its tail is one the player could see.
 */
describe('the hunter on your tail', () => {
  const WALLED = grid([
    '..........',
    '..........',
    '....#.....',
    '..........',
  ]);
  const ground = groundOf({ x: 0, y: 0, width: 10, height: 4 }, { x: 0, y: 0 });

  it('is a hunter after you, close behind and in sight', () => {
    const { pack, hunter } = hunterIn(ground, { mode: 'chase', position: { x: 2, y: 2 } });
    expect(pack.onTail(worldOf(WALLED, { x: 5, y: 3 }))).toBe(hunter);
  });

  it('is nobody when the one close behind is out of sight of you', () => {
    const { pack } = hunterIn(ground, { mode: 'chase', position: { x: 2, y: 2 } });
    // Behind the wall, three steps off.
    expect(pack.onTail(worldOf(WALLED, { x: 5, y: 2 }))).toBeUndefined();
    // In another place: a room beside you through a wall, or under a roof.
    expect(pack.onTail(worldOf(WALLED, { x: 5, y: 3 }, { samePlace: () => false }))).toBeUndefined();
    expect(pack.onTail(worldOf(WALLED, { x: 5, y: 3 }, { playerHidden: true }))).toBeUndefined();
  });

  it(`is nobody further back than ${HUNTER_TAIL_STEPS} steps, or not after you`, () => {
    expect(hunterIn(ground, { mode: 'chase', position: { x: 0, y: 0 } }).pack.onTail(worldOf(WALLED, { x: 5, y: 3 }))).toBeUndefined();
    expect(hunterIn(ground, { mode: 'patrol', position: { x: 4, y: 3 } }).pack.onTail(worldOf(WALLED, { x: 5, y: 3 }))).toBeUndefined();
  });
});
