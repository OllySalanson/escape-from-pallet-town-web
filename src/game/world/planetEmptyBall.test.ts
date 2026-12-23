import { describe, expect, it } from 'vitest';
import { HOP_MS } from '../base/partner';
import { SEND_OUT_BURST_MS } from '../base/partnerSendOut';
import type { GridPosition } from '../movement/gridMovement';
import { guardBeatenLine } from './guards';
import {
  ANSWER_AT_MS,
  ASKS_AT_MS,
  BACK_IN_HAND_MS,
  EMPTY_BALL_SAYS,
  FRIGHT_AT_MS,
  GLAD_AT_MS,
  GO_FOR_MS,
  HOME_AT_MS,
  OPENS_AT_MS,
  OPEN_BALL,
  OPEN_BALL_INKS,
  OWNED_UP_FRIGHT_AT_MS,
  THROWN_AT_MS,
  TURN_AT_MS,
  ballBack,
  emptyBallSpots,
  frightAt,
  isTheirMeowth,
} from './planetEmptyBall';
import { RUN_AT_MS } from './planetSightings';
import { PLANET_STANDOFFS } from './planetStandoff';

describe('TEAM PLANET reach for the MEOWTH that lives with the player now (a playtest, 23 Dec 2026)', () => {
  it('happens in the order it is funny in, and is shorter than the fight it is instead of', () => {
    const order = [0, THROWN_AT_MS, OPENS_AT_MS, GO_FOR_MS, ASKS_AT_MS, ANSWER_AT_MS, TURN_AT_MS, FRIGHT_AT_MS, GLAD_AT_MS, HOME_AT_MS];
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    // Nothing coming out is seen for longer than the sparks it does not come out in.
    expect(ASKS_AT_MS - OPENS_AT_MS).toBeGreaterThan(SEND_OUT_BURST_MS * 2);
    // It has hopped and landed before they jump.
    expect(FRIGHT_AT_MS - ANSWER_AT_MS).toBeGreaterThan(HOP_MS);
    // They are off in under five seconds, either way.
    expect(FRIGHT_AT_MS + RUN_AT_MS).toBeLessThan(5000);
    expect(OWNED_UP_FRIGHT_AT_MS + RUN_AT_MS).toBeLessThan(5000);
    expect(frightAt(true)).toBe(FRIGHT_AT_MS);
    expect(frightAt(false)).toBe(OWNED_UP_FRIGHT_AT_MS);
  });

  it('says it in bubbles a small phone has room for', () => {
    for (const words of Object.values(EMPTY_BALL_SAYS)) {
      expect(words.length, words).toBeLessThanOrEqual(24);
    }
  });

  it('knows theirs, grown up or not', () => {
    expect(['meowth', 'persian', 'pidgey'].map((id) => isTheirMeowth({ base: { id } }))).toEqual([true, true, false]);
  });

  it('has no fight on the first mission they stand in the way on, and one newer MEOWTH on each after it', () => {
    const [first, ...after] = PLANET_STANDOFFS;
    expect(first.emptyBall).toBe(true);
    expect(after.map((standoff) => standoff.emptyBall)).toEqual(after.map(() => undefined));
    expect(after.map((standoff) => (standoff.beatenWithANewOne?.match(/NEW/g) ?? []).length)).toEqual([1, 2, 3]);
  });

  it('opens on open ground between them, with the player’s own MEOWTH on their other side', () => {
    const open = (tile: GridPosition): boolean => tile.x >= 0 && tile.y >= 0;
    // VENUS to the player's left, PLUTO over her, and a partner below the player.
    const spots = emptyBallSpots([{ x: 4, y: 5 }, { x: 4, y: 4 }], { x: 5, y: 5 }, { x: 5, y: 6 }, open)!;
    const taken = ['4,5', '4,4', '5,5', '5,6'];
    expect(taken).not.toContain(`${spots.ball.x},${spots.ball.y}`);
    expect(taken).not.toContain(`${spots.beside!.x},${spots.beside!.y}`);
    expect(spots.beside).toEqual({ x: 6, y: 5 });
    expect(spots.ball).not.toEqual(spots.beside);
  });

  it('comes out a step further off when the player is boxed in', () => {
    // A crate on one side of them, VENUS on the other, a bench under them and a wall over them.
    const shut = ['4,5', '5,6', '5,4'];
    const open = (tile: GridPosition): boolean => !shut.includes(`${tile.x},${tile.y}`);
    const spots = emptyBallSpots([{ x: 6, y: 5 }, { x: 6, y: 4 }], { x: 5, y: 5 }, undefined, open)!;
    expect(spots.beside).toBeDefined();
    expect(Math.abs(spots.beside!.x - 5) + Math.abs(spots.beside!.y - 5)).toBe(2);
    expect(spots.ball).not.toEqual(spots.beside);
  });

  it('makes do with one tile, and with none does without the ball', () => {
    const only = (tile: GridPosition): boolean => tile.x === 6 && tile.y === 5;
    expect(emptyBallSpots([{ x: 4, y: 5 }], { x: 5, y: 5 }, undefined, only)).toEqual({ ball: { x: 6, y: 5 }, beside: undefined });
    expect(emptyBallSpots([{ x: 4, y: 5 }], { x: 5, y: 5 }, undefined, () => false)).toBeUndefined();
  });

  it('has the ball back in her hand before she runs', () => {
    expect(BACK_IN_HAND_MS).toBeLessThan(RUN_AT_MS);
    expect(ballBack(0, { x: 10, y: 20 }, { x: 0, y: 0 })).toEqual({ x: 10, y: 20 });
    expect(ballBack(BACK_IN_HAND_MS, { x: 10, y: 20 }, { x: 0, y: 0 })).toBeUndefined();
  });

  it('is drawn whole: sixteen square, every ink known', () => {
    expect(OPEN_BALL).toHaveLength(16);
    for (const row of OPEN_BALL) {
      expect(row).toHaveLength(16);
      expect([...row].filter((ink) => ink !== '.' && OPEN_BALL_INKS[ink] === undefined)).toEqual([]);
    }
  });

  it('says a guard that was caught is the player’s, not gone', () => {
    expect(guardBeatenLine('meowth', "MEOWTH'S HOARD", 'THE BOLTHOLE KEY', true)).toBe("The MEOWTH's yours! The BOLTHOLE KEY's right there.");
    expect(guardBeatenLine('meowth', "MEOWTH'S HOARD", 'THE BOLTHOLE KEY')).toBe("The MEOWTH's gone! The BOLTHOLE KEY's right there.");
  });
});
