/**
 * STORMCROWN, the storm-struck summit above the peaks: the first of the vale's
 * far places (`plan.ts`).
 *
 * The one idea: the summit is reached only from below. A raid comes up out of
 * the deepest floor of the Greystone Caves through the Chimney, a cave mouth
 * on the mountain's lower shoulder, and climbs round three bands of crag to
 * the cairn on the top, where Mew watches the storm. It is drawn as FireRed
 * draws Route 23's climb and Mt. Ember's summit path: a framed corridor
 * switching back across the face of the mountain, each band of crag running
 * out of the picture on both sides, one gap in each and the gaps on
 * alternate ends, so the way up is the long way.
 *
 * - **The shoulder**: the treeline under the first crag, the Chimney in its
 *   face, and a scree gully in the wood at the foot that is a way out of its
 *   own (the plan's Cloud Stair is at the top; without the gully the hunter's
 *   blind window would not cover the walk out from the foot,
 *   `hunterFlee.test.ts`).
 * - **The first shelf**: heather on a wide ledge of the mountain, the path
 *   along it under the second crag.
 * - **The second shelf**: the Storm Shelter, a refuge hut where a climber
 *   waits the weather out.
 * - **The summit**: the cairn on bare rock and short grass, Mew on its nub
 *   beside it, and the Cloud Stair going on over the top and down the far
 *   side, off the map.
 * - **Ledges** are the quick way back down - one off the summit, one off each
 *   shelf - and never a way up: a ledge only hops south.
 *
 * Every fight up here is in the rain (the district's places are `rain`), on
 * FireRed's climb-to-the-Plateau table (`summit`).
 *
 * The Greystone Caves' sixth floor, B5F, is this district's way in: it rides
 * in this file with the five floors above it and every ladder (as the other
 * mouths' districts carry them, so it passes its checks alone), and the hole
 * from B4F's far corner down to it (`greystoneDeep`).
 *
 * Filled on 1 December 2026, the fifth ring out from Mill Square: the
 * mountain nobody can walk up has a climbing season anyway. They come up
 * through the caves like everybody else. A base camp stands at the Chimney's
 * mouth, a rope team and a geologist work the first shelf, the Storm Shelter
 * has a weatherman outside it and a climber inside who is waiting for a clear
 * day, and the summit has a register by the cairn that nobody has signed
 * dry.
 */
import { plantCaveMouth } from '../../caves';
import type { MapcraftResult } from '../../report';
import { districtFile } from '../../stitch';
import { planLimits, startDistrict } from '../../worldPlan';
import { deepLife } from './caveLife';
import { caveLadders, chimneyLink, greystoneCaves, greystoneDeep } from './greystoneCaves';
import { withInside } from './insides';
import { GREYSTONE_VALE } from './plan';

