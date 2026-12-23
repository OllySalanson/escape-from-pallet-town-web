import { describe, expect, it } from 'vitest';
import { SEND_OUT_OPEN_MS } from '../base/partnerSendOut';
import type { PidgeyNow } from '../base/pidgeyFindsJoy';
import type { GridPosition } from '../movement/gridMovement';
import { CALLS_AFTER_MS, COMES_BACK_MS, GIVES_UP_AFTER, LOOKS_MS, NEARER_BY, PidgeyShowsTheWay, STRAYED_MS, lostNow, nextPerch, setsOut, strayedOn, type Led, type PidgeySound, type TheWay } from './pidgeyKnowsTheWay';

/** A straight road west to a ride at 0, seen from wherever the player is, ten tiles across and eight down as a small phone shows it. */
function road(player: () => GridPosition, open: (tile: GridPosition) => boolean = () => true): TheWay {
  const seen = (tile: GridPosition): boolean => Math.abs(tile.x - player().x) <= 5 && Math.abs(tile.y - player().y) <= 4;
  return {
    toRide: ({ x, y }) => x + Math.abs(y),
    along: ({ x, y }, steps) => {
      const across = Math.min(Math.abs(y), steps);
      return { x: Math.max(0, x - (steps - across)), y: y - Math.sign(y) * across };
    },
    lands: (tile) => seen(tile) && open(tile),
    seen,
  };
}

const FRAME = 1000 / 60;

/** Somebody the PIDGEY is out for, and what they do about it: `walks` says where they are, and is asked four times a second. */
function out(start: GridPosition, walks: (player: GridPosition, bird: PidgeyNow | null) => GridPosition, forMs: number) {
  let player = start;
  const way = road(() => player);
  const guide = new PidgeyShowsTheWay(way.along(start, 2));
  const heard: { readonly at: number; readonly what: PidgeySound }[] = [];
  const birds: { readonly at: number; readonly player: GridPosition; readonly bird: PidgeyNow | null; readonly thinks: boolean }[] = [];
  let sinceStep = 0;
  let steppedFrom = start;
  for (let at = 0; at < forMs && !guide.done; at += FRAME) {
    sinceStep += FRAME;
    // Drawn part-way between the tile they left and the one they are on, as the raid draws them.
    const led = (): Led => {
      const share = Math.min(1, sinceStep / 250);
      return { tile: player, at: { x: steppedFrom.x + (player.x - steppedFrom.x) * share, y: steppedFrom.y + (player.y - steppedFrom.y) * share } };
    };
    if (sinceStep >= 250) {
      steppedFrom = player;
      player = walks(player, guide.now(led()));
      sinceStep = 0;
    }
    guide.update(FRAME, led(), way).forEach((what) => heard.push({ at, what }));
    birds.push({ at, player, bird: guide.now(led()), thinks: guide.thinks });
  }
  return { guide, heard, birds, player, calls: heard.filter(({ what }) => what === 'call').length };
}

const stays = (player: GridPosition): GridPosition => player;
/** After it, a tile at a time, once it has gone further off than the next tile. */
const follows = (player: GridPosition, bird: PidgeyNow | null): GridPosition =>
  bird && bird.x < player.x - 1 ? { x: player.x - 1, y: player.y } : player;
const wandersOff = (player: GridPosition): GridPosition => ({ x: player.x + 1, y: player.y });

describe('whether anybody is lost on the way home', () => {
  const walk = (steps: readonly number[], eachMs: number) => steps.reduce((stray, left) => strayedOn(stray, left, eachMs), setsOut(steps[0]));

  it('is not somebody on their way, however long the walk is', () => {
    const steady = walk(Array.from({ length: 200 }, (_, step) => 200 - step), 400);
    expect(lostNow(steady, 0)).toBe(false);
  });

  it('is somebody going up and down, or stood still, for as long as that', () => {
    const upAndDown = walk(Array.from({ length: 100 }, (_, step) => 40 + (step % 3)), STRAYED_MS / 100);
    expect(lostNow(upAndDown, 0)).toBe(true);
    expect(lostNow(walk([40, 40], STRAYED_MS / 2 - 1), 0)).toBe(false);
  });

  it('is not put off by a step or two the right way, and is by a few', () => {
    const nearly = strayedOn(setsOut(40), 40, STRAYED_MS - 1);
    expect(strayedOn(nearly, 40 - NEARER_BY + 1, 1).ms).toBe(STRAYED_MS);
    expect(strayedOn(nearly, 40 - NEARER_BY, 1).ms).toBe(0);
  });

  it('waits twice as long after every time it has been out: a look round is not nagged', () => {
    const lost = { nearest: 40, ms: STRAYED_MS };
    expect(lostNow(lost, 0)).toBe(true);
    expect(lostNow(lost, 1)).toBe(false);
    expect(lostNow({ ...lost, ms: STRAYED_MS * 2 }, 1)).toBe(true);
    expect(lostNow({ ...lost, ms: STRAYED_MS * 2 }, 2)).toBe(false);
  });
});

describe('where it comes down', () => {
  const player = { x: 30, y: 0 };

  it('is ahead of them on the walk home, as far as can be seen', () => {
    expect(nextPerch(player, road(() => player))).toEqual({ x: 25, y: 0 });
  });

  it('is short of somebody stood in the way', () => {
    expect(nextPerch(player, road(() => player, ({ x }) => x !== 25))).toEqual({ x: 26, y: 0 });
  });

  it("is never the ride's own tile, and is nowhere with the ride in front of them", () => {
    const close = { x: 3, y: 0 };
    expect(nextPerch(close, road(() => close))).toEqual({ x: 1, y: 0 });
    const closer = { x: 2, y: 0 };
    expect(nextPerch(closer, road(() => closer))).toBeNull();
  });
});

