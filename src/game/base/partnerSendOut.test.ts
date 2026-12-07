import { describe, expect, it } from 'vitest';
import { SEND_OUT_BURST_MS, SEND_OUT_LEAD_MS, SEND_OUT_MS, SEND_OUT_OPEN_MS, ballMiddle, sendOutPose } from './partnerSendOut';

const RAIL = { x: 35 * 16, y: 52 * 16 - 10 };
const HEEL = { x: 34 * 16, y: 54 * 16 };

describe('the partner out of its ball at the rail', () => {
  it('starts where the ball was looked at, still lifted, and rests there a beat', () => {
    for (const at of [0, SEND_OUT_LEAD_MS - 1]) {
      expect(sendOutPose(at, RAIL, HEEL).ball).toEqual({ ...RAIL, quarterTurns: 0 });
    }
  });

  it('is tossed in an arc over the straight line, in whole pixels, a quarter turn at a time', () => {
    const turns = new Set<number>();
    let highest = Infinity;
    for (let at = SEND_OUT_LEAD_MS; at < SEND_OUT_OPEN_MS; at += 1000 / 60) {
      const ball = sendOutPose(at, RAIL, HEEL).ball;
      expect(ball).not.toBeNull();
      expect(Number.isInteger(ball!.x) && Number.isInteger(ball!.y)).toBe(true);
      expect([0, 1, 2, 3]).toContain(ball!.quarterTurns);
      turns.add(ball!.quarterTurns);
      highest = Math.min(highest, ball!.y);
    }
    // Once round on the way down, and up over the rail before it comes down.
    expect(turns.size).toBe(4);
    expect(highest).toBeLessThan(RAIL.y);
  });

  it('lands on the tile at the heel, upright, with a hop that comes back down', () => {
    const landing = sendOutPose(SEND_OUT_OPEN_MS - 1, RAIL, HEEL).ball;
    expect(landing?.x).toBe(HEEL.x);
    expect(landing?.quarterTurns).toBe(0);
    expect(landing!.y).toBeLessThanOrEqual(HEEL.y);
    expect(HEEL.y - landing!.y).toBeLessThanOrEqual(1);
    const hops = Array.from({ length: 8 }, (_each, step) => sendOutPose(SEND_OUT_OPEN_MS - 140 + step * 17, RAIL, HEEL).ball!.y);
    expect(Math.min(...hops)).toBeLessThan(HEEL.y);
  });

  it('opens where it landed, in sparks that start clear of the partner and only spread', () => {
    const before = sendOutPose(SEND_OUT_OPEN_MS - 1, RAIL, HEEL);
    expect(before.opened).toBe(false);
    expect(before.sparks).toEqual([]);
    const opening = sendOutPose(SEND_OUT_OPEN_MS, RAIL, HEEL);
    expect(opening.opened).toBe(true);
    expect(opening.ball).toBeNull();
    expect(opening.middle).toEqual(ballMiddle(HEEL));
    expect(opening.sparks).toHaveLength(8);
    // The nearest starts past the middle of the partner's white picture, where two read as eyes.
    expect(Math.min(...opening.sparks.map((spark) => Math.abs(spark.x) + Math.abs(spark.y)))).toBeGreaterThanOrEqual(7);
    let reach = 0;
    for (let at = SEND_OUT_OPEN_MS; at < SEND_OUT_OPEN_MS + SEND_OUT_BURST_MS; at += 1000 / 60) {
      const sparks = sendOutPose(at, RAIL, HEEL).sparks;
      const far = Math.max(...sparks.map((spark) => Math.abs(spark.x)));
      expect(far).toBeGreaterThanOrEqual(reach);
      reach = far;
      for (const spark of sparks) {
        expect(Number.isInteger(spark.x) && Number.isInteger(spark.y)).toBe(true);
        expect([1, 2]).toContain(spark.size);
      }
    }
    expect(sendOutPose(SEND_OUT_OPEN_MS + SEND_OUT_BURST_MS, RAIL, HEEL).sparks).toEqual([]);
  });

  it('is over a beat after the sparks, and only then', () => {
    expect(SEND_OUT_MS).toBeGreaterThan(SEND_OUT_OPEN_MS + SEND_OUT_BURST_MS);
    expect(sendOutPose(SEND_OUT_MS - 1, RAIL, HEEL).done).toBe(false);
    expect(sendOutPose(SEND_OUT_MS, RAIL, HEEL).done).toBe(true);
    // Short enough not to keep a newcomer from their partner.
    expect(SEND_OUT_MS).toBeLessThan(1200);
  });
});
