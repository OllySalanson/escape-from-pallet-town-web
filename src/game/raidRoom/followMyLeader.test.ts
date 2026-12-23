import { describe, expect, it } from 'vitest';
import { FollowMyLeader, LEAD_MS, LONGEST, REST_MS, WAIT_MS, type LeaderDoes } from './followMyLeader';

/** Rolls that go the same way every time. */
const rolls = (seed = 7): (() => number) => {
  let at = seed;
  return () => ((at = (at * 16807) % 2147483647) - 1) / 2147483646;
};

/** Everything they do until they look round, from `now` on. */
function shown(game: FollowMyLeader, now: number): { readonly way: readonly number[]; readonly at: number } {
  const way: number[] = [];
  for (let at = now; at < now + 20_000; at += 50) {
    const does: LeaderDoes | null = game.tick(at);
    if (does?.does === 'hop') {
      way.push(does.to);
    } else if (does?.does === 'look') {
      return { way, at };
    }
  }
  throw new Error('They never looked round.');
}

describe('follow my leader, while you wait', () => {
  it('starts with one hop to the next block, and a look: nobody has to say what it is', () => {
    const { way } = shown(new FollowMyLeader(4, 0, rolls()), 0);
    expect(way).toEqual([1]);
  });

  it('goes one hop further each time they are caught up with, and never past what a head holds', () => {
    const game = new FollowMyLeader(4, 0, rolls());
    let now = 0;
    for (let round = 1; round <= LONGEST + 3; round += 1) {
      const { way, at } = shown(game, now);
      expect(way).toHaveLength(Math.min(LONGEST, round));
      now = at;
      way.forEach((block, step) => {
        now += 200;
        expect(game.youHop(block, now)).toBe(step === way.length - 1 ? 'caught-up' : 'right');
      });
    }
  });

  it('only ever hops next door, and never off the end, so the arrows alone can follow it', () => {
    for (let seed = 1; seed < 40; seed += 1) {
      const game = new FollowMyLeader(4, seed % 4, rolls(seed));
      let [now, stood] = [0, seed % 4];
      for (let round = 0; round < 8; round += 1) {
        const { way, at } = shown(game, now);
        let from = stood;
        for (const to of way) {
          expect(Math.abs(to - from)).toBe(1);
          expect(to).toBeGreaterThanOrEqual(0);
          expect(to).toBeLessThan(4);
          from = to;
        }
        now = at;
        way.forEach((block) => game.youHop(block, (now += 200)));
        stood = way[way.length - 1];
      }
    }
  });

  it('comes back to you if you go wrong, and goes a shorter way', () => {
    const game = new FollowMyLeader(4, 0, rolls());
    let { way, at } = shown(game, 0);
    game.youHop(way[0], at + 100);
    ({ way, at } = shown(game, at + 100));
    expect(way).toHaveLength(2);
    const wrong = [0, 1, 2, 3].find((block) => block !== 1 && block !== way[0])!;
    expect(game.youHop(wrong, at + 100)).toBe('lost');
    expect(game.tick(at + 100 + LEAD_MS)).toEqual({ does: 'back', to: wrong });
    expect(game.leader).toBe(wrong);
    expect(shown(game, at + 100 + LEAD_MS).way).toHaveLength(1);
  });

  it('is in no hurry: left alone they come back and show you again, and a hop on the spot is only a hop', () => {
    const game = new FollowMyLeader(4, 2, rolls());
    const { at } = shown(game, 0);
    expect(game.youHop(2, at + 10)).toBe('nothing');
    expect(game.tick(at + WAIT_MS - 1)).toBeNull();
    expect(game.tick(at + WAIT_MS)).toEqual({ does: 'back', to: 2 });
    expect(shown(game, at + WAIT_MS).way).toHaveLength(1);
  });

  it('waits beside you first, and comes along if you wander off meanwhile', () => {
    const game = new FollowMyLeader(4, 0, rolls());
    expect(game.tick(0)).toBeNull();
    expect(game.youHop(3, 10)).toBe('nothing');
    expect(game.tick(REST_MS)).toEqual({ does: 'back', to: 3 });
    expect(game.tick(REST_MS + REST_MS)).toEqual({ does: 'hop', to: 2 });
  });

  it('can be followed close behind, before they have finished', () => {
    const game = new FollowMyLeader(4, 0, rolls());
    const first = shown(game, 0);
    game.youHop(first.way[0], first.at + 1);
    let now = first.at + 1;
    let hop: LeaderDoes | null = null;
    while (hop === null) {
      hop = game.tick((now += 50));
    }
    expect(hop.does).toBe('hop');
    expect(game.youHop((hop as { readonly to: number }).to, now + 10)).toBe('right');
  });
});
