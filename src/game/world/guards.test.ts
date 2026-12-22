import { describe, expect, it } from 'vitest';
import { checkCutscene, CutscenePlayer, cutsceneTimedMs, CUTSCENE_TIMED_CAP_MS, PLAYER_ACTOR } from '../cutscene/cutscene';
import type { GridPosition } from '../movement/gridMovement';
import {
  chargingGuard,
  facingToward,
  guardChargeCutscene,
  guardChargeLines,
  guardBeatenLine,
  guardedCaptionLine,
  guardFightHint,
  guardHint,
  guardHopLift,
  hoardTaken,
  rewardThisRaid,
  turnToTheOpenedLandmark,
  unguardedRestNear,
  GUARD_WATCH_HOP_MS,
  guardReach,
  guardReaches,
  guardedTiles,
  watchingGuard,
  type Guard,
} from './guards';

const open = () => false;
const GASTLY: Guard = { id: 'vale/pokemon-1', position: { x: 10, y: 10 }, species: 'gastly', level: 12, guards: { poiId: 'vale/landmark-1', key: 'vale/sailors-rest', name: 'Sailors’ Rest' } };

describe('a guard’s reach', () => {
  it('is the eight tiles round it, diagonals included, and never its own', () => {
    expect(guardReach(GASTLY.position, open)).toHaveLength(8);
    expect(guardReaches(GASTLY.position, GASTLY.position, open)).toBe(false);
    expect(guardReaches(GASTLY.position, { x: 11, y: 11 }, open)).toBe(true);
    expect(guardReaches(GASTLY.position, { x: 12, y: 10 }, open)).toBe(false);
  });

  it('does not reach round the corner of a wall', () => {
    // Both tiles between it and the diagonal are solid: that tile is on the other side of something.
    const walls = new Set(['11,10', '10,11']);
    const isBlocked = (tile: GridPosition) => walls.has(`${tile.x},${tile.y}`);
    expect(guardReaches(GASTLY.position, { x: 11, y: 11 }, isBlocked)).toBe(false);
    // One of them open is a way round, and it reaches.
    const one = (tile: GridPosition) => tile.x === 11 && tile.y === 10;
    expect(guardReaches(GASTLY.position, { x: 11, y: 11 }, one)).toBe(true);
  });

  it('charges a player who steps beside it, and watches one three steps from its reach', () => {
    expect(chargingGuard([GASTLY], { x: 9, y: 9 }, open)?.id).toBe(GASTLY.id);
    expect(chargingGuard([GASTLY], { x: 8, y: 10 }, open)).toBeUndefined();
    expect(watchingGuard([GASTLY], { x: 7, y: 12 }, open)?.id).toBe(GASTLY.id);
    expect(watchingGuard([GASTLY], { x: 5, y: 10 }, open)).toBeUndefined();
  });

  it('watches only a player who could walk up to it', () => {
    // A wall between them all the way along: three tiles off as the crow flies, a long way round.
    const wall = (tile: GridPosition) => tile.y === 12 && tile.x > -20 && tile.x < 40;
    expect(watchingGuard([GASTLY], { x: 10, y: 13 }, open)?.id).toBe(GASTLY.id);
    expect(watchingGuard([GASTLY], { x: 10, y: 13 }, wall)).toBeUndefined();
  });
});

