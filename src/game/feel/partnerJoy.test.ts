import { describe, expect, it } from 'vitest';
import { joyAfter } from './partnerJoy';

describe('a partner after a fight', () => {
  it('is glad of a win and of a new friend, and chirps for a trainer beaten', () => {
    expect(joyAfter('victory', true)).toEqual({ emote: 'happy', quiet: false });
    expect(joyAfter('victory', false)).toEqual({ emote: 'happy', quiet: true });
    expect(joyAfter('caught', false)).toEqual({ emote: 'heart', quiet: true });
  });

  it('has nothing to cheer in a fight lost, or got away from', () => {
    expect(joyAfter('defeat', true)).toBeNull();
    expect(joyAfter('active', false)).toBeNull();
  });
});
