import { describe, expect, it } from 'vitest';
import { KOGA_BOSS_ID, MISTY_BOSS_ID } from '../world/valeQuarters';
import { heavyCloud, pressedBadge, sealedAt, sealedBank, sealedCard, sealedQuarters } from './sealedQuarters';

describe("the telescope's sealed quarters", () => {
  it('lays each gym’s quarter under a sealed cloud until its leader is beaten, and nothing on any other map', () => {
    const [coast, marsh, ...others] = sealedQuarters('greystone-vale', []);
    expect(others).toEqual([]);
    expect(coast.name).toBe('THE COAST');
    expect(coast.badge.name).toBe('CASCADE BADGE');
    expect(marsh.name).toBe('THE MARSH');
    expect(marsh.badge.name).toBe('SOUL BADGE');
    expect(sealedQuarters('greystone-vale', [MISTY_BOSS_ID]).map((quarter) => quarter.name)).toEqual(['THE MARSH']);
    expect(sealedQuarters('greystone-vale', [MISTY_BOSS_ID, KOGA_BOSS_ID])).toEqual([]);
    expect(sealedQuarters('floodplain-relay', [])).toEqual([]);
  });

  it('covers the Sunken Quarter and the cove, and not the strand her gym stands on', () => {
    const sealed = sealedQuarters('greystone-vale', []);
    const [coast] = sealed;
    for (const area of coast.areas) {
      expect(sealedAt(sealed, { x: area.x + 3, y: area.y + 3 })).toBe(coast);
    }
    // Gull Strand, where Cerulean Gym stands, is open ground.
    expect(sealedAt(sealed, { x: 160, y: 220 })).toBeUndefined();
    expect(sealedAt(sealed, coast.centre)).toBe(coast);
  });

  it('says what opens it, and who holds it', () => {
    const [coast] = sealedQuarters('greystone-vale', []);
    const card = sealedCard(coast);
    expect(card.title).toBe('THE COAST');
    expect(card.lines.join(' ')).toContain('CASCADE BADGE');
    expect(card.lines.join(' ')).toContain('MISTY');
  });

  it('is darker than the cloud it lies on, and leaves the rest of the picture alone', () => {
    const picture = { width: 2, height: 1, data: new Uint8ClampedArray([160, 168, 176, 255, 160, 168, 176, 255]) };
    const bank = { width: 2, height: 1, storm: new Float32Array([30, 0]), collar: new Float32Array([30, 0]) };
    const walked = (): boolean => true;
    const heavy = heavyCloud(picture, bank, (x, y) => ({ x, y }), walked, [160, 168, 176]);
    expect(heavy.data[0]).toBeLessThan(160);
    expect([...heavy.data.slice(4)]).toEqual([160, 168, 176, 255]);
    expect([...heavyCloud(picture, null, (x, y) => ({ x, y }), walked, [160, 168, 176]).data]).toEqual([...picture.data]);
  });

  /**
   * Olly of the harbour's cloud, 1 Dec 2026: "huge squares of smoke". The
   * telescope's were two grey boxes until 22 Dec 2026, when Oak began swinging
   * the glass past them.
   */
  describe('the heavier cloud', () => {
    const map = { width: 384, height: 384 };
    const sealed = sealedQuarters('greystone-vale', []);
    // The hardest save there is: one that walked every tile before a gym was on it.
    const bank = sealedBank(sealed, map, () => true)!;
    const stormy = (x: number, y: number): boolean => bank.storm[y * map.width + x] > 0;
    const covered = (x: number, y: number): boolean => stormy(x, y) || bank.collar[y * map.width + x] > 0;
    const tiles = Array.from({ length: map.width * map.height }, (_, at) => ({ x: at % map.width, y: Math.floor(at / map.width) }));

    it('hides every tile of a shut quarter, and is gone with the last gym', () => {
      expect(tiles.filter((tile) => sealedAt(sealed, tile) && !covered(tile.x, tile.y))).toEqual([]);
      expect(sealedBank(sealedQuarters('greystone-vale', [MISTY_BOSS_ID, KOGA_BOSS_ID]), map, () => true)).toBeNull();
    });

    it('has no straight side: nowhere does its edge run level or upright as a box would', () => {
      const longest = (along: number, across: number, edge: (a: number, b: number) => boolean): number => {
        let most = 0;
        for (let b = 1; b < across; b += 1) {
          let run = 0;
          for (let a = 0; a < along; a += 1) {
            run = edge(a, b) ? run + 1 : 0;
            most = Math.max(most, run);
          }
        }
        return most;
      };
      // The boxes' sides ran 64 and 128 tiles.
      for (const lies of [stormy, covered]) {
        expect(longest(map.width, map.height, (x, y) => lies(x, y) !== lies(x, y - 1))).toBeLessThan(20);
        expect(longest(map.height, map.width, (y, x) => lies(x, y) !== lies(x - 1, y))).toBeLessThan(20);
      }
    });

    it('curls out over the ground beside it, but never far', () => {
      const beside = tiles.filter((tile) => covered(tile.x, tile.y) && !sealedAt(sealed, tile));
      expect(beside.length).toBeGreaterThan(200);
      const reach = 26;
      const nearShut = ({ x, y }: { x: number; y: number }): boolean =>
        sealed.some((quarter) => quarter.areas.some((area) => x >= area.x - reach && y >= area.y - reach && x < area.x + area.width + reach && y < area.y + area.height + reach));
      expect(beside.filter((tile) => !nearShut(tile))).toEqual([]);
      // Gull Strand, and Cerulean Gym's own ground on it.
      expect(covered(160, 220)).toBe(false);
    });
  });

  it("presses the badge's own shape in, with a lit edge beside it", () => {
    const [coast] = sealedQuarters('greystone-vale', []);
    const squares = pressedBadge(coast.badge, 2);
    const filled = coast.badge.art.join('').replace(/\./g, '').length;
    expect(squares.filter((square) => square.ink === 'press')).toHaveLength(filled);
    expect(squares.some((square) => square.ink === 'edge')).toBe(true);
  });
});
