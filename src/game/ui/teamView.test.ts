import { describe, expect, it } from 'vitest';
import { teamRoom } from '../base/teamRoomArt';
import { getSpeciesById, Pokemon } from '../pokemon';
import { inHandPicture, palePicture, teamFoot, teamLook, teamPresses, teamScreen, type TeamFootOptions, type TeamOne } from './teamView';

const room = teamRoom({ width: 1200, height: 720, ratio: 1, world: 3, touch: false, others: 4 });
const one = (species: string, level = 5, more: Partial<TeamOne> = {}): TeamOne => ({ id: `${species}-1`, pokemon: new Pokemon(getSpeciesById(species)!, level), ...more });
const hurt = (species: string, hp: number): TeamOne => {
  const them = one(species);
  them.pokemon.currentHp = hp;
  return them;
};
const drawn = (more: Partial<Parameters<typeof teamScreen>[0]> = {}): string =>
  teamScreen({ room, touch: false, bench: [one('squirtle')], lawn: room.places.map(() => null), turnsPage: false, bag: true, rescue: true, ...more });
const words = (them: TeamOne, options: Partial<TeamFootOptions> = {}): readonly string[] =>
  teamPresses(them, { seat: null, coming: 3, touch: false, ...options }).map(({ word, off }) => `${word}${off ? ' (off)' : ''}`);

