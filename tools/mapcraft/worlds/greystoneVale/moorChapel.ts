/**
 * THE MOOR CHAPEL, on the fell west of High Moor: a far place, reached only
 * after dark.
 *
 * The one idea: a ruined chapel on a fell, in a fog that lifts only after
 * dark - its graveyard, its crypt and its ghosts. The sheep track nobody signs
 * leaves the shepherd's clearing on High Moor and runs west through the wood;
 * by day the fog turns it back (a night track, `gates.ts`), and on a night raid
 * it comes out at the Lantern Cross, at the head of the fell. From the cross
 * the track drops through the heather, under the crags, to the chapel on its
 * knoll - FireRed's own Pokemon Tower - with the graveyard walled round it,
 * and the old corpse road the drovers carried their dead along leaves by the
 * lych gate, west off the fell and out of the vale. Under the chapel's floor is
 * the crypt, the one place a raid meets Ghost Pokemon on every step, and what
 * the drovers buried with their dead, and the Spell Tag.
 *
 * Filled on 1 December 2026, the fifth ring out from Mill Square: the fell is
 * a far place a raid finds only at night, and at night it is busy. Old Ned is
 * being carried up the corpse road to the chapel, the old way, as he asked;
 * the churchyard keeps a vigil for him; and the fell has its regulars - a
 * man who fishes the tarn after midnight, a photographer whose pictures come
 * out with one person too many, two youngsters on a dare at the lych gate,
 * and a drover still bringing his flock down to a fair that ended a long time
 * ago. The bothy he never got back to has its door open.
 */
import type { MapFileArea, MapFileLink } from '../../../../src/game/world/mapFile';
import { TOWER_GROUND } from '../../../../src/game/world/tileset/insideTileset';
import type { MapcraftResult } from '../../report';
import { districtFile } from '../../stitch';
import { planLimits, startDistrict } from '../../worldPlan';
import { BOTHY_ROOM, withInside } from './insides';
import { GREYSTONE_VALE } from './plan';

/**
 * The fell as it is drawn, a letter a tile: T the wood, C the crags, . the
 * fell's grass, g heather, W the tarn, d the corpse road. Everything stands
 * along the one road the drovers carried their dead on: in off the sheep
 * track at the Lantern Cross, west along a corridor under the crags with the
 * heather either side, round the tarn at the crags' west foot, south past the
 * chapel's door and the graveyard's lych gate, and west out of the vale. The
 * wood frames every side, on whole lattice cells so its trees are whole.
 */
const GROUND = [
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCTTTTTTTTTTTTTTTT',
  'TTTTTTTTCCCCCCCCCCCCCCCC......CCCCCCCC..........TTTTTTTTTTTTTTTT',
  'TTTTTTTTCCCCCCCCCCCCC....ggggg..CCCC.......ggg..TTTTTTTTTTTTTTTT',
  'TTTTTTTTCCCCWWWWCCC....gggggggg..........gggggg.TTTTTTTTTTTTTTTT',
  'TTTTTTTTCCCWWWWWW.....gggggggggg.......gggggggg.TTTTTTTTTTTTTTTT',
  'TTTTTTTTCCWWWWWWW.....ggggggggggg.....gggggggg..TTTTTTTTTTTTTTTT',
  'TTTTTTTTCCWWWWWWW......ggggggggg..ddddddddddddddddTTTTTTTTTTTTTT',
  'TTTTTTTT..WWWWWW.........ggggg....dddddddddddddddd..............',
  'TTTTTTTT..ggggggg..ddddddddddddddddddddddddddddddd..............',
  'TTTTTTTT...gggg....dddddddddddddddddd.......dd..TTTTTTTTTTTTTTTT',
  'TTTTTTTT...........dddddddddddddddddd.......ddggTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTT.....ddd............TT........ddggTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTggg..ddd............TT........ddggTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTgggg.ddd............TT........ddggTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTgggg.ddd............TT........ddggTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTgggg.ddd............TT........dd.gTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTgggg.ddd............TT..dddddddd..TTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTgggg.ddd............TT..dddddddd..TTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTgggg.ddd............TT..dd........TTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTgggg.ddd............TT..ddggggg...TTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTgggg.ddd............TT..ddgggggg..TTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTgggg.ddd............TT..dd.ggggg..TTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTggg..ddd............TT..dd..ggg...TTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTgg...ddd............TT..dd..TTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTT.....ddd............TT..ddggTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTT.....ddd............TT..ddggTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTT.....ddd............TT..dd..TTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTT.....ddd............TTTTddTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTdddddddddddddddddddd............TTTTddTTTTTTTTTTTTTTTTTTTTTTTT',
  'dddddddddddddddddddddd........TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'dddddddddddddddddddddd........TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTT..gggggg......TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTT...gggggggg...TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
];

