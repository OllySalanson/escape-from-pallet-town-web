import { describe, expect, it } from 'vitest';
import { RUMBLE_STORAGE_KEY, rumbleOn, setRumble } from './rumbleSetting';

const store = () => {
  const values = new Map<string, string>();
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => void values.set(key, value), values };
};

describe('the rumble setting', () => {
  it('is on in a browser that has never chosen, and with no storage at all', () => {
    expect(rumbleOn(store())).toBe(true);
    expect(rumbleOn(null)).toBe(true);
  });

  it('starts off for a player who asks for less motion, and is on if they turn it on', () => {
    const kept = store();
    expect(rumbleOn(kept, true)).toBe(false);
    setRumble(true, kept);
    expect(rumbleOn(kept, true)).toBe(true);
  });

  it('keeps a choice to turn it off, and back on', () => {
    const kept = store();
    expect(setRumble(false, kept)).toBe(true);
    expect(kept.values.get(RUMBLE_STORAGE_KEY)).toBe('off');
    expect(rumbleOn(kept)).toBe(false);
    setRumble(true, kept);
    expect(rumbleOn(kept)).toBe(true);
  });

  it('says a choice was not kept when storage throws, as a private window can', () => {
    const broken = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('denied'); } };
    expect(rumbleOn(broken)).toBe(true);
    expect(setRumble(false, broken)).toBe(false);
  });
});
