import { describe, expect, it } from 'vitest';
import { wearOf, whoToHealFirst } from './wear';

describe('how worn out a Pokémon is', () => {
  it('is hurt below half: a Squirtle on 6/22 walked into its last fight unwarned', () => {
    expect(wearOf({ currentHp: 11, maxHp: 22 })).toBe('fine');
    expect(wearOf({ currentHp: 10, maxHp: 22 })).toBe('hurt');
    expect(wearOf({ currentHp: 6, maxHp: 22 })).toBe('hurt');
  });

  it('is spent at a quarter, and neither once it has fainted', () => {
    expect(wearOf({ currentHp: 5, maxHp: 20 })).toBe('spent');
    expect(wearOf({ currentHp: 1, maxHp: 20 })).toBe('spent');
    expect(wearOf({ currentHp: 0, maxHp: 20 })).toBe('fine');
  });
});

describe('who medicine that heals is for first', () => {
  it('is the first hurt in the team, who fights next, though one behind is lower', () => {
    expect(whoToHealFirst([{ currentHp: 8, maxHp: 18 }, { currentHp: 1, maxHp: 13 }])).toBe(0);
  });

  it('is the lowest of the standing when nobody is hurt, and nobody when all are whole or down', () => {
    expect(whoToHealFirst([{ currentHp: 16, maxHp: 18 }, { currentHp: 8, maxHp: 13 }])).toBe(1);
    expect(whoToHealFirst([{ currentHp: 0, maxHp: 18 }, { currentHp: 13, maxHp: 13 }])).toBeUndefined();
  });

  it('passes over a fainted lead for the hurt one behind it', () => {
    expect(whoToHealFirst([{ currentHp: 0, maxHp: 18 }, { currentHp: 2, maxHp: 13 }])).toBe(1);
  });
});
