import { describe, expect, it } from 'vitest';
import { getItemById, type ItemDefinition } from '../items';
import { machineForItem } from '../items/teaching';
import { BULBASAUR, CHARMANDER, PIKACHU, Pokemon, SQUIRTLE } from '../pokemon';
import {
  canChoosePupil,
  learnersLine,
  pupilOutcome,
  pupilVerdict,
  teachBody,
  teachMomentBody,
  teachMomentScreen,
} from './teachScreen';

const disc = (id: string): ItemDefinition => getItemById(id)!;
const AERIAL_ACE = disc('tm40-aerial-ace');
const ROCK_SMASH = disc('hm06-rock-smash');
const machineOf = (item: ItemDefinition) => machineForItem(item)!;

/** Four Pokemon who answer Aerial Ace four different ways. */
function party(): Pokemon[] {
  const knows = new Pokemon(CHARMANDER, 5);
  knows.learnMove(machineOf(AERIAL_ACE).move);
  return [
    new Pokemon(CHARMANDER, 5), // a free slot
    new Pokemon(CHARMANDER, 20), // four moves already
    new Pokemon(SQUIRTLE, 5), // canon says no
    knows,
  ];
}

const view = (chosen: number | null, item = AERIAL_ACE, members = party()) => ({
  item,
  machine: machineOf(item),
  party: members,
  carried: 1,
  chosen,
});

describe('who can read a disc', () => {
  it('says what the disc would do to each Pokemon, in words', () => {
    const machine = machineOf(AERIAL_ACE);
    const [free, full, refused, knows] = party();
    expect(pupilVerdict(machine, free)).toBe('learns');
    expect(pupilVerdict(machine, full)).toBe('replaces');
    expect(pupilVerdict(machine, refused)).toBe('cannot');
    expect(pupilVerdict(machine, knows)).toBe('knows');
    expect(pupilOutcome(machine, free)).toBe('Has a free slot: learns AERIAL ACE and forgets nothing.');
    expect(pupilOutcome(machine, full)).toBe('Knows four moves: you pick which one AERIAL ACE replaces.');
    expect(pupilOutcome(machine, refused)).toBe('Not compatible with TM40: no SQUIRTLE can read it, at any level.');
    expect(pupilOutcome(machine, knows)).toBe('AERIAL ACE is already one of its moves: the disc would do nothing.');
  });

  it('only lets a Pokemon that would learn it be chosen', () => {
    expect(canChoosePupil('learns')).toBe(true);
    expect(canChoosePupil('replaces')).toBe(true);
    expect(canChoosePupil('knows')).toBe(false);
    expect(canChoosePupil('cannot')).toBe(false);
  });
});

