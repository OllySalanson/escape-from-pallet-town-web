import { describe, expect, it } from 'vitest';
import { BASE_STAGE_HEIGHT, BASE_STAGE_WIDTH } from '../display/stage';
import { FIRST_WORDS } from '../hub/firstWords';
import { ITEMS } from '../items';
import { ITEM_ICONS } from '../ui/icons';
import { BANK_MISSIONS } from './bankMissions';
import { BADGE_RISE_MS, BURST_MS, fireworksOver, ROCKET_MS } from './everyGymBeaten';
import {
  endingDue,
  endingSeen,
  HARBOUR_AWAKE_LINES,
  HARBOUR_CHEER_MS,
  harbourAwakeDue,
  harbourAwakeThings,
  harbourFireworks,
  THING_SIZE,
  THING_STAGGER_MS,
  THINGS_PER_ROW,
  thingPose,
  thingRest,
} from './harbourAwake';
import { CLOUD_BANK_COUNT } from './harbourCloud';

const ids = BANK_MISSIONS.map(({ errand }) => errand.id);
const save = (handed: readonly string[], lifted = CLOUD_BANK_COUNT, heard: readonly string[] = []) => ({
  errands: handed.map((id) => ({ id, status: 'completed' as const, found: 1, lossesHeard: 1 })),
  cloudEarned: lifted,
  cloudLifted: lifted,
  firstWordsHeard: heard,
});

describe('the harbour awake', () => {
  it('is due once every mission is handed over and the last cloud is gone, and once only', () => {
    expect(ids.length).toBe(CLOUD_BANK_COUNT);
    expect(harbourAwakeDue(save(ids))).toBe(true);
    // The last thing home and the cloud lifted, but not yet handed over: not yet.
    expect(harbourAwakeDue(save(ids.slice(0, -1)))).toBe(false);
    // Every thing handed over with a piece still to wake: not yet.
    expect(harbourAwakeDue(save(ids, CLOUD_BANK_COUNT - 1))).toBe(false);
    expect(harbourAwakeDue(save(ids, CLOUD_BANK_COUNT, ['harbourAwake']))).toBe(false);
    // A started record is not a handed-over one.
    expect(harbourAwakeDue({ ...save(ids), errands: ids.map((id) => ({ id, status: 'started' as const, found: 1, lossesHeard: 0 })) })).toBe(false);
  });

  it('has its ending when everything is home, seen the last of TEAM PLANET or not heard Oak say so, and once only', () => {
    expect(endingDue(save(ids))).toBe(true);
    // A save that was finished before there was one has it to come.
    expect(endingDue(save(ids, CLOUD_BANK_COUNT, ['harbourAwake']))).toBe(true);
    expect(endingDue(save(ids.slice(0, -1)))).toBe(false);
    expect(endingDue(save(ids, CLOUD_BANK_COUNT - 1))).toBe(false);
    const seen = { ...save(ids), filmsSeen: ['robbery', 'ending'] };
    expect(endingDue(seen)).toBe(false);
    expect([endingSeen(seen), endingSeen({ filmsSeen: ['robbery'] }), endingSeen({})]).toEqual([true, false, false]);
  });

  it('raises every mission thing, in the ladder order, each with an icon of its own', () => {
    const things = harbourAwakeThings();
    expect(things).toEqual(BANK_MISSIONS.map(({ errand }) => errand.itemId));
    for (const thing of things) {
      expect(ITEMS[thing], thing).toBeDefined();
      // Its own picture, never the supply crate an item without one falls back to.
      expect((ITEM_ICONS as Record<string, string | undefined>)[thing], thing).toBeDefined();
    }
  });

  it('rests them in rows of seven over the head, centred, on whole pixels and inside the screen', () => {
    const count = harbourAwakeThings().length;
    const rests = Array.from({ length: count }, (_, index) => thingRest(index, count));
    for (const [index, rest] of rests.entries()) {
      expect(Number.isInteger(rest.x) && Number.isInteger(rest.y), `${index}`).toBe(true);
      expect(Math.abs(rest.x) + THING_SIZE / 2).toBeLessThan(BASE_STAGE_WIDTH / 2);
      expect(rest.y).toBeLessThan(0);
    }
    // Two rows, the first nearer the head, each centred on the player.
    const rows = [rests.slice(0, THINGS_PER_ROW), rests.slice(THINGS_PER_ROW)];
    for (const row of rows) {
      expect(new Set(row.map((rest) => rest.y)).size).toBe(1);
      expect(row[0].x + row[row.length - 1].x).toBe(0);
    }
    expect(rows[1][0].y).toBeLessThan(rows[0][0].y);
    // Nothing overlaps its neighbour.
    for (let index = 1; index < THINGS_PER_ROW; index += 1) {
      expect(rests[index].x - rests[index - 1].x).toBeGreaterThanOrEqual(THING_SIZE);
    }
  });

  it('brings every thing up before Oak speaks, and lands it where it rests', () => {
    const count = harbourAwakeThings().length;
    const lastUp = (count - 1) * THING_STAGGER_MS + BADGE_RISE_MS;
    expect(lastUp).toBeLessThan(HARBOUR_CHEER_MS);
    for (let index = 0; index < count; index += 1) {
      expect(thingPose(index, count, index * THING_STAGGER_MS).alpha).toBe(0);
      const up = thingPose(index, count, HARBOUR_CHEER_MS);
      expect({ x: up.x, y: up.y, alpha: up.alpha, scale: up.scale }).toEqual({ ...thingRest(index, count), alpha: 1, scale: 1 });
      // Reduced motion: at rest from the first frame.
      expect(thingPose(index, count, 0, true)).toMatchObject({ ...thingRest(index, count), alpha: 1, scale: 1 });
    }
  });

  it('sends its fireworks up inside the screen, and they are out by the time Oak speaks', () => {
    const shown = harbourFireworks();
    expect(shown.length).toBeGreaterThan(3);
    for (const firework of shown) {
      expect(Math.abs(firework.x) + 42).toBeLessThanOrEqual(BASE_STAGE_WIDTH / 2);
      expect(firework.y).toBeGreaterThan(0);
      expect(firework.y).toBeLessThan(BASE_STAGE_HEIGHT / 2);
    }
    const lastBurst = Math.max(...shown.map((firework) => firework.atMs)) + ROCKET_MS;
    expect(lastBurst).toBeLessThan(HARBOUR_CHEER_MS);
    expect(fireworksOver(shown, lastBurst + BURST_MS)).toBe(true);
  });

  it('is said by Oak where he stands, and on the radio where he is not', () => {
    expect(HARBOUR_AWAKE_LINES.every((line) => line.startsWith('OAK: "'))).toBe(true);
    expect(FIRST_WORDS.harbourAwake.lines.every((line) => line.startsWith('Oak on the radio: '))).toBe(true);
  });
});
