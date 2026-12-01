import { describe, expect, it } from 'vitest';
import { CLOUD_BANKS, CLOUD_TEASES, CLOUD_TOP_ROW, cloudBankIndex, cloudBankIndexAt, isUnderCloud, onCloudIsland } from './harbourCloud';
import {
  CLOUD_SPILL,
  CLOUD_SPILL_OVER_WOOD,
  cloudGrid,
  cloudShape,
  paintCloudBank,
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
  // The first bank, as a new game first meets it, and THE QUAY once two have gone.
  const cases = [
    { bank: 0, lifted: 0 },
    { bank: cloudBankIndex('quay'), lifted: 2 },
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

  it.each(cases)('spills no further out over open ground than a step, and only over the wood further, for bank $bank with $lifted lifted', ({ bank, lifted }) => {
    const picture = paintCloudBank(bank, lifted, cloudGrid(lifted))!;
    const tooFar: string[] = [];
    for (const { x, y } of painted(picture)) {
      const tile = { x: Math.floor(x / TILE), y: Math.floor(y / TILE) };
      if (isUnderCloud(tile, lifted)) continue;
      const wood = tile.y < CLOUD_TOP_ROW && !onCloudIsland(tile);
      const reach = (wood ? CLOUD_SPILL_OVER_WOOD : CLOUD_SPILL) + 1;
      let near = false;
      for (let dy = -2; dy <= 2 && !near; dy += 1) {
        for (let dx = -2; dx <= 2 && !near; dx += 1) {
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
    const roof = CLOUD_TEASES.find((tease) => tease.kind === 'roof' && tease.bank === 'square')!.rect!;
    expect(alphaAt(shape, (roof.x + 1) * TILE, roof.y * TILE + 8)).toBe(255);
    for (const { x, y } of painted(picture)) expect(alphaAt(shape, x, y)).toBe(255);
  });

  it('is painted the same every time, so a bank is the same cloud on every visit', () => {
    expect(Buffer.from(paintCloudBank(4, 0)!.data).equals(Buffer.from(paintCloudBank(4, 0)!.data))).toBe(true);
    expect(paintCloudBank(0, 1)).toBeNull();
  });
});
