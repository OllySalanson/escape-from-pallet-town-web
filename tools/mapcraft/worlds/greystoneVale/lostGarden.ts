/**
 * THE LOST GARDEN, east of the Power Station: the station master's garden,
 * gone wild in a valley the cliffs closed off.
 *
 * The one idea: a walled garden nobody has tended for years, found from the
 * inside. There is no road in. The only way is the Falls Cave from behind the
 * dam (`fallsCave.ts`), and its mouth opens under the west cliff onto the old
 * garden walk, which runs east through what is left - past the overgrown beds
 * where the rarest grass Pokemon grow, round the fountain to the glasshouse in
 * the middle, and on to the gardener's lodge and the gate in the east wall,
 * the Gardener's Gate, which is the way out and never a way in. North of the
 * glasshouse the station master's berry trees stand in what were rows, and a
 * terrace drops back to the walk. South, through the long beds nobody has cut,
 * is a glade with one old tree in flower: the Old Bloom, where the Miracle
 * Seed is.
 *
 * Filled on 1 December 2026, the fifth ring out from Mill Square: a garden
 * nobody can find is never quite as lost as it looks. Miss Primrose's
 * regulars come in through the cave, all of them sworn to secrecy and none of
 * them keeping it - a painter at the fountain, a beekeeper in the orchard, a
 * boy after the kitchen garden's carrots, a botanist camped by the Old Bloom
 * for the day it flowers, and an orchid keeper in the glasshouse, which is
 * open again.
 */
import type { MapcraftResult } from '../../report';
import { plantCaveMouth } from '../../caves';
import { districtFile } from '../../stitch';
import { planLimits, startDistrict } from '../../worldPlan';
import { fallsCaveArea, fallsMouthLink } from './fallsCave';
import { GLASSHOUSE_ROOM, withInside } from './insides';
import { GREYSTONE_VALE } from './plan';

/** Where the Falls Cave comes out, at the foot of the west cliff. */
export const GARDEN_MOUTH = [8, 32] as const;

/**
 * The valley, a letter a lattice cell: T the wood, C the cliffs, . open ground.
 * The hill the cave runs through is wooded on top and shows its rock only
 * where it falls away - a face over the cave's step and another down the
 * orchard's side - and a band of the same rock is the terrace edge between
 * the orchard and the garden; the garden, the orchard above it, the lane up the east
 * side, the lodge by the gate and the long beds to the south are cut out of
 * the wood, so each is framed rather than set down in a field.
 */
const LAND = [
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTCTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTCTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTCC..........TTTTTTTTTTT',
  'TTTTTTTTTCC............TTTTTTTTT',
  'TTTTTTTTTCC...............TTTTTT',
  'TTTTTTTTTCC...............TTTTTT',
  'TTTTTTTTTCC...............TTTTTT',
  'TTTTTTTTTCC...............TTTTTT',
  'TTTTTTTTTCC...............TTTTTT',
  'TTTTTTTTTCCCCCCCCCCCCCC...TTTTTT',
  'TTTTTTTTTCC...............TTTTTT',
  'TTTTTTTTTCC...................TT',
  'TCCCCCCCCCC...................TT',
  'TT............................TT',
  'TT..........................TTTT',
  'TT..............................',
  'TT.....TTTT..................TTT',
  'TTT...TTTTT.................TTTT',
  'TTTTTTTTTTT.................TTTT',
  'TTTTTTTTTTT.............TTTTTTTT',
  'TTTTTTTTTTT............TTT..TTTT',
  'TTTTTTTTTTTTTTT............TTTTT',
  'TTTTTTTTTTTTTTT...........TTTTTT',
  'TTTTTTTTTTTTTTT...........TTTTTT',
  'TTTTTTTTTTTTTTT...........TTTTTT',
  'TTTTTTTTTTTTTTTTT........TTTTTTT',
  'TTTTTTTTTTTTTTTTTTT....TTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
];

