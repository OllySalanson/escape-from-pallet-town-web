import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

import { audioManager } from '../audio/AudioManager';
import { FIRST_WORDS } from '../hub/firstWords';
import { SaveManager } from '../save/SaveManager';
import type { ClockBlow } from '../ui/RaidHud';
import { PRICE_SHOWN_MS } from '../ui/reactions';
import { WorldScene } from './WorldScene';

interface Struck {
  runSession: { enrageWarned?: boolean; oak?: { follows?: string } };
  clockKnock: { costMs: number; atMs: number | null; heard: boolean } | null;
  compassSwitchedAtMs: number | null;
  strikeTheMinute(remainingMs: number | undefined): void;
  clockBlow(knocked: null): ClockBlow | null;
}

const [WORDS] = FIRST_WORDS.enraged.lines;

/** A raid's world, as far as the clock's last minute reads it: standing on a ride, open or not, or off one. */
function aRaid(ride?: { open: boolean; declined?: boolean }) {
  const boxes: string[] = [];
  const dialogBox = { visible: false };
  const time = { now: 1_000, delayedCall: (_ms: number, then: () => void) => then() };
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  const point = { label: 'WESTWARD ROAD' };
  Object.assign(scene as object, {
    runSession: { manager: { isEnraged: false }, oak: { calls: 1, asked: 'job', follows: 'job' } },
    time,
    clockKnock: null,
    minuteStruck: null,
    compassSwitchedAtMs: null,
    interrupt: (lines: readonly string[]) => boxes.push(...lines),
    exitUnderPlayer: () => (ride ? point : undefined),
    isExtractionOpen: () => ride?.open === true,
    declinedRide: ride?.declined ? point.label : undefined,
    dialogBox,
  });
  const struck = scene as unknown as Struck;
  /** What the clock is doing `ms` after now. */
  const blowAt = (ms: number): ClockBlow | null => {
    time.now = 1_000 + ms;
    return struck.clockBlow(null);
  };
  return { scene: struck, boxes, blowAt, dialogBox };
}

describe("a raid's last minute", () => {
  afterEach(() => vi.restoreAllMocks());

  it('does nothing while more than a minute is left', () => {
    const { scene, blowAt } = aRaid();
    scene.strikeTheMinute(61_000);
    expect(scene.runSession.enrageWarned).toBeUndefined();
    expect(blowAt(0)).toBeNull();
  });

  it('thumps the clock and sends the compass round for the way out, once a raid, with no box to read', () => {
    const heard = vi.spyOn(audioManager, 'play').mockImplementation(() => undefined as never);
    const { scene, boxes, blowAt } = aRaid();
    scene.strikeTheMinute(60_000);
    expect(blowAt(0)?.swell).toBe(2);
    expect(scene.compassSwitchedAtMs).toBe(1_000);
    // Whatever Oak was left on is let go of, so the needle does go for the way out.
    expect(scene.runSession.oak?.follows).toBeUndefined();
    const beats = heard.mock.calls.length;
    expect(beats).toBe(2);
    scene.strikeTheMinute(30_000);
    expect(heard.mock.calls.length).toBe(beats);
    expect(boxes).toEqual([]);
    expect(blowAt(400)?.swell).toBe(0);
  });

  it('says by the clock that it is out by nought, for a few seconds', () => {
    const { scene, blowAt } = aRaid();
    scene.strikeTheMinute(60_000);
    expect(blowAt(0)?.words).toBe(WORDS);
    expect(blowAt(3_000)?.words).toBe(WORDS);
    expect(blowAt(5_000)).toBeNull();
  });

  it('counts them as said only once they have stood their time with nothing over the game', () => {
    const heard = vi.spyOn(SaveManager.prototype, 'hearFirstWords').mockReturnValue(true);
    const { scene, blowAt, dialogBox } = aRaid();
    scene.strikeTheMinute(60_000);
    expect(blowAt(0)?.words).toBe(WORDS);
    // A box up over the game: the words wait for it to be read.
    dialogBox.visible = true;
    expect(blowAt(10_000)?.words).toBe(WORDS);
    dialogBox.visible = false;
    expect(blowAt(13_000)?.words).toBe(WORDS);
    expect(heard).not.toHaveBeenCalled();
    expect(blowAt(14_001)).toBeNull();
    expect(heard).toHaveBeenCalledExactlyOnceWith('enraged');
  });

  it('says them to no save that has been told', () => {
    vi.spyOn(SaveManager.prototype, 'hasHeardFirstWords').mockReturnValue(true);
    const { scene, blowAt } = aRaid();
    scene.strikeTheMinute(60_000);
    expect(blowAt(0)).toMatchObject({ swell: 2, words: null });
  });

  // The missions first-hour playtest, 6 Dec 2026: on the bike the minute had
  // just called, a newcomer read "Head for an exit!" from on top of one.
  it('keeps the words for another raid while the player stands on a ride that will take them', () => {
    const onTheBike = aRaid({ open: true });
    onTheBike.scene.strikeTheMinute(60_000);
    expect(onTheBike.scene.runSession.enrageWarned).toBe(true);
    expect(onTheBike.blowAt(0)).toMatchObject({ swell: 2, words: null });
    // A ride still shut, or one the player said NO to, takes nobody: the words are up.
    for (const ride of [{ open: false }, { open: true, declined: true }]) {
      const { scene, blowAt } = aRaid(ride);
      scene.strikeTheMinute(60_000);
      expect(blowAt(0)?.words).toBe(WORDS);
    }
  });

  it('waits for the price of a getaway to come off the clock first', () => {
    const { scene, blowAt } = aRaid();
    scene.clockKnock = { costMs: 40_000, atMs: null, heard: false };
    scene.strikeTheMinute(50_000);
    expect(blowAt(0)).toBeNull();
    expect(blowAt(PRICE_SHOWN_MS + 220)?.swell).toBe(2);
  });

  it('does nothing once the clock has run out, nor on a clock that does not say what is left', () => {
    // A test's stand-in clock gives only the elapsed time; an undefined
    // remainder once read as "a minute left" and stopped every such raid.
    for (const remaining of [0, -5_000, undefined, Number.NaN]) {
      const { scene, blowAt } = aRaid();
      scene.strikeTheMinute(remaining);
      expect(scene.runSession.enrageWarned).toBeUndefined();
      expect(blowAt(0)).toBeNull();
    }
  });
});