describe('the teaching screen', () => {
  it('names the disc, the move and what becomes of the disc before anything is chosen', () => {
    const markup = teachBody(view(null));
    expect(markup).toContain('TM40 Aerial Ace');
    expect(markup).toContain('px-type-flying');
    expect(markup).toContain('A TM is used up once a Pokémon learns it.');
    expect(teachBody(view(null, ROCK_SMASH, [new Pokemon(BULBASAUR, 5)]))).toContain('An HM is never used up');
  });

  it('shows every party member as a card with the moves it knows and its free slots', () => {
    const markup = teachBody(view(null));
    expect(markup.match(/data-pupil="/g)).toHaveLength(4);
    // The Charmander at level 5 knows two moves: two named, two free.
    for (const move of new Pokemon(CHARMANDER, 5).moves) {
      expect(markup).toContain(move.base.name);
    }
    expect(markup).toContain('Free slot');
    expect(markup).toContain('pokemon/front/4.png');
  });

  it('lets a refused card be pointed at but not chosen', () => {
    const markup = teachBody(view(null));
    expect(markup).toMatch(/is-cannot"[^>]*data-pupil="2" aria-disabled="true"/);
    expect(markup).toMatch(/is-knows"[^>]*data-pupil="3" aria-disabled="true"/);
    expect(markup).not.toMatch(/data-pupil="0" aria-disabled/);
    expect(markup).toContain('2 of 4 can');
  });

  it('says a refusal once on the card and gives the reason, not the tag again (playtest 6)', () => {
    const markup = teachBody(view(null));
    const card = (index: number): string =>
      markup.match(new RegExp(`<button[^>]*data-pupil="${index}"[\\s\\S]*?</button>`))?.[0] ?? '';
    // What a player reads on the card, the help line left out.
    const shown = (index: number): string => card(index).replace(/data-help="[^"]*"/, '').replace(/<[^>]+>/g, ' ');
    expect(shown(2).match(/cannot learn/gi)).toHaveLength(1);
    expect(shown(2)).toContain('Not compatible with TM40');
    expect(shown(3).match(/knows/gi)).toHaveLength(1);
    expect(shown(3)).toContain('the disc would do nothing');
  });

  it('teaches nothing until a Pokemon is chosen', () => {
    const markup = teachBody(view(null));
    expect(markup).not.toContain('is-selected');
    expect(markup).toMatch(/data-teach aria-disabled="true"/);
    // FireRed's question, which choosing a card fills in; the cards already ask
    // who learns it and count who can, and the help line says nothing happens yet.
    expect(markup).toContain('Teach AERIAL ACE to a Pokémon?');
    expect(markup).not.toContain('Who should learn');
    expect(markup).not.toContain('can learn it. Choose one above');
  });

  it('marks the chosen card and asks, naming who and what', () => {
    const free = teachBody(view(0));
    expect(free).toMatch(/is-selected" data-pupil="0"/);
    expect(free).toContain('Teach AERIAL ACE to CHARMANDER?');
    expect(free).toContain('learns AERIAL ACE in a free slot and forgets nothing');
    expect(free).not.toMatch(/data-teach aria-disabled/);
    expect(free).toContain('data-teach-cancel');

    const full = teachBody(view(1));
    expect(full).toContain('Pick a move to forget');
    expect(full).toContain('Nothing is forgotten until you confirm');
  });

  it("names the bar's own button on the chosen card's help line", () => {
    const helpOf = (markup: string, index: number): string =>
      markup.match(new RegExp(`data-pupil="${index}"[^>]*data-help="([^"]*)"`))?.[1] ?? '';
    expect(helpOf(teachBody(view(0)), 0)).toContain('Press TEACH AERIAL ACE below');
    // A full moveset's button picks a move first; there is no TEACH to press.
    const full = helpOf(teachBody(view(1)), 1);
    expect(full).toContain('Press PICK A MOVE TO FORGET below');
    expect(full).not.toContain('Press TEACH');
  });

  it("never promises an unchosen full moveset a TEACH button it will not get", () => {
    const helpOf = (markup: string, index: number): string =>
      markup.match(new RegExp(`data-pupil="${index}"[^>]*data-help="([^"]*)"`))?.[1] ?? '';
    expect(helpOf(teachBody(view(null)), 0)).toContain('Nothing happens until you press TEACH AERIAL ACE.');
    const full = helpOf(teachBody(view(null)), 1);
    expect(full).toContain('Nothing is forgotten until you pick the move it replaces.');
    expect(full).not.toContain('press TEACH');
  });

  it('says so when nobody can learn it', () => {
    const markup = teachBody(view(null, AERIAL_ACE, [new Pokemon(SQUIRTLE, 5), new Pokemon(PIKACHU, 5)]));
    expect(markup).toContain('Nobody in the party can learn AERIAL ACE');
  });

  it('draws no typed arrows or ticks, which the face does not have', () => {
    expect(teachBody(view(1))).not.toMatch(/[→←↑↓▶✓✔]/);
  });
});

describe('what the teach screen says a disc is (playtest 6, B2)', () => {
  it('does not call Ice Beam the only Ice move, or Bullet Seed the Bulbasaur line alone', () => {
    const iceBeam = teachBody(view(null, disc('tm13-ice-beam')));
    expect(iceBeam).toContain('Teaches ICE BEAM');
    expect(iceBeam).not.toMatch(/only Ice move/i);
    const bulletSeed = teachBody(view(null, disc('tm09-bullet-seed')));
    expect(bulletSeed).toContain('Teaches BULLET SEED');
    expect(bulletSeed).not.toMatch(/only the Bulbasaur line/i);
  });
});

describe('the disc row and the moment a disc is read', () => {
  it('says on the row how many of yours could learn it, counting nobody who knows it or cannot', () => {
    expect(learnersLine(machineOf(AERIAL_ACE), party())).toBe('2 of yours can learn it');
    expect(learnersLine(machineOf(AERIAL_ACE), [new Pokemon(SQUIRTLE, 5)])).toBe('None of yours can learn it');
  });

  it('names who learned what, and whether the disc is gone', () => {
    const pokemon = new Pokemon(CHARMANDER, 5);
    const body = teachMomentBody({ item: AERIAL_ACE, machine: machineOf(AERIAL_ACE), pokemon });
    expect(body).toContain('CHARMANDER learned AERIAL ACE!');
    expect(body).toContain('The TM is used up.');
    // The swing at the post is the picture; the words do not tell it again.
    expect(body).not.toMatch(/practice swing|for good/);
    expect(body).toContain('data-moment-done');
    const hm = teachMomentBody({ item: ROCK_SMASH, machine: machineOf(ROCK_SMASH), pokemon });
    expect(hm).toContain("The HM isn't used up.");
  });

  it('is the whole screen, with who read it and the disc there to be drawn, and the same words', () => {
    const pokemon = new Pokemon(CHARMANDER, 5);
    const screen = teachMomentScreen({ item: AERIAL_ACE, machine: machineOf(AERIAL_ACE), pokemon }, { title: 'Teach a move', back: 'Back to the pack.', hints: 'Any key' });
    expect(screen).toContain('data-moment-picture');
    expect(screen).toMatch(/data-shape="pupil" src="[^"]*front\/4\.png"/);
    expect(screen).toContain('data-shape="disc"');
    expect(screen).toContain('CHARMANDER learned AERIAL ACE!');
    expect(screen).toContain('The TM is used up.');
    expect(screen).toContain('data-moment-done');
  });
});
