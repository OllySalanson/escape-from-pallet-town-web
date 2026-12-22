import { describe, expect, it } from 'vitest';
import { PORTAL_KERB, portalPlace, portalShapeFor } from './arenaPortal';
import type { Oval } from './arenaHall';
import { SIGN_HANG_DROP, signDrop, signSeat, signTop } from './placeNameSign';

/** GREYSTONE VALE IS OPEN on its board, as the homecoming puts it up. */
const board = { width: 152, height: 22 };

/** The portal's ring on a screen of this size, where the homecoming puts it: the whole screen its region. */
function ringOn(width: number, height: number): Oval {
  const region = { left: 0, top: 0, width, height };
  const shape = portalShapeFor(region);
  if (!shape) throw new Error(`no portal on ${width}x${height}`);
  const place = portalPlace(shape, region);
  return { x: place.x + shape.rim.x, y: place.y + shape.rim.y, rx: shape.rim.rx, ry: shape.rim.ry };
}

/** Whether a point lies inside an oval. */
const inside = (x: number, y: number, oval: Oval) => ((x - oval.x) / oval.rx) ** 2 + ((y - oval.y) / oval.ry) ** 2 < 1;

/** Whether any pixel of the board, seated there, lies inside the oval. */
function crosses(seat: { x: number; y: number }, oval: Oval): boolean {
  for (let y = seat.y; y < seat.y + board.height; y += 1) {
    for (let x = seat.x; x < seat.x + board.width; x += 1) {
      if (inside(x + 0.5, y + 0.5, oval)) return true;
    }
  }
  return false;
}

describe("where the place-name board rests while the portal's ring is up", () => {
  it('rests in the top-left corner, as FireRed puts it, with no ring on the screen or one that leaves the corner free', () => {
    expect(signSeat(board, null, PORTAL_KERB)).toEqual({ x: 4, y: 4, hung: false });
    const low = { x: 200, y: 180, rx: 60, ry: 50 };
    expect(signSeat(board, low, PORTAL_KERB)).toEqual({ x: 4, y: 4, hung: false });
  });

  it('hangs on the ring\'s top, its middle on the kerb\'s, wherever the corner board would lie across the ring', () => {
    for (const [width, height] of [
      [400, 256],
      [320, 240],
    ]) {
      const ring = ringOn(width, height);
      // The corner is no seat on these screens: the board there lies across the ring.
      expect(crosses({ x: 4, y: 4 }, ring), `${width}x${height}`).toBe(true);
      const seat = signSeat(board, ring, PORTAL_KERB);
      // Centred on the ring, to the pixel.
      expect(Math.abs(seat.x - (ring.x - board.width / 2))).toBeLessThanOrEqual(0.5);
      // Over the kerb's top, and all of it on the screen.
      const top = ring.y - ring.ry;
      expect(seat.y).toBeLessThanOrEqual(top);
      expect(seat.y + board.height).toBeGreaterThanOrEqual(top + PORTAL_KERB);
      expect(seat.y).toBeGreaterThanOrEqual(4);
      expect(seat.x).toBeGreaterThanOrEqual(0);
      expect(seat.x + board.width).toBeLessThanOrEqual(width);
    }
  });

  it('never moves off the screen\'s top for a ring that runs up to it', () => {
    const tall = { x: 200, y: 100, rx: 190, ry: 100 };
    expect(signSeat(board, tall, PORTAL_KERB).y).toBe(4);
  });

  it('never takes a board hung on the ring over the window\'s top edge, on the way down, resting or going back up', () => {
    // GREYSTONE VALE IS OPEN slid in from above the screen and a player read it as clipped (the usability test, 12 Dec 2026).
    for (const [width, height] of [
      [400, 256],
      [320, 240],
    ]) {
      const seat = signSeat(board, ringOn(width, height), PORTAL_KERB);
      expect(seat.hung).toBe(true);
      const hold = 4_000;
      for (let ms = 0; ; ms += 5) {
        const drop = signDrop(ms, hold);
        if (drop === null) break;
        const { y, alpha } = signTop(seat, board.height, drop);
        expect(y, `${width}x${height} at ${ms}ms`).toBeGreaterThanOrEqual(0);
        expect(seat.y - y).toBeLessThanOrEqual(SIGN_HANG_DROP);
        expect(alpha).toBe(drop);
      }
      expect(signTop(seat, board.height, 1)).toEqual({ y: seat.y, alpha: 1 });
    }
    // A ring running up to the screen's top seats the board at the margin, and it still never crosses the edge.
    const high = signSeat(board, { x: 200, y: 100, rx: 190, ry: 100 }, PORTAL_KERB);
    expect(high).toMatchObject({ y: 4, hung: true });
    expect(signTop(high, board.height, 0).y).toBe(0);
  });

  it('slides in from above the screen in FireRed\'s corner, as FireRed\'s does', () => {
    expect(signTop({ y: 4, hung: false }, board.height, 0).y).toBe(-board.height);
    expect(signTop({ y: 4, hung: false }, board.height, 1)).toEqual({ y: 4, alpha: 1 });
  });
});