export function stormcrown(): MapcraftResult {
  const p = startDistrict(GREYSTONE_VALE, 'stormcrown');

  // -- The mountain, drawn whole ------------------------------------------------
  // C is the crag, . short grass, g the heather the storm flattens, d the path,
  // = a ledge (it hops south), W rain standing in a hollow, T the treeline.
  // Three bands of crag run out of the frame on both sides; one gap in each,
  // on alternate ends, is the way up, so the path switches back across the
  // face: in at the Chimney, east along the shoulder, up the east gap, west
  // along the first shelf round the crag nose and the boulders, up the west
  // gap, east along the second shelf past the Storm Shelter, up the east gap
  // onto the summit and round the tor to the cairn. A narrow chute through
  // each band holds the ledges: the quick way back down, never a way up.
  p.draw(0, 0, [
    'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'TTCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCddCCCCCCCCCCCCCCCCCCCCTT',
    'TTCCCCCCCCCCCCCCCCCCCCCCCCCC.CCCCCCCCCCCddCCCCCCCCCCCCCCCCCCCCTT',
    'TTCCCCCCCCCCCCCCCCCCCCCCCCC....CCCCCCCCCddCCCCCCCCCCCCCCCCCCCCTT',
    'TTCCCCCCCCCCCCCCCCCCCCCC..........CCCCCCddCCCCCCCCCCCCCCCCCCCCTT',
    'TTCCCCCCCCCCCCCCCCCCC.................CCddCCCCCCCCCCCCCCCCCCCCTT',
    'TTCCCCCCCCCCCCCCCCC...ggggg...........ddddCCCCCCCCCCCCCCCCCCCCTT',
    'TTCCCCCCCCCCCCCCCC...gggggggg.........ddddCCCCCCCCCCCCCCCCCCCCTT',
    'TTCCCCCCCCCCCCCCC.....gggggg....CCCC..dd..CCCCCCCCCCCCCCCCCCCCTT',
    'TTCCCCCCCCCCCCCCC..............CCCCCC.dd....CCCCCCCCCCCCCCCCCCTT',
    'TTCCCCCCCCCCCCCCCC.............CCCCCCCdd.....CCCCCCCCCCCCCCCCCTT',
    'TTCCCCCCCCCCCCCCCCC....WWWW......CCCC.dd.....CCCCCCCCCCCCCCCCCTT',
    'TTCCCCCCCCCCCCCCCCCCC.WWWWWW..........dddddddddCCCCCCCCCCCCCCCTT',
    'TTCCCCCCCCCCCCCCCCCCCCWWWWWW........ggdddddddddCCCCCCCCCCCCCCCTT',
    'TTCCCCCCCCCCCCCCCCCCCCCWWWW........ggggggg.CCddCCCCCCCCCCCCCCCTT',
    'TTCCCCCCCCCCCCCCCCCCCCCCCCCCC....gggggCCCCCC.dd.CCCCCCCCCCCCCCTT',
    'TTCCCCCCCCCCCCCCCCCCCCCCCCCCCC....CCCCCCCCCC.dd.CCCCCCCCCCCCCCTT',
    'TTCCCCCCCCCCCCCCCCCCCCCCCCCCCC....CCCCCCCCCC.dd.CCCCCCCCCCCCCCTT',
    'TTCCCCCCCCCCCCCCCCCCCCCCCCCCCC....CCCCCCCCCC.dd.CCCCCCCCCCCCCCTT',
    'TTCCCCCCCCCCCCCCCCCCCCCCCCCCCC====CCCCCCCCCC.dd.CCCCCCCCCCCCCCTT',
    'TTCCCCCCCCCCCCCCCCCCCCCCCCCCCC......CCCCCCCC.dd.CCCCCCCCCCCCCCTT',
    'TTCCCCCCCCCCCCCCCCCCCCCCCCCCCC.......CCCC....dd....CCCCCCCCCCCTT',
    'TTCCCCCCCCCCCCCCCCCCCCCCCCCCCC........gggggg.dd.....CCCCCCCCCCTT',
    'TTCCCCCCCCCCCCCCCCCCCCCCCCCCCC.......ggggggggdd.........CCCCCCTT',
    'TTCCCCCCCCCCCCCCCC...CCCCCCCC.gggggggggggggggdd.........CCCCCCTT',
    'TTCCCCCCCCC.gggggg....CCCCCC.ggggggggggggggg.dd............CCCTT',
    'TTCCCCCCC.ggggggggg....CCCC....ggggggg.gggg..ddddddddd.....CCCTT',
    'TTCCCCCC..gggggggggg.........................ddddddddd....CCCCTT',
    'TTCCCCCC...gggggggg........ddddggggggdddddddddd...WWWWW...CCCCTT',
    'TTCCCCCCC.ddddddddddddddddddddggggggggddddddddd..WWWWWW..CCCCCTT',
    'TTCCCCCCCCddddddddddddddddddd..gggggggg..........WWWWW..CCCCCCTT',
    'TTCCCC....dd....................ggggg................CCCCCCCCCTT',
    'TTCCCC....ddCC.....................CCCCCCCCCCCCCCCCCCCCCCCCCCCTT',
    'TTCCCC....ddCCCCCCCC......CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCTT',
    'TTCCCC....ddCCCCCCCC======CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCTT',
    'TTCCCC....ddCCCCCCCC......CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCTT',
    'TTCCCC....ddCCCCCCC.......CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCTT',
    'TTCCC...ddddCCCCCCC............CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCTT',
    'TTCCC...dddd.CCCCCC..................CCCCCCCCCCCCCCCCCCCCCCCCCTT',
    'TTCCCC..dd....CCCC.....................CCCCCCCCggggggCCCCCCCCCTT',
    'TTCCCC..dd..gggggggggg................CCCCCCCCgggggggggg.CCCCCTT',
    'TTCCCCC.dd.gggggggggggg.................CCCC...gggggggg...CCCCTT',
    'TTCCCCCCdd............dddddddddddddddddddd................CCCCTT',
    'TTCCCCCCddddddddddddddddddddddddddddddddddddddddddddd....CCCCCTT',
    'TTCCCCCCddddddddddddddddggggggggg.......ddddddddddddd..CCCCCCCTT',
    'TTCCCCCCCCCCCC...gggggggggggggg............CCCCC...dd..CCCCCCCTT',
    'TTCCCCCCCCCCCCCCCCCCCCCCCCCCCCC.....CCCCCCCCCCCCCC.dd.CCCCCCCCTT',
    'TTCCCCCCCCCCCCCCCCCCCCCCCCCCCCC.....CCCCCCCCCCCCCC.dd.CCCCCCCCTT',
    'TTCCCCCCCCCCCCCCCCCCCCCCCCCCCCC=====CCCCCCCCCCCCCC.dd.CCCCCCCCTT',
    'TTCCCCCCCCCCCCCCCCCCCCCCCCCCCCC.....CCCCCCCCCCCCCC.dd.CCCCCCCCTT',
    'TTCCCCCCCCCCCCCCCCCCCCCCCCCCCCC.....CCCCCCCCCCCCCC.dd.CCCCCCCCTT',
    'TTCCCCCCCCCCCCCCCCCCCCCCCCCCCCC.....CCCCCCCCCCCCCC.dd.CCCCCCCCTT',
    'TTCCCCCCCCCCCCCCCCCCCCCCCCCCCCC.....CCCCCCCCCCCCCC.dd.CCCCCCCCTT',
    'TTTTTTTT...............CCCCCCC.......CCCCCCCCCCCCC.dd.TTTTTTTTTT',
    'TTTTTTTT................dd............ggggggggg....ddTTTTTTTTTTT',
    'TTTTTT...gggggggggg.....ddddddddddddddgggggggggddddd......TTTTTT',
    'TTTTTT..ggggggggggggg...ddddddddddddddggggggggdddddd......TTTTTT',
    'TTTTTTTTTT.ggggggg........TTTTTTTT......gggggTTTTTTTTTTTTTTTTTTT',
    'TTTTTTTTTT................TTTTTTTT........TTTTTTTTTTTTTTTTTTTTTT',
    'TTTTTTTTTT....TTTTTT......TTTTTTTT........TTTTTTTTTTTTTTTTTTTTTT',
    'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  ]);

  // The mountain runs out of the picture on three sides: its rim is crag to
  // the map's edge, where a wood would have stood it in a box of trees. Only
  // the treeline at its foot stays wood, as the peaks' frame below it is.
  const rim: [number, number][] = [];
  for (let y = 0; y < 54; y += 1) for (const x of [0, 1, 62, 63]) rim.push([x, y]);
  for (let x = 2; x < 62; x += 1) if (x < 40 || x > 41) rim.push([x, 0], [x, 1]);
  p.unlock(rim);
  for (const [x, y] of rim) p.put(x, y, 'C');

  // -- The Storm Shelter on the second shelf, and the cairn on the top ------------
  p.building('shed', 50, 23);
  p.building('strange-stone', 28, 5);
  // The weatherman's rain gauge, the shelter's store of rope and tins, and
  // the base camp's supplies, carried up through the caves a sack at a time.
  p.building('pot', 57, 28);
  p.building('barrel', 55, 22);
  p.building('crate-pair', 9, 55).building('sack', 12, 55).building('barrel', 20, 54).building('sack', 21, 55);
  p.building('rock', 12, 40).building('rock', 41, 46).building('rock', 18, 10);

  // -- The Chimney: the Greystone Caves' sixth floor comes out in the first crag --
  const mouth: [number, number] = [24, 54];
  plantCaveMouth(p, mouth);
  const cave = greystoneCaves();
  const deep = greystoneDeep(cave);
  const life = deepLife();

  const file = districtFile(GREYSTONE_VALE, 'stormcrown', p, {
    // The scree gully: a pocket in the treeline at the foot of the east gap,
    // where the scree runs off the mountain the steep way. The plan's way out,
    // the Cloud Stair, is over the top; without this one the hunter's blind
    // window would not cover the walk out from the shelves and the shoulder
    // (`hunterFlee.test.ts`), and here, under the first gap, it is in reach of
    // every part of the climb.
    exits: [{ x: 57, y: 56, name: 'Scree Gully', opens: { when: 'always' } }],
    dropIns: [],
    itemSpots: [
      { x: 55, y: 42 }, // the first shelf's east bay, past the boulders
      { x: 9, y: 27 }, // the second shelf's west end, under the summit's crag
      { x: 30, y: 6, hidden: true }, // under the cairn
      ...deep.secrets,
    ],
    extra: {
      // Every fight up here is in the storm: the summit and the shoulder are
      // named, and the crags between them are STORMCROWN itself, which the plan
      // rains on (`plan.ts`).
      districts: [
        { name: 'THE CAIRN', x: 2, y: 0, width: 34, height: 9, wildlife: 'summit', rain: true },
        { name: 'THE CLOUD STAIR', x: 36, y: 0, width: 26, height: 13, wildlife: 'summit', rain: true },
        { name: 'THE SUMMIT TARN', x: 2, y: 9, width: 34, height: 12, wildlife: 'summit', rain: true },
        { name: 'THE LONG STAIR', x: 36, y: 13, width: 26, height: 8, wildlife: 'summit', rain: true },
        { name: 'THE SECOND SHELF', x: 2, y: 21, width: 40, height: 12, wildlife: 'summit', rain: true },
        { name: 'THE SHELTER LEDGE', x: 42, y: 21, width: 20, height: 12, wildlife: 'summit', rain: true },
        { name: 'THE FIRST SHELF', x: 2, y: 33, width: 30, height: 14, wildlife: 'summit', rain: true },
        { name: 'THE CHIMNEY', x: 2, y: 47, width: 60, height: 15, wildlife: 'summit', rain: true },
      ],
      signs: [
        { x: 26, y: 55, lines: ['STORMCROWN', 'The path climbs round the three crags to the cairn.'] },
        { x: 37, y: 9, lines: ['THE CLOUD STAIR', 'Over the top, and down the far side out of the storm.'] },
        { x: 34, y: 7, lines: ['SUMMIT REGISTER', 'Signed by 41 climbers. Signed dry by none.', 'The last line is in pink crayon. It says MEW.'] },
        { x: 13, y: 55, lines: ['BASE CAMP', 'All parties sign out at the Chimney and sign back in. Please sign back in.'] },
        { x: 54, y: 25, lines: ['WEATHER STATION', "Today: storm. Tomorrow: storm. Records began with the first man up. He wrote 'storm'."] },
        ...life.signs,
      ],
      people: [
        // The place's local (`world/locals.ts`): their tale puts the whole of the place on THE MAP.
        { x: 55, y: 26, name: "OLD THUNDER", look: "hiker", facing: "left", local: true, lines: ["OLD THUNDER. Lightning's had me nine times up here. I've had it back twice. We're near enough even.", "One way up: under the whole mountain through the caves and out the Chimney. If you're here, you're mad. Welcome.", "Rain on every fight. Something small and pink watches from the Cairn. I leave it a sandwich. It leaves me the crusts.", "The Cloud Stair goes over the top. On a clear day you can see the whole vale. There's never been a clear day."] },
        {
          x: 49,
          y: 25,
          name: 'Climber',
          look: 'hiker',
          facing: 'right',
          lines: ['I came up for the view and the storm came with me.', 'Something small and pink watches from the cairn.'],
        },
        // The fill of 1 Dec 2026: the climbing season nobody is meant to have.
        { x: 24, y: 10, name: 'Summit Bagger', look: 'cooltrainer-woman', facing: 'down', lines: ['This is my two hundredth summit. It is the first one with a cat on it.', 'I did not see the cat. The register says MEW. I have written it in my book as MEW, with a question mark.'], beat: { everyMs: 3150, glances: ['down', 'right'] }, calls: ['Two hundred!'] },
        { x: 42, y: 11, name: 'Pilgrim', look: 'old-man', facing: 'left', lines: ['I have come to go over the Cloud Stair. My grandmother went over it. She sent a card.', 'It said WET.'], beat: { everyMs: 3850, glances: ['left', 'up'] } },
        { x: 55, y: 24, name: 'Weatherman', look: 'scientist', facing: 'down', lines: ['I read the gauge at noon. It says full. It has said full since I put it out.', 'I am writing a paper on the storm. It is very long. So is the storm.'], beat: { everyMs: 2750, glances: ['down', 'right'] }, calls: ['Still raining!'] },
        { x: 38, y: 28, name: 'Storm Chaser', look: 'cameraman', facing: 'down', lines: ['I have chased storms all over Kanto. This is the first one that chased me back.', 'The lightning hits the cairn every ninety seconds. Something up there seems to like it.'], beat: { everyMs: 2350, glances: ['down', 'up'] }, calls: ['There it goes!'] },
        { x: 21, y: 39, name: 'Geologist', look: 'scientist', facing: 'left', lines: ['Lightning glass. Where it strikes the scree it melts the stone into tubes. I collect them.', 'I have nine. I was hit for four of them.'], beat: { everyMs: 3450, glances: ['left', 'down'] } },
        { x: 35, y: 39, name: 'Rope Leader', look: 'camper', facing: 'left', lines: ['We are roped together for safety. If one of us goes, we all go. That is the safety.', 'Kev is at the other end of the rope. I think.'], beat: { everyMs: 2950, glances: ['left', 'up'] }, calls: ['Slack!'] },
        { x: 33, y: 39, name: 'Kev', look: 'picnicker', facing: 'right', lines: ['I am at the other end of the rope.', 'I am Kev. Kev is short for Kevina. Nobody up here has ever asked.'], beat: { everyMs: 3250, glances: ['right', 'down'] }, calls: ['Take in!'] },
        { x: 14, y: 59, name: 'Base Camp Cook', look: 'chef', facing: 'up', lines: ['Soup, or soup. The second one has been further up the mountain.', 'Everything up here tastes of rain. I have stopped putting salt in. The storm does it.'], beat: { everyMs: 2550, glances: ['up', 'right'] }, calls: ['Soup!'] },
        { x: 22, y: 6, name: 'Cairn Builder', look: 'black-belt', facing: 'right', lines: ['Every climber puts a stone on the cairn. I have put on a hundred and six.', 'It is the same stone. I take it home and bring it back. It has been up more often than anybody.'], beat: { everyMs: 4050, glances: ['right', 'down'] } },
        { x: 39, y: 59, name: 'Caver', look: 'poke-maniac', facing: 'up', lines: ['I came up the Chimney the wrong way round. There is a right way, apparently.', 'Six floors of cave and then it rains on you. Nobody warns you about the rain.'], beat: { everyMs: 2150, glances: ['up', 'left'] } },
        { x: 18, y: 55, name: 'Porter', look: 'worker-woman', facing: 'left', lines: ['Every sack up here came through the caves on somebody. Mostly on me.', 'They want a piano at the shelter next. I have told them about the Wreck. They do not listen.'], beat: { everyMs: 3650, glances: ['left', 'down'] } },
        {
          x: 6,
          y: 39,
          name: 'Cragsman',
          look: 'black-belt',
          facing: 'right',
          lines: ['The shelves go round the crags, one above the other.', 'The cairn is on the top. Mind the lightning.'],
        },
        ...life.people,
      ],
      trainers: [
        { x: 30, y: 41, name: 'Hiker Brann', team: 'breaker', look: 'hiker', facing: 'up', sight: 2, lines: ['Nobody climbs Stormcrown without a fight!'] },
        ...life.trainers,
      ],
      landmarks: [{ x: 52, y: 27, name: 'Storm Shelter', kind: 'spring' }, ...life.landmarks],
      // Mew, behind the cairn on the very top: the vale's legend.
      pokemon: [
        { x: 28, y: 3, species: 'mew', level: 50, legendary: true },
        // What lives in the storm: a Machop on the west shelf, an Electabuzz
        // out in the lightning, a Rhyhorn on the first shelf's east bay.
        { x: 21, y: 28, species: 'machop', level: 13 },
        { x: 30, y: 32, species: 'electabuzz', level: 14 },
        { x: 52, y: 43, species: 'rhyhorn', level: 13 },
        // The mountain's own in the storm: something electric on every shelf.
        { x: 26, y: 28, species: 'pikachu', level: 14, beat: { everyMs: 1250, roam: [[1, 0]] } },
        { x: 7, y: 32, species: 'voltorb' },
        { x: 28, y: 13, species: 'psyduck' },
        { x: 19, y: 10, species: 'fearow', level: 15 },
        { x: 36, y: 46, species: 'geodude', beat: { everyMs: 1550, roam: [[1, 0]] } },
        { x: 45, y: 43, species: 'mankey', beat: { everyMs: 1050, roam: [[-1, 0]] } },
        { x: 21, y: 58, species: 'machop', beat: { everyMs: 1850, roam: [[1, 0]] } },
        { x: 37, y: 59, species: 'geodude', level: 13 },
        { x: 42, y: 15, species: 'spearow' },
        { x: 55, y: 57, species: 'sandshrew' }, // at the gully's foot, where the scree comes down
        { x: 15, y: 26, species: 'primeape' },
        { x: 7, y: 42, species: 'geodude', level: 14 },
        { x: 55, y: 44, species: 'graveler', level: 15 },
        { x: 43, y: 10, species: 'pidgeotto', beat: { everyMs: 1950, roam: [[-1, 0]] } },
        ...life.pokemon,
      ],
      areas: [...cave.areas, deep.area],
      links: [chimneyLink(mouth), deep.hole, ...caveLadders(cave)],
    },
  });
  // The vale is the game's own map, so it is held to its limits: Mew is a legend.
  // The Storm Shelter: one climber has been in it a fortnight, waiting for a clear day.
  // He sits at the back of the nook behind the stool: stood in its mouth he was
  // the only way into it, which no townsperson may be (`mapStructure.testkit.ts`).
  const opened = withInside(file, 'storm', 'shed', 50, 23, 'The Storm Shelter', [
    { x: 5, y: 2, name: 'Waiting Climber', look: 'hiker', facing: 'down', lines: ['I am waiting for a clear day. I have been waiting a fortnight.', 'There are tins on the shelf. The ones without labels are a surprise. They are all beans.'] },
  ]);
  return { file: opened, notes: p.notes, limits: planLimits(GREYSTONE_VALE) };
}