export function lostGarden(): MapcraftResult {
  const p = startDistrict(GREYSTONE_VALE, 'lost-garden');
  p.cells(LAND);

  // -- The hill's south face, and the mouth of the Falls Cave in it: the way
  // in, opening on a step of worn sand with ferns grown up either side.
  p.block(2, 32, 14, 1, 'C');
  plantCaveMouth(p, GARDEN_MOUTH);
  p.draw(5, 33, [' dddddd', 'ddddddddd', ' ddddddd']);
  p.bedRows([33, 2, 4], [34, 2, 4], [35, 3, 4], [36, 4, 6], [37, 5, 9], [38, 7, 9]);
  p.building('rock', 12, 37).building('rock', 3, 38);

  // -- The garden walk, from the step to the west gate of the garden.
  p.road([[11, 34], [21, 34]]);
  p.bedRows([36, 13, 19], [37, 12, 20], [38, 14, 18]);

  // -- The orchard terrace: a band of rock above the garden, with two short
  // drops in it - the quick way down from the berry trees into the beds.
  p.put(27, 24, '.').put(28, 24, '.').put(29, 24, '.').put(30, 24, '.');
  p.ledge(27, 30, 25);
  p.put(38, 24, '.').put(39, 24, '.').put(40, 24, '.');
  p.ledge(38, 40, 25);

  // -- The garden: fenced on three sides with the terrace for its fourth,
  // a gate in each fence, the walk through the west and east gates.
  p.fenceLine([[22, 26], [22, 47], [45, 47], [45, 26]], {
    gaps: [[22, 34], [22, 35], [32, 47], [33, 47], [45, 34], [45, 35]],
  });
  // The court in front of the glasshouse, its paving cracked, the fountain
  // to one side of it, and the walk across.
  p.draw(27, 31, [
    '  PPPPPPPPPP',
    'PPPPPPPPPPPP',
    'PPPPPPPPPPPP',
    'PPPPPPPPPPPP',
    'PPPPPPPPPPP ',
    ' PPPPPPP    ',
  ]);
  p.road([[23, 34], [26, 34]], { letter: 'P' });
  p.road([[39, 34], [44, 34]], { letter: 'P' });
  p.building('stone-fountain', 34, 32);
  // The glasshouse at the head of the court.
  p.building('green-house', 30, 27);
  p.bushes([29, 30], [35, 30]);
  // A paved path south from the court to the south gate.
  p.road([[32, 37], [32, 46]], { letter: 'P' });
  // The beds, none like another: the big one by the west gate gone to tall
  // grass, a rose bed by the glasshouse, the kitchen garden, and a bench.
  p.bedRows([27, 24, 28], [28, 23, 28], [29, 23, 27], [30, 24, 26]);
  p.draw(37, 27, ['  fff ', ' ffffo', 'fff#ff', ' ff ff']);
  p.bedRows([38, 23, 29], [39, 23, 30], [40, 23, 31], [41, 24, 30], [42, 25, 29], [43, 26, 28]);
  for (const [x, y, kind] of [
    [24, 45, 'seedlings'], [25, 45, 'yellow-crop'], [26, 45, 'seedlings'], [27, 45, 'red-crop'],
    [24, 46, 'red-crop'], [25, 46, 'seedlings'], [26, 46, 'yellow-crop'], [27, 46, 'seedlings'],
  ] as const)
    p.building(kind, x, y);
  p.bedRows([39, 37, 42], [40, 36, 43], [41, 35, 43], [42, 36, 42], [43, 38, 41]);
  p.building('bench', 36, 37);
  p.flowers([30, 37], [35, 37], [43, 38], [43, 41]);

  // -- The orchard: the station master's berry trees in their two rows, in a
  // fenced plot with his potting shed above it, gone to grass at the corners.
  p.building('shed', 36, 10);
  p.fenceLine([[22, 14], [41, 14], [41, 22], [22, 22], [22, 14]], {
    gaps: [[41, 17], [41, 18], [28, 22], [29, 22], [39, 22], [33, 14], [34, 14]],
  });
  p.road([[23, 17], [46, 17]]);
  p.bedRows([15, 23, 24], [16, 23, 23], [20, 36, 40], [21, 34, 40], [11, 23, 27], [12, 22, 28], [13, 24, 27]);
  p.draw(30, 20, ['#']);
  p.flowers([44, 12], [45, 21], [25, 23], [36, 23]);

  // -- The lane up the east side from the walk to the orchard.
  p.road([[47, 17], [47, 33]]);

  // -- The walk east, past the lodge, bending down to the gate in the wall.
  p.road([[46, 34], [52, 34], [52, 36], [62, 36]]);
  p.building('green-cottage', 52, 28);
  // The lodge's yard: a fence round the woodpile, and a gap onto the walk.
  p.fenceLine([[50, 27], [58, 27], [58, 32]], { gaps: [[58, 31]] });
  p.building('log', 49, 29);
  p.flowers([50, 31], [51, 32]);
  // The lodge's pond, south of the walk, with its reeds.
  p.block(48, 39, 6, 4, 'W');
  p.bedRows([38, 53, 55], [40, 54, 55], [41, 54, 55], [43, 47, 50]);
  p.building('rock', 56, 39);

  // -- The long beds and the Old Bloom: south from the garden gate, a path
  // through grass nobody has cut, to a glade with one old tree in flower.
  p.road([[32, 48], [32, 52], [42, 52], [42, 54], [46, 54]]);
  p.bedRows(
    [48, 30, 31], [49, 30, 31], [50, 29, 31], [51, 30, 31],
    [48, 34, 41], [49, 34, 43], [50, 35, 44], [54, 34, 41], [55, 35, 42], [56, 36, 40],
  );
  p.building('tree', 47, 50);
  p.block(47, 50, 3, 1, '#'); // thicket under its crown, so nobody stands hidden there
  p.draw(44, 49, ['ff', 'f']);
  p.draw(50, 52, [' f', 'ff', 'f ']);
  p.bedRows([56, 40, 46], [57, 41, 47], [55, 48, 50], [56, 47, 51]);

  const file = districtFile(GREYSTONE_VALE, 'lost-garden', p, {
    dropIns: [],
    itemSpots: [
      { x: 48, y: 53, prize: 'miracle-seed' }, // under the Old Bloom
      { x: 35, y: 12, hidden: true }, // at the end of the orchard's top row
      { x: 55, y: 41, hidden: true }, // in the reeds past the lodge's pond
    ],
    extra: {
      landmarks: [{ x: 32, y: 31, name: 'The Glasshouse', kind: 'herbs' }],
      people: [
        // The place's local (`world/locals.ts`): their tale puts the whole of the place on THE MAP.
        { x: 11, y: 38, name: 'Fern Collector', look: 'bug-catcher', facing: 'right', lines: ['There are ferns by this step that grow nowhere else. I will not tell you which ones.', 'Miss Primrose made me promise not to tell anyone about the garden. I have only told my mum. And her friends.'], beat: { everyMs: 2650, glances: ['right', 'down'] } },
        { x: 41, y: 32, name: 'Painter', look: 'man', facing: 'left', lines: ['I am painting the glasshouse. I have been painting it for three years.', 'Every time I finish, something has grown over it. I have started painting faster.'], beat: { everyMs: 3550, glances: ['left', 'down'] }, calls: ['Hold still, ivy!'] },
        { x: 35, y: 39, name: 'Old Couple', look: 'old-woman', facing: 'up', lines: ['We courted in this garden, sixty years ago. Through the cave, both ways. We were younger.', 'Bert is asleep on the bench. Bert has been asleep on this bench since our anniversary. He says it is tradition.'], beat: { everyMs: 3950, glances: ['up', 'left'] } },
        { x: 29, y: 45, name: 'Scrumper', look: 'little-boy', facing: 'left', lines: ['I am not taking the carrots. I am counting them. There are fewer than when I started.', 'If anyone asks, a POKéMON did it. A big one. With my shoes on.'], beat: { everyMs: 2250, glances: ['left', 'up'] }, calls: ['Not me!'] },
        { x: 40, y: 11, name: 'Beekeeper', look: 'worker', facing: 'right', lines: ['The bees found this garden before we did. They do not like visitors. Neither do I. You are fine.', "Honey from the station master's roses. I sell it in Millbrook as 'local'. It is very local. Nobody can find it."], beat: { everyMs: 3150, glances: ['right', 'down'] }, calls: ['Easy, girls!'] },
        { x: 27, y: 21, name: 'Berry Picker', look: 'picnicker', facing: 'up', lines: ["Miss Primrose lets me pick if I leave her the SITRUS. I leave her the SITRUS. I take the rest.", 'The SCYTHER watches me pick. It has never said anything. It does not need to.'], beat: { everyMs: 2850, glances: ['up', 'right'] } },
        { x: 50, y: 15, name: 'Postman', look: 'youngster', facing: 'down', lines: ['I have a parcel for this address. There is no road to this address.', 'I came through the cave. Behind a waterfall. For a parcel. It is seeds.'], beat: { everyMs: 2450, glances: ['down', 'left'] }, calls: ['Parcel!'] },
        { x: 56, y: 31, name: 'Woodcutter', look: 'heavy-man', facing: 'left', lines: ['I cut the wood for the lodge stove. There is a lot of wood. There is one stove.', 'Rowan says the beds are his pride. I say the woodpile is mine. We do not talk about it.'], beat: { everyMs: 3350, glances: ['left', 'up'] } },
        { x: 47, y: 40, name: 'Pond Dipper', look: 'tuber-girl', facing: 'right', lines: ['I am dipping for things in the pond. I have found a boot, a cup and a GOLDEEN that wanted the boot back.', 'The sign says no fishing. This is dipping.'], beat: { everyMs: 1950, glances: ['right', 'down'] }, calls: ['Got one!'] },
        { x: 51, y: 48, name: 'Botanist', look: 'scientist', facing: 'down', lines: ['The Old Bloom flowers once a year and nobody has seen it do it. I am going to see it do it.', 'I have been here since spring. I have a tent. I had a tent. The SCYTHER had a look at the tent.'], beat: { everyMs: 3750, glances: ['down', 'left'] } },
        { x: 48, y: 57, name: 'Bloom Watcher', look: 'old-woman', facing: 'up', lines: ['I saw it flower once. I was nine. It smelled of every summer at once.', 'He has been here since spring, that botanist. I have been here since nine.'], beat: { everyMs: 4150, glances: ['up', 'right'] } },
        { x: 49, y: 25, name: "MISS PRIMROSE", look: "beauty", facing: "down", local: true, lines: ["MISS PRIMROSE. Father was station master. He made this garden for Mother and walled it so nobody would find it.", "The Glasshouse was his. The roses were hers. The berry trees are mine. The boulders were here first. They're nobody's.", "Behind the falls, through the cave, stones on the plates: the only way in. Father thought of everything but visitors.", "The Old Bloom flowers once a year. You've come on a good day. Every day is a good day in here."] },
      ],
      signs: [
        { x: 21, y: 33, lines: ["STATION MASTER'S GARDEN", 'Please keep to the paths.'] },
        { x: 43, y: 15, lines: ['BEES', 'Please do not annoy the bees. The bees have not been told about you either.'] },
        { x: 46, y: 41, lines: ['THE LODGE POND', 'No fishing. The fish have been here longer than the rule.'] },
        { x: 39, y: 51, lines: ['THE OLD BLOOM', 'Flowers once a year. Nobody knows which day. Several people are waiting.'] },
      ],
      berryTrees: [
        { x: 26, y: 15, berry: 'oran' },
        { x: 30, y: 15, berry: 'pecha' },
        { x: 36, y: 15, berry: 'sitrus' },
        { x: 39, y: 15, berry: 'aspear' },
        { x: 25, y: 20, berry: 'cheri' },
        { x: 29, y: 20, berry: 'rawst' },
        { x: 33, y: 20, berry: 'oran' },
      ],
      trainers: [
        {
          x: 52,
          y: 32,
          name: 'Gardener Rowan',
          team: 'orchardist',
          look: 'straw-hat',
          facing: 'down',
          sight: 2,
          lines: ['These beds were the station master\'s pride. Mind where you tread!'],
        },
      ],
      districts: [
        { name: 'THE OLD BLOOM', x: 40, y: 47, width: 16, height: 12, wildlife: 'garden' },
        { name: 'THE CAVE STEP', x: 2, y: 32, width: 20, height: 10, wildlife: 'garden' },
        { name: 'THE GLASSHOUSE COURT', x: 22, y: 26, width: 24, height: 12, wildlife: 'garden' },
        { name: 'THE KITCHEN BEDS', x: 22, y: 38, width: 24, height: 10, wildlife: 'garden' },
        { name: 'THE ORCHARD', x: 22, y: 10, width: 20, height: 13, wildlife: 'garden' },
        { name: 'THE EAST LANE', x: 42, y: 10, width: 10, height: 16, wildlife: 'garden' },
        { name: 'THE LODGE', x: 49, y: 26, width: 13, height: 10, wildlife: 'garden' },
        { name: 'THE LODGE POND', x: 46, y: 37, width: 12, height: 8, wildlife: 'garden' },
        { name: 'THE LONG BEDS', x: 28, y: 47, width: 12, height: 12, wildlife: 'garden' },
      ],
      // What the garden grew while nobody was looking: a Tangela at the foot
      // of the Old Bloom's glade and an Oddish in its flowers, an Exeggcute
      // under the west wall, a Butterfree over the beds, and a Scyther on the
      // orchard lawn, out of the grass so it can be seen - the rarest thing
      // standing in the vale outside the safari marsh.
      pokemon: [
        { x: 41, y: 58, species: 'tangela', level: 12 },
        // The fill of 1 Dec 2026: what else the garden grew, and who keeps it.
        { x: 10, y: 37, species: 'paras' },
        { x: 24, y: 31, species: 'bellsprout', level: 11 },
        { x: 40, y: 44, species: 'gloom', level: 13 },
        { x: 43, y: 13, species: 'beedrill', beat: { everyMs: 1150, roam: [[1, 0]] } },
        { x: 55, y: 33, species: 'growlithe', beat: { everyMs: 1450, roam: [[1, 0]] } },
        { x: 54, y: 39, species: 'psyduck', level: 12 },
        { x: 37, y: 51, species: 'venonat', level: 12, beat: { everyMs: 1750, roam: [[1, 0]] } },
        { x: 50, y: 54, species: 'oddish', level: 11 },
        { x: 6, y: 39, species: 'exeggcute', level: 11 },
        { x: 41, y: 45, species: 'butterfree', level: 12 },
        { x: 29, y: 12, species: 'scyther', level: 14 },
        { x: 50, y: 21, species: 'pidgeotto', level: 12 },
      ],
      areas: [fallsCaveArea()],
      links: [fallsMouthLink('garden', GARDEN_MOUTH)],
    },
  });
  // The glasshouse, still warm, and somebody still in it: out on the open
  // floor, not in the aisle between the pots, where she was the only way into
  // the corner behind her (`mapStructure.testkit.ts`).
  const opened = withInside(file, 'garden', 'green-house', 30, 27, 'The Glasshouse', [
    { x: 6, y: 7, name: 'Orchid Keeper', look: 'beauty', facing: 'down', lines: ['The orchids are the station master\'s. They have outlived him, and the roof, and two of the walls.', 'Do not touch the big one. It is not an orchid. We do not know what it is.'] },
  ], { room: GLASSHOUSE_ROOM });
  return { file: opened, notes: p.notes, limits: planLimits(GREYSTONE_VALE) };
}
