import { describe, expect, it } from 'vitest';
import { dayCareYard } from '../base/dayCareYardArt';
import { dayCareExperience } from '../hub/dayCare';
import { CHARMANDER, getSpeciesById, Pokemon } from '../pokemon';
import { dayCareYardScreen, growsBy, HIS_OWN, letIn, turnedRound, yardFoot, type YardOne } from './dayCareYard';

const yard = dayCareYard({ width: 1200, height: 720, ratio: 1, world: 3, touch: false, home: 3 });
const pidgey: YardOne = { id: 'pidgey-1', pokemon: new Pokemon(getSpeciesById('pidgey')!, 8) };
const rattata: YardOne = { id: 'rattata-1', pokemon: new Pokemon(getSpeciesById('rattata')!, 5), refusal: 'Fainted. NURSE JOY can help.' };

describe("THE DAY-CARE's yard", () => {
  it('stands everybody on the lawn, his own two in the pen, and the fence between them', () => {
    const html = dayCareYardScreen({ yard, touch: false, lawn: [pidgey, null, rattata], turnsPage: false });
    expect(html.match(/data-mon=/g)).toHaveLength(2);
    expect(html.match(/data-little=/g)).toHaveLength(HIS_OWN.length);
    // Whoever is in the pen is drawn before the fence, and so behind it; whoever is on the lawn after.
    const [little, inside, fence, mine] = ['data-little="1"', 'data-let-in', 'yard-fence', 'data-mon="pidgey-1"'].map((part) => html.indexOf(part));
    expect([little, inside, fence, mine]).toEqual([little, inside, fence, mine].sort((a, b) => a - b));
    expect(html).toContain('data-drop-target="pen:day-care"');
    expect(html).not.toContain('data-lawn-page');
    expect(dayCareYardScreen({ yard, touch: false, lawn: [pidgey], turnsPage: true })).toContain('data-lawn-page');
  });

  it('says what they get for it in one figure, and how soon', () => {
    const pokemon = new Pokemon(CHARMANDER, 8);
    expect(growsBy(pokemon)).toBe('Lv 9 after 2 raids');
    pokemon.gainExperience(dayCareExperience(pokemon, 1));
    expect(growsBy(pokemon)).toBe('Lv 9 after 1 raid');
    expect(growsBy(new Pokemon(CHARMANDER, 100))).toBe('Fully grown.');
  });

  it('has one press, which is not there for one he will not take, with why, nor for one who has gone', () => {
    const foot = yardFoot(pidgey, false);
    expect(foot.match(/data-hand=/g)).toHaveLength(1);
    expect(foot).toContain('Hop in');
    expect(foot).toContain('ENTER');
    expect(foot).not.toContain('aria-disabled');
    expect(yardFoot(pidgey, true)).not.toContain('ENTER');
    const no = yardFoot(rattata, false);
    expect(no).toContain('Fainted. NURSE JOY can help.');
    expect(no).toContain('aria-disabled="true"');
    expect(yardFoot(pidgey, false, true)).not.toContain('data-hand=');
    expect(yardFoot(pidgey, false, true)).toContain('Lv 9 after 2 raids');
    expect(yardFoot(undefined, false)).toBe('');
  });

  it('turns them round to go, and has them facing you when they are in', () => {
    expect(turnedRound(pidgey.pokemon)).toContain('/back/');
    expect(letIn(yard, pidgey.pokemon)).toContain('/front/');
    expect(letIn(yard, pidgey.pokemon)).toContain(`--x:${yard.lands.x}`);
  });
});