/** Where FireRed's Pokemon Tower stands, and so the tile in front of its door. */
const CHAPEL = { x: 24, y: 23 } as const;
const CHAPEL_DOOR = { x: CHAPEL.x + 3, y: CHAPEL.y + 7 } as const;

/** The nave: FireRed's Pokemon Tower's ground floor, quiet, its pews of graves either side of the aisle. */
const NAVE: MapFileArea = {
  id: 'moor-chapel-nave',
  name: 'Moor Chapel',
  kind: 'tower',
  style: 'tower',
  width: 24,
  height: 20,
  ground: TOWER_GROUND,
  buildings: [
    // The two statues either side of where the altar was, as Lavender's top floor stands them.
    { x: 9, y: 2, kind: 'tower-statue' },
    { x: 13, y: 2, kind: 'tower-statue' },
    // Pews of graves either side of the aisle.
    ...[6, 7, 8, 9, 13, 14, 15, 16].flatMap((x) => [
      { x, y: 7, kind: 'tower-grave' as const },
      { x, y: 11, kind: 'tower-grave' as const },
    ]),
    ...[7, 8, 9, 13, 14, 15].map((x) => ({ x, y: 15, kind: 'tower-grave' as const })),
  ],
};

/**
 * Where FireRed's Pokemon Tower 3F stands its graves, cell for cell: the maze
 * Game Freak drew round its stairs up on the east, which are where the crypt's
 * are. All but the one over the stairs: FireRed's 3F has wall beside it where
 * every tower floor here has the ground floor's, so it would seal a tile in.
 */
const TOWER_3F_GRAVES: readonly (readonly [number, number])[] = [
  [8, 4], [6, 6], [7, 6], [8, 6], [9, 6], [10, 6], [11, 6], [12, 6], [13, 6], [14, 6], [15, 6],
  [16, 6], [17, 6], [18, 6], [6, 7], [6, 8], [17, 8], [6, 9], [10, 9], [11, 9], [12, 9],
  [16, 9], [6, 10], [10, 10], [11, 10], [12, 10], [16, 10], [6, 11], [16, 11], [6, 12], [16, 12],
  [19, 12], [20, 12], [6, 13], [10, 13], [11, 13], [12, 13], [13, 13], [14, 13], [15, 13], [16, 13],
  [18, 13], [19, 13], [4, 15], [5, 15], [6, 15], [17, 15], [18, 15], [6, 16], [9, 17], [10, 17],
  [11, 17], [12, 17], [13, 17],
];

/**
 * The crypt under the nave: the same round room, its own stairs up in the east
 * and nothing at its foot, its graves the maze FireRed's third floor is - and
 * the drovers' own, in gold, in the inner block where the grave goods are.
 */
const CRYPT: MapFileArea = {
  id: 'moor-chapel-crypt',
  name: 'The Crypt',
  kind: 'tower',
  style: 'tower',
  width: 24,
  height: 20,
  ground: TOWER_GROUND.map((row, y) => (y === 18 ? 'C'.repeat(24) : row)),
  buildings: TOWER_3F_GRAVES.map(([x, y]) => ({
    x,
    y,
    kind: x >= 10 && x <= 12 && (y === 9 || y === 10) ? ('tower-gold-grave' as const) : ('tower-grave' as const),
  })),
};

