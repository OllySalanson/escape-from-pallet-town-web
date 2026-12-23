import { describe, expect, it, vi } from 'vitest';
import { keysCorner, keysStandIn, okAndBackKept, onWholePhoneChange, takeWholePhone, wholePhoneTaken } from './wholePhone';

describe('a screen that has the whole phone', () => {
  it('has it from when it takes it until it gives it back, once', () => {
    const told = vi.fn();
    const stop = onWholePhoneChange(told);
    const first = takeWholePhone();
    const second = takeWholePhone();
    expect(wholePhoneTaken()).toBe(true);
    first();
    first();
    // The other still has it.
    expect(wholePhoneTaken()).toBe(true);
    second();
    expect(wholePhoneTaken()).toBe(false);
    // Told when it was taken and when it was given back, and not between.
    expect(told).toHaveBeenCalledTimes(2);
    stop();
    takeWholePhone()();
    expect(told).toHaveBeenCalledTimes(2);
  });

  it('keeps OK and BACK on it for a screen that asks, and only while that one has it', () => {
    keysStandIn({ width: 188, height: 172 });
    expect(keysCorner()).toBeNull();
    const told = vi.fn();
    const stop = onWholePhoneChange(told);
    const workshop = takeWholePhone({ keepsKeys: true });
    expect(okAndBackKept()).toBe(true);
    expect(keysCorner()).toEqual({ width: 188, height: 172 });
    // One over it that does not: laid out again for each of them.
    const bag = takeWholePhone();
    expect(keysCorner()).toBeNull();
    bag();
    expect(okAndBackKept()).toBe(true);
    workshop();
    expect(okAndBackKept()).toBe(false);
    expect(told).toHaveBeenCalledTimes(4);
    stop();
    keysStandIn(null);
  });
});
