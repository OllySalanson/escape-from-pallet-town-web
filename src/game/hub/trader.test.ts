import { MOST_TRAIL_MONEY } from '../world/raidStake';
import { describe, expect, it } from 'vitest';
import {
  CURRENCY_ITEM_ID,
  EVOLUTION_STONE_IDS,
  ITEM_DEFINITIONS,
  ItemCategory,
  getItemById,
  isEvolutionStone,
  isFoundOnly,
  isMaterial,
} from '../items';
import { cellsFor, gridCells } from '../items';
import { secureGrid } from '../objectives/contracts';
import { MINIMUM_SUPPLIES, Stash } from '../stash';
import { ICON_NAMES } from '../ui/icons';
import { EXTRACTION_POINTS } from '../world/extractionPoints';
import { WORLD_GATES } from '../world/gates';
import { retireMapsForTests, RETIRED_MAPS } from '../world/mapRoster';
import { SURF } from '../pokemon/moves';
import { WORLD_MAPS, WORLD_MAP_NAMES, type BuiltInMapId } from '../worldMap';
import { WORKSHOP_UPGRADES, workshopMaterialKinds } from './workshop';
import {
  barterDetail,
  barterShortfall,
  barterTaken,
  reofferedWhenNoneHeld,
  berthSecureColumns,
  checkBarter,
  checkBerth,
  checkPurchase,
  clampTraderBarters,
  clampTraderCount,
  meetsStanding,
  nextTraderStanding,
  rationLeft,
  moneyHeld,
  STANDING_PER_BOSS,
  STANDING_PER_CONTRACT,
  POKEDOLLARS_PER_STANDING,
  TRADER_BARTERS,
  TRADER_STANDING_IDS,
  TRADER_BERTH_PRICE,
  TRADER_STANDINGS,
  TRADER_STOCK,
  traderBarterOffers,
  traderStanding,
  traderStandingPoints,
  traderStockOffers,
  traderWantedMaterials,
  type TraderCounter,
  type TraderProgress,
} from './trader';

const NO_PROGRESS: TraderProgress = {
  completedContracts: [],
  standingContractsBanked: 0,
  defeatedBosses: [],
  traderMoneySpent: 0,
  traderBarters: [],
};

function progress(overrides: Partial<TraderProgress> = {}): TraderProgress {
  return { ...NO_PROGRESS, ...overrides };
}

/** Standing high enough for everything, without spending a note to get there. */
const PARTNER = progress({
  completedContracts: ['a', 'b', 'c', 'd'],
  defeatedBosses: ['w', 'x', 'y', 'z'],
  standingContractsBanked: 3,
});

function counter(overrides: Partial<TraderCounter> = {}): TraderCounter {
  return {
    stash: new Stash({ items: { money: 1_000, ...MINIMUM_SUPPLIES } }),
    progress: NO_PROGRESS,
    rationUsed: 0,
    berthPaid: false,
    ...overrides,
  };
}

