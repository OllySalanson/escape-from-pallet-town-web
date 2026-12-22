import { describe, expect, it, vi } from 'vitest';
import { SOUND_EFFECTS, type SoundEffectName } from '../audio/soundEffects';
import { RUMBLES, phoneBuzzer, rumbleOf, rumbleOffered, rumbleWith, tickKey, type RumbleHands, type RumblePad } from './rumble';

const on = () => true;
const aPad = () => ({ playEffect: vi.fn(() => Promise.resolve('complete')) }) satisfies RumblePad;
const hands = (over: Partial<RumbleHands> = {}): RumbleHands => ({ phone: null, pads: () => [], later: (run) => run(), ...over });

describe('what buzzes', () => {
  it('is short: a knock a motor has time for, never a phone ringing', () => {
    for (const [name, rumble] of Object.entries(RUMBLES)) {
      expect(Math.min(...rumble.pattern.filter((_, index) => index % 2 === 0)), name).toBeGreaterThanOrEqual(30);
      expect(rumble.pattern.length % 2, `${name} ends on a buzz`).toBe(1);
      expect(rumble.pattern.reduce((sum, ms) => sum + ms, 0), name).toBeLessThanOrEqual(360);
      expect(Math.max(rumble.heavy, rumble.light), name).toBeLessThanOrEqual(1);
      expect(Math.max(rumble.heavy, rumble.light), name).toBeGreaterThan(0);
    }
  });

  it('is never the cursor, a page or a step', () => {
    for (const name of Object.keys(RUMBLES) as SoundEffectName[]) {
      expect(SOUND_EFFECTS[name].channel, name).not.toBe('ui');
    }
    expect(RUMBLES.bump).toBeUndefined();
    expect(RUMBLES.grassRustle).toBeUndefined();
  });

  it('is longer and harder for a blow taken than for the same one given', () => {
    for (const name of ['hitPhysical', 'hitSpecial', 'hitHeavy'] as const) {
      const [given, taken] = [rumbleOf(name)!, rumbleOf(name, true)!];
      expect(taken.pattern[0], name).toBeGreaterThan(given.pattern[0] * 1.5);
      expect(taken.heavy, name).toBeGreaterThanOrEqual(given.heavy);
    }
    expect(rumbleOf('hitHeavy')!.pattern[0]).toBeGreaterThan(rumbleOf('hitPhysical')!.pattern[0]);
    expect(rumbleOf('select', true)).toBeUndefined();
  });
});

describe('buzzing', () => {
  it('buzzes the phone with the sound that has one, and leaves the rest alone', () => {
    const phone = vi.fn(() => true);
    expect(rumbleWith('landThud', false, hands({ phone }), on)).toBe(true);
    expect(phone).toHaveBeenCalledWith([...RUMBLES.landThud!.pattern]);
    expect(rumbleWith('select', false, hands({ phone }), on)).toBe(false);
    expect(phone).toHaveBeenCalledTimes(1);
  });

  it('turns a controller\'s motors once for each knock', () => {
    const pad = aPad();
    const waits: number[] = [];
    rumbleWith('landClean', false, hands({ pads: () => [pad], later: (run, ms) => { waits.push(ms); run(); } }), on);
    expect(pad.playEffect).toHaveBeenCalledTimes(2);
    expect(pad.playEffect).toHaveBeenCalledWith('dual-rumble', { duration: 35, strongMagnitude: 0.5, weakMagnitude: 0.7 });
    expect(waits).toEqual([80]);
  });

  it('is still when it is turned off', () => {
    const phone = vi.fn(() => true);
    expect(rumbleWith('landThud', false, hands({ phone }), () => false)).toBe(false);
    expect(phone).not.toHaveBeenCalled();
  });

  it('never breaks the game when the browser refuses', () => {
    const phone = vi.fn(() => { throw new Error('refused'); });
    expect(() => rumbleWith('landThud', false, hands({ phone }), on)).not.toThrow();
  });
});

describe("the pad's tick", () => {
  it('waits for a moment still being felt, which the press past it would cut off', () => {
    const phone = vi.fn(() => true);
    rumbleWith('hitHeavy', true, hands({ phone }), on, 50_000);
    phone.mockClear();
    expect(tickKey(phone, on, 50_100)).toBe(false);
    expect(phone).not.toHaveBeenCalled();
    expect(tickKey(phone, on, 50_200)).toBe(true);
    expect(phone).toHaveBeenCalledWith([8]);
  });

  it('goes with the switch, and where there is nothing to tick', () => {
    const phone = vi.fn(() => true);
    expect(tickKey(phone, () => false, 60_000)).toBe(false);
    expect(tickKey(null, on, 60_000)).toBe(false);
    expect(phone).not.toHaveBeenCalled();
  });
});

describe('whether SETTINGS offers it', () => {
  it('is only where there is something to buzz', () => {
    expect(rumbleOffered(hands())).toBe(false);
    expect(rumbleOffered(hands({ phone: () => true }))).toBe(true);
    expect(rumbleOffered(hands({ pads: () => [aPad()] }))).toBe(true);
  });

  it('is not on an iPhone, whose browser has no buzz, nor on a laptop, which has nothing to do it with', () => {
    expect(phoneBuzzer({}, true)).toBeNull();
    expect(phoneBuzzer({ vibrate: () => true }, false)).toBeNull();
    expect(phoneBuzzer({ vibrate: () => true }, true)).not.toBeNull();
  });
});
