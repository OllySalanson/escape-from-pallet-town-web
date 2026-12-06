import { describe, expect, it } from 'vitest';
import { BASE_MAP_WIDTH } from './baseMap';
import { CLOUD_BANKS, CLOUD_TEASES, CLOUD_TOP_ROW, cloudBankIndex, cloudBankIndexAt, isUnderCloud, onCloudIsland } from './harbourCloud';
import {
  CLOUD_SPILL,
  CLOUD_SPILL_OVER_WOOD,
  cloudGrid,
  cloudShape,
  paintCloudBank,
  railingTiles,
  splitCloud,
  type CloudPicture,
} from './harbourCloudPaint';

const TILE = 16;

/** Every painted pixel of a picture, in world pixels. */
function* painted(picture: CloudPicture): Generator<{ x: number; y: number }> {
  for (let y = 0; y < picture.height; y += 1) {
    for (let x = 0; x < picture.width; x += 1) {
      if (picture.data[(y * picture.width + x) * 4 + 3] > 0) yield { x: picture.x + x, y: picture.y + y };
    }
  }
}

const alphaAt = (picture: CloudPicture, x: number, y: number): number =>
  x < picture.x || y < picture.y || x >= picture.x + picture.width || y >= picture.y + picture.height
    ? 0
    : picture.data[((y - picture.y) * picture.width + (x - picture.x)) * 4 + 3];

