import type { Direction, GridPosition } from '../movement/gridMovement';
import { DIRECTION_DELTAS } from '../movement/gridMovement';
import { looksAt } from '../feel/newFriend';
import { sameTile } from './partner';

/**
 * PIKACHU COMES HOME, on your head.
 *
 * He is the first thing the game shows anybody being taken: up a beam of light
 * out of the LITTLE GIRL's arms, before a key has been pressed (`film/robbery.ts`).
 * Fourteen missions later he came back for about a second, as small as anybody
 * else in the harbour, at the end of a film a tap ends (Olly's playtest of the
 * second half, 23 Dec 2026).
 *
 * Now he falls out of the last of the light onto the player. The view goes in,
 * they have time for a "!", and he lands on it. He sits up there and looks about
 * him. Then his girl comes running, in the hat they have just brought home, and
 * he jumps from their head to hers. That is how TEAM PLANET's last film begins,
 * and when it is over the pair of them are still there beside the player, hopping,
 * under everything else the player ever carried home. Then they run off to play.
 *
 * It is over in the time OAK took to say it had happened. A key pressed while he
 * is falling brings him straight down, and one once he has landed ends it, so
 * somebody pressing all the way is no longer over it than they were with OAK's
 * box. With less motion asked for he is on her head already.
 *
 * Pure: `pikachuHomeView.ts` draws it and `BaseScene` runs it.
 */

/** They look up. */
const SEEN_COMING_MS = 90;
export const PIKACHU_LANDS_MS = 620;
/** As far off as he can be with a key pressed: the last of the fall, which is always seen. */
export const PIKACHU_DROPS_MS = 90;
/** She is beside them. */
export const GIRL_THERE_MS = 1_250;
export const PIKACHU_JUMPS_MS = 1_420;
export const PIKACHU_CAUGHT_MS = 1_720;
/** And that is long enough, with hearts. */
export const PIKACHU_HOME_MS = 2_700;
/** A key ends it from here on, and not before: he has landed, and they have seen who it is. */
export const PIKACHU_SEEN_MS = 850;
/** With less motion asked for, how long they are stood there. */
export const PIKACHU_STILL_MS = 1_400;
/** And with a key pressed: they are stood there through all that follows, too. */
export const PIKACHU_STILL_SEEN_MS = 180;

/** The view on it: close enough for him to be the biggest thing in it, on every screen, with room for the three of them. */
export const PIKACHU_ZOOM = 3;
/** What a tile of her running takes. */
export const RUNS_MS = 78;
/** How far over the player's head he is as it starts: over the top of any window. */
const FALLS_FROM = 190;
const BOUNCE_MS = 240;
const BOUNCE_PX = 6;
const LEAP_PX = 15;
const HOP_MS = 210;
const HOP_PX = 4;

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** Where one of them is: the middle of their feet, in the harbour's whole pixels. */
export interface Stood extends Point {
  readonly facing: Direction;
  readonly step: number;
}

const clamp = (value: number): number => Math.min(1, Math.max(0, value));
const hop = (ms: number): number => Math.round(Math.sin((Math.PI * (((ms % HOP_MS) + HOP_MS) % HOP_MS)) / HOP_MS) * HOP_PX);

/** From the lower row of the things to the tips of his ears, with him hopping on her head. */
const EARS_UP = 16;
/** How much higher everything the player brought home is held up with him there: clear of his ears, and never off the top of a small window. `top` is the top of it all and `viewTop` of the view. */
export const heldClearOfHim = (top: number, viewTop: number): number => Math.max(0, Math.min(EARS_UP, Math.floor(top - viewTop) - 2));

/** Whether the player has their "!" up: until it is landed on. */
export const seesHimComing = (ms: number): boolean => ms >= SEEN_COMING_MS && ms < PIKACHU_LANDS_MS;

/** How far into it a key pressed while he is falling takes it: nowhere, once he is as good as down. */
export const broughtDown = (ms: number): number => Math.max(ms, PIKACHU_LANDS_MS - PIKACHU_DROPS_MS);

/** PIKACHU, from the sky to the player's head to hers. `head` and `hers` are the tops of the two. */
export function pikachuAt(ms: number, head: Point, hers: Point): Stood {
  if (ms < PIKACHU_LANDS_MS) {
    const left = 1 - clamp(ms / PIKACHU_LANDS_MS);
    // Straight down, legs going, and no slower as he gets there.
    return { x: head.x, y: Math.round(head.y - left * FALLS_FROM), facing: 'down', step: Math.floor(ms / 70) % 2 };
  }
  const toHer: Direction = hers.x < head.x ? 'left' : 'right';
  if (ms < PIKACHU_JUMPS_MS) {
    const landed = ms - PIKACHU_LANDS_MS;
    const up = landed < BOUNCE_MS ? Math.round(Math.sin((Math.PI * landed) / BOUNCE_MS) * BOUNCE_PX) : 0;
    // Where is this? And then he hears her.
    const facing = landed < BOUNCE_MS ? 'down' : landed < BOUNCE_MS + 190 ? (toHer === 'left' ? 'right' : 'left') : toHer;
    return { x: head.x, y: head.y - up, facing, step: 0 };
  }
  if (ms < PIKACHU_CAUGHT_MS) {
    const along = (ms - PIKACHU_JUMPS_MS) / (PIKACHU_CAUGHT_MS - PIKACHU_JUMPS_MS);
    return {
      x: Math.round(head.x + (hers.x - head.x) * along),
      y: Math.round(head.y + (hers.y - head.y) * along - Math.sin(Math.PI * along) * LEAP_PX),
      facing: toHer,
      step: 1,
    };
  }
  const there = ms - PIKACHU_CAUGHT_MS;
  // Up when she is down, so he is bounced and not carried.
  return { x: hers.x, y: hers.y - girlHops(ms) - hop(there + HOP_MS / 2), facing: 'down', step: Math.floor(there / 90) % 2 };
}

