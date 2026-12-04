import { describe, expect, it } from 'vitest';
import { availableInsertionIds, insertionsOn } from '../run/runGeneration';
import { getWorldMap } from '../worldMap';
import { gatesForMap, gateStatesToVerify, gateStateKey, isGateOpen } from './gates';
import { stepDistances } from './mapStructure';
import { fileMap } from './playerMaps';
import { playerLinks } from './sailing';
import {
  cloudOver,
  cloudOverLanding,
  cloudStates,
  CROSSING_CLOUD_KEY,
  VALE_CLOUD_KEY,
  VALE_CLOUD_MAP_ID,
} from './valeCloud';

const MILL_SQUARE = { x: 96, y: 161 };

/** The vale's own squares a raid from Mill Square can walk into, by name, under this much cloud. */
function placesWalked(missionsHome: number): readonly string[] {
  const map = getWorldMap(VALE_CLOUD_MAP_ID, cloudOver(missionsHome));
  const steps = stepDistances(map.collision, MILL_SQUARE, undefined, playerLinks(map));
  const file = fileMap(VALE_CLOUD_MAP_ID)!;
  const squares = file.districts.filter((place) => place.areas.every((area) => area.width === 64 && area.height === 64));
  return squares
    .filter((place) =>
      place.areas.some((area) => {
        for (let y = area.y; y < area.y + area.height; y += 1) {
          for (let x = area.x; x < area.x + area.width; x += 1) {
            if ((steps[y]?.[x] ?? -1) >= 0) return true;
          }
        }
        return false;
      }),
    )
    .map((place) => place.name);
}

describe("the portal's cloud over the vale (the guided-missions plan, decision 3)", () => {
  it('lies over everything but Millbrook with no mission home, over all but The Crossing too with one, and nothing with two', () => {
    expect(cloudOver(0)).toEqual([CROSSING_CLOUD_KEY, VALE_CLOUD_KEY]);
    expect(cloudOver(1)).toEqual([VALE_CLOUD_KEY]);
    expect(cloudOver(2)).toEqual([]);
    expect(cloudOver(14)).toEqual([]);
  });

  it('holds a raid from Mill Square to MILLBROOK, then to MILLBROOK and THE CROSSING, and then lets it out', () => {
    expect(placesWalked(0)).toEqual(['MILLBROOK']);
    expect([...placesWalked(1)].sort()).toEqual(['MILLBROOK', 'THE CROSSING']);
    expect(placesWalked(2).length).toBeGreaterThan(8);
  });

  it('shuts its doors only while its key names it, so a list that names no cloud is the vale as it always was', () => {
    const gates = gatesForMap(VALE_CLOUD_MAP_ID).filter((gate) => gate.cloud !== undefined);
    expect(gates.length).toBe(8);
    expect(gates.every((gate) => isGateOpen(gate, []))).toBe(true);
    expect(gates.every((gate) => !isGateOpen(gate, cloudOver(0)))).toBe(true);
    // And the map with no cloud named is the one built once, under the empty key.
    expect(gateStateKey(gatesForMap(VALE_CLOUD_MAP_ID), [])).toBe('');
  });

  it('adds the plan’s two states to the sweeps and no more: MILLBROOK alone, and MILLBROOK with THE CROSSING', () => {
    const states = gateStatesToVerify(gatesForMap(VALE_CLOUD_MAP_ID));
    expect(states.slice(0, 2)).toEqual([[CROSSING_CLOUD_KEY, VALE_CLOUD_KEY], [VALE_CLOUD_KEY]]);
    expect(states.slice(2).some((state) => state.some((key) => key.startsWith('cloud-')))).toBe(false);
    expect(cloudStates([VALE_CLOUD_KEY, CROSSING_CLOUD_KEY])).toEqual([[CROSSING_CLOUD_KEY, VALE_CLOUD_KEY], [VALE_CLOUD_KEY]]);
  });

  it('has the Toll Keeper at its edge on the road east while it is over his bridge, and on his bridge after', () => {
    const warden = (missionsHome: number) =>
      getWorldMap(VALE_CLOUD_MAP_ID, cloudOver(missionsHome)).entities.find((entity) => entity.id === 'vale-toll-keeper-at-the-cloud');
    expect(warden(0)?.dialogLines[0]).toBe("Cloud's over my bridge. Professor Oak says nobody crosses till he says.");
    expect(warden(1)).toBeUndefined();
    expect(warden(2)).toBeUndefined();
  });

  it('offers no landing still under it, and gives each back as it lifts', () => {
    const everyLanding = insertionsOn(VALE_CLOUD_MAP_ID).map((insertion) => insertion.id);
    const offered = (cloudEarned: number) =>
      availableInsertionIds({ unlockedInsertions: everyLanding, reachedInsertions: everyLanding, cloudEarned }).filter((id) =>
        everyLanding.includes(id),
      );
    expect(offered(0)).toEqual([VALE_CLOUD_MAP_ID]);
    expect(offered(1)).toEqual([VALE_CLOUD_MAP_ID, 'greystone-vale-stepping-stones']);
    expect(offered(2).length).toBeGreaterThan(2);
    expect(cloudOverLanding(VALE_CLOUD_MAP_ID)).toBeUndefined();
    expect(cloudOverLanding('greystone-vale-moor-top')).toBe(VALE_CLOUD_KEY);
    expect(cloudOverLanding('viridian-forest')).toBeUndefined();
  });
});