describe('the PIDGEY showing somebody the way', () => {
  it('comes out of its ball, calls once, looks at them, and is off ahead', () => {
    const { heard, birds } = out({ x: 40, y: 0 }, stays, SEND_OUT_OPEN_MS + LOOKS_MS + 700);
    expect(heard.map(({ what }) => what)).toEqual(['out', 'call']);
    expect(birds[0].bird).toBeNull();
    const looking = birds.find(({ at }) => at > SEND_OUT_OPEN_MS + 100)!.bird!;
    expect(looking).toMatchObject({ x: 38, y: 0, facing: 'right', lift: 0 });
    expect(birds.at(-1)!.bird).toMatchObject({ x: 35, y: 0, lift: 0, facing: 'right' });
  });

  it('leads somebody who follows it all the way, without another call, and gets back in at the ride', () => {
    const { guide, heard, player, birds } = out({ x: 60, y: 0 }, follows, 60_000);
    expect(guide.done).toBe(true);
    expect(heard.map(({ what }) => what)).toEqual(['out', 'call', 'in']);
    expect(player.x).toBeLessThanOrEqual(4);
    // Always on the screen, so there is always something to go after.
    expect(birds.every(({ player: at, bird }) => !bird || Math.abs(bird.x - at.x) <= 5)).toBe(true);
  });

  it('calls to somebody who stands there, a few seconds apart', () => {
    const { heard } = out({ x: 40, y: 0 }, stays, 12_000);
    const calls = heard.filter(({ what }) => what === 'call').map(({ at }) => at);
    expect(calls.length).toBeGreaterThanOrEqual(3);
    calls.slice(1).forEach((at, call) => expect(at - calls[call]).toBeGreaterThanOrEqual(CALLS_AFTER_MS));
  });

  it('thinks of the ride as it comes out and as it calls, for long enough to see, and never on the wing', () => {
    const thought = (birds: ReturnType<typeof out>['birds'], from: number, to: number): number =>
      birds.filter(({ at, thinks }) => thinks && at >= from && at < to).length * FRAME;
    const flown = SEND_OUT_OPEN_MS + LOOKS_MS + 700;
    const left = out({ x: 40, y: 0 }, stays, flown + COMES_BACK_MS).birds;
    expect(thought(left, 0, flown)).toBeGreaterThan(1_000);
    expect(thought(left, flown, flown + CALLS_AFTER_MS)).toBeLessThan(700);
    expect(thought(left, flown + CALLS_AFTER_MS, flown + COMES_BACK_MS)).toBeGreaterThan(4_000);
    // Somebody right behind it has no need to be told again.
    expect(thought(out({ x: 40, y: 0 }, follows, 60_000).birds, flown, 60_000)).toBe(0);
    expect(left.filter(({ bird, thinks }) => thinks && (bird === null || bird.lift > 5))).toHaveLength(0);
  });

  it('comes back for somebody who wanders off, a few times, and then gets in its ball and leaves them to it', () => {
    const { guide, heard, birds, player } = out({ x: 40, y: 0 }, wandersOff, 60_000);
    expect(guide.done).toBe(true);
    expect(heard.at(-1)!.what).toBe('in');
    // In on them, wherever they had got to.
    expect(player.x).toBeGreaterThan(45);
    expect(Math.abs(birds.at(-2)!.bird!.x - player.x)).toBeLessThan(2);
    // And not by being told for a minute.
    expect(birds.at(-1)!.at).toBeLessThan(20_000);
  });

  it('gives up on somebody who never moves, too', () => {
    const { guide, calls, birds } = out({ x: 40, y: 0 }, stays, 60_000);
    expect(guide.done).toBe(true);
    expect(birds.at(-1)!.at).toBeLessThan(GIVES_UP_AFTER * COMES_BACK_MS + 6_000);
    expect(calls).toBeLessThanOrEqual(1 + 2 * GIVES_UP_AFTER);
  });

  it('never jumps: every sixtieth of a second it is close to where it was', () => {
    for (const does of [follows, stays]) {
      const { birds } = out({ x: 40, y: 3 }, does, 30_000);
      birds.slice(1).forEach(({ at, bird }, n) => {
        const last = birds[n].bird;
        if (bird && last) {
          expect(Math.hypot(bird.x - last.x, bird.y - last.y), `${at} ms`).toBeLessThan(0.6);
          expect(Math.abs(bird.lift - last.lift), `${at} ms`).toBeLessThanOrEqual(5);
        }
      });
    }
  });

  it('is the same bird a tenth of a second at a time, as a slow machine draws it', () => {
    const player = { x: 40, y: 0 };
    const way = road(() => player);
    const guide = new PidgeyShowsTheWay({ x: 38, y: 0 });
    const heard: PidgeySound[] = [];
    for (let at = 0; at < 60_000 && !guide.done; at += 100) {
      heard.push(...guide.update(100, { tile: player, at: player }, way));
    }
    expect(guide.done).toBe(true);
    expect(heard[0]).toBe('out');
    expect(heard.at(-1)).toBe('in');
  });
});
