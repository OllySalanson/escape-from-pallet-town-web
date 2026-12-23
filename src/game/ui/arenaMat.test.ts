import { describe, expect, it } from 'vitest';
import { STREAK_TO_CHALLENGE, type DojoFoe } from '../arena/classes';
import { arenaMat, whoGoesRoom } from '../base/arenaMatArt';
import { Pokemon } from '../pokemon';
import { SPECIES_BY_ID } from '../pokemon/species';
import { arenaMatFoot, arenaMatScreen, stockSheet, theirsMarkup, whoGoesFoot, whoGoesScreen, type ArenaOne, type MatFoe, type MatLook } from './arenaMat';

const ASK = { width: 1200, height: 720, ratio: 1, world: 3, touch: false };
const foe = (id: string, name: string, belt = false): DojoFoe => ({ id, name, team: ['magikarp', 'goldeen', 'poliwag'], greeting: '', beaten: '', belt });
const stood = (id: string, name: string, more: Partial<MatFoe> = {}): MatFoe => ({ foe: foe(id, name, id.startsWith('belt:')), sheet: stockSheet('youngster'), beaten: false, keen: false, ...more });
const make = (id: string, level = 30): Pokemon => new Pokemon(SPECIES_BY_ID[id], level);
const FOES = [stood('bot:karpking', 'KARPKING', { beaten: true }), stood('belt:hideki', 'BLACK BELT HIDEKI'), stood('bot:nidoqueeny', 'NIDOQUEENY')];
const count = (markup: string, what: string): number => markup.split(what).length - 1;
const words = (markup: string): string => markup.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

describe("THE BATTLE ARENA's mat", () => {
  const room = arenaMat({ ...ASK, regulars: FOES.length });
  const mine = [make('charmander'), make('pidgey')];
  const screen = (choice = true): string => arenaMatScreen({ room, touch: false, foes: FOES, cup: 'RAIN CUP', mine, choice });

  it('has everybody you can fight on it at once, and nothing to read but who they are', () => {
    const markup = screen();
    expect(count(markup, 'data-opponent=')).toBe(3);
    expect(markup).toContain('data-mode="cup"');
    expect(markup).toContain('data-mode="rental"');
    // Every word is for somebody who cannot see it: the picture says the rest.
    expect(words(markup)).toBe('');
    expect(markup).toContain('aria-label="KARPKING: MAGIKARP, GOLDEEN, POLIWAG"');
  });

  it('has a gold square over whoever is beaten this run, and over nobody else', () => {
    expect(count(screen(), 'class="arena-won"')).toBe(1);
  });

  it('puts as many of theirs on the mat as you bring', () => {
    for (const of of [1, 2, 3]) {
      expect(count(theirsMarkup(room, FOES[0].foe.team, of), 'arena-big')).toBe(of);
    }
    // And somebody to see, before anybody of yours is chosen.
    expect(count(theirsMarkup(room, FOES[0].foe.team, 0), 'arena-big')).toBe(1);
  });

  it('has yours to press where there is somebody to go in for them, and only stood there where there is not', () => {
    expect(screen()).toContain('data-pick-team');
    expect(screen(false)).not.toContain('data-pick-team');
    expect(count(screen(false), 'arena-big')).toBe(2);
  });
});

describe('the line along its foot', () => {
  const look = (one: MatFoe, more: { run?: number; refusal?: string | null } = {}): MatLook => ({ kind: 'foe', one, run: more.run ?? 0, refusal: more.refusal ?? null });
  const foot = (at: MatLook, mine = [make('charmander')], choice = true): string => arenaMatFoot({ look: at, mine, choice, touch: false });

  it('says who has stepped out and offers the one press', () => {
    const said = foot(look(FOES[2]));
    expect(words(said)).toBe('NIDOQUEENY Everybody at Lv 30. ENTER Fight T Who goes');
    expect(said).not.toContain('aria-disabled');
  });

  it('says which of them another win over changes nothing with, and lets you all the same', () => {
    const said = foot(look(FOES[0]));
    expect(words(said)).toContain('Beaten this run.');
    expect(said).not.toContain('aria-disabled');
  });

  it('shows how far along the run is under a BLACK BELT who will not have you yet', () => {
    const said = foot(look(FOES[1], { run: 1, refusal: 'not yet' }));
    expect(said).toContain(`aria-label="1 of ${STREAK_TO_CHALLENGE}"`);
    expect(count(said, 'is-not-yet')).toBe(STREAK_TO_CHALLENGE - 1);
    expect(words(said)).toContain('Three in a row first.');
    expect(said).toContain('aria-disabled="true"');
    expect(foot(look(FOES[1], { run: 3 }))).not.toContain('aria-disabled');
  });

  it('has no fight with nobody to bring, and nobody to choose between with only one', () => {
    expect(foot(look(FOES[0]), [])).toContain('aria-disabled="true"');
    expect(foot(look(FOES[0]), [make('charmander')], false)).not.toContain('data-hand="who"');
  });

  it('says what a board on the wall is', () => {
    expect(words(foot({ kind: 'cup', name: 'RAIN CUP', rule: 'It never stops raining.' }))).toBe('RAIN CUP It never stops raining. ENTER Look');
    expect(words(foot({ kind: 'rental', going: undefined }))).toBe('RENTALS Three on loan for the day. ENTER Look');
  });
});

describe('the room where who goes is chosen', () => {
  const one = (id: string, refusal: string | null = null): ArenaOne => ({ id, pokemon: make(id), refusal });
  const room = whoGoesRoom({ ...ASK, home: 4 });
  const markup = whoGoesScreen({ room, touch: false, title: 'Who goes', going: [one('charmander'), one('pidgey')], home: [one('geodude'), null, one('mewtwo', 'It stays home.')], turnsPage: false });

  it('has them in their rings and the rest on the boards, with whoever may not go in the shade', () => {
    expect(count(markup, 'data-mon=')).toBe(4);
    expect(count(markup, 'is-no')).toBe(1);
    expect(markup).toContain('data-drop-target="side:team"');
    expect(markup).toContain('data-drop-target="side:boxes"');
  });

  it('brings, leaves out and sends first, and says why not', () => {
    expect(words(whoGoesFoot(one('geodude'), null, false))).toContain('ENTER Bring');
    expect(words(whoGoesFoot(one('charmander'), 0, false))).toMatch(/ENTER Leave out$/);
    expect(words(whoGoesFoot(one('pidgey'), 1, false))).toMatch(/ENTER Leave out L Go first$/);
    const no = whoGoesFoot(one('mewtwo', 'It stays home.'), null, false);
    expect(words(no)).toContain('It stays home.');
    expect(no).toContain('aria-disabled="true"');
  });
});
