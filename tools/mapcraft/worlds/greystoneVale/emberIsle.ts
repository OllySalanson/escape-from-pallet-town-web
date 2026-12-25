/**
 * EMBER ISLE, a volcano out in the open sea beyond the smugglers' cove: the
 * vale's richest ground, and its worst.
 *
 * The one idea: an island nobody walks to, and a crater nobody walks into.
 * The smugglers' skiff runs out from the cove's jetty - The Smugglers' Run -
 * between one minute into a raid and the moment their own boat sails at half
 * past two, and lands at the Smugglers' Landing on the island's north-east
 * beach, which is the only way here. From the beach the cone stands over
 * everything. The path goes round its foot, through the tall grass of the
 * north apron, to the charcoal burners' camp in the west cove, and from there
 * the climb starts: up the south face in two terraces, steps cut through each
 * band of rock, to the Lava Tube in the face under the rim. The tube is the
 * only way into the crater, and the crater is ash every step of which rolls
 * for a wild Pokemon, among the vale's strongest; at its far end the
 * smugglers' best guard their hoard. The way off is the charcoal burners'
 * Cinder Boat, which puts out from the west cove late in a raid, or back on
 * the skiff before it stops running.
 *
 * Filled on 1 December 2026, the fifth ring out from Mill Square: the
 * charcoal burners are not the only people who live on a volcano. A sulphur
 * miner works the apron, a woman boils her eggs in the ground, the burners'
 * families keep the camp, the Cinder Boat's boatman waits at the jetty, a
 * knapper picks obsidian off the terraces, a beachcomber walks the black
 * sands in two pairs of shoes, and a prospector sits in the crater itself,
 * which nobody sensible does.
 *
 * Drawn letter for letter: W the sea, ~ the beach, . the cone's grassy foot,
 * g its tall grass, d the path, M the jetty and the pier, C the rock and v
 * the crater's ash; the steps cut through the rock are planted over its gaps.
 */
import { plantCaveMouth } from '../../caves';
import type { Point } from '../../program';
import type { MapcraftResult } from '../../report';
import { districtFile } from '../../stitch';
import { planLimits, startDistrict } from '../../worldPlan';
import { lavaTube } from './lavaTube';
import { GREYSTONE_VALE } from './plan';