export function moorChapel(): MapcraftResult {
  const p = startDistrict(GREYSTONE_VALE, 'moor-chapel');
  p.draw(0, 0, GROUND);

  // -- The chapel in its churchyard beside the road: FireRed's own Pokemon
  // Tower, walled round with its graves in the fell's own post and rail, the
  // road's sand worn in at the gate and up to its door
  p.building('pokemon-tower', CHAPEL.x, CHAPEL.y);
  p.fenceLine([[22, 22], [33, 22]]).fenceLine([[33, 22], [33, 39]]).fenceLine([[22, 39], [33, 39]]);
  p.fenceLine([[22, 22], [22, 29]]).fenceLine([[22, 32], [22, 39]]);
  p.road([[22, CHAPEL_DOOR.y], [CHAPEL_DOOR.x - 1, CHAPEL_DOOR.y]]);
  // Graves in broken rows below the chapel and beside it, and the grass come
  // up between them
  p.bedRows([35, 25, 31], [36, 24, 32], [37, 24, 32], [38, 26, 31]);
  for (const [x, y] of [
    [31, 24], [32, 26], [31, 28],
    [25, 33], [26, 33], [27, 33], [29, 33], [30, 33], [31, 33],
    [24, 35], [25, 35], [27, 35], [28, 35], [29, 35], [31, 35],
    [25, 37], [26, 37], [28, 37], [30, 37], [31, 37],
  ] as const) {
    p.building('grave', x, y);
  }
  // The gold ones nearest the chapel door: the drovers who paid for theirs.
  p.building('gold-grave', 24, 32).building('gold-grave', 32, 32);

  // The Lantern Cross: the tower's statue in the corner of the crags and the
  // wood at the head of the fell, where the sheep track comes out of the trees.
  p.building('grave-statue', 47, 12);
  // -- The drove track south from the cross through the wood: the way the
  // flocks came down off the fell, past the drovers' bothy at its bend, where
  // they slept the night before the fair, and on to the gap they left by
  p.building('cottage', 38, 24);
  // The bothy's bit of ground: the woodpile behind it, and the chopping block.
  p.building('log', 39, 22).building('stump', 36, 24);

  // -- The night's furniture: what the vigil and the bearers brought with them
  p.building('pot', 32, 31); // the vigil's lantern
  p.building('dead-stump', 15, 22).building('rock', 18, 13).building('rock', 34, 13);
  p.building('round-boulder', 9, 21); // the tarn's own stone, which reads as a grave because it was one
  p.building('big-stump', 25, 42);

  // -- The night track: the sheep track's whole run through the wood is wood
  // by day, so the fog has turned it back before the fell is in sight, and a
  // way through on a night raid. Whole lattice cells, so by day it is whole
  // trees, as deep as a door may be wide.
  const nightTrack = { kind: 'night' as const, x: 48, y: 18, width: 12, height: 2 };
  // The track is a place of its own, the one the shepherd names, out to the
  // fell's edge: the door stops four tiles short of the seam (the opening is
  // ground), and those tiles are walked by day from the clearing, where the
  // plate named THE MOOR CHAPEL in a wood with the fog lines up - the one
  // place nothing on the moor is meant to point to (the vale's playtest, B5).
  const sheepTrack = { name: 'The Sheep Track', x: 48, y: 18, width: 16, height: 2 };

  const links: MapFileLink[] = [
    {
      ends: [
        { x: CHAPEL_DOOR.x, y: CHAPEL_DOOR.y, toward: 'up', look: 'door' },
        { area: NAVE.id, x: 11, y: 18, toward: 'down', look: 'mat' },
      ],
    },
    {
      ends: [
        { area: NAVE.id, x: 4, y: 10, toward: 'left', look: 'stairs-down' },
        { area: CRYPT.id, x: 18, y: 10, toward: 'right', look: 'stairs-up' },
      ],
    },
  ];

  const file = districtFile(GREYSTONE_VALE, 'moor-chapel', p, {
    dropIns: [],
    // The drove track's end, a gap in the wood the flocks went out by: the
    // fell's second way out, so a raid at the cross need not go round by the
    // corpse road.
    exits: [{ x: 38, y: 39, name: "Drovers' Gap", opens: { when: 'always' } }],
    itemSpots: [
      { x: 32, y: 38, hidden: true }, // in the churchyard's far corner
      { x: 40, y: 12 }, // under the crags
      { x: 12, y: 19, hidden: true }, // in the heather by the tarn, where the fisher keeps his flask
      { x: 43, y: 26 }, // by the bothy door
      // In the crypt: the Spell Tag where FireRed's third floor leaves its item,
      // and what else was left in the far corner.
      { area: CRYPT.id, x: 13, y: 2, prize: 'spell-tag' },
      { area: CRYPT.id, x: 7, y: 16 },
    ],
    extra: {
      doors: [nightTrack],
      areas: [NAVE, CRYPT],
      links,
      districts: [
        sheepTrack,
        { name: 'The Churchyard', x: 22, y: 22, width: 12, height: 18, wildlife: 'haunted' },
        { name: 'The Fell Tarn', x: 8, y: 12, width: 11, height: 10, wildlife: 'meadow' },
        { name: 'The Heather', x: 19, y: 12, width: 16, height: 7, wildlife: 'meadow' },
        { name: 'The Lantern Cross', x: 35, y: 12, width: 13, height: 6, wildlife: 'meadow' },
        { name: 'The Lych Gate', x: 14, y: 22, width: 8, height: 16, wildlife: 'meadow' },
        { name: 'The Corpse Road', x: 0, y: 38, width: 30, height: 6, wildlife: 'meadow' },
        { name: 'The Bothy Yard', x: 36, y: 22, width: 12, height: 8, wildlife: 'meadow' },
        { name: 'The Drove Track', x: 36, y: 30, width: 12, height: 10, wildlife: 'meadow' },
        { area: CRYPT.id, name: 'The Crypt', x: 0, y: 0, width: 24, height: 20, wildlife: 'haunted' },
      ],
      landmarks: [
        { area: CRYPT.id, x: 9, y: 9, name: 'Grave Goods', kind: 'grave' },
        { x: 23, y: 38, name: 'The Ossuary', kind: 'shrine' },
      ],
      signs: [
        { x: 37, y: 25, lines: ["DROVERS' BOTHY", 'The drovers slept here the night before the fair.'] },
        { x: 46, y: 15, lines: ['LANTERN CROSS', 'Lit for the drovers coming over the fell after dark.'] },
        { x: 21, y: 32, lines: ['THE MOOR CHAPEL', 'Erected in the memory of the drovers and their POKéMON.'] },
        { x: 12, y: 42, lines: ['THE CORPSE ROAD', 'West, off the fell.'] },
        { x: 18, y: 15, lines: ['THE TARN', 'No bathing. Something already is.'] },
        { x: 18, y: 29, lines: ['THE LYCH GATE', 'Bearers may rest the coffin here. Bearers may not leave it here.'] },
        { x: 31, y: 31, lines: ['HYMN PRACTICE', 'Midnight, every night. All welcome. All.'] },
        // The secret's clue (`world/secrets.ts`, THE SHADOW IN THE CRYPT): the
        // keeper's notice, inside the ring of stones by the way in.
        { area: CRYPT.id, x: 15, y: 8, secret: 'the-shadow-in-the-crypt', lines: ['KEEPER’S NOTICE', 'The shadow at the foot of the gold graves is nobody’s. Leave it be. It only gets up for a GHOST walking at your heel.'] },
      ],
      // Who keeps the churchyard by night: a Gastly at the fell's edge, and
      // the gravedigger who has stopped minding it.
      pokemon: [
        { x: 9, y: 20, species: 'gastly', level: 14 },
        // The night's company on the fell: bats off the crags, moths round the
        // lantern, the drovers' dog at the bothy, the hearse's Ponyta, a
        // Cubone come out of the churchyard, and a Gastly that drifts up and
        // down outside its wall as if it cannot find the gate.
        { x: 26, y: 12, species: 'zubat', level: 14, beat: { everyMs: 1150, roam: [[1, 0], [2, 0]] } },
        { x: 38, y: 13, species: 'zubat', level: 14, beat: { everyMs: 1350, roam: [[1, 0]] } },
        { x: 41, y: 14, species: 'venonat', level: 14, beat: { everyMs: 1750, roam: [[1, 0]] } },
        { x: 46, y: 29, species: 'growlithe', beat: { everyMs: 1450, roam: [[0, 1]] } },
        { x: 28, y: 41, species: 'ponyta', level: 15 },
        { x: 16, y: 36, species: 'gastly', level: 14, beat: { everyMs: 2050, roam: [[0, -1]] } },
        { x: 15, y: 30, species: 'cubone' },
        { x: 13, y: 20, species: 'poliwag', level: 14 },
        { x: 43, y: 33, species: 'venonat', level: 14 },
        { x: 17, y: 42, species: 'oddish', level: 14, beat: { everyMs: 1650, roam: [[1, 0]] } },
        // Under the chapel: a Haunter at the head of the crypt, the one the
        // channeler upstairs can feel, and a Cubone among the west graves.
        { area: CRYPT.id, x: 14, y: 4, species: 'haunter', level: 14 },
        { area: CRYPT.id, x: 3, y: 10, species: 'cubone', level: 14 },
        // The shadow on the floor at the foot of the gold graves, with nothing
        // to cast it: a Gengar, there every raid until it is had,
        // getting up only for a Ghost type in front (`world/secrets.ts`).
        { area: CRYPT.id, x: 11, y: 11, species: 'gengar', level: 25, secret: 'the-shadow-in-the-crypt' },
      ],
      people: [
        // The place's local (`world/locals.ts`): their tale puts the whole of the place on THE MAP.
        { x: 42, y: 29, name: "WIDOW MOTH", look: "channeler", facing: "left", local: true, lines: ["WIDOW MOTH. I light the lantern at the Cross each night so the drovers find the chapel. Dead, mind. They still come.", "The ghosts like a hymn. They don't know the words, and these days neither do I. We hum.", "The fog only lifts after dark, along the sheep track. Day folk never find us. Night folk never leave. You'll be fine.", "Something in the shadow of the crypt laughs at my jokes. Nobody else does."] },
        {
          x: 22,
          y: 13,
          name: 'Gravedigger',
          look: 'old-man',
          facing: 'down',
          lines: ['You only find this place at night, by the sheep track.', 'The Gastly do no harm. Mostly.'],
        },
        // The fill of 1 Dec 2026: Old Ned's last walk up the corpse road, and the fell's night regulars.
        { x: 23, y: 41, name: 'Undertaker', look: 'gentleman', facing: 'right', lines: ['We are taking Old Ned up to the chapel. He asked to go the old way. It is not the quick way.', 'The PONYTA knows the road. Ned taught it. He taught it to stop at the inn, as well, which has been a problem.'], beat: { everyMs: 3150, glances: ['right', 'up'] }, calls: ['Steady, now.'] },
        { x: 26, y: 40, name: 'Bearer', look: 'heavy-man', facing: 'right', lines: ['Ned was a big man. Ned is still a big man.', 'We rest at the lych gate. Then we rest at the chapel. Then we rest.'], beat: { everyMs: 2650, glances: ['right', 'left'] } },
        { x: 29, y: 30, name: 'Vigil Keeper', look: 'channeler', facing: 'down', lines: ['We keep a light for Old Ned until he is in. He was always late. He is late now.', 'Hymn practice is at midnight. The ones who come are very keen. Some of them come up out of the ground.'], beat: { everyMs: 3550, glances: ['down', 'left'] }, calls: ['Light for the late!'] },
        { x: 24, y: 33, name: 'Stonemason', look: 'worker', facing: 'right', lines: ['I carve the stones at night. In the day I cannot see who they are for.', 'This one says NED. I started it last Tuesday. Nobody had told me yet.'], beat: { everyMs: 2850, glances: ['right', 'down'] } },
        { x: 17, y: 15, name: 'Night Fisher', look: 'fisherman', facing: 'left', lines: ['The tarn bites best after midnight. Nobody has ever told me what bites.', 'I caught something with a face once. It was my face. I put it back.'], beat: { everyMs: 3950, glances: ['left', 'down'] }, calls: ['Got one! No.'] },
        { x: 33, y: 14, name: 'Ghost Photographer', look: 'cameraman', facing: 'down', lines: ['Every picture I take up here has one more person in it than I counted.', 'I took one of you a minute ago. You are standing next to yourself in it. Do not worry. It is probably the light.'], beat: { everyMs: 3050, glances: ['down', 'left', 'right'] }, calls: ['Hold still! Both of you.'] },
        { x: 46, y: 16, name: 'Late Drover', look: 'old-man', facing: 'left', lines: ['Evening. I am bringing the flock down for the fair. Have you seen the fair?', 'I have been bringing them a while. They are very good about it. They have not complained once.'], beat: { everyMs: 4150, glances: ['left', 'down'] }, calls: ['Hup! Hup!'] },
        { x: 18, y: 25, name: 'Youngster on a Dare', look: 'youngster', facing: 'down', lines: ['I bet her a POTION I would touch the chapel door.', 'I touched the fence. The fence is part of the chapel. That counts. It counts!'], beat: { everyMs: 2250, glances: ['down', 'right'] }, calls: ['I touched it!'] },
        { x: 17, y: 33, name: 'Lass on a Dare', look: 'lass', facing: 'up', lines: ['He touched the fence. It does not count.', 'If he goes in I will go in. If he goes in I am going home.'], beat: { everyMs: 2450, glances: ['up', 'right'] } },
        { x: 46, y: 31, name: 'Lost Hiker', look: 'hiker', facing: 'left', lines: ['I came up for the sunset. That was a while ago.', 'Every path up here goes to the chapel. I have been to the chapel four times. They are very nice about it.'], beat: { everyMs: 3350, glances: ['left', 'up'] } },
        {
          area: NAVE.id,
          x: 18,
          y: 7,
          name: 'Channeler',
          look: 'channeler',
          facing: 'left',
          lines: ['I am a CHANNELER.', 'There are spirits up to mischief.', 'I sense them under the floor.'],
        },
        {
          area: NAVE.id,
          x: 5,
          y: 14,
          name: 'Mourner',
          look: 'old-woman',
          facing: 'up',
          lines: ['I came to pray for my dearly departed CLEFAIRY.', 'Sniff!'],
        },
      ],
    },
  });
  // The bothy the drovers slept in: one of them never got up for the fair.
  const opened = withInside(file, 'chapel', 'cottage', 38, 24, "The Drovers' Bothy", [
    { x: 3, y: 3, name: 'Sleeping Drover', look: 'camper', facing: 'down', lines: ['Mm. Is it the fair? Wake me for the fair.', 'Zzz... the flock knows the way... zzz...'] },
  ], { room: BOTHY_ROOM });
  // The crypt's prize is the game's own map's: checked alone, it is held to the vale's limits.
  return { file: opened, notes: p.notes, limits: planLimits(GREYSTONE_VALE) };
}

/** For `look.mts`: the district alone. */
export default moorChapel;
