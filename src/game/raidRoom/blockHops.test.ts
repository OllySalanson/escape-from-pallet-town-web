import { describe, expect, it } from 'vitest';
import { BlockBoard, encodeHop, HOP_EVERY_MS, readHop } from './blockHops';

const SAM = '11111111-1111-4111-8111-111111111111';
const JO = '22222222-2222-4222-8222-222222222222';
const BEA = '33333333-3333-4333-8333-333333333333';

describe('a hop, over the wire', () => {
  it('comes out as it went in, still or not', () => {
    for (const still of [true, false]) {
      expect(readHop(JSON.parse(JSON.stringify(encodeHop({ from: SAM, block: 3, still }))))).toEqual({ from: SAM, block: 3, still });
    }
  });

  it('is one of the four blocks or nothing: whatever else is sent moves nobody', () => {
    for (const payload of [null, 'h', 3, {}, { k: 'h' }, { k: 'h', u: SAM }, { k: 'h', u: SAM, b: 4 }, { k: 'h', u: SAM, b: -1 }, { k: 'h', u: SAM, b: 1.5 }, { k: 'h', u: SAM, b: '1' }, { k: 'h', u: 'sam', b: 1 }, { k: 'x', u: SAM, b: 1 }]) {
      expect(readHop(payload), JSON.stringify(payload)).toBeNull();
    }
  });
});

describe('who is on which block', () => {
  it('stands somebody who has said nothing on the first that is free', () => {
    const board = new BlockBoard();
    board.put({ from: SAM, block: 0, still: true });
    expect([...board.seated([SAM, JO, BEA])]).toEqual([[SAM, 0], [JO, 1], [BEA, 2]]);
  });

  it('never has two on one: the first named keeps it, on every screen alike', () => {
    const board = new BlockBoard();
    for (const from of [SAM, JO, BEA]) {
      board.put({ from, block: 2, still: false });
    }
    const seats = board.seated([SAM, JO, BEA]);
    expect(seats.get(SAM)).toBe(2);
    expect(new Set(seats.values()).size).toBe(3);
  });

  it('counts a hop on the spot, and not somebody only saying where they are', () => {
    const board = new BlockBoard();
    board.hear({ from: JO, block: 1, still: true }, 0);
    expect(board.hops(JO)).toBe(0);
    board.hear({ from: JO, block: 1, still: false }, 1);
    board.hear({ from: JO, block: 1, still: false }, 1 + HOP_EVERY_MS);
    expect(board.hops(JO)).toBe(2);
  });

  it('is not flooded: hops faster than anybody hops are dropped, and your own never are', () => {
    const board = new BlockBoard();
    expect(board.hear({ from: JO, block: 1, still: false }, 1000)).toBe(true);
    expect(board.hear({ from: JO, block: 2, still: false }, 1000 + HOP_EVERY_MS - 1)).toBe(false);
    expect(board.of(JO)).toBe(1);
    board.put({ from: SAM, block: 1, still: false });
    board.put({ from: SAM, block: 2, still: false });
    expect(board.of(SAM)).toBe(2);
  });

  it('forgets whoever has gone', () => {
    const board = new BlockBoard();
    board.hear({ from: JO, block: 1, still: false }, 0);
    board.forget(JO);
    expect([board.of(JO), board.hops(JO)]).toEqual([undefined, 0]);
  });
});
