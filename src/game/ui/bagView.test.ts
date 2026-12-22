import { describe, expect, it } from 'vitest';
import { bagRoom } from '../base/bagRoomArt';
import { getItemById, ITEMS, packContents } from '../items';
import { bagFoot, bagScreen, chestLayout, chestPlaces, whatItDoes, type BagScreen } from './bagView';
import { staysHome } from './thingsView';

const pack = { width: 6, height: 3 };
const room = bagRoom({ width: 1200, height: 720, ratio: 1, world: 3, touch: false, pack, kinds: 6 });
const screen = (overrides: Partial<BagScreen> = {}): string =>
  bagScreen({
    title: 'Bag',
    room,
    touch: false,
    chest: chestPlaces({ potion: 3, 'old-rod': 1 }, { 'poke-ball': 2 }),
    turnsPage: false,
    pack: { name: 'Raid Pack', layout: packContents({ 'poke-ball': 2, potion: 2 }, pack), safe: {} },
    team: true,
    rescue: false,
    ...overrides,
  });
/** What is written, less what only a screen reader is told. */
const words = (markup: string): string => markup.replace(/<span class="visually-hidden">[^<]*<\/span>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const foot = (itemId: string, place: 'chest' | 'bag', options: Partial<Parameters<typeof bagFoot>[2]> = {}): string =>
  bagFoot(itemId, place, { count: 1, fits: true, touch: false, ...options });

describe('a place in the chest', () => {
  it('is kept for a thing while all of it is in the bag, so nothing else moves', () => {
    const before = chestPlaces({ antidote: 1, potion: 3, 'old-rod': 1 }, {});
    const after = chestPlaces({ antidote: 1, 'old-rod': 1 }, { potion: 3 });
    expect(after.map(({ itemId }) => itemId)).toEqual(before.map(({ itemId }) => itemId));
    expect(after.find(({ itemId }) => itemId === 'potion')?.count).toBe(0);
    const seats = (places: typeof before) => chestLayout(places, 12, 2).cargo.map(({ cargoId, x, y }) => ({ cargoId, x, y }));
    expect(seats(after)).toEqual(seats(before));
  });

  it('is one square for every kind, however big the thing is, and deeper where there are more', () => {
    const places = chestPlaces(Object.fromEntries(Object.keys(ITEMS).map((itemId) => [itemId, 1])), {});
    const chest = chestLayout(places, 12, 2);
    expect(chest.cargo).toHaveLength(places.length);
    expect(chest.cargoOverflow).toEqual([]);
    expect(chest.cargo.every(({ width, height }) => width === 1 && height === 1)).toBe(true);
  });
});

describe('what is on the screen', () => {
  // Olly has not liked a menu with a lot in it: every word on this one is here.
  it('says its name, where the other two are, and how many of a thing there are, and nothing else', () => {
    expect(words(screen())).toBe('P Team Bag 3');
    expect(words(screen({ touch: true, rescue: true }))).toBe('Team Rescue Bag 3');
    expect(screen({ rescue: true })).toMatch(/is-left" data-team-open.*is-right" data-rescue-open/s);
  });

  it('puts the house on as many of a kind as RESCUE brings home, and dims a place whose things are all packed', () => {
    const markup = screen({ pack: { name: 'Raid Pack', layout: packContents({ potion: 3 }, pack), safe: { potion: 2 } } });
    expect(markup.match(/is-safe/g)).toHaveLength(2);
    expect(markup).toMatch(/is-gone[^>]*data-grid-piece="cargo:poke-ball"|data-grid-piece="cargo:poke-ball"[^>]*is-gone/);
  });

  it('has the arrow on to the rest only where there is a rest', () => {
    expect(screen()).not.toContain('data-chest-page');
    expect(screen({ turnsPage: true })).toContain('data-chest-page');
  });
});

describe('the foot', () => {
  it('names the thing, says one thing of it, and has one press for where it is', () => {
    expect(words(foot('potion', 'chest'))).toMatch(/ENTER Put in bag$/);
    expect(words(foot('potion', 'bag'))).toMatch(/ENTER Put back$/);
    expect(words(foot('old-rod', 'bag'))).toMatch(/ENTER Put back R Turn$/);
    expect(words(foot('raid-pack', 'chest'))).toMatch(/ENTER Wear$/);
    expect(words(foot('raid-pack', 'chest', { count: 0 }))).toMatch(/ Wearing$/);
    expect(words(foot('tm28-dig', 'chest'))).toMatch(/ENTER Put in bag U Teach$/);
    expect(words(foot('leftovers', 'chest', { canGive: false }))).not.toContain('Give');
  });

  it('is green for what goes in, and the wood of the room for what comes out', () => {
    expect(foot('potion', 'bag')).toContain('is-undoing');
    expect(foot('potion', 'chest')).not.toContain('is-undoing');
  });

  // LOCKER FULL was dark red on black, and ENTER on what stays home said nothing (the menus audit, 22 Dec 2026).
  it('says on the press itself why it would do nothing', () => {
    expect(foot('potion', 'chest', { fits: false })).toMatch(/aria-disabled="true"[^>]*>.*Bag full/);
    expect(foot('potion', 'chest', { count: 0 })).toMatch(/aria-disabled="true"[^>]*>.*In bag/);
  });

  it('has no press for what never leaves home: the house, and where it is used', () => {
    const markup = foot('mooring-rope', 'chest');
    expect(staysHome('mooring-rope')).toBe(true);
    expect(markup).toContain('aria-label="Stays home"');
    expect(markup).not.toContain('data-hand=');
    expect(words(markup)).toContain(whatItDoes(getItemById('mooring-rope')!));
  });

  it('names no key to a finger, and is empty over nothing', () => {
    expect(foot('potion', 'chest', { touch: true })).not.toContain('kit-cap');
    expect(bagFoot(undefined, 'chest', { touch: false })).toBe('');
  });

  it('says one sentence of anything, never a paragraph', () => {
    for (const item of Object.values(ITEMS).filter(({ id }) => !staysHome(id))) {
      expect(whatItDoes(item).match(/[.!?](\s|$)/g)?.length ?? 1, item.id).toBe(1);
    }
  });
});