describe('money, the Pokedollar', () => {
  it('is money, and money is loot: found only, in the pack, never a wallet', () => {
    const money = getItemById(CURRENCY_ITEM_ID);
    expect(money?.effect.type).toBe('currency');
    // The Other pocket, beside the materials, because it is spent at base and
    // does nothing in the field - and so a raid screen never has to know it.
    expect(money?.category).toBe(ItemCategory.Misc);
    // Found only: the same rule as a material, which is what makes it something
    // a wipe can take rather than a number that survives everything.
    expect(isFoundOnly(CURRENCY_ITEM_ID)).toBe(true);
    // Not a material: nothing at Brock's Workshop may ever be priced in money.
    expect(isMaterial(CURRENCY_ITEM_ID)).toBe(false);
    // It has to take room to be loot rather than a score, and it does: a square
    // a bundle in the raid pack (`../items/itemGrid`), so a hoard carried out
    // is squares that could have held loot.
    expect(money?.footprint).toEqual({ width: 1, height: 1 });
    expect(money?.stackSize).toBeGreaterThan(1);
    expect(cellsFor(CURRENCY_ITEM_ID, 1)).toBe(1);
    expect(cellsFor(CURRENCY_ITEM_ID, (money?.stackSize ?? 1) + 1)).toBe(2);
    // Never part of the kit, so the wipe restock can never hand out money.
    expect(MINIMUM_SUPPLIES).not.toHaveProperty(CURRENCY_ITEM_ID);
  });

  it('is only ever one item: nothing else in the catalogue is money', () => {
    expect(ITEM_DEFINITIONS.filter((item) => item.effect.type === 'currency').map((item) => item.id)).toEqual([
      CURRENCY_ITEM_ID,
    ]);
  });

  it('is field loot on every map, so a raid is the only way to earn it', () => {
    for (const map of Object.values(WORLD_MAPS)) {
      const bundles = map.loot.filter((item) => item.itemId === CURRENCY_ITEM_ID);
      expect(bundles.length, `${map.id} holds no money`).toBeGreaterThan(0);
      // Part of the ordinary pool rather than a rare roll of its own: money
      // has to arrive reliably or its prices cannot be set against it.
      expect(bundles.every((bundle) => bundle.chance === undefined)).toBe(true);
      // Unequal amounts, so a find is a find rather than a tick.
      expect(new Set(bundles.map((bundle) => bundle.quantity)).size).toBe(bundles.length);
    }
  });

  it('a raid cannot find more than a couple of purchases at a time', () => {
    // The faucet, measured off the maps themselves rather than asserted. Even
    // the map that holds the most, picked completely clean, is short of two of
    // the cheapest things on his shelf plus the berth - which is what keeps the
    // fourth constraint true as the maps are redrawn.
    const cheapest = Math.min(...TRADER_STOCK.map((item) => item.price));
    for (const map of Object.values(WORLD_MAPS)) {
      const whole = map.loot
        .filter((item) => item.itemId === CURRENCY_ITEM_ID)
        .reduce((total, item) => total + item.quantity, 0);
      expect(whole, `${map.id} pays out too much money`).toBeLessThan(cheapest * 2 + TRADER_BERTH_PRICE);
    }
  });

  it('has an icon of its own, so a note on the ground is not a crate', () => {
    expect(ICON_NAMES).toContain('money');
  });
});

describe('trader standing', () => {
  it('rises with what is brought home, and never with raids attempted', () => {
    expect(traderStandingPoints(NO_PROGRESS)).toBe(0);
    expect(traderStandingPoints(progress({ completedContracts: ['a', 'b'] }))).toBe(
      2 * STANDING_PER_CONTRACT,
    );
    expect(traderStandingPoints(progress({ defeatedBosses: ['x'] }))).toBe(STANDING_PER_BOSS);
    expect(traderStandingPoints(progress({ standingContractsBanked: 3 }))).toBe(
      3 * STANDING_PER_CONTRACT,
    );
  });

  it('counts money turned over rather than money held', () => {
    // Turnover: a hoard buys no standing, and spending is what he remembers.
    expect(traderStandingPoints(progress({ traderMoneySpent: POKEDOLLARS_PER_STANDING * 2 }))).toBe(2);
    expect(traderStandingPoints(progress({ traderMoneySpent: POKEDOLLARS_PER_STANDING - 1 }))).toBe(0);
    // A corrupt or negative record can only ever read as nothing spent.
    expect(traderStandingPoints(progress({ traderMoneySpent: -500 }))).toBe(0);
  });

  it('starts every save as a stranger and is derived, never stored', () => {
    expect(traderStanding(NO_PROGRESS).id).toBe('stranger');
    // A stranger is sold Potions and Poke Balls for money and nothing else:
    // money bought nothing in a newcomer's first hour (AI playtest 3, 22 Nov
    // 2026). Those two are off the ration, and the ration starts at regular.
    expect(traderStanding(NO_PROGRESS).ration).toBe(0);
    expect(TRADER_STOCK.filter((item) => item.standing === 'stranger').map((item) => item.itemId).sort()).toEqual([
      'poke-ball',
      'potion',
    ]);
    expect(TRADER_STOCK.filter((item) => !item.rationed).map((item) => item.itemId).sort()).toEqual(['poke-ball', 'potion']);
  });

  it('opens each tier in turn, and the top one is reachable', () => {
    for (const tier of TRADER_STANDINGS) {
      expect(traderStanding(progress({ traderMoneySpent: tier.points * POKEDOLLARS_PER_STANDING })).id).toBe(
        tier.id,
      );
    }
    // The authored content alone gets a player to TRUSTED and no further: the
    // last tier is bought by carrying on raiding, which is what stops the boat
    // running out of things to want.
    const authored = progress({
      completedContracts: ['a', 'b', 'c', 'd'],
      defeatedBosses: ['w', 'x', 'y', 'z'],
    });
    expect(traderStanding(authored).id).toBe('trusted');
    expect(nextTraderStanding(authored)?.tier.id).toBe('partner');
    expect(traderStanding(PARTNER).id).toBe('partner');
    expect(nextTraderStanding(PARTNER)).toBeUndefined();
  });

  it('reads a tier as meeting every tier below it', () => {
    expect(meetsStanding(PARTNER, 'stranger')).toBe(true);
    expect(meetsStanding(PARTNER, 'trusted')).toBe(true);
    expect(meetsStanding(NO_PROGRESS, 'regular')).toBe(false);
  });
});

