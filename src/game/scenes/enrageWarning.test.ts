import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

import { FIRST_WORDS } from '../hub/firstWords';
import { WorldScene } from './WorldScene';

interface Warned {
  runSession: { enrageWarned?: boolean };
  warnOfEnrage(remainingMs: number | undefined): void;
  putAwayTheMinuteWarning(remainingMs: number | undefined): void;
}

/** A raid's world, as far as Oak's minute-left word reads it: standing on a ride, open or not, or off one. */
function aRaid(ride?: { open: boolean; declined?: boolean }): { scene: Warned; said: string[] } {
  const said: string[] = [];
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  const point = { label: 'WESTWARD ROAD' };
  Object.assign(scene as object, {
    runSession: {},
    interrupt: (lines: readonly string[]) => said.push(...lines),
    exitUnderPlayer: () => (ride ? point : undefined),
    isExtractionOpen: () => ride?.open === true,
    declinedRide: ride?.declined ? point.label : undefined,
  });
  return { scene: scene as unknown as Warned, said };
}

describe("Oak's minute-left word about the enrage", () => {
  it('says nothing while more than a minute is left', () => {
    const { scene, said } = aRaid();
    scene.warnOfEnrage(61_000);
    expect(said).toEqual([]);
    expect(scene.runSession.enrageWarned).toBeUndefined();
  });

  it('says what 0:00 does once a minute is left, and only once a raid', () => {
    const { scene, said } = aRaid();
    scene.warnOfEnrage(60_000);
    scene.warnOfEnrage(30_000);
    expect(said).toEqual([...FIRST_WORDS.enraged.lines]);
    expect(scene.runSession.enrageWarned).toBe(true);
  });

  // The missions first-hour playtest, 6 Dec 2026: on the bike the minute had
  // just called, a newcomer read "Head for an exit!" from on top of one.
  it('keeps the rule for another raid while the player stands on a ride that will take them', () => {
    const onTheBike = aRaid({ open: true });
    onTheBike.scene.warnOfEnrage(60_000);
    expect(onTheBike.said).toEqual([]);
    expect(onTheBike.scene.runSession.enrageWarned).toBe(true);
    // A ride still shut, or one the player said NO to, takes nobody: the rule is said.
    for (const ride of [{ open: false }, { open: true, declined: true }]) {
      const { scene, said } = aRaid(ride);
      scene.warnOfEnrage(60_000);
      expect(said).toEqual([...FIRST_WORDS.enraged.lines]);
    }
  });

  it('says nothing once the clock has run out, nor on a clock that does not say what is left', () => {
    // A test's stand-in clock gives only the elapsed time; an undefined
    // remainder once read as "a minute left" and stopped every such raid.
    for (const remaining of [0, -5_000, undefined, Number.NaN]) {
      const { scene, said } = aRaid();
      scene.warnOfEnrage(remaining);
      expect(said).toEqual([]);
    }
  });

  it('puts its box away at 0:00, so the screen never says a minute under a clock at nothing', () => {
    let up = true;
    const dialogBox = {
      get visible() {
        return up;
      },
      shownText: FIRST_WORDS.enraged.lines[0].slice(0, 40),
      dismiss: () => {
        up = false;
      },
    };
    const scene = Object.create(WorldScene.prototype) as unknown as Warned;
    Object.assign(scene as object, { dialogBox });
    scene.putAwayTheMinuteWarning(12_000);
    expect(up).toBe(true);
    scene.putAwayTheMinuteWarning(undefined);
    expect(up).toBe(true);
    scene.putAwayTheMinuteWarning(0);
    expect(up).toBe(false);
    // Anything else said at 0:00 is left to be read.
    up = true;
    dialogBox.shownText = 'FOUND YOU.';
    scene.putAwayTheMinuteWarning(-2_000);
    expect(up).toBe(true);
  });
});
