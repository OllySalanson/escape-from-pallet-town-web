import { describe, expect, it } from 'vitest';
import { capRider, fitsOnTheCap } from './capRider';

const member = (id: string) => ({ pokemon: { base: { id } } }) as never as Parameters<typeof capRider>[0][number];

describe('who rides on the cap', () => {
  it('is the first in the safe place that has not evolved', () => {
    const meowth = member('meowth');
    expect(capRider([member('pidgeotto'), meowth, member('pidgey')])).toBe(meowth);
  });

  it('is nobody when everybody safe has evolved, or nobody is safe', () => {
    expect(capRider([member('wartortle'), member('charizard')])).toBeUndefined();
    expect(capRider([])).toBeUndefined();
  });

  it('goes by evolving, never by how big a kind is said to be', () => {
    expect(fitsOnTheCap('snorlax')).toBe(true);
    expect(fitsOnTheCap('raichu')).toBe(false);
  });
});