describe('the shelf', () => {
  it('sells supplies and nothing else, so gear can never be bought', () => {
    for (const item of TRADER_STOCK) {
      const definition = getItemById(item.itemId);
      expect(definition?.category, `${item.itemId} is not a supply`).not.toBe(ItemCategory.Held);
      expect(definition?.effect.type).not.toBe('currency');
      expect(isMaterial(item.itemId), `${item.itemId} belongs to Brock`).toBe(false);
    }
  });

  it('prices every unit above what a raid finds', () => {
    // A raid nets roughly ₽40-70. The cheapest thing on the shelf is more
    // than that, so nothing is ever a single raid's casual purchase.
    expect(Math.min(...TRADER_STOCK.map((item) => item.price))).toBeGreaterThan(70);
  });

  it('refuses a stranger the back shelf before it looks at the money', () => {
    expect(checkPurchase(counter(), 'antidote')?.refusal).toBe('standing-short');
  });

  it('sells anybody Potions and Poke Balls, as many as the purse covers, off the ration', () => {
    const stash = new Stash();
    stash.addItem('money', 500);
    const stranger = counter({ stash });
    const potion = TRADER_STOCK.find((item) => item.itemId === 'potion')!;
    expect(Math.floor(500 / potion.price)).toBe(4);
    expect(checkPurchase(stranger, 'potion', 4)?.refusal).toBeUndefined();
    expect(checkPurchase(stranger, 'potion', 5)?.refusal).toBe('money-short');
    // A spent ration shuts the back shelf and leaves these open.
    const spent = counter({ progress: PARTNER, rationUsed: traderStanding(PARTNER).ration });
    expect(checkPurchase(spent, 'poke-ball')?.refusal).toBeUndefined();
    expect(checkPurchase(spent, 'great-ball')?.refusal).toBe('ration-spent');
  });

  it('sells several at once, up to the smaller of the ration and the purse', () => {
    const trusted = progress({ completedContracts: ['a', 'b', 'c', 'd'], defeatedBosses: ['x', 'y'] });
    const stash = new Stash();
    stash.addItem('money', 500);
    const rich = counter({ progress: trusted, stash });
    const antidote = TRADER_STOCK.find((item) => item.itemId === 'antidote')!;
    const limit = Math.min(rationLeft(rich), Math.floor(500 / antidote.price));

    expect(limit).toBeGreaterThan(1);
    expect(checkPurchase(rich, 'antidote', limit)?.refusal).toBeUndefined();
    expect(checkPurchase(rich, 'antidote', limit + 1)?.refusal).toBeDefined();
    expect(checkPurchase(rich, 'antidote', 0)).toBeUndefined();
  });

  it('offers a barter as many times as the goods cover, and a once-only one just once', () => {
    const stash = new Stash();
    const stone = TRADER_BARTERS.find((barter) => !barter.once)!;
    const once = TRADER_BARTERS.find((barter) => barter.once)!;
    for (const { itemId, quantity } of [...stone.takes, ...once.takes]) {
      stash.addItem(itemId, quantity * 3);
    }
    const table = counter({ progress: PARTNER, stash });

    expect(checkBarter(table, stone.id, 3)?.refusal).toBeUndefined();
    expect(checkBarter(table, stone.id, 4)?.refusal).toBe('goods-short');
    expect(checkBarter(table, once.id)?.refusal).toBeUndefined();
    expect(checkBarter(table, once.id, 2)?.refusal).toBe('already-taken');
    expect(checkBarter(counter({ progress: NO_PROGRESS, stash }), stone.id)?.refusal).toBe('standing-short');
  });

  it('sells to a regular, and only what the tier has opened', () => {
    const regular = counter({ progress: progress({ completedContracts: ['a', 'b', 'c'] }) });
    expect(traderStanding(regular.progress).id).toBe('regular');
    expect(checkPurchase(regular, 'antidote')?.refusal).toBeUndefined();
    expect(checkPurchase(regular, 'super-potion')?.refusal).toBe('standing-short');
    expect(checkPurchase(regular, 'great-ball')?.refusal).toBe('standing-short');
  });

  it('rations the shelf per raid, however much money is on the table', () => {
    const rich = counter({ progress: PARTNER });
    const ration = traderStanding(PARTNER).ration;
    expect(rationLeft(rich)).toBe(ration);
    const spent = counter({ progress: PARTNER, rationUsed: ration });
    expect(rationLeft(spent)).toBe(0);
    // ₽1000 and the deal is still refused: the ration is the gate
    // that a hoard cannot buy its way past.
    expect(moneyHeld(spent.stash)).toBeGreaterThan(1_000 - 1);
    expect(checkPurchase(spent, 'super-potion')?.refusal).toBe('ration-spent');
  });

  it('refuses what the vault cannot pay for', () => {
    const broke = counter({
      progress: PARTNER,
      stash: new Stash({ items: { money: 10, ...MINIMUM_SUPPLIES } }),
    });
    expect(checkPurchase(broke, 'super-potion')?.refusal).toBe('money-short');
  });

  it('never stocks something it does not sell', () => {
    expect(checkPurchase(counter({ progress: PARTNER }), 'leftovers')).toBeUndefined();
    expect(traderStockOffers(counter({ progress: PARTNER }))).toHaveLength(TRADER_STOCK.length);
  });
});

