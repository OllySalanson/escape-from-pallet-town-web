import { describe, expect, it } from 'vitest';
import vale from '../../../../src/game/world/maps/greystoneVale.json';

/**
 * The vale's rooms are dressed as what they are (`insides.ts`). The vale screen
 * hunt of 2 Dec 2026 found thirty of them one FireRed kitchen, eleven one shed
 * and seven one inn - a bothy, a shop, a toll house and an inn the same room
 * with a different name over the door. A room's look is its style and where
 * every piece of its furniture stands; no more than a handful of rooms may
 * share one, and those must be one kind of place.
 */
const MOST_ROOMS_TO_A_LOOK = 5;

interface Area {
  readonly name: string;
  readonly kind?: string;
  readonly style: string;
  readonly buildings: readonly { readonly kind: string; readonly x: number; readonly y: number }[];
}

describe("Greystone Vale's rooms", () => {
  it(`never dress more than ${MOST_ROOMS_TO_A_LOOK} rooms as one`, () => {
    const rooms = new Map<string, string[]>();
    for (const area of (vale as { areas: readonly Area[] }).areas) {
      if ((area.kind ?? 'inside') !== 'inside') continue;
      const furniture = area.buildings.map((piece) => `${piece.kind}@${piece.x},${piece.y}`).sort();
      const look = `${area.style}: ${furniture.join(' ')}`;
      rooms.set(look, [...(rooms.get(look) ?? []), area.name]);
    }
    const crowded = [...rooms.values()].filter((names) => names.length > MOST_ROOMS_TO_A_LOOK);
    expect(crowded).toEqual([]);
  });
});