export const EMBER_ISLE = [
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWMMWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWMMWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWMMWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWMMWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWMMWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWW~~~~~~~CCCCCC~~~~WWWWWWWWWWWWWMMWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWW~.......CCCCCC....~~~~~WWWWWWWWMMWWWWWWWWWWWW',
  'WWWWWWWWWWWWWW~~~~~~...gg..CCCCCC...........~WWWWWMMWWWW~~~WWWWW',
  'WWWWWWWWWWWWWW~.......gggg.CCCCCCgg.........~~~~~~MM~~~~~~~~~WWW',
  'WWWWWWWWWWWWWW~......ggggggCCCCCCgggg.................~~~~~~~WWW',
  'WWWWWWWWWWW~~~~.dddddddddddddddddddddddddddddddddddddddd....g~WW',
  'WWWWWWWWWWW~....dddddddddddddddddddddddddddddddddddddddd...ggg~W',
  'WWWWWWWWWWW~....dd........................ggg...........gggg~WWW',
  'WWWWWWWWWWW~....dd....ggggg....CCCC......ggggggg.........gg.~WWW',
  'WWWWWWWWWWW~.gg.dd...gggggggCCCCCCCCCCCC..ggggg..CCCCCC.....~WWW',
  'WWWWWWWWW~~~.gggdd....ggggCCCCCCCCCCCCCCCCCC....CCCCCCCCCC..~WWW',
  'WWWWWWWWW~......dd....CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCWWWW',
  'WWWWWWWWW~......dd...CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCWWWW',
  'WWWWWWWWW~......dd...CCCCCCCCCCCvvvvvvvCCCCCCCCCCCCCCCCCCCCCWWWW',
  'WWWWWWW~~~......dd...CCCCCCCCvvvvvvvvvvvvvvvCCCCCCCCCCCCCCCCCWWW',
  'WWWWWWW~..g.....dd..CCCCCCCCvvvvvvvvvvvvvvvvvvCCCCCCCCCCCCCCCWWW',
  'WWWWWWW~.ggg....dd..CCCCCCvvvvvvvvvCCvvvvvvvvvvCCCCCCCCCCCCCCWWW',
  'WWWWW~~~.gggg...dd..CCCCCvvvvvvvvCCCCvvvvvvvvvvvCCCCCCCCCCCCWWWW',
  'WWWWW~...ggg....dd..CCCCvvvvvvvvvvCCvvvvvvvvvvvvvCCCCCCCCCCCWWWW',
  'WWWWW~..........dd..CCCCvvvvvvvvvvvvvvvvvvvvvvvvvvCCCCCCCCCCWWWW',
  'WW~~~~..........dd..CCCCvvvvvvvvvvvvvvvvvvvvvvvvvvCCCCCCCCCWWWWW',
  'ddMMMMMMMMMMMddddd..CCCCvvvvvvvvvvvvvvvvvvvvvvvvvvvCCCCCCCCWWWWW',
  'WWMMMMMMMMMMMddddd..CCCCvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvCCCCCCWWWW',
  'WW~~~~..........dd..CCCCCCvvvvvvvvvvvvvvvvvvvvvCCvvvvvvCCCCCWWWW',
  'WWWWW~..........dd..CCCCCCvvvvvvvvvvvvvvvvvvvvvCCvvvvvvCCCCCWWWW',
  'WWWWW~...gggg...dd..CCCCCCCCCCvvvvvvvvvvvvvvvvvvvvvvvvCCCCCCWWWW',
  'WWWWW~..gggggg..dd..CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCWWWW',
  'WWWWW~...gggg...dd..CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCWWWWW',
  'WWWWWW~.........dd..CCCC...gg.......ggggg...CCCCCCCCCCCCCCCWWWWW',
  'WWWWWW~.........dd..CCCC..gggggg...ggggggg....CCCCCCCCCCCCWWWWWW',
  'WWWWWW~~........dd..CCCCC...ggg......ggg.......CCCCCCCCCCCWWWWWW',
  'WWWWWWWW~.......dd..CCCCCCCCCCCCCCC...CCC..CCCCCCCCCCCCCCWWWWWWW',
  'WWWWWWWW~.......dd..CCCCCCCCCCCCCCC===CCC..CCCCCCCCCCCCCCWWWWWWW',
  'WWWWWWWW~.......dd..CCCCCCCCCCC.....................CCCCCWWWWWWW',
  'WWWWWWWWW~......dd..CCCCCCCCCC...ggggg.....gggg......CCCCWWWWWWW',
  'WWWWWWWWW~......dd....CCCCCCC...ggggggg...gggggggg...CCCWWWWWWWW',
  'WWWWWWWWW~~.....dd....CCCCCCC......ggg.......C...CCCCCWWWWWWWWWW',
  'WWWWWWWWWWW~....ddddddddddddd..CCCCCCCCCCCCCCC===CCCCCWWWWWWWWWW',
  'WWWWWWWWWWWW~~~~~......ddddd~~~~~~~~~~~~~~~~~~~~~~~CCWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWW~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~WWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWW~~~~~~~~~~~~~WWW~~~~~~~WWWWWWWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
];

/** The tube's two mouths: in the face under the rim over the upper terrace, and in the crater's north wall. */
export const FLANK_MOUTH: Point = [25, 46];
export const CRATER_MOUTH: Point = [35, 31];

/** The jetty the skiff puts in at (`plan.ts`'s Smugglers' Run lands here). */
export const LANDING: Point = [50, 20];

/** The hoard's nook, in the crater's south-east: its item spots, one for every piece (`BUILT_IN_FILE_HOARDS`). */
export const HOARD = { x: 49, y: 41, width: 6, height: 4 } as const;
export const HOARD_SPOTS: readonly Point[] = [
  [49, 41],
  [51, 41],
  [53, 41],
  [50, 42],
  [52, 43],
  [49, 43],
  [51, 44],
  [53, 44],
];

/** The steps up the south face, two rows each: off the beach, and between the terraces. */
export const STEPS: readonly Point[] = [
  [29, 55],
  [29, 56],
  [41, 50],
  [41, 51],
];

/** Where the fire horse stands, on its own shelf of the crater floor. */
export const RAPIDASH: Point = [25, 38];