describe('the barter table', () => {
  it("says the Pickaxe digs out the shipped maps' own rubble, not only a map maker's", () => {
    // Four shipped maps bury an exit under rubble (ROCKFALL, FALLEN CUT,
    // SCREE GAP, QUARRY FALL). A deal that called the Pickaxe a map maker's
    // tool told a player it was no use on any map the game ships.
    const dugMaps = new Set(
      EXTRACTION_POINTS.filter((point) => point.requirement?.kind === 'dug').map((point) => point.mapId),
    );
    const words = ['None', 'One', 'Two', 'Three', 'Four', 'Five'];
    const pickaxe = TRADER_BARTERS.find((barter) => barter.id === 'barter-pickaxe');
    expect(dugMaps.size).toBeGreaterThan(0);
    expect(pickaxe?.detail).toContain(`${words[dugMaps.size]} of the maps out there have an exit fallen in under rubble`);
    expect(pickaxe?.detail).not.toContain('an exit a map maker buried');
    // The pane prints the item's own line above the detail, so the detail adds
    // to it rather than saying it again.
    expect(pickaxe?.detail).not.toContain('buried under rubble');
  });

  /**
   * The fresh critic, 25 Nov 2026: with only the vale offered, Bill sent a
   * player to Route 1 for a Fire Stone and sold a Surf that opened nothing
   * they could raid. A deal says its places against the maps on offer.
   */
  it('names only places a player can raid, and says the same as `detail` with every map in play', () => {
    for (const barter of TRADER_BARTERS) {
      // No map ever drawn has a road that ROCK SMASH opens, so there he says the same with all of them in play.
      if (barter.id === 'barter-hm06') continue;
      expect(barterDetail(barter, () => true), barter.id).toBe(barter.detail);
    }
    retireMapsForTests(RETIRED_MAPS);
    try {
      const said = TRADER_BARTERS.filter((barter) => barter.detailOnOffer).map((barter) => barterDetail(barter)).join(' ');
      for (const retired of ['Route 1', 'Pallet', 'the Floodplain', 'Four of the maps']) {
        expect(said).not.toContain(retired);
      }
      const of = (id: string): string => barterDetail(TRADER_BARTERS.find((barter) => barter.id === id)!);
      expect(of('barter-water-stone')).toContain('GULL STRAND');
      expect(of('barter-leaf-stone')).toContain('ORCHARD TERRACES');
      expect(of('barter-fire-stone')).toContain("I'm the only way to one");
      expect(of('barter-pickaxe')).toContain('None of the maps you can raid');
      // THE OLD SHELLS, in the caves, are dug out with one: it is not good for nothing.
      expect(of('barter-pickaxe')).toContain('digs into cracked sand');
      expect(of('barter-hm03')).toContain('No crossing on any map you can raid asks for it yet');
      expect(of('barter-hm06')).toContain('No road you can raid is shut by a cracked rock yet');
      // He says these himself, over his own shelves.
      expect(said).not.toMatch(/\b(?:he|him|his)\b/i);
      // What it is still worth with no crossing to open: the move itself.
      expect(of('barter-hm03')).toContain(`It is a ${SURF.power}-power Water move`);
    } finally {
      retireMapsForTests([]);
    }
  });

  it('says every shipped map a field-move HM opens a door on', () => {
    // Cut opens a door on four shipped maps (THORN GATE, COPPICE RIDE, OSIER
    // RIDE, TRADE HOUSE TREE). A deal that named only Viridian Forest's told a
    // player the disc was no use on Route 1, Viridian City or the Floodplain.
    const discs = [
      { barterId: 'barter-hm01', move: 'cut' },
      { barterId: 'barter-hm03', move: 'surf' },
    ] as const;
    for (const { barterId, move } of discs) {
      const maps = new Set(WORLD_GATES.filter((gate) => gate.fieldMove === move).map((gate) => gate.mapId));
      const detail = TRADER_BARTERS.find((barter) => barter.id === barterId)?.detail ?? '';
      expect(maps.size).toBeGreaterThan(0);
      for (const mapId of maps) {
        // Named as a player says it: "the Floodplain" for Floodplain Relay.
        const name = WORLD_MAP_NAMES[mapId as BuiltInMapId].replace(' Relay', '');
        expect(detail, `${barterId} names ${name}`).toContain(name);
      }
    }
  });

  it('only calls a deal the last or the dearest when it is', () => {
    // At PARTNER the Moon Stone, the Life Orb and the Bicycle open together.
    // Two of them each said they were "the last thing he brings up", and the
    // Moon Stone called itself "the dearest" for five materials beside the
    // Bicycle's eight - on one table, read one row after the other.
    const asked = (barter: (typeof TRADER_BARTERS)[number]) =>
      barter.takes.reduce((sum, stack) => sum + stack.quantity, 0);
    const top = TRADER_STANDING_IDS[TRADER_STANDING_IDS.length - 1];
    const atTop = TRADER_BARTERS.filter((barter) => barter.standing === top);
    for (const barter of TRADER_BARTERS) {
      if (/the last thing he brings up/i.test(barter.detail)) {
        expect(atTop, `${barter.id} is the last thing he brings up`).toEqual([barter]);
      }
      if (/the dearest\b(?! of)/i.test(barter.detail)) {
        for (const other of TRADER_BARTERS.filter((candidate) => candidate !== barter)) {
          expect(asked(barter), `${barter.id} is dearer than ${other.id}`).toBeGreaterThan(asked(other));
        }
      }
    }
  });

  const GOODS = {
    'radio-valve': 4,
    'cable-coil': 4,
    'parts-crate': 6,
    'lamp-oil': 4,
    'mooring-rope': 4,
    'linen-roll': 4,
    ...MINIMUM_SUPPLIES,
  };

  it('never asks for money, which is what puts these beyond buying', () => {
    for (const barter of TRADER_BARTERS) {
      expect(
        barter.takes.every(({ itemId }) => itemId !== CURRENCY_ITEM_ID),
        `${barter.id} is priced in money`,
      ).toBe(true);
      // Found goods only, so a barter is always paid for out of a raid.
      expect(barter.takes.every(({ itemId }) => isFoundOnly(itemId))).toBe(true);
    }
  });

  it('gives what the shelf never can', () => {
    const forSale = new Set(TRADER_STOCK.map((item) => item.itemId));
    for (const barter of TRADER_BARTERS) {
      expect(forSale.has(barter.gives.itemId as never), `${barter.name} is also for sale`).toBe(false);
      expect(ICON_NAMES).toContain(barter.icon);
    }
    // Gear is the headline, and every piece of it a boss carries is on the
    // table - the second copy, which is what arms a second Pokemon.
    const gear = TRADER_BARTERS.filter(
      (barter) => getItemById(barter.gives.itemId)?.category === ItemCategory.Held,
    );
    expect(gear.length).toBeGreaterThanOrEqual(4);
    expect(gear.every((barter) => barter.once)).toBe(true);
  });

  it('competes with Brock for the same materials', () => {
    // The whole reason the table is a real cost: a parts crate is a locker or
    // it is a Focus Band, and a raid only finds one or two.
    const ladder = new Set(workshopMaterialKinds([]));
    const wanted = traderWantedMaterials(counter());
    expect(wanted.some((itemId) => ladder.has(itemId as never))).toBe(true);
  });

  it('deals a once-only HM again whenever the vault holds no copy of it', () => {
    const struck = progress({ ...PARTNER, traderBarters: ['barter-hm03', 'barter-quick-claw'] });
    const none = counter({ progress: struck, stash: new Stash({ items: GOODS }) });
    const surf = TRADER_BARTERS.find((barter) => barter.id === 'barter-hm03')!;
    expect(reofferedWhenNoneHeld(surf)).toBe(true);
    expect(barterTaken(none, surf)).toBe(false);
    expect(checkBarter(none, 'barter-hm03')?.refusal).toBeUndefined();
    // Still one at a time: it is a replacement, never a second copy.
    expect(checkBarter(none, 'barter-hm03', 2)?.refusal).toBe('already-taken');

    const holding = counter({
      progress: struck,
      stash: new Stash({ items: { ...GOODS, 'hm03-surf': 1 } }),
    });
    expect(barterTaken(holding, surf)).toBe(true);
    expect(checkBarter(holding, 'barter-hm03')?.refusal).toBe('already-taken');

    // Gear is not an HM: a lost Quick Claw is not dealt again.
    const claw = TRADER_BARTERS.find((barter) => barter.id === 'barter-quick-claw')!;
    expect(reofferedWhenNoneHeld(claw)).toBe(false);
    expect(checkBarter(none, 'barter-quick-claw')?.refusal).toBe('already-taken');
    // Every HM on the boat follows the rule, and the Bicycle, and nothing else.
    expect(
      TRADER_BARTERS.filter(reofferedWhenNoneHeld).map((barter) => barter.gives.itemId).sort(),
    ).toEqual(['bicycle', 'hm01-cut', 'hm03-surf', 'hm04-strength', 'hm06-rock-smash']);
  });

  it('deals the Bicycle as his dearest deal, at his top trust, one at a time', () => {
    const bike = TRADER_BARTERS.find((barter) => barter.gives.itemId === 'bicycle')!;
    const price = (barter: (typeof TRADER_BARTERS)[number]) =>
      barter.takes.reduce((total, { quantity }) => total + quantity, 0);
    for (const other of TRADER_BARTERS.filter((barter) => barter !== bike)) {
      expect(price(bike), other.name).toBeGreaterThan(price(other));
    }
    expect(bike.standing).toBe('partner');
    expect(checkBarter(counter({ progress: progress({ ...PARTNER, defeatedBosses: [] }), stash: new Stash({ items: GOODS }) }), bike.id)?.refusal).toBe(
      'standing-short',
    );

    const fresh = counter({ progress: PARTNER, stash: new Stash({ items: GOODS }) });
    expect(checkBarter(fresh, bike.id)?.refusal).toBeUndefined();
    expect(checkBarter(fresh, bike.id, 2)?.refusal).toBe('already-taken');
    const struck = progress({ ...PARTNER, traderBarters: [bike.id] });
    // Held in the vault, he has no other; lost with a pack, he finds another.
    expect(checkBarter(counter({ progress: struck, stash: new Stash({ items: { ...GOODS, bicycle: 1 } }) }), bike.id)?.refusal).toBe(
      'already-taken',
    );
    expect(checkBarter(counter({ progress: struck, stash: new Stash({ items: GOODS }) }), bike.id)?.refusal).toBeUndefined();
  });

  it('refuses a barter the standing has not opened', () => {
    const stranger = counter({ stash: new Stash({ items: GOODS }) });
    expect(checkBarter(stranger, 'barter-life-orb')?.refusal).toBe('standing-short');
  });

  it('refuses one the vault is short for, and names what is missing', () => {
    const empty = counter({ progress: PARTNER, stash: new Stash({ items: MINIMUM_SUPPLIES }) });
    const offer = checkBarter(empty, 'barter-quick-claw');
    expect(offer?.refusal).toBe('goods-short');
    expect(offer?.message).toBe('Still short 2 Parts Crates and 1 Cable Coil.');
    expect(barterShortfall(empty.stash, TRADER_BARTERS[0]).length).toBeGreaterThan(0);
  });

  it('takes a gear barter once per save and never again', () => {
    const stocked = counter({ progress: PARTNER, stash: new Stash({ items: GOODS }) });
    expect(checkBarter(stocked, 'barter-quick-claw')?.refusal).toBeUndefined();
    const again = counter({
      progress: { ...PARTNER, traderBarters: ['barter-quick-claw'] },
      stash: new Stash({ items: GOODS }),
    });
    expect(checkBarter(again, 'barter-quick-claw')?.refusal).toBe('already-taken');
    // The stone is the one deal he will make twice, because evolution is a
    // reward the game wants to keep paying and the materials are the brake.
    const stone = TRADER_BARTERS.find((barter) => barter.id === 'barter-thunder-stone');
    expect(stone?.once).toBe(false);
    expect(
      checkBarter(
        counter({
          progress: { ...PARTNER, traderBarters: ['barter-thunder-stone'] },
          stash: new Stash({ items: GOODS }),
        }),
        'barter-thunder-stone',
      )?.refusal,
    ).toBeUndefined();
    expect(traderBarterOffers(stocked)).toHaveLength(TRADER_BARTERS.length);
  });
});

