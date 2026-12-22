import { describe, expect, it, vi } from 'vitest';
import { onWholePhoneChange, takeWholePhone, wholePhoneTaken } from './wholePhone';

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
});