describe('TEAM (Olly, 22 Dec 2026)', () => {
  it('sits whoever is coming on the bench, in the order they go, with the rest of it empty', () => {
    const html = drawn({ bench: [one('squirtle'), one('pidgey')] });
    expect(html.match(/class="team-one is-coming"/g)).toHaveLength(2);
    expect(html.indexOf('squirtle-1')).toBeLessThan(html.indexOf('pidgey-1'));
    expect(html.match(/class="team-seat"/g)).toHaveLength(4);
  });

  it('says nothing on the picture but what a picture says: no names, no levels, and a health bar only on somebody hurt', () => {
    const html = drawn({ lawn: [one('rattata', 9), hurt('oddish', 0), hurt('mankey', 1)] });
    expect(html.replace(/<[^>]+>/g, ' ')).not.toMatch(/Lv|RATTATA/);
    expect(html.match(/class="px-hp /g)).toHaveLength(2);
    expect(html).toMatch(/team-one is-home is-fainted/);
  });

  it('draws what somebody holds by their feet, the house over who is safe, and the flower of the garden', () => {
    const holding = one('squirtle', 5, { safe: true, garden: true });
    holding.pokemon.heldItemId = 'oran-berry';
    const html = drawn({ bench: [holding] });
    expect(html).toContain('team-holds');
    expect(html).toContain('kit-house');
    expect(html).toContain('team-flower');
  });

  it('puts the arrow on the last place when there are more at home than it shows', () => {
    expect(drawn({ turnsPage: true })).toContain('data-lawn-page');
    expect(drawn()).not.toContain('data-lawn-page');
  });

  it('hangs BAG and RESCUE from the rail only where they can be gone to', () => {
    expect(drawn()).toMatch(/is-left" data-rescue-open.*is-right" data-bag-open/s);
    expect(drawn({ bag: false, rescue: false })).not.toMatch(/data-bag-open|data-rescue-open/);
  });

  it('is carried by a mouse, but not somebody out on a raid, nor anybody while something is held up', () => {
    expect(drawn()).toContain('data-drag-source="one:squirtle-1"');
    expect(drawn({ bench: [one('squirtle', 5, { away: true })] })).not.toContain('data-drag-source');
    expect(drawn({ hand: { kind: 'gift', itemId: 'leftovers' } })).not.toContain('data-drag-source');
  });
});

describe("TEAM's foot", () => {
  it('has the one press for where they are, and a quiet one or two', () => {
    expect(words(one('pidgey'))).toEqual(['Come along', 'Look']);
    expect(words(one('pidgey'), { seat: 1 })).toEqual(['Stay home', 'Go first', 'Look']);
    expect(words(one('pidgey'), { seat: 0 })).toEqual(['Stay home', 'Look']);
    expect(words(one('pidgey'), { gardens: true })).toEqual(['Come along', 'Garden', 'Look']);
  });

  // A new player's first press on TEAM sent their own partner home: it was the big green one (22 Dec 2026).
  it('is green only for somebody who would come along, and the wood of the room for sending them home', () => {
    expect(teamPresses(one('pidgey'), { seat: 1, coming: 2, touch: true })[0].undoes).toBe(true);
    expect(teamPresses(one('pidgey'), { seat: null, coming: 2, touch: true }).some(({ undoes }) => undoes)).toBe(false);
    expect(teamPresses(one('pidgey'), { seat: 0, coming: 1, touch: true }).some(({ undoes }) => undoes)).toBe(false);
  });

  it('greys the press that would do nothing, and says so on it', () => {
    expect(words(one('pidgey'), { seat: 0, coming: 1 })).toEqual(['Coming (off)', 'Look']);
    expect(words(hurt('pidgey', 0))).toEqual(['Fainted (off)', 'Look']);
    expect(words(one('pidgey', 5, { away: true }))).toEqual(['On a raid (off)', 'Look']);
  });

  it('asks only who it is for while something is held up, with a way back under a finger', () => {
    const gift = { kind: 'gift', itemId: 'leftovers' } as const;
    expect(words(one('pidgey'), { hand: gift })).toEqual(['Give']);
    expect(words(one('pidgey'), { hand: gift, touch: true })).toEqual(['Give', 'Back']);
    const holding = one('pidgey');
    holding.pokemon.heldItemId = 'leftovers';
    expect(words(holding, { hand: gift })).toEqual(['Has one (off)']);
    expect(words(one('pidgey'), { seat: 5, hand: { kind: 'one', id: 'rattata-1' } })).toEqual(['Swap']);
  });

  it('names them with their level, or says what there is to say of them', () => {
    const plain = teamFoot(one('pidgey', 12), { seat: null, coming: 1, touch: false });
    expect(plain).toMatch(/PIDGEY|Pidgey/);
    expect(plain).toContain('Lv 12');
    expect(plain).toContain('px-type-normal');
    expect(teamFoot(one('pidgey'), { seat: 0, coming: 1, touch: true, said: 'Somebody has to go.' })).toContain('role="status">Somebody has to go.');
    // A finger is told no keys.
    expect(teamFoot(one('pidgey'), { seat: 0, coming: 1, touch: true })).not.toContain('kit-cap');
  });

  it('has the flower on the press that chooses the garden', () => {
    expect(teamFoot(one('pidgey'), { seat: null, coming: 1, touch: true, gardens: true })).toContain('team-flower');
  });

  it('stands them pale at their own height', () => {
    expect(palePicture(one('pidgey'))).toMatch(/team-pale" style="--sink:-?\d+"/);
  });

  it('holds up the thing itself, or a little one of whoever would go in', () => {
    expect(inHandPicture({ kind: 'gift', itemId: 'leftovers' }, () => undefined)).toContain('item-icon');
    expect(inHandPicture({ kind: 'one', id: 'pidgey-1' }, () => one('pidgey'))).toContain('px-mon-icon');
    expect(inHandPicture(undefined, () => undefined)).toBe('');
  });
});

describe('somebody up close', () => {
  it('has their figures, their moves and what they hold, with a press to take it back', () => {
    const holding = one('pidgey', 12);
    holding.pokemon.heldItemId = 'leftovers';
    const html = teamLook(holding, { touch: false });
    for (const word of ['HP', 'ATTACK', 'SPEED', 'LEFTOVERS', 'Take back']) {
      expect(html).toContain(word);
    }
    expect(teamLook(one('pidgey'), { touch: false })).not.toContain('Take back');
  });

  it('cannot take anything off somebody out on a raid', () => {
    const away = one('pidgey', 12, { away: true });
    away.pokemon.heldItemId = 'leftovers';
    expect(teamLook(away, { touch: false })).not.toContain('Take back');
  });

  it('offers another first partner only where there is one Pokémon to change', () => {
    expect(teamLook(one('squirtle'), { touch: false, swappable: true })).toContain('data-look-deed="swap"');
    expect(teamLook(one('squirtle'), { touch: false })).not.toContain('data-look-deed="swap"');
  });
});
