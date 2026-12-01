import { describe, expect, it } from 'vitest';
import { LOST_HAUL_BAG_ID, LOST_HAUL_LABEL, lostHaulBag, lostHaulOf, lostHaulPoi, readLostHaul, waitingLine } from './lostHaul';
import { isBagId } from '../world/trainerBags';

const AT = { x: 102, y: 174 };

describe('a lost haul kept one raid', () => {
  it('keeps what the raid found, never what it was packed with', () => {
    const haul = lostHaulOf(
      'greystone-vale',
      AT,
      // Carried when it was lost: three Potions, one more than it brought, the
      // tackle box and a stone it found, and its money.
      [
        { itemId: 'potion', quantity: 3 },
        { itemId: 'tackle-box', quantity: 1 },
        { itemId: 'fire-stone', quantity: 1 },
        { itemId: 'money', quantity: 340 },
      ],
      [
        { itemId: 'potion', quantity: 2 },
        { itemId: 'money', quantity: 100 },
        { itemId: 'poke-ball', quantity: 5 },
      ],
      [],
    );
    expect(haul).toEqual({
      mapId: 'greystone-vale',
      position: AT,
      items: [
        { itemId: 'potion', quantity: 1 },
        { itemId: 'tackle-box', quantity: 1 },
        { itemId: 'fire-stone', quantity: 1 },
        { itemId: 'money', quantity: 240 },
      ],
      pokemon: [],
    });
  });

  it('leaves nothing behind a raid lost empty-handed, and the Pokemon of one that found nothing else', () => {
    expect(lostHaulOf('greystone-vale', AT, [{ itemId: 'potion', quantity: 1 }], [{ itemId: 'potion', quantity: 2 }], [])).toBeUndefined();
    const pidgey = { speciesId: 'pidgey', level: 3 };
    expect(lostHaulOf('greystone-vale', AT, [], [], [pidgey])?.pokemon).toEqual([pidgey]);
  });

  it('lies in a bag of the player’s own, searched as a beaten trainer’s is', () => {
    const haul = lostHaulOf('greystone-vale', AT, [{ itemId: 'tackle-box', quantity: 1 }], [], [])!;
    const bag = lostHaulBag(haul, { x: 103, y: 174 });
    expect(bag).toEqual({
      id: LOST_HAUL_BAG_ID,
      mapId: 'greystone-vale',
      position: { x: 103, y: 174 },
      label: LOST_HAUL_LABEL,
      reward: [{ itemId: 'tackle-box', quantity: 1 }],
      best: 'basic',
    });
    expect(isBagId(bag.id)).toBe(true);
    expect(lostHaulPoi(bag).description).toMatch(/one raid/);
    expect(waitingLine('PIDGEY')).toBe('PIDGEY was waiting by your things!');
  });

  it('reads back from a save only what is one', () => {
    const haul = lostHaulOf('greystone-vale', AT, [{ itemId: 'tackle-box', quantity: 1 }], [], [{ speciesId: 'pidgey' }])!;
    expect(readLostHaul(JSON.parse(JSON.stringify(haul)))).toEqual(haul);
    expect(readLostHaul(undefined)).toBeUndefined();
    expect(readLostHaul({ mapId: 'greystone-vale', position: { x: 1.5, y: 2 }, items: [{ itemId: 'potion', quantity: 1 }] })).toBeUndefined();
    // An item the game no longer knows, or a count that is not one, is dropped; a haul with nothing left is none.
    expect(
      readLostHaul({ mapId: 'greystone-vale', position: AT, items: [{ itemId: 'no-such-thing', quantity: 1 }, { itemId: 'potion', quantity: 0 }] }),
    ).toBeUndefined();
    expect(readLostHaul({ mapId: 'greystone-vale', position: AT, items: [{ itemId: 'potion', quantity: 2 }, { itemId: 'nope', quantity: 1 }] })?.items).toEqual([
      { itemId: 'potion', quantity: 2 },
    ]);
  });
});
