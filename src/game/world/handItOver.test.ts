import { describe, expect, it } from 'vitest';
import { asksFirst, whatTheyWant, type PackAskedOf } from './handItOver';

const asked = (items: Record<string, number>, more: Partial<PackAskedOf> = {}) =>
  whatTheyWant({ items, found: [], keep: () => false, hurt: false, ...more });

/** The balance plan's line 4 (22 Dec 2026): hand something over, or fight. */
describe('what a hunter asks for', () => {
  it('is the thing the player would most rue, one of it', () => {
    expect(asked({ potion: 3, 'poke-ball': 5, 'moon-stone': 1 })).toBe('moon-stone');
    expect(asked({ potion: 3, 'poke-ball': 5 })).toBe('potion');
    expect(asked({ 'poke-ball': 5, 'lamp-oil': 2 })).toBe('poke-ball');
  });

  it('is what this raid found before what was packed at home', () => {
    expect(asked({ 'fire-stone': 2, 'moon-stone': 1 })).toBe('fire-stone');
    expect(asked({ 'fire-stone': 2, 'moon-stone': 1 }, { found: ['moon-stone'] })).toBe('moon-stone');
  });

  it('is never the mission\'s thing, nor anything else that is kept', () => {
    expect(asked({ 'old-amber': 1, potion: 2 })).toBe('potion');
    expect(asked({ 'moon-stone': 1, potion: 2 }, { keep: (id) => id === 'moon-stone' })).toBe('potion');
  });

  it('is never the only POTION of somebody already hurt, and is one of two', () => {
    expect(asked({ potion: 1, 'poke-ball': 2 }, { hurt: true })).toBe('poke-ball');
    expect(asked({ potion: 1 }, { hurt: true })).toBeNull();
    expect(asked({ potion: 2 }, { hurt: true })).toBe('potion');
    expect(asked({ potion: 1 })).toBe('potion');
  });

  it('is never a tool the raid is walked with, a pack, or money', () => {
    expect(asked({ 'good-rod': 1, bicycle: 1, 'raid-pack': 1, money: 75, pickaxe: 1 })).toBeNull();
    expect(asked({})).toBeNull();
  });
});

describe('when a hunter asks at all', () => {
  it('is from OAK\'s PARCEL on, and on a raid out for nothing', () => {
    expect(asksFirst('medicine-bag', false)).toBe(false);
    expect(asksFirst('bolthole-key', false)).toBe(false);
    expect(asksFirst('oaks-parcel', false)).toBe(true);
    expect(asksFirst(undefined, false)).toBe(true);
  });

  it('is never once the clock has run out', () => {
    expect(asksFirst('oaks-parcel', true)).toBe(false);
  });
});