describe('the berth', () => {
  it('is one column of the secure container, rented rather than built', () => {
    expect(berthSecureColumns(true)).toBe(1);
    expect(berthSecureColumns(false)).toBe(0);
    // The same two squares the cordon ledger and the first locker each add, so
    // renting and building buy exactly the same thing on different terms.
    expect(gridCells(secureGrid([], [], true)) - gridCells(secureGrid([], [], false))).toBe(
      gridCells(secureGrid([], ['secure-locker-1'], false)) - gridCells(secureGrid([], [], false)),
    );
  });

  it('is enough room for a raid\'s whole take of money', () => {
    // A berth that could not hold what a raid finds would be a berth nobody
    // buys: one square of money is ₽250, and no map lays that much.
    const richest = Math.max(
      ...Object.values(WORLD_MAPS).map((map) =>
        map.loot
          .filter((item) => item.itemId === CURRENCY_ITEM_ID)
          .reduce((total, item) => total + item.quantity, 0),
      ),
    );
    expect(cellsFor(CURRENCY_ITEM_ID, richest)).toBeLessThanOrEqual(
      gridCells(secureGrid([], [], true)) - gridCells(secureGrid([], [], false)),
    );
  });

  it('costs more than any one raid can find, measured off the maps', () => {
    // The drain that keeps the fourth constraint true: even the richest map,
    // picked completely clean in a single raid, does not pay for one berth.
    const richest = Math.max(
      ...Object.values(WORLD_MAPS).map((map) =>
        map.loot
          .filter((item) => item.itemId === CURRENCY_ITEM_ID)
          .reduce((total, item) => total + item.quantity, 0),
      ),
    );
    expect(TRADER_BERTH_PRICE).toBeGreaterThan(richest);
    // A raid's stake and the money on the way to it (`world/raidStake.ts`) are
    // what reaches a new save, and alone they do not pay for one either. Far money
    // on top is a raid that stayed for it: the richest pool is the Ember Isle
    // hoard, a boat on the tide away.
    expect(TRADER_BERTH_PRICE).toBeGreaterThan(MOST_TRAIL_MONEY);
  });

  it('is refused to a stranger, to the broke and to anyone who has one', () => {
    expect(checkBerth(counter()).refusal).toBe('standing-short');
    expect(checkBerth(counter({ progress: PARTNER })).refusal).toBeUndefined();
    expect(checkBerth(counter({ progress: PARTNER, berthPaid: true })).refusal).toBe('already-paid');
    expect(
      checkBerth(
        counter({ progress: PARTNER, stash: new Stash({ items: { money: 10, ...MINIMUM_SUPPLIES } }) }),
      ).refusal,
    ).toBe('money-short');
  });

  it('is never cheaper than a Brock locker over a few raids', () => {
    // Renting must not make the built locker pointless. The first locker asks
    // four parts crates, which is several raids of scavenging - and the berth
    // is ₽250 *every* raid, so the ladder is still the answer for a player who
    // intends to keep raiding.
    const locker = WORKSHOP_UPGRADES.find((upgrade) => upgrade.id === 'secure-locker-1');
    expect(locker?.secureItemStack).toBe(true);
    expect(locker?.cost.supplies.reduce((total, { quantity }) => total + quantity, 0)).toBeGreaterThanOrEqual(4);
  });
});