describe('what a player lost beside a guard', () => {
  const anywhere = () => true;
  const guarded = guardedTiles([GASTLY], open);

  it('lies where they fell when no guard holds the ground', () => {
    expect(unguardedRestNear({ x: 3, y: 3 }, guarded, anywhere, open)).toEqual({ x: 3, y: 3 });
  });

  it('is laid out of the reach of the guard they fell to, on their own side of it (the mid-game look, 9 Dec 2026)', () => {
    // They fell on the tile left of it, where its charge caught them.
    const rest = unguardedRestNear({ x: 9, y: 10 }, guarded, anywhere, open);
    expect(rest).toEqual({ x: 8, y: 10 });
    expect(guarded).not.toContainEqual(rest);
    // From a corner of its square, the tile beyond the corner.
    expect(unguardedRestNear({ x: 11, y: 11 }, guarded, anywhere, open)).toEqual({ x: 12, y: 11 });
  });

  it('is never laid behind a wall from where they fell, nor where nothing may lie', () => {
    // A wall left of the square: the way out is round it, never through it.
    const wall = (tile: GridPosition) => tile.x === 8 && tile.y >= 8 && tile.y <= 12;
    const rest = unguardedRestNear({ x: 9, y: 10 }, guarded, anywhere, wall);
    expect(rest).toBeDefined();
    expect(rest!.x).toBeGreaterThan(8);
    expect(guarded).not.toContainEqual(rest);
    // The tile left of the square holds an exit: the next nearest instead.
    const notTheExit = (tile: GridPosition) => !(tile.x === 8 && tile.y === 10);
    const beside = unguardedRestNear({ x: 9, y: 10 }, guarded, notTheExit, open);
    expect(beside).not.toEqual({ x: 8, y: 10 });
    expect(guarded).not.toContainEqual(beside);
  });

  it('is nowhere when every way out of the reach is shut', () => {
    const boxed = (tile: GridPosition) => Math.abs(tile.x - 10) === 2 || Math.abs(tile.y - 10) === 2 || (tile.x === 10 && tile.y === 10);
    expect(unguardedRestNear({ x: 9, y: 10 }, guarded, anywhere, boxed)).toBeUndefined();
  });
});