describe('THE HARBOUR’s cloud, painted', () => {
  // The first bank, as a new game first meets it, and Oak's Lab once two have gone.
  const cases = [
    { bank: 0, lifted: 0 },
    { bank: cloudBankIndex('lab'), lifted: 2 },
  ];

  it.each(cases)('covers every pixel of bank $bank’s shut tiles, with $lifted lifted, apart from where a roof stands up through it', ({ bank, lifted }) => {
    const picture = paintCloudBank(bank, lifted, cloudGrid(lifted))!;
    const roofs = CLOUD_TEASES.filter((tease) => tease.kind === 'roof' && tease.bank === CLOUD_BANKS[bank].id).map((tease) => tease.rect!);
    const nearRoof = (x: number, y: number): boolean =>
      roofs.some((rect) => x >= rect.x * TILE - 4 && x < (rect.x + rect.width) * TILE + 4 && y >= rect.y * TILE - 4 && y < (rect.y + rect.height) * TILE + 4);
    const bare: string[] = [];
    for (const area of CLOUD_BANKS[bank].areas) {
      for (let y = area.y * TILE; y < (area.y + area.height) * TILE; y += 1) {
        for (let x = area.x * TILE; x < (area.x + area.width) * TILE; x += 1) {
          if (cloudBankIndexAt({ x: Math.floor(x / TILE), y: Math.floor(y / TILE) }) === bank && alphaAt(picture, x, y) === 0 && !nearRoof(x, y)) {
            bare.push(`${x},${y}`);
          }
        }
      }
    }
    expect(bare.slice(0, 5)).toEqual([]);
  });

  it.each(cases)('spills no further out over open ground than CLOUD_SPILL, and only over the wood further, for bank $bank with $lifted lifted', ({ bank, lifted }) => {
    const picture = paintCloudBank(bank, lifted, cloudGrid(lifted))!;
    const tooFar: string[] = [];
    for (const { x, y } of painted(picture)) {
      const tile = { x: Math.floor(x / TILE), y: Math.floor(y / TILE) };
      if (isUnderCloud(tile, lifted)) continue;
      const wood = tile.y < CLOUD_TOP_ROW && !onCloudIsland(tile);
      const reach = (wood ? CLOUD_SPILL_OVER_WOOD : CLOUD_SPILL) + 1;
      let near = false;
      for (let dy = -3; dy <= 3 && !near; dy += 1) {
        for (let dx = -3; dx <= 3 && !near; dx += 1) {
          const tx = tile.x + dx;
          const ty = tile.y + dy;
          if (cloudBankIndexAt({ x: tx, y: ty }) !== bank || !isUnderCloud({ x: tx, y: ty }, lifted)) continue;
          const away = Math.hypot(Math.max(tx * TILE - x, 0, x - (tx + 1) * TILE), Math.max(ty * TILE - y, 0, y - (ty + 1) * TILE));
          near = away <= reach;
        }
      }
      if (!near) tooFar.push(`${x},${y}`);
    }
    expect(tooFar.slice(0, 5)).toEqual([]);
  });

  /** How far a pixel is from the nearest of a bank's shut tiles, in pixels, looking three tiles round. */
  const fromBank = (bank: number, lifted: number, x: number, y: number): number => {
    const tile = { x: Math.floor(x / TILE), y: Math.floor(y / TILE) };
    let nearest = Infinity;
    for (let dy = -3; dy <= 3; dy += 1) {
      for (let dx = -3; dx <= 3; dx += 1) {
        const there = { x: tile.x + dx, y: tile.y + dy };
        if (cloudBankIndexAt(there) !== bank || !isUnderCloud(there, lifted)) continue;
        const across = Math.max(there.x * TILE - (x + 0.5), 0, x + 0.5 - (there.x + 1) * TILE);
        const down = Math.max(there.y * TILE - (y + 0.5), 0, y + 0.5 - (there.y + 1) * TILE);
        nearest = Math.min(nearest, Math.hypot(across, down));
      }
    }
    return nearest;
  };

  // The captain, 1 Dec 2026: "They're huge squares of smoke." The line the
  // cloud lies to is the grid's, so wherever it can be seen the cloud is a box.
  it.each(cases)('buries the grid line it lies to, for bank $bank with $lifted lifted: open ground beside it is cloud or its shade', ({ bank, lifted }) => {
    const picture = paintCloudBank(bank, lifted, cloudGrid(lifted))!;
    let beside = 0;
    let buried = 0;
    for (let y = picture.y; y < picture.y + picture.height; y += 1) {
      for (let x = picture.x; x < picture.x + picture.width; x += 1) {
        if (isUnderCloud({ x: Math.floor(x / TILE), y: Math.floor(y / TILE) }, lifted) || fromBank(bank, lifted, x, y) >= 3) continue;
        beside += 1;
        if (alphaAt(picture, x, y) > 0) buried += 1;
      }
    }
    expect(beside).toBeGreaterThan(500);
    expect(buried / beside).toBeGreaterThan(0.95);
  });

  // The veteran hunt, 2 Dec 2026: with THE BATTLE ARENA open and THE
  // PROMENADE still shut, the spill's wandering edge lay over the walk's rail
  // and left it in broken dashes through the cloud's rim.
  it('stops at a railing, as the sand does: up to its foot, none past it, and up through the steps', () => {
    const promenade = cloudBankIndex('promenade');
    const lifted = cloudBankIndex('game-corner');
    const picture = paintCloudBank(promenade, lifted, cloudGrid(lifted))!;
    const rails = railingTiles();
    const onRail: string[] = [];
    const pastRail: string[] = [];
    let upTheSteps = 0;
    let underRail = 0;
    for (const { x, y } of painted(picture)) {
      const tile = { x: Math.floor(x / TILE), y: Math.floor(y / TILE) };
      if (isUnderCloud(tile, lifted)) continue;
      // On the rail's tile, only the two rows under its feet, which would show a strip of ground.
      if (rails.has(tile.y * BASE_MAP_WIDTH + tile.x) && y - tile.y * TILE < 14) onRail.push(`${x},${y}`);
      if (rails.has(tile.y * BASE_MAP_WIDTH + tile.x)) underRail += 1;
      // The walk above the rail in front of THE BATTLE ARENA, well clear of its steps at 68 and 69.
      if (tile.y === 38 && tile.x >= 61 && tile.x <= 65) pastRail.push(`${x},${y}`);
      if (tile.y === 39 && (tile.x === 68 || tile.x === 69)) upTheSteps += 1;
    }
    expect(rails.size).toBeGreaterThan(40);
    expect(onRail.slice(0, 5)).toEqual([]);
    expect(pastRail.slice(0, 5)).toEqual([]);
    expect(underRail).toBeGreaterThan(100);
    expect(upTheSteps).toBeGreaterThan(50);
  });

  // The later-missions hunt, 6 Dec 2026: with THE GAME CORNER woken, its bank
  // stopped a row short of PIER SQUARE's rail, and the cloud lapped up over
  // the ice-cream cart to its parasol, the pier arch's posts and the sign.
  it('leaves PIER SQUARE whole to its rail once THE GAME CORNER wakes, the cart, the arch and the sign standing out of it', () => {
    const lifted = cloudBankIndex('promenade');
    const picture = paintCloudBank(lifted, lifted, cloudGrid(lifted))!;
    const covered: string[] = [];
    // The cart and its parasol, the arch's posts and its sign board, the pier's sign: down to two rows over their feet.
    const standing = [[89, 39], [90, 39], [89, 40], [90, 40], [83, 39], [83, 40], [87, 39], [87, 40], [84, 39], [85, 39], [86, 39], [81, 39]];
    for (const [tx, ty] of standing) {
      expect(isUnderCloud({ x: tx, y: ty }, lifted), `${tx},${ty}`).toBe(false);
      for (let y = ty * TILE; y < (ty + 1) * TILE - 2; y += 1) {
        for (let x = tx * TILE; x < (tx + 1) * TILE; x += 1) {
          if (alphaAt(picture, x, y) > 0) covered.push(`${tx},${ty} at ${x},${y}`);
        }
      }
    }
    expect(covered.slice(0, 5)).toEqual([]);
  });

  // The later-missions hunt, 6 Dec 2026: the edge's drift moves slowly, and
  // where it held a whole side of a bank in, all that was left past the line
  // was the solid rim, so the cloud ended on a second ruled line three pixels
  // out - THE DAY-CARE's whole east side and top with nine banks lifted.
  it('never ends a straight run of edge on a ruled line, on any bank as the next to lift', () => {
    const rails = railingTiles();
    const ruled: string[] = [];
    let runs = 0;
    CLOUD_BANKS.forEach((_, bank) => {
      const grid = cloudGrid(bank);
      const picture = paintCloudBank(bank, bank, grid)!;
      const open = (tx: number, ty: number): boolean => grid[ty * BASE_MAP_WIDTH + tx] === -1 && !rails.has(ty * BASE_MAP_WIDTH + tx);
      const shut = (tx: number, ty: number): boolean => grid[ty * BASE_MAP_WIDTH + tx] === bank;
      for (let ty = 1; ty < grid.length / BASE_MAP_WIDTH - 3; ty += 1) {
        for (let tx = 1; tx < BASE_MAP_WIDTH - 3; tx += 1) {
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const [ax, ay] = [Math.abs(dy), Math.abs(dx)];
            // A bank's tile in a straight run of its edge, with two tiles of open ground out from it all along.
            if (![-1, 0, 1].every((k) => shut(tx + ax * k, ty + ay * k) && open(tx + dx + ax * k, ty + dy + ay * k) && open(tx + 2 * dx + ax * k, ty + 2 * dy + ay * k))) continue;
            const reaches = Array.from({ length: TILE }, (_line, i) => {
              let reach = 0;
              for (let d = 0; d < 2 * TILE; d += 1) {
                const x = dx > 0 ? (tx + 1) * TILE + d : dx < 0 ? tx * TILE - 1 - d : tx * TILE + i;
                const y = dy > 0 ? (ty + 1) * TILE + d : dy < 0 ? ty * TILE - 1 - d : ty * TILE + i;
                if (alphaAt(picture, x, y) > 0) reach = d + 1;
              }
              return reach;
            });
            runs += 1;
            // The rim alone, the same all along. (Further out, a run the same
            // all along is where two banks share open ground: each paints its
            // own half, and the other's spill carries on past it.)
            if (Math.max(...reaches) <= 8 && Math.max(...reaches) - Math.min(...reaches) <= 1) ruled.push(`${CLOUD_BANKS[bank].id} at ${tx},${ty} out ${reaches[0]}`);
          }
        }
      }
    });
    expect(runs).toBeGreaterThan(200);
    expect(ruled.slice(0, 5)).toEqual([]);
  });

  it('wanders out over the wood in long slow waves, never along a ruled line', () => {
    const grid = cloudGrid(0);
    const line = CLOUD_TOP_ROW * TILE;
    const reaches: number[] = [];
    CLOUD_BANKS.forEach((_, bank) => {
      const picture = paintCloudBank(bank, 0, grid)!;
      for (let x = picture.x; x < picture.x + picture.width; x += 1) {
        const tx = Math.floor(x / TILE);
        if (cloudBankIndexAt({ x: tx, y: CLOUD_TOP_ROW }) !== bank || onCloudIsland({ x: tx, y: CLOUD_TOP_ROW - 1 })) continue;
        let top = line;
        for (let y = line - 1; y >= picture.y; y -= 1) {
          if (alphaAt(picture, x, y) > 0) top = y;
        }
        reaches.push(line - top);
      }
    });
    // How far it reaches, nine columns at a time: the waves, not the dither at its rim.
    const waves = reaches.map((_, index) => {
      const near = reaches.slice(Math.max(0, index - 8), index + 9);
      return near.reduce((sum, reach) => sum + reach, 0) / near.length;
    });
    expect(reaches.length).toBeGreaterThan(1000);
    expect(Math.max(...waves) - Math.min(...waves)).toBeGreaterThanOrEqual(24);
    expect(Math.max(...reaches)).toBeLessThanOrEqual(CLOUD_SPILL_OVER_WOOD + 1);
  });

  it('is split into what lies on its own shut tiles and what has spilt over open ground, and nothing lost', () => {
    const picture = paintCloudBank(0, 0)!;
    const { body, spill } = splitCloud(picture, 0);
    for (const { x, y } of painted(picture)) {
      const own = cloudBankIndexAt({ x: Math.floor(x / TILE), y: Math.floor(y / TILE) }) === 0;
      expect([alphaAt(body, x, y) > 0, alphaAt(spill, x, y) > 0]).toEqual([own, !own]);
    }
  });

  it('parts round the roofs that stand up through it', () => {
    for (const tease of CLOUD_TEASES.filter((each) => each.kind === 'roof')) {
      const bank = cloudBankIndex(tease.bank);
      const picture = paintCloudBank(bank, 0)!;
      const rect = tease.rect!;
      expect(alphaAt(picture, (rect.x + rect.width / 2) * TILE, (rect.y + rect.height / 2) * TILE), tease.bank).toBe(0);
    }
  });

  it('leaves the grey of the first breath over the whole square, roofs and all', () => {
    const picture = paintCloudBank(0, 0)!;
    const shape = cloudShape(picture, 0);
    const roof = CLOUD_TEASES.find((tease) => tease.kind === 'roof' && tease.bank === 'center')!.rect!;
    expect(alphaAt(shape, (roof.x + 1) * TILE, roof.y * TILE + 8)).toBe(255);
    for (const { x, y } of painted(picture)) expect(alphaAt(shape, x, y)).toBe(255);
  });

  it('is painted the same every time, so a bank is the same cloud on every visit', () => {
    expect(Buffer.from(paintCloudBank(4, 0)!.data).equals(Buffer.from(paintCloudBank(4, 0)!.data))).toBe(true);
    expect(paintCloudBank(0, 1)).toBeNull();
  });
});
