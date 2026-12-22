import { describe, expect, it } from 'vitest';
import { Pokemon, getSpeciesById } from '../pokemon';
import { Stash } from '../stash';
import { pickerEntries } from './boxPicker';
import { escapeAttribute } from './pixelUi';
import { getItemById } from '../items';
import { CHEST_ASK_KEYS, CHEST_COLUMNS, CHEST_GIFT_KEYS, CHEST_GIVING_KEYS, CHEST_POKEMON_KEYS, chestAsk, chestGifts, chestKept, chestPokemonBody, chestPokemonKeys, fitChestCard, giftAnswer, chestTabs, giftShows, whereItIs, type ChestPokemonState } from './chestPokemonView';
import { helpLineKeys, touchHelpLine } from '../input/touchWords';

const stashOf = (...members: readonly (readonly [string, number])[]): Stash => {
  const stash = new Stash();
  members.forEach(([species, level], index) => stash.addPokemon(new Pokemon(getSpeciesById(species)!, level), `${species}-${index}`));
  return stash;
};

const stateOf = (stash: Stash, rest: Partial<ChestPokemonState> = {}): ChestPokemonState => ({
  entries: pickerEntries(stash),
  team: [],
  garden: [],
  away: new Set(),
  ...rest,
});

/** The ids of the grid's tiles, in the order drawn. */
const gridIds = (html: string): readonly string[] => {
  const grid = html.slice(html.indexOf('chest-mon-grid'), html.indexOf('chest-team'));
  return [...grid.matchAll(/class="chest-mon[^"]*" data-mon="([^"]+)"/g)].map((match) => match[1]);
};

describe("THE CHEST's POKéMON tab", () => {
  it('stands every Pokémon in one grid in the order kept, and names no box', () => {
    const stash = new Stash({
      pokemon: [
        { id: 'rattata-0', pokemon: new Pokemon(getSpeciesById('rattata')!, 5) },
        { id: 'pidgey-1', pokemon: new Pokemon(getSpeciesById('pidgey')!, 9) },
        { id: 'mankey-2', pokemon: new Pokemon(getSpeciesById('mankey')!, 7) },
      ],
      // A save from before THE CHEST: its boxes are read once, for the order.
      boxes: [
        { name: 'Box 1', pokemonIds: ['pidgey-1', 'mankey-2'] },
        { name: 'Box 2', pokemonIds: ['rattata-0'] },
      ],
    });
    const html = chestPokemonBody(stateOf(stash));
    expect(gridIds(html)).toEqual(['pidgey-1', 'mankey-2', 'rattata-0']);
    expect(html).not.toMatch(/Box [0-9]/);
    expect(chestKept(3)).toContain('3 kept');
  });

  it('draws each one as its own picture, with its level, its health and its marks', () => {
    const stash = stashOf(['pikachu', 14], ['pidgey', 9], ['oddish', 7]);
    stash.listPokemon()[0].pokemon.heldItemId = 'oran-berry';
    const html = chestPokemonBody(stateOf(stash, { team: ['pikachu-0'], garden: ['oddish-2'], partnerId: 'pikachu-0' }));
    expect(html).toMatch(/data-mon="pikachu-0"[^>]*>.*?pokemon\/front\/25\.png/);
    expect(html).toMatch(/data-mon="pikachu-0"[^>]*>.*?Lv 14/);
    expect(html).toMatch(/class="chest-mon is-team" data-mon="pikachu-0"[^>]*>.*?aria-label="Partner".*?oran-berry/);
    expect(html).toMatch(/class="chest-mon is-garden" data-mon="oddish-2"[^>]*>.*?chest-mark is-garden/);
  });

  it('fills the grid out with empty places in twelves: whole rows at four across, and at the three of a small window', () => {
    const few = chestPokemonBody(stateOf(stashOf(['rattata', 5])));
    expect(few.match(/chest-mon-gap/g)).toHaveLength(CHEST_COLUMNS * 3 - 1);
    const members = Array.from({ length: 18 }, (_one, index) => ['rattata', index + 2] as const);
    const many = chestPokemonBody(stateOf(stashOf(...members)));
    expect((many.match(/chest-mon-gap/g) ?? []).length).toBe(6);
    const full = chestPokemonBody(stateOf(stashOf(...members.slice(0, 12))));
    expect(full.match(/chest-mon-gap/g)).toBeNull();
  });

  it('draws only the places that fit its pane, so a short chest never scrolls, and past them goes on in twelves', () => {
    // A phone's pane holds two rows of three.
    const two = chestPokemonBody(stateOf(stashOf(['rattata', 5], ['pidgey', 3])), 6);
    expect(two.match(/chest-mon-gap/g)).toHaveLength(4);
    const seven = chestPokemonBody(stateOf(stashOf(...Array.from({ length: 7 }, (_one, index) => ['rattata', index + 2] as const))), 6);
    expect(seven.match(/chest-mon-gap/g)).toHaveLength(5);
    // A tall window's pane, four rows of four, is filled out to its foot.
    const tall = chestPokemonBody(stateOf(stashOf(['rattata', 5])), 16);
    expect(tall.match(/chest-mon-gap/g)).toHaveLength(15);
  });

  it('stands the next raid and the garden as six places each, a gap where nobody is', () => {
    const stash = stashOf(['pikachu', 14], ['pidgey', 9], ['oddish', 7]);
    const html = chestPokemonBody(stateOf(stash, { team: ['pidgey-1', 'pikachu-0'], garden: ['oddish-2'] }));
    const team = html.slice(html.indexOf('data-drop="team"'), html.indexOf('chest-cards'));
    expect([...team.matchAll(/data-place="team" data-mon="([^"]+)"/g)].map((match) => match[1])).toEqual(['pidgey-1', 'pikachu-0']);
    expect(team.match(/chest-slot is-free/g)).toHaveLength(4);
    expect(team).toMatch(/chest-slot is-lead" data-place="team" data-mon="pidgey-1"/);
    expect(html).toContain('Team 2 of 6');
    expect(html).toContain('1 of 6');
  });

  it("shows one card at a time, with the keys that act on that Pokémon and where it is", () => {
    const stash = stashOf(['pikachu', 14], ['pidgey', 9]);
    const state = stateOf(stash, { team: ['pikachu-0', 'pidgey-1'] });
    const html = chestPokemonBody(state);
    expect(html.match(/data-shown-by="[^"]+" hidden/g)).toHaveLength(2);
    expect(html).toMatch(/data-shown-by="pidgey-1".*?data-key="lead"/);
    // The lead is not offered the lead again.
    expect(html.slice(html.indexOf('data-shown-by="pikachu-0"'), html.indexOf('data-shown-by="pidgey-1"'))).not.toContain('data-key="lead"');
    expect(whereItIs(state, 'pikachu-0')).toBe('Leads the next raid');
    expect(whereItIs(state, 'pidgey-1')).toBe('Next raid');
  });

  it("offers the partner swap BILL'S PC used to, on the only Pokémon's card and nobody else's", () => {
    const stash = stashOf(['charmander', 5]);
    const html = chestPokemonBody(stateOf(stash, { swappable: 'charmander-0' }));
    expect(html).toMatch(/data-shown-by="charmander-0".*data-key="swap"[^>]*>.*Change partner/);
    expect(chestPokemonBody(stateOf(stash))).not.toContain('data-key="swap"');
  });

  it('greys out and offers nothing for a Pokémon out on a raid in another window', () => {
    const stash = stashOf(['pikachu', 14], ['pidgey', 9]);
    const state = stateOf(stash, { away: new Set(['pidgey-1']) });
    const html = chestPokemonBody(state);
    expect(html).toMatch(/class="chest-mon is-away" data-mon="pidgey-1"/);
    expect(html.slice(html.indexOf('data-shown-by="pidgey-1"'))).not.toContain('data-key=');
    expect(whereItIs(state, 'pidgey-1')).toBe('Out on a raid');
  });

  it('carries its two tabs in the title, the one you are on lit, each with its key', () => {
    expect(chestTabs('pokemon')).toMatch(/class="chest-tab" data-chest-tab="things"[^>]*>.*?>B<\/span>Things/);
    expect(chestTabs('pokemon')).toMatch(/class="chest-tab is-here" data-chest-tab="pokemon"[^>]*aria-current="page"/);
    expect(chestTabs('things')).toMatch(/class="chest-tab is-here" data-chest-tab="things"/);
    expect(CHEST_POKEMON_KEYS).toContain('G garden');
    expect(CHEST_POKEMON_KEYS).toContain('B things');
  });
});

describe('giving a thing to a Pokémon from THE CHEST', () => {
  const item = (id: string) => getItemById(id)!;
  const mon = (species: string, level = 10) => new Pokemon(getSpeciesById(species)!, level);

  it('offers things to hold, then stones, then discs - only those, and only what is spare', () => {
    const items = ['potion', 'tm40-aerial-ace', 'thunder-stone', 'oran-berry', 'poke-ball', 'leftovers'].map(item);
    const spare: Record<string, number> = { potion: 3, 'tm40-aerial-ace': 1, 'thunder-stone': 1, 'oran-berry': 2, 'poke-ball': 5, leftovers: 0 };
    expect(chestGifts(items, (id) => spare[id] ?? 0).map((gift) => [gift.item.id, gift.kind, gift.count])).toEqual([
      ['oran-berry', 'hold', 2],
      ['thunder-stone', 'stone', 1],
      ['tm40-aerial-ace', 'disc', 1],
    ]);
  });

  it('asks FireRed\'s question when it can go, and says why when it cannot', () => {
    expect(giftAnswer(item('oran-berry'), mon('pikachu'), false)).toEqual({ ok: true, question: 'Give the ORAN BERRY to PIKACHU?' });
    const holding = mon('pikachu');
    holding.heldItemId = 'oran-berry';
    expect(giftAnswer(item('oran-berry'), holding, false)).toEqual({ ok: false, why: 'PIKACHU is holding an ORAN BERRY already.' });
    expect(giftAnswer(item('thunder-stone'), mon('eevee'), false)).toEqual({ ok: true, question: 'Use the THUNDER STONE on EEVEE?' });
    expect(giftAnswer(item('thunder-stone'), mon('charmander'), false)).toEqual({ ok: false, why: "It won't have any effect." });
    // FireRed's own learners: Pidgey reads Aerial Ace, Pikachu cannot.
    expect(giftAnswer(item('tm40-aerial-ace'), mon('pidgey'), false)).toEqual({ ok: true, question: 'Teach AERIAL ACE to PIDGEY?' });
    expect(giftAnswer(item('tm40-aerial-ace'), mon('pikachu'), false)).toEqual({ ok: false, why: "PIKACHU can't learn AERIAL ACE." });
    expect(giftAnswer(item('oran-berry'), mon('pikachu'), true).ok).toBe(false);
  });

  it('draws the question as the thing, an arrow, the Pokémon, and YES and NO', () => {
    const html = chestAsk(item('oran-berry'), mon('pikachu'), 'Give the ORAN BERRY to PIKACHU?');
    expect(html).toMatch(/data-ask .*oran-berry.*chest-ask-arrow.*front\/25\.png.*Give the ORAN BERRY to PIKACHU\?.*data-ask-yes>Yes.*data-ask-no>No/);
  });

  it('stands TO GIVE beside the card, and the card offers what it holds back', () => {
    const stash = stashOf(['pikachu', 14]);
    stash.listPokemon()[0].pokemon.heldItemId = 'oran-berry';
    const html = chestPokemonBody(stateOf(stash, { gifts: chestGifts([item('sitrus-berry')], () => 1) }));
    expect(html).toMatch(/chest-give.*data-gift="sitrus-berry"/);
    expect(html).toMatch(/data-held="pikachu-0" data-drop="held"/);
    expect(html).toMatch(/data-key="take"[^>]*>.*Take Oran Berry/);
  });

  // The non-gamer pass, 6 Dec 2026: JOY's LEFTOVERS in hand, the screen asked
  // "LEFTOVERS: to which POKÉMON?" while the card said ENTER NEXT RAID and the
  // keys line ENTER team, and a tap on the card's key packed the Pokémon.
  it('says ENTER gives the thing in hand, on the card and on the keys line', () => {
    const stash = stashOf(['charmander', 5]);
    const at = (state: ChestPokemonState): string => {
      const html = chestPokemonBody(state);
      const card = html.slice(html.indexOf('data-shown-by="charmander-0"'));
      return card.slice(0, card.indexOf('</section>'));
    };
    const giving = stateOf(stash, { team: ['charmander-0'], giving: item('leftovers') });
    expect(at(giving)).toMatch(/data-key="give"[^>]*><span class="things-cap">ENTER<\/span>Give Leftovers<\/button>/);
    expect(at(giving)).not.toContain('data-key="team"');
    expect(chestPokemonKeys(giving)).toBe(CHEST_GIVING_KEYS);
    expect(CHEST_GIVING_KEYS).toContain('ENTER give it');
    expect(CHEST_GIVING_KEYS).not.toContain('team');
    // Nothing in hand, the card and the line are the tab's own.
    const plain = stateOf(stash, { team: ['charmander-0'] });
    expect(at(plain)).toMatch(/data-key="team"[^>]*>.*Next raid/);
    expect(chestPokemonKeys(plain, 'charmander-0')).toBe('ARROWS move · ENTER team · G garden · B things · ESC back');
  });

  // The phone hunt, 7 Dec 2026: a new game's partner, leading and holding
  // nothing, had LEAD and TAKE BACK on the touch pad's tray that did nothing,
  // because the pad offers the letter keys the keys line names.
  it('names G, L and T on the keys line only where they would do something to the Pokémon under the cursor, as its card does', () => {
    const stash = stashOf(['charmander', 5], ['pidgey', 4], ['rattata', 3]);
    stash.listPokemon().find((stored) => stored.id === 'pidgey-1')!.pokemon.heldItemId = 'oran-berry';
    const state = stateOf(stash, { team: ['charmander-0', 'pidgey-1'] });
    const keysOn = (id?: string) => chestPokemonKeys(state, id);
    // The lead, holding nothing: G alone.
    expect(keysOn('charmander-0')).toBe('ARROWS move · ENTER team · G garden · B things · ESC back');
    // Going but not in front, and holding a berry: L and T as well.
    expect(keysOn('pidgey-1')).toBe(CHEST_POKEMON_KEYS);
    // In the chest: no L, for its card has no LEAD.
    expect(keysOn('rattata-2')).toBe('ARROWS move · ENTER team · G garden · B things · ESC back');
    // On no Pokémon, and on one out on a raid in another window: none of the three.
    expect(keysOn(undefined)).toBe('ARROWS move · ENTER team · B things · ESC back');
    // On a thing to give, ENTER takes it in hand to give: it said ENTER team.
    expect(chestPokemonKeys(state, undefined, true)).toBe(CHEST_GIFT_KEYS);
    expect(CHEST_GIFT_KEYS).toContain('ENTER give');
    expect(CHEST_GIFT_KEYS).not.toContain('team');
    // In hand already, the line is the giving one wherever the cursor is.
    expect(chestPokemonKeys({ ...state, giving: getItemById('leftovers')! }, undefined, true)).toBe(CHEST_GIVING_KEYS);
    expect(chestPokemonKeys(stateOf(stash, { team: ['charmander-0'], away: new Set(['pidgey-1']) }), 'pidgey-1')).toBe('ARROWS move · ENTER team · B things · ESC back');
  });

  // The phone hunt, 9 Dec 2026: under "GIVE THE QUICK CLAW TO PIDGEY?" the line
  // said OK team and THINGS, the page's under the question, with nothing that
  // answered them while it was up.
  it("names the question's own keys while it is asked, whatever is under it", () => {
    const stash = stashOf(['charmander', 5], ['pidgey', 4]);
    const state = stateOf(stash, { team: ['charmander-0'] });
    for (const line of [
      chestPokemonKeys(state, 'pidgey-1', false, true),
      chestPokemonKeys(state, undefined, true, true),
      chestPokemonKeys({ ...state, giving: getItemById('quick-claw')! }, 'pidgey-1', false, true),
    ]) {
      expect(line).toBe(CHEST_ASK_KEYS);
    }
    expect(CHEST_ASK_KEYS).not.toMatch(/team|things|give/i);
    // On the pad: the D-PAD and OK, and YES and NO on the tray.
    expect(touchHelpLine(CHEST_ASK_KEYS)).toBe('D-PAD choose · OK answer · [YES] · [NO]');
    expect(helpLineKeys(CHEST_ASK_KEYS).map((key) => [key.code, key.label])).toEqual([
      ['KeyY', 'YES'],
      ['KeyN', 'NO'],
    ]);
  });

  // The captain, 29 Nov 2026: hovering TO GIVE did not say what the berries were for.
  it.each([
    ['oran-berry', 'To hold'],
    ['leftovers', 'To hold'],
    ['thunder-stone', 'Stone'],
    ['tm40-aerial-ace', 'Disc'],
  ])('answers for %s in the card\'s place: its name, its kind and what it does', (id, kind) => {
    const thing = item(id);
    const html = chestPokemonBody(stateOf(stashOf(['pikachu', 14]), { gifts: chestGifts([thing], () => 2) }));
    const shows = giftShows(id);
    expect(html).toContain(`data-gift="${id}" data-shows="${shows}"`);
    const card = html.slice(html.indexOf(`data-shown-by="${shows}"`));
    const whole = card.slice(0, card.indexOf('</section>'));
    expect(whole).toContain('hidden>');
    expect(whole).toContain(escapeAttribute(thing.displayName));
    expect(whole).toContain('×2');
    expect(whole).toContain(`<small>${kind}</small>`);
    expect(whole).toContain(escapeAttribute(thing.description));
    // Never a Pokémon's stash id.
    expect(shows).not.toBe(id);
  });
});

/** Enough card for `fitChestCard`: its box, its content's height, and its attributes. */
class FakeCard {
  public readonly attributes = new Set<string>();
  public hidden: boolean;
  public clientHeight: number;
  private readonly heights: { readonly crowded: number; readonly roomy: number };
  public constructor(hidden: boolean, clientHeight: number, heights: { readonly crowded: number; readonly roomy: number }) {
    this.hidden = hidden;
    this.clientHeight = clientHeight;
    this.heights = heights;
  }
  /** The content's height, which is less with the buttons gone. */
  public get scrollHeight(): number {
    return this.attributes.has('data-crowded') ? this.heights.crowded : this.heights.roomy;
  }
  public removeAttribute(name: string): void {
    this.attributes.delete(name);
  }
  public toggleAttribute(name: string, on: boolean): void {
    if (on) {
      this.attributes.add(name);
    } else {
      this.attributes.delete(name);
    }
  }
}

describe("THE CHEST's Pokémon card in a window too small for it", () => {
  const fit = (card: FakeCard) => fitChestCard(card as unknown as HTMLElement);

  it('gives up its buttons when four long moves leave no room for them', () => {
    // 800x600 at 2x, Pikachu's four moves on three rows: 138 game pixels in 129.
    const card = new FakeCard(false, 258, { roomy: 276, crowded: 248 });
    fit(card);
    expect(card.attributes.has('data-crowded')).toBe(true);
  });

  it('keeps them when they fit, and takes them back when the room comes back', () => {
    const card = new FakeCard(false, 258, { roomy: 276, crowded: 248 });
    fit(card);
    // A bigger window: measured again with the buttons in, they fit.
    card.clientHeight = 300;
    fit(card);
    expect(card.attributes.has('data-crowded')).toBe(false);
    // A rounding's half pixel is no overflow.
    const flush = new FakeCard(false, 246, { roomy: 246.4, crowded: 220 });
    fit(flush);
    expect(flush.attributes.has('data-crowded')).toBe(false);
  });

  it('leaves a card that is not on show as it is, since it measures nothing', () => {
    const card = new FakeCard(true, 0, { roomy: 0, crowded: 0 });
    card.attributes.add('data-crowded');
    fit(card);
    expect(card.attributes.has('data-crowded')).toBe(true);
  });
});

describe("a card with three-digit figures (the phone hunt, 6 Dec 2026)", () => {
  // At 375x667 two figures a row ran a level-100 MEWTWO's ATTACK into its 225;
  // the stylesheet gives a body marked so a row a figure in a card that narrow.
  const bodyOf = (html: string, id: string): string =>
    new RegExp(`data-shown-by="${id}" hidden>[\\s\\S]*?<div class="(chest-card-body[^"]*)"`).exec(html)?.[1] ?? '';

  it('marks the body of a Pokémon with a figure of 100 or more, and only that one', () => {
    const html = chestPokemonBody(stateOf(stashOf(['mewtwo', 100], ['eevee', 5])));
    expect(bodyOf(html, 'mewtwo-0')).toBe('chest-card-body has-long-figures');
    expect(bodyOf(html, 'eevee-1')).toBe('chest-card-body');
  });
});
