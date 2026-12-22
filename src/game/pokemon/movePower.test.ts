import { describe, expect, it } from 'vitest';
import { MOVE_CATALOGUE } from './moveCatalogue';
import { movePower, powerWords } from './movePower';
import { Pokemon } from './Pokemon';
import { MoveCategory } from './MoveBase';
import { calculateDamage } from './battle/damage';
import { getSpeciesById } from './species';

const lowKick = MOVE_CATALOGUE['low-kick'];
const base = (id: string) => getSpeciesById(id)!;

describe('Low Kick', () => {
  it("hits by FireRed's own table of weights", () => {
    const power = { pidgey: 20, diglett: 20, squirtle: 20, meowth: 20, vulpix: 20, sandshrew: 40, machop: 40, psyduck: 40, 'nidorina': 40, ponyta: 60, primeape: 60, poliwrath: 80, onix: 120, geodude: 40, golem: 120, snorlax: 120, tauros: 80, rhyhorn: 100 };
    expect(Object.fromEntries(Object.keys(power).map((id) => [id, movePower(lowKick, base(id))]))).toEqual(power);
    // On the line itself is the heavier side of it, as `sWeightToDamageTable[i] > weight` reads.
    expect([99, 100, 249, 250, 499, 500, 999, 1000, 1999, 2000].map((weightHg) => movePower(lowKick, { weightHg }))).toEqual([20, 40, 40, 60, 60, 80, 80, 100, 100, 120]);
  });

  it('is a real hit, harder on a heavier target of the same type', () => {
    const machop = new Pokemon(base('machop'), 8);
    expect(machop.moves.map((move) => move.base.name)).toContain('Low Kick');
    const hit = (id: string) => calculateDamage(machop, new Pokemon(base(id), 8), lowKick, () => 0.5).damage;
    expect(hit('rattata')).toBeGreaterThan(0);
    expect(hit('snorlax')).toBeGreaterThan(hit('rattata'));
  });

  it('says no number where there is nobody to weigh', () => {
    expect(powerWords(lowKick)).toBe('POWER ---');
    expect(powerWords(MOVE_CATALOGUE.tackle)).toBe('POWER 35');
    expect(powerWords(MOVE_CATALOGUE.leer)).toBe('NO DAMAGE');
  });
});

describe('every catch in the first hour can hit', () => {
  it.each(['machop', 'mankey', 'cubone', 'ekans', 'jigglypuff'])('a %s of any level knows an attack', (id) => {
    for (let level = 1; level <= 20; level += 1) {
      const known = new Pokemon(base(id), level).moves.map((move) => move.base);
      expect(known.some((move) => move.category !== MoveCategory.Status), `${id} ${level}: ${known.map((move) => move.name).join()}`).toBe(true);
    }
  });
});