describe('a guard’s charge', () => {
  it('says who it is and what it guards', () => {
    expect(guardChargeLines(GASTLY)).toEqual([
      'GASTLY: Gast gast!',
      "The wild GASTLY guards SAILORS’ REST!",
    ]);
    expect(guardChargeLines(GASTLY, true)).toEqual(["The GASTLY won't let you near SAILORS’ REST!"]);
    expect(guardHint(GASTLY)).toBe('GASTLY Lv 12 GUARDS SAILORS’ REST');
    expect(guardedCaptionLine(GASTLY, 'Water Stone')).toBe('GASTLY Lv 12 HAS A WATER STONE');
    // Once this save has carried the stone home, the caption names only the guard.
    expect(guardedCaptionLine(GASTLY, undefined)).toBe('GUARDED BY GASTLY Lv 12');
    expect(guardFightHint(GASTLY)).toBe('[SPACE] FIGHT GASTLY Lv 12');
    expect(guardBeatenLine('gastly', 'Sailors’ Rest', 'Water Stone')).toBe(
      "The GASTLY's gone! The WATER STONE's right there.",
    );
    expect(guardBeatenLine('gastly', 'Sailors’ Rest', undefined)).toBe("The GASTLY's gone! SAILORS’ REST is open!");
    // A thing named with its own article keeps the one it has.
    expect(guardBeatenLine('meowth', 'Meowth’s Hoard', 'the BOLTHOLE KEY')).toBe(
      "The MEOWTH's gone! The BOLTHOLE KEY's right there.",
    );
  });

  // Missions first-hour playtest, 6 Dec 2026: the charge turned the player to
  // the MEOWTH, east of them, and they came back facing the tile it had left,
  // with MEOWTH'S HOARD one step south and OK doing nothing.
  it('turns the player back from a guard to face the landmark beside them', () => {
    const hoard = { x: 138, y: 170 };
    expect(turnToTheOpenedLandmark({ x: 138, y: 169 }, hoard)).toBe('down');
    expect(turnToTheOpenedLandmark({ x: 137, y: 170 }, hoard)).toBe('right');
    expect(turnToTheOpenedLandmark({ x: 139, y: 170 }, hoard)).toBe('left');
    expect(turnToTheOpenedLandmark({ x: 138, y: 171 }, hoard)).toBe('up');
    // Not beside it - a corner, or further off - and they keep their facing.
    expect(turnToTheOpenedLandmark({ x: 139, y: 169 }, hoard)).toBeNull();
    expect(turnToTheOpenedLandmark({ x: 138, y: 167 }, hoard)).toBeNull();
  });

  it('is a beat that turns the player, lunges and lands back on its own tile, under the cap', () => {
    const player = { x: 9, y: 10 };
    const cutscene = guardChargeCutscene(GASTLY, player, guardChargeLines(GASTLY));
    expect(checkCutscene(cutscene)).toEqual([]);
    expect(cutsceneTimedMs(cutscene)).toBeLessThan(CUTSCENE_TIMED_CAP_MS);
    const playing = new CutscenePlayer(cutscene);
    const first = playing.advance(0);
    expect(first.actors.get(PLAYER_ACTOR)?.facing).toBe('right');
    expect(first.actors.get(GASTLY.id)?.emote?.kind).toBe('spotted');
    // Mid-lunge it is off the ground and part of the way to the player.
    const mid = playing.advance(450 + 120);
    expect(mid.actors.get(GASTLY.id)?.lift).toBeGreaterThan(0);
    expect(mid.actors.get(GASTLY.id)?.x).toBeLessThan(10);
    const said = playing.advance(1000);
    expect(said.speech?.lines[1]).toContain('guards');
    expect(said.actors.get(GASTLY.id)).toMatchObject({ x: 10, y: 10 });
    expect(said.actors.get(GASTLY.id)?.lift).toBeUndefined();
  });

  it('comes at a player who ran from it with only its lunge and a line', () => {
    const cutscene = guardChargeCutscene(GASTLY, { x: 9, y: 10 }, guardChargeLines(GASTLY, true), true);
    expect(checkCutscene(cutscene)).toEqual([]);
    expect(cutscene.actions.map((action) => action.kind)).toEqual(['turn', 'lunge', 'wait', 'say']);
  });

  it('hops while it watches, and lands between hops', () => {
    expect(guardHopLift(90)).toBeGreaterThan(0);
    expect(guardHopLift(0)).toBe(0);
    expect(guardHopLift(GUARD_WATCH_HOP_MS - 1)).toBe(0);
  });

  it('goes without the mark when it would sit on the player’s own head', () => {
    const cutscene = guardChargeCutscene(GASTLY, { x: 10, y: 9 }, ['x']);
    expect(cutscene.actions.some((action) => action.kind === 'emote')).toBe(false);
  });

  it('turns along the longer gap, sideways on a tie', () => {
    expect(facingToward({ x: 0, y: 0 }, { x: 1, y: 1 })).toBe('right');
    expect(facingToward({ x: 0, y: 0 }, { x: 0, y: -1 })).toBe('up');
    expect(facingToward({ x: 0, y: 0 }, { x: -2, y: 1 })).toBe('left');
  });
});

describe('a guard’s hoard, had once a save', () => {
  const REST_PAYS = [
    { itemId: 'lamp-oil', quantity: 1 },
    { itemId: 'linen-roll', quantity: 1 },
    { itemId: 'water-stone', quantity: 1 },
  ];

  it('is in the cache until this save has banked it, and the rest of the cache stays', () => {
    expect(rewardThisRaid(REST_PAYS, 'water-stone', false)).toEqual(REST_PAYS);
    expect(rewardThisRaid(REST_PAYS, 'water-stone', true)).toEqual(REST_PAYS.slice(0, 2));
    expect(rewardThisRaid(REST_PAYS, undefined, true)).toEqual(REST_PAYS);
  });

  it('is had once its piece is taken, whatever becomes of it on the way home', () => {
    const pieces = REST_PAYS.map(({ itemId }) => ({ itemId }));
    expect(hoardTaken(pieces, [], 'water-stone')).toBe(false);
    expect(hoardTaken(pieces, [0, 1], 'water-stone')).toBe(false);
    // Taken and then used on an evolution, or dropped to make room: still had.
    expect(hoardTaken(pieces, [2], 'water-stone')).toBe(true);
  });
});

