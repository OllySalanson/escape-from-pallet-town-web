import { describe, expect, it } from 'vitest';
import { BOLTHOLE_CHIMNEY, PUFF_LIFE_MS, PUFF_RISE, hearthLit, puffAt, puffDrift } from './chimneySmoke';
import { CLOUD_BANK_COUNT, CLOUD_TEASES, teasesShowing } from './harbourCloud';

describe('a chimney smoking', () => {
  const chimney = { x: 632, y: 499 };

  it('sends a puff up from the chimney itself, leaning off with the wind, in whole pixels', () => {
    expect(puffAt(chimney, 0, 7)).toEqual({ x: chimney.x, y: chimney.y, scale: 1, alpha: 1 });
    let last = puffAt(chimney, 0, 7);
    for (let ageMs = 100; ageMs < PUFF_LIFE_MS; ageMs += 100) {
      const now = puffAt(chimney, ageMs, 7);
      expect(Number.isInteger(now.x) && Number.isInteger(now.y)).toBe(true);
      expect(now.y).toBeLessThanOrEqual(last.y);
      expect(now.x).toBeGreaterThanOrEqual(last.x);
      last = now;
    }
    expect(puffAt(chimney, PUFF_LIFE_MS, 7)).toMatchObject({ y: chimney.y - PUFF_RISE, alpha: 0 });
  });

  it('keeps a puff whole until it has risen most of its way, then fades it out', () => {
    expect(puffAt(chimney, PUFF_LIFE_MS * 0.7, 7).alpha).toBe(1);
    expect(puffAt(chimney, PUFF_LIFE_MS * 0.85, 7).alpha).toBeCloseTo(0.5);
  });

  it('leans each puff its own way, never past a few pixels', () => {
    const leans = [0, 700, 1400, 2100, 2800].map(puffDrift);
    expect(new Set(leans).size).toBeGreaterThan(1);
    for (const lean of leans) {
      expect(lean).toBeGreaterThanOrEqual(4);
      expect(lean).toBeLessThanOrEqual(10);
    }
  });
});

describe('THE BOLTHOLE\'s hearth', () => {
  const underTheCloud = (lifted: number): boolean =>
    teasesShowing(lifted).some((tease) => tease.bank === 'bolthole' && tease.kind === 'smoke');

  it('smokes from the chimney the cloud showed smoking', () => {
    const tease = CLOUD_TEASES.find((each) => each.bank === 'bolthole' && each.kind === 'smoke');
    expect(tease?.at).toEqual(BOLTHOLE_CHIMNEY);
  });

  it('never goes cold: the cloud smokes it until the house is out, and the house from then on', () => {
    for (let lifted = 0; lifted <= CLOUD_BANK_COUNT; lifted += 1) {
      expect(underTheCloud(lifted) !== hearthLit(lifted), `${lifted} lifted`).toBe(true);
    }
    expect(hearthLit(0)).toBe(false);
    expect(hearthLit(CLOUD_BANK_COUNT)).toBe(true);
  });
});
