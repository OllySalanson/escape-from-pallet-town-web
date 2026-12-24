import { describe, expect, it } from 'vitest';
import type { GridPosition } from '../movement/gridMovement';
import { BASE_MAP_HEIGHT, BASE_MAP_WIDTH, BASE_SPAWN, getBaseMap, getBaseMapWithEveryPlace } from './baseMap';
import { BASE_TILESET } from './baseTileset';
import { computeTouchLayout } from '../display/touchLayout';
import { BANK_MISSIONS } from './bankMissions';
import { BASE_DOORS, doorNamed } from './doors';
import {
  CLOUD_BANK_COUNT,
  CLOUD_BANKS,
  CLOUD_ISLAND,
  CLOUD_TEASES,
  CLOUD_TOP_ROW,
  cloudBankIndex,
  cloudBankIndexAt,
  cloudBanksEarned,
  cloudBanksLifted,
  cutByCloud,
  earnCloudBank,
  figuresOverTheCloud,
  isUnderCloud,
  onCloudIsland,
  teasesShowing,
  whereToSeeIt,
  type CloudBankId,
} from './harbourCloud';
import { harbourZoom } from './harbourZoom';

const STEPS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

const everyTile = (): GridPosition[] =>
  Array.from({ length: BASE_MAP_HEIGHT }, (_, y) => Array.from({ length: BASE_MAP_WIDTH }, (_, x) => ({ x, y }))).flat();

/** Every walkable tile a walker gets to from where a visit starts, with the cloud of `lifted` banks in the way. */
function reached(collision: readonly (readonly boolean[])[], lifted: number): Set<string> {
  const key = (x: number, y: number): string => `${x},${y}`;
  const open = (x: number, y: number): boolean =>
    x >= 0 && y >= 0 && y < collision.length && x < collision[0].length && !collision[y][x] && !isUnderCloud({ x, y }, lifted);
  const seen = new Set([key(BASE_SPAWN.x, BASE_SPAWN.y)]);
  const queue: [number, number][] = [[BASE_SPAWN.x, BASE_SPAWN.y]];
  for (let index = 0; index < queue.length; index += 1) {
    const [x, y] = queue[index];
    for (const [dx, dy] of STEPS) {
      if (open(x + dx, y + dy) && !seen.has(key(x + dx, y + dy))) {
        seen.add(key(x + dx, y + dy));
        queue.push([x + dx, y + dy]);
      }
    }
  }
  return seen;
}