/** How far off the ground she is: nothing until he is hers. */
export const girlHops = (ms: number): number => (ms < PIKACHU_CAUGHT_MS + 60 ? 0 : hop(ms - PIKACHU_CAUGHT_MS - 60));

/** Along `path` a tile each `RUNS_MS`, `ms` after setting off: which tile she is leaving, how far across it, and which way she is going. */
export function runsAlong(path: readonly GridPosition[], ms: number): { readonly x: number; readonly y: number; readonly facing: Direction; readonly there: boolean } {
  const last = path.length - 1;
  const at = Math.max(0, Math.min(last, ms / RUNS_MS));
  const from = Math.min(last, Math.floor(at));
  const to = Math.min(last, from + 1);
  const [a, b] = [path[from], path[to]];
  const facing = from === to ? looksAt(path[Math.max(0, last - 1)], path[last]) : looksAt(a, b);
  return { x: a.x + (b.x - a.x) * (at - from), y: a.y + (b.y - a.y) * (at - from), facing, there: at >= last };
}

/** The end of her way that is seen from in close (`across` by `down` tiles, on the player): she sets off from the last tile of it out of the picture. */
export function inFromTheEdge(way: readonly GridPosition[], you: GridPosition, close: { readonly across: number; readonly down: number }): readonly GridPosition[] {
  const out = way.findLastIndex(({ x, y }) => Math.abs(x - you.x) > close.across / 2 + 1 || Math.abs(y - you.y) > close.down / 2 + 1);
  return way.slice(Math.max(0, out));
}

/**
 * The way she comes: from the nearest ground nobody can see to a tile beside the
 * player, to their left or their right if she can. Null where there is no such way,
 * and then she does not come.
 */
export function wayToThem(you: GridPosition, open: (tile: GridPosition) => boolean, seen: (tile: GridPosition) => boolean): readonly GridPosition[] | null {
  const key = ({ x, y }: GridPosition): string => `${x},${y}`;
  const beside = (['left', 'right', 'down'] as const).map((way) => ({ x: you.x + DIRECTION_DELTAS[way].x, y: you.y + DIRECTION_DELTAS[way].y })).filter(open);
  const ways = beside.flatMap((from) => {
    const came = new Map<string, GridPosition | null>([[key(from), null]]);
    const queue: GridPosition[] = [from];
    for (let index = 0; index < queue.length && index < 900; index += 1) {
      const tile = queue[index];
      if (!seen(tile)) {
        const path: GridPosition[] = [];
        for (let back: GridPosition | null = tile; back; back = came.get(key(back)) ?? null) {
          path.push(back);
        }
        return [path];
      }
      for (const way of ['left', 'right', 'down', 'up'] as const) {
        const next = { x: tile.x + DIRECTION_DELTAS[way].x, y: tile.y + DIRECTION_DELTAS[way].y };
        if (!came.has(key(next)) && !sameTile(next, you) && open(next)) {
          came.set(key(next), tile);
          queue.push(next);
        }
      }
    }
    return [];
  });
  // Under them last, where she is stood over what they are holding.
  const across = ways.filter((path) => path[path.length - 1].y === you.y);
  return [...(across.length > 0 ? across : ways)].sort((a, b) => a.length - b.length)[0] ?? null;
}

/**
 * Whoever wanted her hat is stood where she has to be, in the one place there is on
 * the promenade: OAK and the player's partner are on their other side, and a bench in
 * front. So he steps back for her, up and out of the way, his own tile first: stood
 * behind his girl, and not in front of her. Null with nowhere to go.
 */
export function stepsBack(from: GridPosition, you: GridPosition, open: (tile: GridPosition) => boolean): readonly GridPosition[] | null {
  const away = Math.sign(from.x - you.x);
  const [up, out, corner] = [{ x: from.x, y: from.y - 1 }, { x: from.x + away, y: from.y }, { x: from.x + away, y: from.y - 1 }];
  const by = [up, out].find(open);
  if (away === 0 || !by) {
    return null;
  }
  return open(corner) ? [from, by, corner] : [from, by];
}
