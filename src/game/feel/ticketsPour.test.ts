import { describe, expect, it } from 'vitest';
import { heardBetween, pouredMs, TICKET, ticketsAt, type Pouring } from './ticketsPour';

const pour = (count: number, room = 384): Pouring => ({ count, mouth: { x: 200, y: 188 }, floorY: 236, room });
const piles = ({ tickets }: ReturnType<typeof ticketsAt>): number => tickets.filter(({ y }) => y === 236 - TICKET.lies).length;

describe('the tickets a game pays', () => {
  it.each([10, 20, 30, 70])('are all there at the end, lying on the floor in tens: %i', (count) => {
    const done = ticketsAt(pour(count), pouredMs(pour(count)));
    expect([done.landed, done.tickets.length, done.tickets.every(({ lies }) => lies)]).toEqual([count, count, true]);
    expect(piles(done)).toBe(count / 10);
    const across = done.tickets.map(({ x }) => x);
    expect(Math.min(...across) - TICKET.width / 2).toBeGreaterThanOrEqual(200 - 384 / 2);
    expect(Math.max(...across) + TICKET.width / 2).toBeLessThanOrEqual(200 + 384 / 2);
  });

  it('come out from behind the card, and land one after another', () => {
    expect(ticketsAt(pour(20), 0)).toEqual({ tickets: [], landed: 0 });
    let landed = 0;
    for (let ms = 0; ms <= pouredMs(pour(20)); ms += 15) {
      const now = ticketsAt(pour(20), ms);
      expect(now.landed).toBeGreaterThanOrEqual(landed);
      expect(now.landed - landed).toBeLessThanOrEqual(2);
      landed = now.landed;
      const strip = now.tickets.filter(({ lies, height }) => !lies && height === TICKET.hangs);
      for (const [index, { y }] of strip.slice(1).entries()) {
        // One strip: every one of them has the next at its top.
        expect(strip[index].y - y).toBeGreaterThanOrEqual(TICKET.hangs - 1);
        expect(strip[index].y - y).toBeLessThanOrEqual(TICKET.hangs + 1);
      }
      expect(now.tickets.every(({ x, y }) => Number.isInteger(x) && Number.isInteger(y) && y >= 188 - TICKET.hangs && y < 236)).toBe(true);
    }
  });

  it('are out in two seconds, however many', () => {
    expect(pouredMs(pour(10))).toBeLessThan(1000);
    expect(pouredMs(pour(30))).toBeLessThan(2000);
    expect(pouredMs(pour(70))).toBeLessThan(2000);
  });

  it('go higher where there is not the floor for them', () => {
    const narrow = pour(30, 80);
    const done = ticketsAt(narrow, pouredMs(narrow));
    expect([done.landed, piles(done)]).toEqual([30, 2]);
  });

  it('are heard running out, with a slap for each ten', () => {
    const heard: string[] = [];
    for (let ms = 0; ms < pouredMs(pour(30)); ms += 15) {
      const now = heardBetween(pour(30), ms, ms + 15);
      if (now) heard.push(now);
    }
    expect(heard.filter((name) => name === 'paperSlap')).toHaveLength(3);
    expect(heard.filter((name) => name === 'ticketsRun').length).toBeGreaterThan(6);
    expect(heard.at(-1)).toBe('paperSlap');
  });
});
