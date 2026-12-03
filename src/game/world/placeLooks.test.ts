import { describe, expect, it } from 'vitest';
import { RUN_INSERTIONS } from '../run/runGeneration';
import { districtsForMap } from './districts';
import { MAP_FILE_HABITATS } from './mapFile';
import { PLACE_LOOKS, placeAt } from './placeLooks';

/** What a place looks like, for Oak to say of ground not walked yet (`placeLooks.ts`). */
describe('what a place looks like', () => {
  it('has a look for every habitat a map file can name, each said with its own first word', () => {
    expect(Object.keys(PLACE_LOOKS).sort()).toEqual(Object.keys(MAP_FILE_HABITATS).sort());
    for (const look of Object.values(PLACE_LOOKS)) {
      expect(look).toMatch(/^(in|on|by|at|up) the [a-z ]+$/);
    }
  });

  it("names the vale's front door a village", () => {
    const door = RUN_INSERTIONS['greystone-vale'];
    expect(placeAt(door.mapId, door.position)).toEqual({ name: 'MILLBROOK', look: 'in the village' });
  });

  it('gives most of the vale a look, and every place a name', () => {
    const districts = districtsForMap('greystone-vale');
    const looked = districts.filter((district) => {
      const area = district.areas[0];
      const place = placeAt('greystone-vale', { x: area.x, y: area.y });
      return place !== undefined && place.look !== undefined;
    });
    expect(looked.length).toBeGreaterThan(districts.length / 2);
    expect(placeAt('greystone-vale', { x: -5, y: -5 })).toBeUndefined();
  });
});
