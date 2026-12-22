import { describe, expect, it } from 'vitest';
import type { RaidProgress } from '../save/SaveManager';
import { STARTER_SPECIES } from '../stash';
import { ARENA_RIM } from './arenaRim';
import { atTheBallTaken, rivalStillToGoIn } from './rivalGoesFirst';
import { ballTile, rivalStarterFor } from './starterTable';

const game = (progress: Partial<RaidProgress>) => ({ starterSpeciesId: 'charmander' as const, raidProgress: progress as RaidProgress });

describe('BLUE, cut off on his way to the rail', () => {
  it('has still to go in ahead of a partner chosen and never jumped with, until he is read', () => {
    expect(rivalStillToGoIn(game({}))).toBe('charmander');
    expect(rivalStillToGoIn(game({ rivalWentIn: true }))).toBeNull();
  });

  it('has nothing to go in ahead of once the player has jumped, whatever an old save says of him', () => {
    expect(rivalStillToGoIn(game({ raidRecord: { 'greystone-vale': { deployed: 1, extracted: 0, wiped: 1 } } }))).toBeNull();
  });

  it.each(STARTER_SPECIES.map(({ id }) => id))('leaves him the floor in front of his own ball, with %s taken', (partner) => {
    const at = atTheBallTaken(partner);
    const his = ballTile(rivalStarterFor(partner));
    expect(at).not.toEqual({ x: his.x, y: his.y + 1 });
    expect(ARENA_RIM).toContainEqual(at);
  });
});
