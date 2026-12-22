import { describe, expect, it } from 'vitest';
import { Pokemon } from '../pokemon';
import { getSpeciesById } from '../pokemon/species';
import { hunterTeamAgain, hunterTeamLeft, type HunterTeams } from './hunterTeams';

const of = (id: string, level: number): Pokemon => new Pokemon(getSpeciesById(id)!, level);

/** GIOVANNI's team as the veteran met it, 22 Dec 2026: a MEOWTH at 13 with two behind it. */
const shown = (gotAway = false): { teams: HunterTeams; party: readonly Pokemon[] } => {
  const party = [of('meowth', 13), of('nidoran-m', 9), of('nidoran-f', 2)];
  return { teams: { giovanni: { best: false, party, gotAway } }, party };
};

describe('the team a hunter keeps for the raid', () => {
  it('is nothing until the player has got away from it: a hunter never met, or beaten, is met afresh', () => {
    expect(hunterTeamAgain(undefined, 'giovanni', false)).toBeNull();
    expect(hunterTeamAgain(shown().teams, 'giovanni', false)).toBeNull();
    expect(hunterTeamAgain(shown(true).teams, 'blue', false)).toBeNull();
  });

  it('comes back the same and as hurt as it was left', () => {
    const { teams, party } = shown();
    party[0].currentHp = 5;
    const left = hunterTeamLeft(teams, party);
    const again = hunterTeamAgain(left, 'giovanni', false);
    expect(again).toEqual(party);
    expect(again?.[0]).toBe(party[0]);
    expect(again?.[0].currentHp).toBe(5);
    expect(again?.[0].level).toBe(13);
  });

  it('sends out whoever still stands first, with those already beaten behind them and still beaten', () => {
    const { teams, party } = shown();
    party[0].currentHp = 0;
    expect(hunterTeamAgain(hunterTeamLeft(teams, party), 'giovanni', false)).toEqual([party[1], party[2], party[0]]);
  });

  it('is not the best team that comes at 0:00, which is a new one the first time', () => {
    const { teams, party } = shown();
    expect(hunterTeamAgain(hunterTeamLeft(teams, party), 'giovanni', true)).toBeNull();
  });

  it('knows whose team was left by who was in it, and leaves the other hunters alone', () => {
    const { teams, party } = shown();
    const blues = [of('eevee', 3)];
    const both: HunterTeams = { ...teams, blue: { best: false, party: blues, gotAway: false } };
    const left = hunterTeamLeft(both, blues);
    expect(left?.blue?.gotAway).toBe(true);
    expect(left?.giovanni).toEqual({ best: false, party, gotAway: false });
    expect(hunterTeamLeft(both, [of('eevee', 3)])).toBe(both);
  });
});
