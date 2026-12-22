import { describe, expect, it } from 'vitest';
import { checkCutscene, CutscenePlayer, cutsceneTimedMs, CUTSCENE_TIMED_CAP_MS, PLAYER_ACTOR } from '../cutscene/cutscene';
import type { GridPosition } from '../movement/gridMovement';
import {
  chargingGuard,
  facingToward,
  guardChargeCutscene,
  guardBeatenLine,
  guardedCaptionLine,
  guardFightHint,
  guardHint,
  guardHopLift,
  hoardTaken,
  rewardThisRaid,
  turnToTheOpenedLandmark,
  unguardedRestNear,
  GUARD_ALERT_MS,
  GUARD_WATCH_HOP_MS,
  guardReach,
  guardReaches,
  guardedTiles,
  watchingGuard,
  type Guard,
} from './guards';
import { isPrizeFind, searchPieces } from './cacheSearch';
import type { WorldPoi } from './pois';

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
  // The charge itself says nothing: it is sat on the thing it guards, LOOK says
  // what it has, and the fight names it.
  it('is named, with what it guards, before it comes', () => {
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

  it('is a beat that turns the player, stamps twice, lunges and lands back on its own tile, with nothing to read', () => {
    const player = { x: 9, y: 10 };
    const cutscene = guardChargeCutscene(GASTLY, player);
    expect(checkCutscene(cutscene)).toEqual([]);
    expect(cutsceneTimedMs(cutscene)).toBeLessThan(CUTSCENE_TIMED_CAP_MS);
    const playing = new CutscenePlayer(cutscene);
    const first = playing.advance(0);
    expect(first.actors.get(PLAYER_ACTOR)?.facing).toBe('right');
    expect(first.actors.get(GASTLY.id)?.emote?.kind).toBe('spotted');
    // It turns to the player it is coming for, up off the ground to stamp it.
    expect(first.actors.get(GASTLY.id)?.facing).toBe('left');
    const landed: GridPosition[] = [];
    let highest = 0;
    for (let ms = 0; ms < GUARD_ALERT_MS; ms += 10) {
      const frame = playing.advance(10);
      landed.push(...frame.landings);
      highest = Math.max(highest, frame.actors.get(GASTLY.id)?.lift ?? 0);
      expect(frame.actors.get(GASTLY.id)?.x).toBe(10);
    }
    expect(landed).toEqual([GASTLY.position, GASTLY.position]);
    expect(highest).toBeGreaterThan(0.25);
    // Mid-lunge it is off the ground and part of the way to the player.
    const mid = playing.advance(120);
    expect(mid.actors.get(GASTLY.id)?.lift).toBeGreaterThan(0);
    expect(mid.actors.get(GASTLY.id)?.x).toBeLessThan(10);
    const last = playing.advance(1000);
    expect(last.speech).toBeNull();
    expect(last.actors.get(GASTLY.id)).toMatchObject({ x: 10, y: 10 });
    expect(last.actors.get(GASTLY.id)?.lift).toBeUndefined();
    expect(playing.done).toBe(true);
  });

  it('is seen to come at a player on any side of it', () => {
    for (const player of [{ x: 9, y: 10 }, { x: 11, y: 10 }, { x: 10, y: 9 }, { x: 10, y: 11 }, { x: 11, y: 11 }]) {
      const playing = new CutscenePlayer(guardChargeCutscene(GASTLY, player));
      playing.advance(0);
      const at = playing.advance(GUARD_ALERT_MS + 120).actors.get(GASTLY.id)!;
      const drawn = { x: at.x - 10, y: at.y - (at.lift ?? 0) - 10 };
      // Five pixels of a sixteen-pixel tile, toward them, as it is drawn.
      const toward = drawn.x * Math.sign(player.x - 10) + drawn.y * Math.sign(player.y - 10);
      expect(toward * 16, JSON.stringify(player)).toBeGreaterThan(5);
    }
  });

  it('comes at a player who ran from it with one stamp and its lunge', () => {
    const cutscene = guardChargeCutscene(GASTLY, { x: 9, y: 10 }, true);
    expect(checkCutscene(cutscene)).toEqual([]);
    expect(cutscene.actions.map((action) => action.kind)).toEqual(['turn', 'stamp', 'lunge']);
  });

  it('hops while it watches, and lands between hops', () => {
    expect(guardHopLift(90)).toBeGreaterThan(0);
    expect(guardHopLift(0)).toBe(0);
    expect(guardHopLift(GUARD_WATCH_HOP_MS - 1)).toBe(0);
  });

  it('goes without the mark when it would sit on the player’s own head', () => {
    const cutscene = guardChargeCutscene(GASTLY, { x: 10, y: 9 });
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
    expect(rewardThisRaid(REST_PAYS, 'water-stone', false).map(({ itemId }) => itemId)).toEqual(['lamp-oil', 'linen-roll', 'water-stone']);
    expect(rewardThisRaid(REST_PAYS, 'water-stone', true)).toEqual(REST_PAYS.slice(0, 2));
    expect(rewardThisRaid(REST_PAYS, undefined, true)).toEqual(REST_PAYS);
  });

  // The LEAF STONE a DODUO stood over came up in the same black as the PARTS CRATE above it (a veteran, 22 Dec 2026).
  it('comes to light as a rare find, a stone fought for, and nothing else in there does', () => {
    const prizes = searchPieces(rewardThisRaid(REST_PAYS, 'water-stone', false) as WorldPoi['reward']).filter(isPrizeFind);
    expect(prizes).toEqual([expect.objectContaining({ itemId: 'water-stone', find: 'rare' })]);
    const hive = [{ itemId: 'potion', quantity: 1 }, { itemId: 'great-ball', quantity: 1 }];
    expect(rewardThisRaid(hive, 'great-ball', false)).toEqual(hive);
  });

  it('is had once its piece is taken, whatever becomes of it on the way home', () => {
    const pieces = REST_PAYS.map(({ itemId }) => ({ itemId }));
    expect(hoardTaken(pieces, [], 'water-stone')).toBe(false);
    expect(hoardTaken(pieces, [0, 1], 'water-stone')).toBe(false);
    // Taken and then used on an evolution, or dropped to make room: still had.
    expect(hoardTaken(pieces, [2], 'water-stone')).toBe(true);
  });
});

