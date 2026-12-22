import { describe, expect, it } from 'vitest';
import {
  OAK_CALL_NOD_EVERY_MS,
  OAK_CALL_OPEN_MS,
  OAK_CALL_RISE_MS,
  OAK_CALL_SHAKE_MS,
  OAK_CALL_SINK_MS,
  OAK_CALL_SIZE,
  OAK_CALL_STAYS_MS,
  oakLinePose,
  oakLineStaysMs,
  oakRingPose,
} from './oakCall';

const BELOW = OAK_CALL_SIZE + 4;

describe("Oak's face over the raid while he rings", () => {
  it('comes up from under the screen, shakes as it rings, and goes down again on its own', () => {
    expect(oakRingPose(0, BELOW)).toEqual({ dy: BELOW, dx: 0, arcs: 0 });
    const shaking = [0, 50, 100, 150].map((ms) => oakRingPose(OAK_CALL_RISE_MS + ms, BELOW));
    expect(shaking.map((pose) => pose?.dy)).toEqual([0, 0, 0, 0]);
    expect(shaking.map((pose) => pose?.dx)).toEqual([1, -1, 1, -1]);
    expect(shaking.every((pose) => pose !== null && pose.arcs > 0)).toBe(true);
    expect(oakRingPose(OAK_CALL_STAYS_MS + OAK_CALL_SINK_MS / 2, BELOW)?.dy).toBe(BELOW / 2);
    expect(oakRingPose(OAK_CALL_STAYS_MS + OAK_CALL_SINK_MS, BELOW)).toBeNull();
  });

  it('is still between its nods: two of them, and never a sway', () => {
    const settled = OAK_CALL_RISE_MS + OAK_CALL_SHAKE_MS;
    const poses = Array.from({ length: OAK_CALL_NOD_EVERY_MS }, (_, ms) => oakRingPose(settled + ms, BELOW));
    expect(poses.every((pose) => pose?.dx === 0)).toBe(true);
    const rises = poses.filter((pose, at) => at > 0 && pose?.dy === -2 && poses[at - 1]?.dy === 0);
    expect(rises).toHaveLength(2);
    // Nine tenths of the time he does not move at all.
    expect(poses.filter((pose) => pose?.dy !== 0).length).toBeLessThan(OAK_CALL_NOD_EVERY_MS / 10);
  });

  it('is simply there, and simply gone, for a player who asks for less motion', () => {
    const times = [0, 100, OAK_CALL_RISE_MS + 50, 3_000, OAK_CALL_STAYS_MS - 1];
    expect(new Set(times.map((ms) => JSON.stringify(oakRingPose(ms, BELOW, true)))).size).toBe(1);
    expect(oakRingPose(0, BELOW, true)?.dy).toBe(0);
    expect(oakRingPose(OAK_CALL_STAYS_MS, BELOW, true)).toBeNull();
  });
});

describe("Oak's line, once he is answered", () => {
  it('opens out of the plate where it stands, and goes on its own once it has been read', () => {
    const stays = oakLineStaysMs('Under a minute left. Get home!');
    expect(oakLinePose(0, stays, BELOW, true)).toEqual({ dy: 0, open: 0 });
    expect(oakLinePose(OAK_CALL_OPEN_MS, stays, BELOW, true)).toEqual({ dy: 0, open: 1 });
    expect(oakLinePose(stays, stays, BELOW, true)).toEqual({ dy: 0, open: 1 });
    expect(oakLinePose(stays + OAK_CALL_SINK_MS, stays, BELOW, true)).toBeNull();
  });

  it('comes up with his face when that had already gone down, then opens', () => {
    const stays = oakLineStaysMs('A bike, to the west. Hop on!');
    expect(oakLinePose(0, stays, BELOW, false)).toEqual({ dy: BELOW, open: 0 });
    expect(oakLinePose(OAK_CALL_RISE_MS, stays, BELOW, false)).toEqual({ dy: 0, open: 0 });
    expect(oakLinePose(OAK_CALL_RISE_MS + OAK_CALL_OPEN_MS, stays, BELOW, false)).toEqual({ dy: 0, open: 1 });
  });

  it('stays up long enough for a slow reader: twelve letters a second and a glance down first', () => {
    expect(oakLineStaysMs('Get home!')).toBeGreaterThanOrEqual(3_500);
    const longest = 'x'.repeat(72);
    expect(oakLineStaysMs(longest)).toBeGreaterThanOrEqual((72 / 12) * 1_000);
  });

  it('is simply there with less motion asked for', () => {
    expect(oakLinePose(0, 4_000, BELOW, false, true)).toEqual({ dy: 0, open: 1 });
    expect(oakLinePose(4_000, 4_000, BELOW, false, true)).toBeNull();
  });
});