export function emberIsle(): MapcraftResult {
  const p = startDistrict(GREYSTONE_VALE, 'ember-isle');
  p.draw(0, 0, EMBER_ISLE);
  plantCaveMouth(p, FLANK_MOUTH);
  plantCaveMouth(p, CRATER_MOUTH);
  const tube = lavaTube(FLANK_MOUTH, CRATER_MOUTH);

  // -- The Smugglers' Landing: what the skiff brought over, stacked on the beach
  p.building('crate-pair', 53, 22, { lot: '~' }).building('barrels', 57, 22, { lot: '~' });
  p.building('sack', 55, 23, { lot: '~' });

  // -- The charcoal burners' camp in the west cove: their hut, the kiln, and
  // the drift-wood they burn
  p.building('hut', 11, 30, { lot: '.' }).building('log', 10, 38, { lot: '.' });
  p.building('big-stump', 12, 26, { lot: '.' }).building('dead-stump', 12, 32, { lot: '.' });

  // -- The climb: FireRed's stone steps through each band of rock, from the
  // black beach onto the lower terrace and from its east end onto the upper
  for (const [x, y] of STEPS) p.building('cliff-steps', x, y, { lot: '.' });

  // -- The crater: boulders the cone threw, and the hoard's crates
  p.building('round-boulder', 29, 40, { lot: 'v' }).building('rock', 42, 33, { lot: 'v' });
  p.building('rock', 32, 43, { lot: 'v' }).building('rock', 45, 36, { lot: 'v' });
  p.building('crate-stack', 53, 42, { lot: 'v' });

  // -- The black beach under the cone: rocks at the tide line
  p.building('rock', 24, 58, { lot: '~' }).building('rock', 41, 58, { lot: '~' });

  const file = districtFile(GREYSTONE_VALE, 'ember-isle', p, {
    dropIns: [],
    itemSpots: [
      // In the crater, against its west wall: the Charcoal falls back here (`filePrizes.ts`).
      { x: 26, y: 36 },
      // On the black beach, under the tide line, for whoever takes the ledge down.
      { x: 45, y: 58, hidden: true },
      // The hoard: what the smugglers keep in the crater.
      ...HOARD_SPOTS.map(([x, y]) => ({ x, y })),
      ...tube.secrets,
    ],
    extra: {
      areas: [tube.area],
      links: tube.links,
      // The hoard first, because the first named place wins a tile; then the
      // crater, every step of whose ash rolls for a wild Pokemon. The island
      // round them is the plan's district, whose tall grass rolls the volcano
      // too (`plan.ts`).
      districts: [
        { name: 'THE HOARD', ...HOARD, wildlife: 'volcano', floorRolls: true },
        { name: 'THE CRATER', x: 22, y: 31, width: 34, height: 15, wildlife: 'volcano', floorRolls: true },
        { name: 'THE APRON', x: 12, y: 19, width: 30, height: 10, wildlife: 'volcano' },
        { name: "SMUGGLERS' LANDING", x: 42, y: 14, width: 22, height: 15, wildlife: 'volcano' },
        { name: "THE BURNERS' CAMP", x: 5, y: 26, width: 15, height: 13, wildlife: 'volcano' },
        { name: 'THE CINDER JETTY', x: 0, y: 39, width: 20, height: 8, wildlife: 'volcano' },
        { name: 'THE WEST COVE', x: 5, y: 47, width: 15, height: 10, wildlife: 'volcano' },
        { name: 'THE TERRACES', x: 20, y: 46, width: 34, height: 11, wildlife: 'volcano' },
        { name: 'THE BLACK SANDS', x: 10, y: 57, width: 44, height: 4, wildlife: 'volcano' },
      ],
      signs: [
        { x: 15, y: 39, lines: ['EMBER ISLE', 'The path climbs the south face to the Lava Tube. The crater is past it.'] },
        { x: 24, y: 47, lines: ['LAVA TUBE', 'The only way into the crater. Mind your step on the ash.'] },
        { x: 43, y: 22, lines: ['EGGS', 'Boiled in the ground. Four minutes. The mountain knows.'] },
        { x: 15, y: 43, lines: ['THE CINDER BOAT', 'Puts out from this jetty late in a raid, for the vale. Charcoal first, passengers second.'] },
        { x: 20, y: 57, lines: ['THE BLACK SANDS', 'The island makes its own beach. The boat is at the jetty on the west shore.'] },
      ],
      people: [
        // The fill of 1 Dec 2026: who else lives on a volcano.
        { x: 58, y: 21, name: 'Skiff Hand', look: 'sailor', facing: 'left', lines: ['The skiff runs from the cove till your clock says 2:30. After that it is the Cinder Boat or a swim.', 'Nobody has ever swum it. One man tried. He is a burner now.'], beat: { everyMs: 2750, glances: ['left', 'up'] } },
        { x: 18, y: 22, name: 'Sulphur Miner', look: 'worker', facing: 'right', lines: ['I dig the yellow out of the vents. It smells of eggs. So do I. So does everything I own.', 'The VULPIX follow me home. I think they like the smell.'], beat: { everyMs: 3150, glances: ['right', 'down'] }, calls: ['Mind the vent!'] },
        { x: 39, y: 22, name: 'Egg Boiler', look: 'old-woman', facing: 'down', lines: ['I boil my eggs in the ground. Four minutes. The mountain knows.', 'Once it did them in two. That was the day the Volcanologist got excited.'], beat: { everyMs: 3850, glances: ['down', 'left'] } },
        { x: 7, y: 37, name: "Burner's Wife", look: 'woman', facing: 'right', lines: ['He burns the charcoal. I sell it. The smugglers buy it. Nobody asks where anybody goes.', 'Everything on this island is black by Tuesday. I wash on a Monday.'], beat: { everyMs: 2950, glances: ['right', 'up'] } },
        { x: 12, y: 43, name: 'Collier Boy', look: 'boy', facing: 'up', lines: ['I carry the sacks down to the boat. One sack, one coin. I have carried a thousand sacks.', 'I have a thousand coins somewhere. They are black as well.'], beat: { everyMs: 2250, glances: ['up', 'right'] }, calls: ['One more sack!'] },
        { x: 14, y: 42, name: 'Cinder Boatman', look: 'sailor', facing: 'left', lines: ['The Cinder Boat goes back to the vale late in a raid. Charcoal first. You after.', 'If you smell of smoke when you get home, that is the boat. If you smell of eggs, that is the island.'], beat: { everyMs: 3450, glances: ['left', 'down'] }, calls: ['Charcoal first!'] },
        { x: 33, y: 48, name: 'Knapper', look: 'black-belt', facing: 'down', lines: ['Obsidian. The mountain makes glass and leaves it lying about. I pick it up and make it sharper.', 'I have cut myself on every piece on this terrace. That is how I know it is good.'], beat: { everyMs: 2650, glances: ['down', 'right'] } },
        { x: 35, y: 52, name: 'Daytripper', look: 'rich-boy', facing: 'up', lines: ['I came out on the skiff to see a volcano. It is very big and very warm and nobody sells ice cream.', 'The smugglers said they would show me the crater. Then they said they would not. I think I am fine with that.'], beat: { everyMs: 2050, glances: ['up', 'left'] } },
        { x: 34, y: 57, name: 'Beachcomber', look: 'picnicker', facing: 'down', lines: ['The sand is black and it is hot. Bring shoes. Bring two pairs.', 'The sea brings me glass and the mountain brings me glass. I have a lot of glass.'], beat: { everyMs: 3250, glances: ['down', 'right'] }, calls: ['Hot! Hot!'] },
        { x: 40, y: 35, name: 'Prospector', look: 'poke-maniac', facing: 'down', lines: ['Everything on this ash brings something up. I have been sitting still for a week so it does not.', 'There is a fortune in this crater and a great many things that live in it. I am still deciding.'], beat: { everyMs: 4250, glances: ['down', 'left'] } },
        // The place's local (`world/locals.ts`): their tale puts the whole of the place on THE MAP.
        { x: 45, y: 23, name: "OLD CINDERS", look: "worker", facing: "down", local: true, lines: ["OLD CINDERS, they call me. Born on this island, I'll go up with it. Not gone off in a hundred years. Saving up.", "Every step on the crater's ash brings something up. Hot ground, rich ground. The richest and the worst in the vale.", "The hoard's up there with two smugglers on it. Not smugglers. Collectors. Of a lot of very hot things.", "The skiff runs till your clock reads 2:30, the Cinder Boat from 1:40. Miss both and you'll learn to like charcoal."] },
        {
          x: 57,
          y: 25,
          name: 'Lookout',
          look: 'rocket-grunt',
          facing: 'left',
          // The raid clock's own readings, not "half past two", which a player
          // raiding at night read as the time of day, and the island's own way
          // off for whoever misses it (scenario loop, 23 Nov 2026). Readings
          // hold in a raid shortened by a heal too: a sailing is timed against
          // the clock as drawn (`WorldScene.tideMs`) and a timed exit is moved
          // by the same shortfall (`authoredTimeIn`).
          lines: [
            'The skiff runs back to the cove until your clock reads 2:30, and not a second after.',
            'Miss it and you wait for the CINDER BOAT off the west shore, from when your clock reads 1:40.',
          ],
        },
        {
          x: 14,
          y: 34,
          name: 'Charcoal Burner',
          look: 'hiker',
          facing: 'down',
          lines: [
            'Our boat comes for the charcoal when your clock reads 1:40. There is room for one more.',
            'The crater is ash all the way down, and something lives in every step of it.',
          ],
        },
        {
          // Beside the rock on the shore, which the mountain threw.
          x: 26,
          y: 22,
          name: 'Volcanologist',
          look: 'scientist',
          facing: 'down',
          lines: ['The mountain breathes. Feel the ground? Warm.', 'It has not gone up in a hundred years. I am waiting.'],
        },
        {
          area: 'lava-tube',
          x: 15,
          y: 12,
          name: "Burners' Lad",
          look: 'youngster',
          facing: 'down',
          lines: ['The tube runs on under the crater. Hot underfoot all the way.'],
        },
      ],
      landmarks: [
        { x: 51, y: 18, name: "Smugglers' Landing", kind: 'jetty' },
        { x: 13, y: 33, name: "Burners' Kiln", kind: 'kiln' },
      ],
      trainers: [
        {
          x: 48,
          y: 41,
          name: 'Smuggler',
          team: 'netter',
          look: 'rocket-grunt',
          facing: 'left',
          sight: 3,
          lines: ['Nobody comes through the tube but us!'],
        },
        {
          x: 48,
          y: 44,
          name: 'Smuggler',
          team: 'lengthsman',
          look: 'rocket-grunt',
          facing: 'left',
          sight: 3,
          lines: ['That hoard is the whole run. Hands off it!'],
        },
      ],
      pokemon: [
        { x: RAPIDASH[0], y: RAPIDASH[1], species: 'rapidash', level: 40 },
        // A Magmar basking on the black sand, a Vulpix in the south grass and
        // a Ponyta on the west shore.
        { x: 40, y: 57, species: 'magmar', level: 15 },
        // Moltres in the crater, as FireRed keeps it on Mt. Ember's summit.
        { x: 30, y: 37, species: 'moltres', level: 50, legendary: true },
        { x: 50, y: 53, species: 'vulpix', level: 11 },
        { x: 10, y: 51, species: 'ponyta', level: 14 },
        { x: 21, y: 21, species: 'vulpix', beat: { everyMs: 1350, roam: [[1, 0]] } },
        { x: 37, y: 27, species: 'geodude', level: 14 },
        { x: 51, y: 26, species: 'ponyta', level: 14, beat: { everyMs: 1750, roam: [[1, 0]] } },
        { x: 9, y: 48, species: 'growlithe', level: 14, beat: { everyMs: 1550, roam: [[1, 0]] } },
        { x: 40, y: 54, species: 'geodude', level: 14 },
        { x: 30, y: 58, species: 'krabby', level: 14, beat: { everyMs: 1150, roam: [[1, 0]] } },
        // In the Lava Tube: a Graveler in the warm north-east chamber and a
        // Growlithe asleep in the north-west one.
        { area: 'lava-tube', x: 18, y: 4, species: 'graveler', level: 15 },
        { area: 'lava-tube', x: 8, y: 6, species: 'growlithe', level: 14 },
      ],
    },
  });
  return { file, notes: p.notes, limits: planLimits(GREYSTONE_VALE) };
}