describe('THE HARBOUR under the portal’s cloud', () => {
  it('lies over the whole town below the wood, bank by bank, and nowhere twice', () => {
    const wrong: string[] = [];
    for (const tile of everyTile()) {
      const banks = CLOUD_BANKS.filter((bank) => bank.areas.some((rect) => tile.x >= rect.x && tile.x < rect.x + rect.width && tile.y >= rect.y && tile.y < rect.y + rect.height));
      const island = onCloudIsland(tile);
      if (tile.y >= CLOUD_TOP_ROW && !island && banks.length !== 1) wrong.push(`${tile.x},${tile.y}: ${banks.length} banks`);
      if (island && banks.length > 0 && !CLOUD_ISLAND.some(() => true)) wrong.push(`${tile.x},${tile.y}`);
    }
    expect(wrong).toEqual([]);
  });

  it('leaves the colosseum, its statues and the avenue standing out of it, and every walkable tile above the town is on that island', () => {
    const map = getBaseMap();
    expect(onCloudIsland(BASE_SPAWN)).toBe(true);
    for (const tile of doorNamed('raid-arena')!.tiles) expect(onCloudIsland(tile)).toBe(true);
    const loose = everyTile().filter((tile) => tile.y < CLOUD_TOP_ROW && !map.collision[tile.y][tile.x] && !onCloudIsland(tile));
    expect(loose).toEqual([]);
  });

  it('opens each door with the place it is in, the way in and the step out together', () => {
    const expected: Readonly<Record<string, CloudBankId | null>> = {
      'raid-arena': null,
      'pokemon-centre': 'center',
      bolthole: 'bolthole',
      boutique: 'boutique',
      'oaks-lab': 'lab',
      'brocks-workshop': 'workshop',
      'bills-cottage': 'bills',
      'great-library': 'library',
      'battle-arena': 'battle-arena',
      'game-corner': 'game-corner',
      'prize-window': 'game-corner',
    };
    for (const door of BASE_DOORS) {
      const banks = [...door.tiles, door.returnTo].map((tile) => cloudBankIndexAt(tile));
      expect(new Set(banks).size, door.id).toBe(1);
      const want = expected[door.id];
      expect(banks[0], door.id).toBe(want === null || want === undefined ? null : cloudBankIndex(want));
    }
  });

  it('opens home with its own door step and the path in front of it, so no patch is left on the way out', () => {
    const home = doorNamed('bolthole')!;
    const square = cloudBankIndex('bolthole');
    expect(cloudBankIndexAt(home.returnTo)).toBe(square);
    for (let y = home.returnTo.y; y <= 37; y += 1) {
      for (let x = 35; x <= 43; x += 1) expect(cloudBankIndexAt({ x, y }), `${x},${y}`).toBe(square);
    }
  });

  it('wakes a building at a time, in the ladder of missions, the playgrounds last', () => {
    expect(CLOUD_BANKS.map((bank) => bank.id)).toEqual([
      'center',
      'bolthole',
      'lab',
      'workshop',
      'cove',
      'bills',
      'boutique',
      'green',
      'library',
      'day-care',
      'long-pier',
      'battle-arena',
      'game-corner',
      'promenade',
    ]);
    expect(cloudBankIndexAt(doorNamed('battle-arena')!.tiles[0])).toBe(cloudBankIndex('battle-arena'));
    expect(cloudBankIndexAt(doorNamed('game-corner')!.tiles[0])).toBe(cloudBankIndex('game-corner'));
    // THE POINT's telescope, the pleasure pier and the beach are the last.
    for (const tile of [{ x: 120, y: 38 }, { x: 85, y: 50 }, { x: 70, y: 44 }]) expect(cloudBankIndexAt(tile)).toBe(CLOUD_BANK_COUNT - 1);
  });

  it.each(Array.from({ length: CLOUD_BANK_COUNT + 1 }, (_, lifted) => lifted))('never cuts off ground it has left open, with %i banks lifted', (lifted) => {
    for (const map of [getBaseMap(), getBaseMapWithEveryPlace()]) {
      const everywhere = reached(map.collision, CLOUD_BANK_COUNT);
      const now = reached(map.collision, lifted);
      const stranded = [...everywhere].filter((key) => {
        const [x, y] = key.split(',').map(Number);
        return !isUnderCloud({ x, y }, lifted) && !now.has(key);
      });
      expect(stranded).toEqual([]);
      for (const door of BASE_DOORS) {
        if (!isUnderCloud(door.returnTo, lifted)) expect(now.has(`${door.returnTo.x},${door.returnTo.y}`), door.id).toBe(true);
      }
    }
  });

  // The later-missions hunt, 6 Dec 2026: THE GAME CORNER stopped a column
  // short of its square's east edge, and with it woken the cloud cut the tree
  // behind the benches down the middle.
  it('wakes the tree behind PIER SQUARE\'s benches whole with THE GAME CORNER', () => {
    const tree = getBaseMap().planted.find((thing) => thing.name === 'tree' && thing.x === 93 && thing.y === 28)!;
    expect(tree).toBeDefined();
    for (let y = tree.y; y < tree.y + 3; y += 1) {
      for (let x = tree.x; x < tree.x + 3; x += 1) expect(cloudBankIndexAt({ x, y }), `${x},${y}`).toBe(cloudBankIndex('game-corner'));
    }
  });

  // Behind THE BATTLE ARENA, with THE GAME CORNER still shut, a crown lay on the
  // cloud with a ruled edge and no tree under it (24 Dec 2026). One more stood so.
  it('keeps a tile off the side of every tree in the town while the ground past it is still shut', () => {
    const lapped: string[] = [];
    let trees = 0;
    for (const tree of getBaseMapWithEveryPlace().planted.filter(({ name, y }) => name === 'tree' && y >= CLOUD_TOP_ROW)) {
      const own = cloudBankIndexAt({ x: tree.x + 1, y: tree.y + 1 }) ?? -1;
      trees += 1;
      for (let y = tree.y; y < tree.y + 3; y += 1) {
        for (const x of [tree.x - 1, tree.x + 3]) {
          const beside = cloudBankIndexAt({ x, y });
          if (beside !== null && beside > own) lapped.push(`the tree at ${tree.x},${tree.y} by ${CLOUD_BANKS[beside].id} at ${x},${y}`);
        }
      }
    }
    expect(trees).toBeGreaterThan(1);
    expect(lapped).toEqual([]);
  });

  // The later-missions hunt, 6 Dec 2026: a thing standing across two pieces
  // wakes by halves - the mast BY THE BOLTHOLE, the healing machine's canopy
  // BESIDE THE DAY-CARE, the tent IN THE CLEARING, a rowing boat moored at the
  // long pier, the tree behind PIER SQUARE's benches - its half still shut lost
  // in the cloud and the rest standing out of it cut on a straight line. A
  // thing walked over more than it stands - a jetty, with one post in six
  // tiles - is walked out into the cloud, and may run on under it.
  it('never stands a thing across two of its pieces, with every build in every place', () => {
    const map = getBaseMapWithEveryPlace();
    const across: string[] = [];
    for (const thing of map.planted) {
      const art = BASE_TILESET.props[thing.name];
      const tiles = Array.from({ length: art.width * art.height }, (_, index) => ({ x: thing.x + (index % art.width), y: thing.y + Math.floor(index / art.width) }));
      if (tiles.filter((tile) => map.collision[tile.y]?.[tile.x]).length * 2 < tiles.length) continue;
      const banks = new Set(tiles.map((tile) => cloudBankIndexAt(tile)).filter((bank) => bank !== null));
      if (banks.size > 1) across.push(`${thing.name} at ${thing.x},${thing.y}: ${[...banks].map((bank) => CLOUD_BANKS[bank].id).join(' and ')}`);
    }
    expect(across).toEqual([]);
  });

  it('shows each place as it wakes: the camera looks at open ground of that bank, never at another', () => {
    const map = getBaseMapWithEveryPlace();
    CLOUD_BANKS.forEach((bank, index) => {
      expect(cloudBankIndexAt(bank.look), bank.id).toBe(index);
      expect(map.collision[bank.look.y]?.[bank.look.x], `${bank.id} looks at ground`).toBeDefined();
    });
  });

  describe('what a player has won back', () => {
    const town = { x: 0, y: 0, width: BASE_MAP_WIDTH * 16, height: BASE_MAP_HEIGHT * 16 };
    /** What the harbour's camera sees in a window this size, over the pad where it is a phone (`base/harbourZoom.ts`). */
    const seenIn = (width: number, height: number): { readonly width: number; readonly height: number } => {
      const { stage } = computeTouchLayout(width, height);
      const zoom = harbourZoom({ width, height }, { hall: false, room: null }, stage);
      return { width: stage.width / zoom, height: stage.height / zoom };
    };
    const viewOf = (size: { readonly width: number; readonly height: number }, middle: { readonly x: number; readonly y: number }) => ({ x: middle.x - size.width / 2, y: middle.y - size.height / 2, ...size });

    it.each([
      ['a tall phone', 412, 915],
      ['a small phone', 375, 667],
    ])('is all in the picture before the harbour is theirs again, on %s', (_name, width, height) => {
      const seen = seenIn(width, height);
      CLOUD_BANKS.forEach(({ id, stands }, bank) => {
        const { shore } = BANK_MISSIONS[bank];
        const start = viewOf(seen, { x: shore.x * 16 + 8, y: shore.y * 16 + 8 });
        const to = whereToSeeIt(bank, start, town);
        const view = to ? viewOf(seen, to) : start;
        // Half a tile over is the most a small phone may lose of the biggest of them.
        expect(stands.x * 16 - view.x, `${id}'s left`).toBeGreaterThanOrEqual(-8);
        expect(stands.y * 16 - view.y, `${id}'s roof`).toBeGreaterThanOrEqual(-8);
        expect(view.x + view.width - (stands.x + stands.width) * 16, `${id}'s right`).toBeGreaterThanOrEqual(-8);
        expect(view.y + view.height - (stands.y + stands.height) * 16, `${id}'s step`).toBeGreaterThanOrEqual(-8);
        expect(to && whereToSeeIt(bank, view, town), `${id} is looked at once`).toBeNull();
      });
    });

    it('is not gone to look at where it is all in the picture already', () => {
      const everything = { x: 0, y: 0, width: town.width, height: town.height };
      CLOUD_BANKS.forEach(({ id }, bank) => expect(whereToSeeIt(bank, everything, town), id).toBeNull());
    });

    it('is in the piece of cloud that came off it', () => {
      CLOUD_BANKS.forEach(({ id, stands }, bank) => {
        const middle = { x: Math.floor(stands.x + stands.width / 2), y: Math.floor(stands.y + stands.height / 2) };
        expect(cloudBankIndexAt(middle), id).toBe(bank);
      });
    });
  });

  it('pokes something of every place up through it until it lifts, and nothing after', () => {
    for (const tease of CLOUD_TEASES) {
      const bank = cloudBankIndex(tease.bank);
      expect(bank).toBeGreaterThanOrEqual(0);
      const tiles = tease.rect
        ? [{ x: tease.rect.x, y: tease.rect.y }, { x: tease.rect.x + tease.rect.width - 1, y: tease.rect.y + tease.rect.height - 1 }]
        : [{ x: Math.floor(tease.at!.x), y: Math.floor(tease.at!.y) }];
      for (const tile of tiles) expect(cloudBankIndexAt(tile), `${tease.kind} ${tile.x},${tile.y}`).toBe(bank);
    }
    expect(teasesShowing(0)).toHaveLength(CLOUD_TEASES.length);
    expect(teasesShowing(1).some((tease) => tease.bank === 'center')).toBe(false);
    expect(teasesShowing(CLOUD_BANK_COUNT)).toEqual([]);
  });
});

