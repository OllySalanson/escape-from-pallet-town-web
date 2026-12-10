import { describe, expect, it } from 'vitest';
import { Pokemon, getSpeciesById } from '../pokemon';
import { Stash } from '../stash';
import { pickerEntries } from './boxPicker';
import { EMPTY_CHEST, leadLine, NOBODY_AT_HOME, placeLine, swapLine, swapQuestion, TEAM_HINTS, teamBody, teamDropDeed, teamHints, teamPill, teamRowHelp, teamRows } from './teamView';

const stashOf = (...members: readonly (readonly [string, number])[]): Stash => {
  const stash = new Stash();
  members.forEach(([species, level], index) => stash.addPokemon(new Pokemon(getSpeciesById(species)!, level), `${species}-${index}`));
  return stash;
};

describe('YOUR TEAM', () => {
  it('lists the team in the order it goes, then everybody else best fits first', () => {
    const stash = stashOf(['rattata', 5], ['pidgey', 9], ['mankey', 7]);
    const rows = teamRows({ entries: pickerEntries(stash), team: ['pidgey-1'] });
    expect(rows.team.map((entry) => entry.id)).toEqual(['pidgey-1']);
    expect(rows.boxes.map((entry) => entry.id)).toEqual(['mankey-2', 'rattata-0']);
  });

  it('names the lead, the partner, who cannot go, and where each is - never a box', () => {
    const stash = stashOf(['rattata', 5], ['pidgey', 9], ['oddish', 7]);
    stash.listPokemon()[1].pokemon.currentHp = 0;
    const html = teamBody({ entries: pickerEntries(stash), team: ['rattata-0', 'oddish-2'], partnerId: 'rattata-0' });
    expect(html).toContain('In the chest');
    expect(html).not.toMatch(/Box [0-9]/);
    expect(html).toContain('team-plate-lead">Lead');
    expect(html).toContain('aria-label="Partner"');
    expect(html).toContain('Fainted');
    expect(html).toContain('data-picker-find');
    expect(html).toContain('data-member="pidgey-1"');
    // Where each is, in its card: going on the next raid, or in the chest.
    expect(html).toMatch(/team-card-place is-going">Going on the next raid/);
    expect(html).toMatch(/team-card-place is-home">In the chest/);
    // What ENTER and L do is on the help line, not on the card: the keys made it wider than its frame.
    expect(html).not.toMatch(/Leave at home|Put in front|Take on the raid/);
    // A fainted Pokémon's icon stands still.
    expect(html).toMatch(/data-member="pidgey-1"[^>]*>.*?px-mon-icon is-still/);
  });

  it('says what one holds on a HOLDING line of its own, over where it is (the cynic\'s row 28)', () => {
    const stash = stashOf(['rattata', 5]);
    stash.listPokemon()[0].pokemon.heldItemId = 'oran-berry';
    const html = teamBody({ entries: pickerEntries(stash), team: ['rattata-0'] });
    expect(html).toMatch(/team-card-held"><span class="team-card-holding">Holding<\/span>.*<span class="team-card-held-name">Oran Berry<\/span><\/span><span class="team-card-place is-going">/);
  });

  it('stands everyone going on the field, the lead first, and counts them in the title', () => {
    const stash = stashOf(['rattata', 5], ['pidgey', 9]);
    const state = { entries: pickerEntries(stash), team: ['rattata-0'] };
    const html = teamBody(state);
    expect(html.match(/class="team-stand[" ]/g)).toHaveLength(1);
    expect(html).toMatch(/class="team-stand" data-member="rattata-0"/);
    expect(teamPill(state)).toContain('1 OF 6');
    // Only the boxes are found in: the team is six at most and always in view.
    expect(html).not.toMatch(/class="team-stand[^"]*"[^>]*data-find/);
  });

  it('offers a swap rather than a seventh, never a greyed TEAM FULL (the captain, 1 Dec 2026)', () => {
    const members = ['rattata', 'pidgey', 'mankey', 'krabby', 'psyduck', 'oddish', 'diglett'] as const;
    const stash = stashOf(...members.map((species) => [species, 5] as const));
    const state = { entries: pickerEntries(stash), team: stash.listPokemon().slice(0, 6).map((stored) => stored.id) };
    const html = teamBody(state);
    expect(teamPill(state)).toContain('6 OF 6');
    // Not greyed: a full team is no reason it cannot go in.
    expect(html).not.toMatch(/data-member="diglett-6"[^>]*aria-disabled="true"/);
    expect(html).toContain('ENTER swaps DIGLETT in.');
    expect(html).toMatch(/team-key is-go is-swap"><span class="team-swap-mark" aria-hidden="true"><\/span>Swap in</);
    expect(html).not.toMatch(/Team full|team is full/i);
  });

  it('marks the one in hand, and lights every one standing as a place it goes in', () => {
    const members = ['rattata', 'pidgey', 'mankey', 'krabby', 'psyduck', 'oddish', 'diglett'] as const;
    const stash = stashOf(...members.map((species) => [species, 5] as const));
    const team = stash.listPokemon().slice(0, 6).map((stored) => stored.id);
    const html = teamBody({ entries: pickerEntries(stash), team, hand: 'diglett-6' });
    expect(html).toMatch(/class="[^"]*team-box-tile is-in-hand[^"]*"[^>]*data-member="diglett-6"/);
    expect(html.match(/class="team-stand is-swap-target"/g)).toHaveLength(6);
    expect(html).toContain('data-help="ENTER swaps DIGLETT in for PIDGEY."');
    expect(swapQuestion('DIGLETT')).toBe('Swap DIGLETT in for which Pokémon?');
  });

  it('lays one swapped out in the chest where the one swapped in lay', () => {
    const stash = stashOf(['rattata', 5], ['pidgey', 9], ['mankey', 7], ['krabby', 3]);
    const entries = pickerEntries(stash);
    // In level order the chest is MANKEY, KRABBY; RATTATA seated first lies first, not by level.
    const rows = teamRows({ entries, team: ['pidgey-1'], chestSeats: new Map([['rattata-0', 0]]) });
    expect(rows.boxes.map((entry) => entry.id)).toEqual(['rattata-0', 'mankey-2', 'krabby-3']);
    // A seat past the end is the end; one going is not in the chest at all.
    const far = teamRows({ entries, team: ['pidgey-1'], chestSeats: new Map([['rattata-0', 9], ['pidgey-1', 0]]) });
    expect(far.boxes.map((entry) => entry.id)).toEqual(['mankey-2', 'krabby-3', 'rattata-0']);
    expect(swapLine('KOFFING', 'ZUBAT', 3)).toBe('KOFFING goes in for ZUBAT.');
    expect(swapLine('KOFFING', 'PIKACHU', 0)).toBe('KOFFING goes in for PIKACHU, and leads.');
  });
});

describe("YOUR TEAM's lead", () => {
  it('says L puts one of the team in front, on every slot but the lead, and on the hint bar', () => {
    const stash = stashOf(['charmander', 10], ['squirtle', 9]);
    const [first, second] = pickerEntries(stash);
    expect(teamRowHelp(first, true, true, 2)).toBe(`${first.pokemon.name.toUpperCase()} leads. ENTER leaves it at home.`);
    expect(teamRowHelp(second, true, false, 2)).toBe(`${second.pokemon.name.toUpperCase()} is going. ENTER leaves it at home, L puts it in front.`);
    expect(TEAM_HINTS).toContain('L lead');
    expect(leadLine('IVYSAUR')).toBe('IVYSAUR leads now: out first in every fight.');
  });

  it('is named on the keys line only where L would put somebody in front, which ends as every keys line does', () => {
    expect(teamHints(true, true)).toBe(TEAM_HINTS);
    expect(teamHints(false, true)).toBe('ARROWS move · ENTER take or leave · FIND a name · ESC back');
    expect(teamHints(false, false)).toBe('ARROWS move · ENTER take or leave · ESC back');
  });
});

describe("YOUR TEAM's chest, with everybody going (the captain, 29 Nov 2026)", () => {
  it('keeps its room as a place to drag one back to, sized for everybody but the one who must go', () => {
    const members = ['rattata', 'pidgey', 'mankey', 'krabby', 'psyduck', 'oddish'] as const;
    const stash = stashOf(...members.map((species) => [species, 5] as const));
    const all = stash.listPokemon().map((stored) => stored.id);
    const html = teamBody({ entries: pickerEntries(stash), team: all });
    expect(html).toMatch(new RegExp(`<p class="team-chest-room" data-drop-target="chest:all">${EMPTY_CHEST}</p>`));
    expect(html).toContain('data-room-for="5"');
    // Nothing in it to find, and the keys line does not name FIND.
    expect(html).not.toContain('data-picker-find');
    expect(teamHints(true, false)).not.toContain('FIND');
    expect(teamHints(true, true)).toContain('FIND a name');
    // One going: the same room is planned for, now holding five.
    const one = teamBody({ entries: pickerEntries(stash), team: all.slice(0, 1) });
    expect(one).toContain('data-room-for="5"');
    expect(one).not.toContain('team-chest-room');
  });

  // The phone tester, 7 Dec 2026: a new game's one Pokémon was told "Tap one to
  // leave it at home." beside "Squirtle is the whole team, so it always goes."
  it('says only that nobody is at home when the one going is the whole team', () => {
    const stash = stashOf(['squirtle', 5]);
    const only = stash.listPokemon().map((stored) => stored.id);
    const html = teamBody({ entries: pickerEntries(stash), team: only });
    expect(html).toMatch(new RegExp(`<p class="team-chest-room" data-drop-target="chest:all">${NOBODY_AT_HOME}</p>`));
    expect(html).not.toContain('leave it at home');
  });

  // The laptop look, 10 Dec 2026: "Charmander is the whole team, so it always
  // goes." stood under a plate that said CHARMANDER.
  it('names a Pokémon in capitals, as its plate and every other screen do', () => {
    const stash = stashOf(['charmander', 5]);
    const [entry] = pickerEntries(stash);
    expect(teamRowHelp(entry, true, true, 1)).toBe('CHARMANDER is the whole team, so it always goes.');
    expect(teamRowHelp(entry, false, false, 1)).toBe('ENTER takes CHARMANDER on the next raid.');
  });
});

describe("YOUR TEAM's places on the stage (the captain, 29 Nov 2026)", () => {
  const team = ['a', 'b', 'c', 'd', 'e', 'f'];
  const stand = (id: string) => ({ kind: 'stand', id });
  const box = (id: string) => ({ kind: 'box', id });

  it('takes one onto every place, not only the lead', () => {
    team.forEach((id, place) => {
      expect(teamDropDeed(team, stand(team[(place + 1) % 6]), stand(id))).toEqual({ place });
    });
    const three = team.slice(0, 3);
    three.forEach((id, place) => expect(teamDropDeed(three, box('z'), stand(id))).toEqual({ place }));
  });

  it('swaps one from the chest in for whoever it is dropped on when the team is full (the captain, 1 Dec 2026)', () => {
    team.forEach((id, place) => expect(teamDropDeed(team, box('z'), stand(id))).toEqual({ swap: id, place }));
  });

  it('is ENTER onto the floor or the chest, and nothing onto its own place or a stranger', () => {
    expect(teamDropDeed(team, box('z'), { kind: 'stage', id: 'team' })).toBe('toggle');
    expect(teamDropDeed(team, stand('c'), { kind: 'chest', id: 'all' })).toBe('toggle');
    expect(teamDropDeed(team, stand('c'), stand('c'))).toBeNull();
    expect(teamDropDeed(team, stand('c'), stand('z'))).toBeNull();
    expect(teamDropDeed(team, stand('c'), { kind: 'stage', id: 'team' })).toBeNull();
    expect(teamDropDeed(team, box('z'), { kind: 'chest', id: 'all' })).toBeNull();
  });

  it('marks every stand as a place to drop on', () => {
    const stash = stashOf(['rattata', 5], ['pidgey', 9], ['mankey', 7]);
    const html = teamBody({ entries: pickerEntries(stash), team: ['rattata-0', 'pidgey-1', 'mankey-2'] });
    for (const id of ['rattata-0', 'pidgey-1', 'mankey-2']) {
      expect(html).toMatch(new RegExp(`data-member="${id}"[^>]*data-drop-target="stand:${id}"`));
    }
  });

  it('says where one now stands', () => {
    expect(placeLine('PIDGEY', 0)).toBe(leadLine('PIDGEY'));
    expect(placeLine('PIDGEY', 2)).toBe('PIDGEY goes third now.');
    expect(placeLine('PIDGEY', 5)).toBe('PIDGEY goes sixth now.');
  });
});