describe('what a save may hold', () => {
  it('reads anything that is not a whole count as nothing', () => {
    expect(clampTraderCount(undefined)).toBe(0);
    expect(clampTraderCount(-4)).toBe(0);
    expect(clampTraderCount(2.5)).toBe(0);
    expect(clampTraderCount('400')).toBe(0);
    expect(clampTraderCount(400)).toBe(400);
  });

  it('keeps only barters still on the table, once each', () => {
    expect(clampTraderBarters(undefined)).toEqual([]);
    expect(clampTraderBarters(['nope', 7, 'barter-quick-claw', 'barter-quick-claw'])).toEqual([
      'barter-quick-claw',
    ]);
  });
});

/**
 * The stones are the only deals on the boat he will make twice, and the only
 * ones that are also a thing you can go and find.
 */
describe('the stones on the counter', () => {
  const stoneBarters = TRADER_BARTERS.filter((barter) =>
    isEvolutionStone(barter.gives.itemId),
  );

  it('deals in every stone there is, and repeats every one of them', () => {
    expect(stoneBarters.map((barter) => barter.gives.itemId).sort()).toEqual(
      [...EVOLUTION_STONE_IDS].sort(),
    );
    // Gear is `once` because a second Focus Band arms a second Pokemon and a
    // third arms nobody. A stone is spent, so the deal has to repeat or the
    // reward stops after five.
    expect(stoneBarters.every((barter) => !barter.once)).toBe(true);
    // And nothing else on the table repeats but the tools carried in the pack
    // and lost with it - the Pickaxe, the rods and the Lockpick, which a lock
    // spends besides: a deal struck once would be a way home a single wipe took
    // away for good - and the Repel, which a spray spends. No key is on the
    // table at all.
    expect(
      TRADER_BARTERS.filter((barter) => !barter.once)
        .map((barter) => barter.id)
        .sort(),
    ).toEqual(
      [...stoneBarters.map((barter) => barter.id), 'barter-pickaxe', 'barter-old-rod', 'barter-good-rod', 'barter-lockpick', 'barter-repel'].sort(),
    );
  });

  it('prices one at more than a raid carries home, so finding one is cheaper', () => {
    for (const barter of stoneBarters) {
      const materials = barter.takes.reduce((total, { quantity }) => total + quantity, 0);
      // Five materials is two or three raids of carrying heavy things out past
      // the clock. The walk to the stone itself is one raid, which is what
      // keeps the counter the fallback rather than the route.
      expect(`${barter.id}: ${materials}`).toBe(`${barter.id}: 5`);
      expect(barter.takes.every(({ itemId }) => isMaterial(itemId))).toBe(true);
    }
  });
});

describe('what a deal says of itself', () => {
  it('never repeats the item’s own line in the detail of the deal for it', () => {
    const sentences = (text: string): readonly string[] =>
      text
        .split(/(?<=\.)\s+/)
        .map((sentence) => sentence.trim().toLowerCase())
        .filter(Boolean);
    for (const barter of TRADER_BARTERS) {
      for (const sentence of sentences(getItemById(barter.gives.itemId)?.description ?? '')) {
        expect(sentences(barter.detail)).not.toContain(sentence);
      }
    }
  });
});