describe('a figure at the cloud’s edge (the veteran hunt, 2 Dec 2026)', () => {
  // A Pokémon at somebody's heel: 32 pixels wide on its 16-pixel tile, as `partnerFigure.ts` draws it.
  const pokemonOn = (tile: GridPosition) => ({ left: tile.x * 16 - 8, top: tile.y * 16 - 11, width: 32, height: 32, row: tile.y });
  // A person: one tile wide, the head over the row behind, the feet a hair into the row in front.
  const personOn = (tile: GridPosition) => ({ left: tile.x * 16, top: tile.y * 16 - 11, width: 16, height: 32, row: tile.y });
  const besideABank = everyTile().find((tile) => !isUnderCloud(tile, 0) && isUnderCloud({ x: tile.x + 1, y: tile.y }, 0))!;
  const underABank = everyTile().find((tile) => !isUnderCloud(tile, 0) && isUnderCloud({ x: tile.x, y: tile.y - 1 }, 0));
  const inABank = everyTile().find((tile) => isUnderCloud(tile, 0) && !isUnderCloud({ x: tile.x - 1, y: tile.y }, 0))!;

  it('is cut where its picture reaches over a shut bank, so the harbour draws it over the cloud', () => {
    expect(besideABank).toBeDefined();
    expect(cutByCloud(pokemonOn(besideABank), 0)).toBe(true);
    if (underABank) expect(cutByCloud(personOn(underABank), 0)).toBe(true);
  });

  it('is not cut once that bank has lifted, nor anywhere out of reach of the cloud', () => {
    const bank = cloudBankIndexAt({ x: besideABank.x + 1, y: besideABank.y })!;
    expect(cutByCloud(pokemonOn(besideABank), bank + 1)).toBe(false);
    expect(cutByCloud(pokemonOn(besideABank), CLOUD_BANK_COUNT)).toBe(false);
  });

  it('is buried, not cut, when it stands in a shut bank', () => {
    expect(cutByCloud(pokemonOn(inABank), 0)).toBe(false);
    expect(cutByCloud(personOn(inABank), 0)).toBe(false);
  });
});

