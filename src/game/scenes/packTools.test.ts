import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: { Scene: class {} } }));

const played: string[] = [];
vi.mock('../audio/AudioManager', () => ({
  audioManager: new Proxy(
    {},
    { get: (_target, key) => (key === 'play' ? (name: string) => played.push(name) : vi.fn(() => Promise.resolve())) },
  ),
}));

import { Bag, getItemById } from '../items';
import { getSpeciesById, Pokemon } from '../pokemon';
import { BagScene } from './BagScene';

interface PackHarness {
  pressItem(itemId: string): void;
  usingItemId?: string;
  status?: string;
}

/** The raid pack open on one Pokemon, holding `itemId`, with nothing chosen yet. */
function packHolding(itemId: string): PackHarness {
  const bag = new Bag();
  bag.add(itemId);
  const scene = Object.create(BagScene.prototype) as BagScene;
  Object.assign(scene as object, {
    bag,
    party: { pokemon: [new Pokemon(getSpeciesById('rattata')!, 10)] },
    usingItemId: undefined,
    onItemUsed: () => undefined,
    render: () => undefined,
    // The pack stamps when it asks who an item is for (`askedAt`), so a second
    // press of the same key cannot answer the question it just opened.
    time: { now: 0 },
  });
  return scene as unknown as PackHarness;
}

describe('a tool in the raid pack', () => {
  it.each([
    ['old-rod', 'Face open water'],
    ['good-rod', 'Face open water'],
    ['pickaxe', 'Face the rubble'],
    ['ranger-pack', 'chosen at base'],
  ])('%s says where it is used rather than opening a list of Pokemon to use it on', (itemId, where) => {
    played.length = 0;
    const scene = packHolding(itemId);
    scene.pressItem(itemId);
    expect(scene.usingItemId).toBeUndefined();
    expect(scene.status).toContain(where);
    expect(played).toEqual(['denied']);
  });

  it.each([
    ['lockpick', 'locked crate'],
    ['card-key', 'locked gate'],
    ['oaks-parcel', 'Carry it home'],
    ['pika-cushion', 'THE BOLTHOLE'],
  ])('%s says where it is used, and its help never offers to use it on a Pokemon', (itemId, where) => {
    played.length = 0;
    const scene = packHolding(itemId) as PackHarness & { itemRow(item: unknown): string };
    scene.pressItem(itemId);
    expect(scene.usingItemId).toBeUndefined();
    expect(scene.status).toContain(where);
    expect(played).toEqual(['denied']);
    const row = scene.itemRow(getItemById(itemId));
    expect(row).toContain(where);
    expect(row).not.toContain('on a Pokémon');
  });

  it('says gear is given on YOUR TEAM, the screen P opens, in its help as when it is pressed', () => {
    const scene = packHolding('leftovers') as PackHarness & { itemRow(item: unknown): string };
    expect(scene.itemRow(getItemById('leftovers'))).toContain('on YOUR TEAM');
    expect(scene.itemRow(getItemById('leftovers'))).not.toContain('Use Leftovers on a Pokémon');
    scene.pressItem('leftovers');
    expect(scene.usingItemId).toBeUndefined();
    expect(scene.status).toContain('on YOUR TEAM');
  });

  it('says in its help whether a disc is used up, as the flute and the repel say theirs', () => {
    const tm = packHolding('tm40-aerial-ace') as PackHarness & { itemRow(item: unknown): string };
    // The help sits in an attribute, where an apostrophe is written as an entity.
    expect(tm.itemRow(getItemById('tm40-aerial-ace'))).toMatch(/Read TM40 Aerial Ace to a Pokémon\. It(&#39;|')s used up once it(&#39;|')s learned\./);
    const hm = packHolding('hm01-cut') as PackHarness & { itemRow(item: unknown): string };
    expect(hm.itemRow(getItemById('hm01-cut'))).toMatch(/Read HM01 Cut to a Pokémon\. It(&#39;|')s never used up\./);
    for (const row of [tm.itemRow(getItemById('tm40-aerial-ace')), hm.itemRow(getItemById('hm01-cut'))]) {
      expect(row).not.toContain('learned for good');
    }
  });

  it('still opens the list of Pokemon for a Potion', () => {
    const scene = packHolding('potion');
    scene.pressItem('potion');
    expect(scene.usingItemId).toBe('potion');
  });
});
