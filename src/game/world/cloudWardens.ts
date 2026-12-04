import type { WorldEntity } from './npcs';
import { CROSSING_CLOUD_KEY, VALE_CLOUD_MAP_ID } from './valeCloud';

/**
 * Who stands at the edge of the portal's cloud over Greystone Vale
 * (`valeCloud.ts`), giving it a reason: a person, not a padlock (the
 * guided-missions plan, from FireRed's old man at Viridian, who lies across
 * the road until Oak's parcel is delivered).
 *
 * THE CROSSING's Toll Keeper, who keeps its bridge free (`greystoneVale.json`,
 * in BRIDGE END), has come up the road to Millbrook's end of it while the
 * cloud lies over his bridge, and stands where Millbrook ends and the cloud
 * begins. He is gone once the first mission home has lifted it (`whileCloud`),
 * back on his bridge, where he always is.
 *
 * Authored here rather than in Millbrook's program because a person in the
 * stitched file is known by where they come in its list (`fileMap`'s
 * `person-N`), and one more in Millbrook would renumber everybody after it.
 */
export const CLOUD_WARDENS: readonly WorldEntity[] = [
  {
    id: 'vale-toll-keeper-at-the-cloud',
    mapId: VALE_CLOUD_MAP_ID,
    kind: 'npc',
    // On the road east out of Millbrook, a step short of the cloud's door at
    // the edge of THE CROSSING (`theCrossing.ts`), with the road's other lane
    // left to walk up to the cloud by.
    position: { x: 127, y: 158 },
    facing: 'left',
    design: 'gentleman',
    whileCloud: CROSSING_CLOUD_KEY,
    dialogLines: [
      "Cloud's over my bridge. Professor Oak says nobody crosses till he says.",
      'I keep that bridge free. Free, mind - not open. There is a difference, today.',
    ],
    calls: ['Nobody crosses!'],
  },
];