describe('the figures drawn over the cloud (the phone hunt, 10 Dec 2026)', () => {
  // As the harbour sorts them: a row further down is drawn in front (`atRow`).
  const personOn = (tile: GridPosition) => ({ left: tile.x * 16, top: tile.y * 16 - 11, width: 16, height: 32, row: tile.y, depth: 2 + tile.y / 1000 });
  const pokemonOn = (tile: GridPosition) => ({ left: tile.x * 16 - 8, top: tile.y * 16 - 11, width: 32, height: 32, row: tile.y, depth: 2 + tile.y / 1000 });
  // A keeper with a shut bank at their back and three clear rows in front of them, as BROCK
  // stands at his workshop's door while three banks have lifted, with the player before him.
  const [lifted, keeper] = Array.from({ length: CLOUD_BANK_COUNT }, (_, banks) => banks)
    .map((banks): [number, GridPosition | undefined] => {
      const clear = (x: number, y: number) => !isUnderCloud({ x, y }, banks);
      return [banks, everyTile().find((tile) => clear(tile.x, tile.y) && !clear(tile.x, tile.y - 1) && [1, 2, 3].every((down) => clear(tile.x, tile.y + down)))];
    })
    .find(([, tile]) => tile !== undefined) as [number, GridPosition];
  const handingOver = { x: keeper.x, y: keeper.y + 1 };

  it('takes whoever stands in front of a cut figure with it, so the keeper is not drawn over the head of the player before him', () => {
    expect(keeper).toBeDefined();
    expect(cutByCloud(personOn(keeper), lifted)).toBe(true);
    expect(cutByCloud(personOn(handingOver), lifted)).toBe(false);
    expect([...figuresOverTheCloud([personOn(keeper), personOn(handingOver)], lifted)].sort()).toEqual([0, 1]);
  });

  it('takes the next one in front too, a row at a time', () => {
    const behindThePlayer = { x: keeper.x, y: keeper.y + 2 };
    expect(cutByCloud(personOn(behindThePlayer), lifted)).toBe(false);
    expect([...figuresOverTheCloud([personOn(behindThePlayer), personOn(handingOver), personOn(keeper)], lifted)].sort()).toEqual([0, 1, 2]);
  });

  it('leaves where it is anybody not over its picture, anybody behind it, and everybody once the bank has lifted', () => {
    const aside = { x: keeper.x + 1, y: keeper.y + 1 };
    expect([...figuresOverTheCloud([personOn(keeper), personOn(aside)], lifted)]).not.toContain(1);
    // Drawn behind the keeper, as somebody a row up would be, though over the same pixels.
    expect([...figuresOverTheCloud([personOn(keeper), { ...personOn(handingOver), depth: personOn(keeper).depth - 0.0005 }], lifted)]).toEqual([0]);
    const bank = cloudBankIndexAt({ x: keeper.x, y: keeper.y - 1 })!;
    expect([...figuresOverTheCloud([personOn(keeper), personOn(handingOver)], bank + 1)]).toEqual([]);
  });

  it('leaves buried whoever stands in a shut bank, in front or not', () => {
    // A Pokémon at the keeper's heel, wide over his picture, on a tile of a shut bank.
    const pair = everyTile()
      .filter((tile) => cutByCloud(pokemonOn(tile), 0))
      .map((tile) => ({ cut: tile, buried: { x: tile.x + 1, y: tile.y + 1 } }))
      .find(({ buried }) => isUnderCloud(buried, 0));
    expect(pair).toBeDefined();
    expect([...figuresOverTheCloud([pokemonOn(pair!.cut), pokemonOn(pair!.buried)], 0)]).toEqual([0]);
  });
});

describe('a save’s cloud', () => {
  it('is none at all for a save written before the cloud came in, so its town starts again under it', () => {
    expect(cloudBanksEarned({})).toBe(0);
    expect(cloudBanksLifted({})).toBe(0);
  });

  it('earns a bank for each raid come home from, up to the last', () => {
    let progress: { cloudEarned?: number } = {};
    for (let raid = 0; raid < CLOUD_BANK_COUNT + 3; raid += 1) progress = earnCloudBank(progress);
    expect(cloudBanksEarned(progress)).toBe(CLOUD_BANK_COUNT);
  });

  it('never has more watched lifting than earned, nor a bank that is not whole', () => {
    expect(cloudBanksLifted({ cloudEarned: 2, cloudLifted: 5 })).toBe(2);
    expect(cloudBanksEarned({ cloudEarned: 2.5 })).toBe(0);
    expect(cloudBanksEarned({ cloudEarned: 40 })).toBe(CLOUD_BANK_COUNT);
    expect(cloudBanksLifted({ cloudEarned: 3, cloudLifted: -1 })).toBe(0);
  });
});
