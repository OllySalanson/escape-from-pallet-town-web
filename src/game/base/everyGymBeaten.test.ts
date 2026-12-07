import { describe, expect, it } from 'vitest';
import {
  BADGE_RISE_MS,
  BADGE_STAGGER_MS,
  BURST_MS,
  badgePose,
  badgeRestX,
  CHEER_MS,
  everyGymBeatenDue,
  everyGymBeatenLines,
  fireworks,
  fireworksOver,
  flashAt,
  FLASH_MS,
  rocketAt,
  ROCKET_MS,
  sparksAt,
  valeBadges,
} from './everyGymBeaten';
import { chaseLine } from '../hub/nextStep';
import { FIRST_WORDS } from '../hub/firstWords';
import { valeGyms } from '../world/valeQuarters';

const everyGym = valeGyms().map((gym) => gym.bossId);
const progress = (defeatedBosses: readonly string[], firstWordsHeard: readonly string[] = []) => ({
  defeatedBosses,
  firstWordsHeard,
  reachedInsertions: [],
  unlockedInsertions: [],
  completedContracts: [],
  standingContractsBanked: 0,
  workshopUpgrades: [],
});

describe('the vale gyms beaten', () => {
  it('is due once every gym in the vale is beaten, and never before', () => {
    expect(everyGym.length).toBeGreaterThan(0);
    for (let beaten = 0; beaten < everyGym.length; beaten += 1) {
      expect(everyGymBeatenDue(progress(everyGym.slice(0, beaten)))).toBe(false);
    }
    expect(everyGymBeatenDue(progress(everyGym))).toBe(true);
  });

  it('is shown once a save: heard, it is never due again', () => {
    expect(everyGymBeatenDue(progress(everyGym, ['gymsBeaten']))).toBe(false);
  });

  it('raises a badge for every gym, in the order they are won', () => {
    expect(valeBadges().map((badge) => badge.bossId)).toEqual(everyGym);
  });

  it('has Oak say one line of his own and then the next thing to chase, the line the result card names', () => {
    const lines = everyGymBeatenLines(progress(everyGym));
    const chase = chaseLine(progress(everyGym));
    expect(chase).toBeDefined();
    expect(lines).toEqual([...FIRST_WORDS.gymsBeaten.lines, chase]);
    // This save has lifted none of the harbour's cloud, so the beach and its
    // bottle are still under it: Oak names a legend out in the vale instead.
    expect(chase).toMatch(/^Next, a legend: /);
    // Short words: one box each.
    expect(FIRST_WORDS.gymsBeaten.lines).toHaveLength(1);
    expect(FIRST_WORDS.gymsBeaten.lines[0].length).toBeLessThanOrEqual(80);
  });
});

describe('the badges over the player', () => {
  it('rise one after the other and come to rest side by side, centred on the player', () => {
    const count = 2;
    expect(badgePose(0, count, 0).alpha).toBe(0);
    expect(badgePose(1, count, BADGE_STAGGER_MS - 1).alpha).toBe(0);
    const rested = [0, 1].map((index) => badgePose(index, count, BADGE_STAGGER_MS * count + BADGE_RISE_MS + 400));
    expect(rested.map((pose) => pose.alpha)).toEqual([1, 1]);
    expect(rested[0].y).toBe(rested[1].y);
    expect(rested[0].y).toBeLessThan(0);
    expect(badgeRestX(0, count) + badgeRestX(1, count)).toBe(0);
    expect(rested[0].x).toBeLessThan(rested[1].x);
  });

  it('climbs every frame of the way up, a whole pixel at a time', () => {
    let last = Infinity;
    for (let ms = 1; ms <= BADGE_RISE_MS; ms += 16) {
      const pose = badgePose(0, 2, ms);
      expect(Number.isInteger(pose.y)).toBe(true);
      expect(pose.y).toBeLessThanOrEqual(last);
      last = pose.y;
    }
  });

  it('glints now and then once at rest', () => {
    const glints = Array.from({ length: 200 }, (_, frame) => badgePose(0, 2, BADGE_RISE_MS + frame * 16).glint);
    expect(glints.some(Boolean)).toBe(true);
    expect(glints.filter(Boolean).length).toBeLessThan(glints.length / 4);
  });

  it('holds still for a player who asked for less motion: every badge at rest from the first frame', () => {
    const pose = badgePose(1, 2, 0, true);
    expect(pose).toMatchObject({ alpha: 1, scale: 1, glint: false, x: badgeRestX(1, 2) });
  });
});

describe('the fireworks over the yard', () => {
  const shown = fireworks(valeBadges());

  it("go up one at a time, each in a badge's own colours and the last in gold", () => {
    expect(shown.length).toBe(3);
    const badges = valeBadges();
    expect(shown[0].colours).toContain(badges[0].ink.a);
    expect(shown[1].colours).toContain(badges[1].ink.a);
    for (let index = 1; index < shown.length; index += 1) {
      expect(shown[index].atMs).toBeGreaterThan(shown[index - 1].atMs);
    }
  });

  it('climb from the bottom of the screen to where they burst', () => {
    const [first] = shown;
    expect(rocketAt(first, first.atMs - 1, 240)).toBeNull();
    expect(rocketAt(first, first.atMs, 240)!.y).toBe(240);
    expect(rocketAt(first, first.atMs + ROCKET_MS - 1, 240)!.y).toBeLessThan(first.y + 4);
    expect(rocketAt(first, first.atMs + ROCKET_MS, 240)).toBeNull();
  });

  it('burst into a ring that spreads, falls and goes out', () => {
    const [first] = shown;
    const burstAt = first.atMs + ROCKET_MS;
    expect(sparksAt(first, burstAt - 1)).toEqual([]);
    const early = sparksAt(first, burstAt + 100);
    const late = sparksAt(first, burstAt + 600);
    const spread = (sparks: readonly { readonly x: number }[]) => Math.max(...sparks.map((s) => s.x)) - Math.min(...sparks.map((s) => s.x));
    expect(spread(late)).toBeGreaterThan(spread(early));
    expect(sparksAt(first, burstAt + BURST_MS)).toEqual([]);
  });

  it('are all over before Oak comes on the radio', () => {
    expect(fireworksOver(shown, CHEER_MS)).toBe(true);
    expect(fireworksOver(shown, shown[shown.length - 1].atMs)).toBe(false);
  });
});

describe('the flash of a burst', () => {
  it('is bright for a moment where the rocket bursts, and gone before the sparks are', () => {
    const [first] = fireworks(valeBadges());
    const burstAt = first.atMs + ROCKET_MS;
    expect(flashAt(first, burstAt - 1)).toBe(0);
    expect(flashAt(first, burstAt)).toBeGreaterThan(flashAt(first, burstAt + FLASH_MS - 1));
    expect(flashAt(first, burstAt + FLASH_MS)).toBe(0);
  });
});
