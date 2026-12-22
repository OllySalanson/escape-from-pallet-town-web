/**
 * MILLBROOK, Greystone Vale's village and front door, where a new game lands.
 *
 * The one idea: every road starts here, and the brook runs through all of it.
 * Four roads meet at Mill Square - the Westward Road in from the west, the drove
 * road down from the moor, the road east to The Crossing and the lane south to
 * the marsh - and the brook comes out of the millpond past the mill, under the
 * two east streets and along the foot of the village to Tom's pool. You land on
 * the square on market day.
 *
 * It was redrawn on 30 October 2026 because the vale felt sparse beside the
 * harbour: a screen here held 44 kinds of tile and one figure, where a screen of
 * the harbour holds 114 and five. So the rule it is drawn to is the harbour's
 * rule. **Every screen holds a place, the place is doing something, and somebody
 * is there.** The mill has a yard with the day's sacks in it; the allotments
 * are dug and somebody is digging them; the orchard has pickers and berries you
 * can take; the lane south goes past a woodcutter's glade and the drove road
 * past a pound with a Tauros in it, where both were twenty tiles of sand between
 * ruled walls of pine. There are things to find, and the people say where:
 * Hazel's walled garden behind the Cut tree, the stones across the pool, a coin
 * purse the Square's notice board is offering a reward for.
 *
 * The hand is the harbour's too: a stone square, earth streets, broadleaves in
 * the open with the pines as the wood behind them, and a wood whose edge comes
 * in and out (`OUTLINE`) rather than a ruled frame. People and Pokemon stand on
 * open ground and walk a small beat, never in a street two tiles wide, because
 * a figure is a wall to a walk out.
 */
import type { MapFile, MapFileOutdoorBuildingKind } from '../../../../src/game/world/mapFile';
import type { MapcraftResult } from '../../report';
import { districtFile } from '../../stitch';
import { planLimits, startDistrict } from '../../worldPlan';
import { STORE_ROOM, type InsideExtras, withInside } from './insides';
import { GREYSTONE_VALE } from './plan';

/**
 * Where the wood stands, a letter a lattice cell (two tiles square): T wood, .
 * cleared. Drawn first so everything else stands on it: the village's own edge
 * comes in and out, and the four roads leave it through places of their own.
 */
const OUTLINE = [
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTT.........TTTTTTTTTTT',
  'TTTTTTTTTTTT..........TTTTTTTTTT',
  'TTTTTTTTTTTT..........TTTTTTTTTT',
  'TTTTTTT.....................TTTT',
  'TTTTTT.......................TTT',
  'TTTTT........................TTT',
  'TTTT.........................TTT',
  'TTTTT.........................TT',
  'TTTTT.........................TT',
  'TTTTT........................TTT',
  'TTTT.........................TTT',
  'TTT..........................TTT',
  'TT............................TT',
  'TT............................TT',
  'TT............................TT',
  'TT............................TT',
  'TT...........................TTT',
  'TTT..........................TTT',
  'TTTTT........................TTT',
  'TTTTT.......................TTTT',
  'TTTTT.......................TTTT',
  'TTTTTT......................TTTT',
  'TTTTTTT.....................TTTT',
  'TTTTTTT.....................TTTT',
  'TTTTTTTT....................TTTT',
  'TTTTTTTT.............T.......TTT',
  'TTTTT...T........T...T.......TTT',
  'TTTTT................T.......TTT',
  'TTTTT...T........T...T.......TTT',
  'TTTTTTTTT.TTTTTTTTTT.TTTTTTTTTTT',
  'TTTTTTTTT.TTTTTTTTTTTTTTTTTTTTTT',
];


export function millbrook(): MapcraftResult {
  const p = startDistrict(GREYSTONE_VALE, 'millbrook');
  p.cells(OUTLINE);

  /** A broadleaf with thicket under its crown, so nobody stands hidden under one. */
  const tree = (x: number, y: number, kind: 'tree' | 'tree-2' = 'tree') => {
    p.building(kind, x, y);
    p.block(x, y, 3, 1, '#');
  };
  /** A thing stood on whatever ground is there, rather than on a lot of lawn. */
  const stand = (kind: MapFileOutdoorBuildingKind, x: number, y: number, lot = p.at(x, y) ?? '.') => {
    p.building(kind, x, y, { lot });
  };

  // -- The brook, from the millpond to Tom's pool ---------------------------------
  // Straight channels and plain pools, as FireRed draws water through a town. It
  // goes in before the streets so a street crosses it on a stone slab.
  p.pond(40, 9, 14, 7);
  p.block(48, 16, 2, 28, 'W');
  p.block(34, 44, 16, 2, 'W');
  p.pond(18, 44, 18, 7);
  p.block(30, 44, 20, 2, 'W');

  // -- The streets: earth, as the harbour's keepers' row is -------------------------
  p.road([[0, 30], [5, 30]]); // the Westward Road, in through the wood...
  p.road([[6, 30], [23, 30]], { letter: ',' }); // ...and the west street to the square
  p.road([[30, 0], [30, 7]]); // the drove road, down from the moor...
  p.road([[30, 8], [30, 25]], { letter: ',' }); // ...and the north street to the square
  p.road([[38, 30], [57, 30]], { letter: ',' }); // the east street...
  p.road([[58, 30], [62, 30]]); // ...and the road on to The Crossing
  // Where a street wears out into road it does so a tile at a time: a rule across a
  // road is where somebody stopped drawing.
  p.put(30, 8, 'd').put(31, 7, ',').put(31, 6, ',');
  p.put(6, 30, 'd').put(7, 30, 'd').put(5, 31, ',');
  p.put(58, 30, ',').put(59, 30, ',').put(57, 31, 'd');
  p.road([[10, 30], [10, 17], [29, 17]], { letter: ',' }); // Old Row, behind the cottages
  p.road([[32, 22], [52, 22], [52, 29]], { letter: ',' }); // Mill Lane, past the mill
  p.road([[34, 37], [34, 42], [14, 42]], { letter: ',' }); // the south street, to the purple house...
  p.road([[36, 42], [41, 42]], { letter: ',' }); // ...and to the Mart's forecourt
  p.block(42, 40, 6, 4, ',');
  // Where a street crosses the brook it goes over on stone.
  p.block(47, 22, 4, 2, 'M').block(47, 30, 4, 2, 'M');

  // -- The lane south: over the brook and straight down past the glade to the marsh ---
  // It runs straight, with the glade opening off it to the west: it used to bend
  // round a copse standing where the straight line went, which is a snag to walk.
  p.road([[40, 44], [40, 61]]);
  p.block(39, 44, 4, 2, 'M');

  // -- Mill Square, on market day ---------------------------------------------------
  // The square is where the four roads cross, so the crossing is kept clear: the
  // west and east streets run straight across it two abreast (rows 30-31), the
  // north street runs straight down through it (x 30-31), and the way out to the
  // south street (x 34-35) is open from the landing. You land just off the
  // crossing, in the corner between the north street and the south (32, 33),
  // never on a street's line: walking straight from a landing meets something
  // within four steps every way (`mapStructure.testkit.ts`), and from here that
  // is the stall above, the fountain to the west, the crate to the east and the
  // square's south edge - where on the crossing itself the north street ran
  // forty-nine tiles to the moor. Everything a market
  // has stands in the quarters between those lines, never at a street's mouth: the
  // stalls along the top by the Centre with their keepers on the lawn behind them,
  // the fountain in the south-west quarter with the children racing round it, the
  // notice board and the town map in the north-west, the sacks in the south-east.
  p.block(24, 26, 14, 11, 'M');
  stand('market-stall', 32, 26);
  stand('market-stall', 35, 26);
  stand('round-fountain', 26, 32);
  stand('barrels', 24, 26);
  stand('sack', 26, 26);
  stand('town-map', 28, 26);
  // The planter stands by the produce, never on the square's south-west corner:
  // there, with the bench to its west, the blue house's roof below and the
  // children racing on the fountain's west side, it shut the step west of the
  // fountain into a pocket a newcomer pushed at for half a minute of raid clock
  // (the non-gamer playtest, 3 Dec 2026).
  stand('planter', 37, 32);
  stand('produce-crate', 37, 33);
  stand('sack', 37, 35);

  // -- Old Row: the oldest cottages, their gardens behind them -----------------------
  p.building('grey-house', 12, 13);
  p.flowers([17, 15], [17, 16], [11, 16]);
  tree(14, 9, 'tree-2');
  p.building('house-flowers', 12, 25);
  p.building('orange-house', 19, 26);
  p.block(20, 30, 2, 1, ',');
  p.flowers([18, 28], [18, 29], [23, 28], [23, 29]);
  // Two gardens behind them: Ott's beans and the Marlows' washing green.
  p.yard(13, 20, 6, 5, { gates: [[15, 20], [16, 20]], inner: '.' });
  for (const x of [14, 15, 16, 17]) {
    stand('yellow-crop', x, 22);
    stand('red-crop', x, 23);
  }
  // The washing green stands a row up, gated onto Old Row, so the market's keepers
  // have a lawn two wide behind their stalls.
  p.yard(20, 19, 9, 5, { gates: [[22, 19], [23, 19]], inner: '.' });
  tree(25, 20);
  p.flowers([21, 20], [22, 22]);

  // -- The allotments, dug, with the tool shed at their back -------------------------
  p.yard(18, 8, 10, 8, { gates: [[20, 15], [21, 15]], inner: '.' });
  p.building('shed', 23, 9);
  for (const x of [19, 20, 21]) {
    stand('seedlings', x, 10);
    stand('yellow-crop', x, 12);
    stand('red-crop', x, 14);
  }
  for (const x of [23, 24, 25, 26]) stand('seedlings', x, 14);

  // -- The drove road's way in: the pound, the milestone and a place to sit ----------
  p.yard(24, 3, 5, 5, { gates: [[28, 4], [28, 5]], inner: '.' });
  stand('bench', 34, 5);
  p.flowers([37, 3], [38, 6]);
  tree(34, 10);
  tree(36, 13, 'tree-2');
  p.flowers([33, 12], [39, 11]);

  // -- The mill, on its pond, with the race down the side of it ----------------------
  p.building('warden-house', 42, 16);
  p.block(44, 21, 2, 1, ',');
  stand('barrels', 40, 17);
  stand('sack', 40, 19);
  stand('sack', 40, 20);
  stand('jetty', 44, 9, 'W');
  stand('wet-rock', 50, 11, 'W');
  p.flowers([33, 18]);
  p.building('house-door', 34, 17);
  p.block(35, 21, 2, 1, ',');
  // The yard over the race: the grain store, and the day's sacks waiting on a cart.
  p.building('shed', 51, 16);
  p.block(52, 20, 2, 2, ',');
  stand('crate-stack', 55, 17);
  stand('sack', 50, 16);
  stand('sack', 50, 17);
  stand('barrel', 55, 20);

  // -- East of the square: the Centre, and a house on the brook ---------------------
  p.building('pokemon-center', 38, 25);
  p.building('cottage', 43, 26);
  p.block(46, 29, 2, 1, ',');
  

  // -- The east gate: the keeper's cottage, on the road to The Crossing -----------------
  p.building('grey-house', 54, 24);
  p.put(59, 24, 'o').put(59, 25, 'o').put(59, 26, 'o').put(59, 27, 'o');
  stand('fence-post', 54, 29);
  stand('fence-post', 57, 29);
  stand('fence-post', 54, 32);
  stand('fence-post', 57, 32);

  // -- Past the brook, south of the street: Mrs Lark's prize flowers --------------------
  p.building('flower-house', 52, 34);
  p.block(53, 38, 2, 1, ',');
  p.flowers([50, 38], [51, 39], [55, 39], [50, 33]);
  stand('bench', 53, 40);

  // -- The village green, under the big tree -------------------------------------------
  tree(15, 32);
  p.flowers([13, 33], [19, 32], [22, 32]);
  stand('bench', 19, 35);

  // -- South of the green: the houses on the south street -------------------------------
  p.building('purple-house', 13, 37);
  p.block(15, 41, 2, 1, ',');
  p.building('blue-house', 20, 37);
  p.block(22, 41, 2, 1, ',');
  p.flowers([19, 39], [19, 40]);
  p.building('cottage', 29, 38);
  p.block(32, 41, 2, 1, ',');
  // What the square's stalls are stocked from.
  stand('crate-pair', 37, 37);
  stand('barrel', 39, 37);
  p.building('poke-mart', 44, 36);
  p.flowers([43, 36], [43, 37], [43, 38]);
  stand('bench', 44, 33);
  tree(39, 33, 'tree-2');

  // -- The foot of the village: Tom's pool and the reeds round it ------------------------
  stand('jetty', 24, 48, 'W');
  // The island, and the stones from the jetty's end out to it.
  p.block(27, 46, 4, 3, '.');
  p.put(25, 47, 'd').put(26, 47, 'd');
  p.flowers([30, 46], [27, 48]);
  stand('wet-rock', 32, 47, 'W');
  // The bed west of the millpond stops short of the bank: the two tiles beside
  // the water are the trodden way down to the woodcutter's glade, so the
  // woodcutter's ride - LINNET's race's Cut line - is dry from end to end.
  p.bedRows([46, 15, 15], [47, 14, 15], [48, 14, 15], [49, 15, 15], [51, 19, 29], [50, 36, 38], [49, 36, 38], [48, 37, 38]);
  p.flowers([36, 46], [37, 47], [16, 45]);
  stand('bench', 31, 52);

  // -- The orchard, behind its fence, on the lane -----------------------------------------
  // The gate is where the orchard's first row is clear: a tree straight inside it was a snag.
  p.yard(44, 46, 14, 14, { gates: [[44, 50], [44, 51]], inner: '.' });
  p.block(42, 50, 2, 2, ',');
  tree(46, 47);
  tree(52, 47, 'tree-2');
  tree(46, 53, 'tree-2');
  tree(52, 54);
  stand('crate-pair', 45, 57);
  stand('produce-crate', 55, 47);
  p.flowers([50, 51], [50, 52], [56, 52], [49, 57]);

  // -- The woodcutter's glade, where the lane bends ----------------------------------------
  p.road([[28, 56], [39, 56]], { letter: ',' });
  p.building('shed', 20, 54);
  p.block(21, 58, 2, 1, ',');

  stand('log', 26, 54);
  stand('log', 26, 55);
  stand('big-stump', 30, 54);
  stand('stump', 29, 59);
  stand('stump', 31, 59);
  stand('dead-stump', 33, 54);
  stand('log', 26, 53);

  // -- Hazel's garden: a walled patch behind the glade, kept for those with a Cut --------------
  // The one way in is the Cut tree, in a gap in the wood with a bush below it.
  p.put(16, 57, 'o').put(17, 57, 'o');
  p.flowers([10, 56], [15, 57], [10, 59], [15, 59]);
  stand('bench', 11, 54);

  // -- The woodcutter's ride: a gap in the wood out of the glade, grown shut --------------------
  // A small tree in it and a bush beside it; past them the ride runs south through
  // the pines into the reeds (Reedmere draws the rest).
  p.put(19, 60, 'o');

  // -- The camp on the Westward Road ----------------------------------------------------------
  stand('log', 5, 26);
  stand('stump', 8, 27);
  stand('log', 5, 34);
  p.flowers([8, 33], [7, 35]);

  // -- A wood's edge, thinning out: bushes where it meets the open ------------------------------
  p.bushes([10, 12], [12, 12], [10, 40], [11, 37], [54, 44], [56, 44], [42, 52], [42, 53]);
  p.bushes([58, 22], [57, 21], [56, 8], [50, 8]);

  const file = districtFile(GREYSTONE_VALE, 'millbrook', p, {
    dropIns: [{ x: 32, y: 33, name: 'Mill Square', description: 'The square where every road in the vale starts, on market day.' }],
    itemSpots: [
      { x: 20, y: 13 }, // between the allotment rows
      { x: 36, y: 50 }, // by the reeds
      { x: 54, y: 21, hidden: true }, // the yard's dropped coppers
      { x: 28, y: 47, hidden: true }, // the island, over the stones
      { x: 15, y: 55, hidden: true }, // Hazel's garden, behind the Cut tree
      { x: 23, y: 50 + 8, hidden: true }, // under the woodcutter's window
    ],
    extra: {
      doors: [
        { kind: 'cut-tree', x: 16, y: 56, width: 1, height: 1 },
        // The woodcutter's ride, out of the glade south into the reeds: LINNET's
        // race's shortcut, for whoever brings a Cut (`world/races.ts`).
        { kind: 'cut-tree', x: 18, y: 60, width: 1, height: 1 },
      ],
      signs: [
        { x: 9, y: 29, lines: ['MILLBROOK', 'Where every road in the vale starts.'] },
        { x: 37, y: 29, lines: ['MILL SQUARE', 'West: the Westward Road. North: the moor. East: The Crossing. South: Reedmere.', 'RACES: ask LINNET, by the alley off the south street. Nobody has beaten her yet.'] },
        { x: 39, y: 47, lines: ['South to REEDMERE', 'Down the lane, past the pool and the woodcutter.'] },
        { x: 33, y: 8, lines: ['North to HIGH MOOR', 'Up the drove road, past the Grey Stones.'] },
        { x: 27, y: 26, lines: ['NOTICES', 'LOST: one coin purse, at the mill, on Tuesday. Reward. Ask nobody. They\u2019ll only look for it.', 'FOR SALE: pond. Slightly used.', 'WANTED: somebody with a Cut to do Hazel’s hedge. It has been years.'] },
        { x: 51, y: 22 + 2, lines: ['MILL LANE', 'The mill is open. The miller is not, before noon.'] },
        { x: 19, y: 16, lines: ['THE ALLOTMENTS', 'Please do not eat the seedlings. This means you, Oddish.'] },
        { x: 43, y: 48, lines: ['THE ORCHARD', 'Pick what you like. Take what you can carry. The berries grow back.'] },
      ],
      people: [
        // The place's local (`world/locals.ts`): their tale puts the whole of the place on THE MAP.
        { x: 35, y: 35, name: "AUNTIE MAB", look: "old-woman", facing: "left", local: true, lines: ["AUNTIE MAB, love. Seventy years on this square. The whole vale has gone past me twice, and most of it waved.", "Four roads meet here: up to the moor, over to The Crossing, down to the mere, and the Westward Road out. All start here.", "Old Row's the oldest bit. Ott grows his beans there, and Mrs Marlow says they're hers. Forty years, that's been going.", "Everybody who ever left Millbrook was back by teatime. Mind you are too, love."] },
        // -- The square --------------------------------------------------------
        { x: 33, y: 25, name: 'Trader', look: 'woman', facing: 'down', lines: ['Fresh from the orchards over the river. Well. Over the road.', 'Two for one on the bruised ones. They\u2019re all bruised.'], beat: { everyMs: 3100, glances: ['down', 'left'] }, calls: ['Fresh apples!', 'Best in the vale!'] },
        { x: 25, y: 33, name: 'Ada', look: 'little-girl', facing: 'right', lines: ['There\u2019s a cave up in the peaks. Mum says it goes all the way to the sea.'], beat: { everyMs: 1700, roam: [[0, 1], [0, 2]], glances: ['right', 'up'] }, calls: ['Pip! Wait for me!', 'Not fair!'] },
        { x: 24, y: 34, name: 'Pip', look: 'little-boy', facing: 'right', lines: ['Race you to the fountain!', 'I always win. Ada says that doesn\u2019t count because I start closer.', 'My big sister LINNET races grown-ups, down by the alley. All the way to the mere. She always wins.'], beat: { everyMs: 1900, roam: [[0, -1], [0, 1]], glances: ['up'] }, calls: ['Can\u2019t catch me!', 'Race you!'] },
        { x: 34, y: 29, name: 'Old Peg', look: 'old-woman', facing: 'up', lines: ['Everything on that stall was cheaper before you got here.', 'Everything was cheaper before anybody got here.'], beat: { everyMs: 2900, glances: ['up', 'left', 'right'] }, calls: ['Daylight robbery.', 'How much for that?'] },
        { x: 36, y: 25, name: 'Stallholder', look: 'straw-hat', facing: 'down', lines: ['Apples from the orchard, down the lane past the brook.', 'Or pick them yourself. Everybody else does.'], beat: { everyMs: 3700, glances: ['left', 'right'] }, calls: ['Lovely carrots!', 'Turnips! Get your turnips!'] },
        // -- The mill and the lane -----------------------------------------------
        { x: 47, y: 21, name: 'Miller', look: 'worker', facing: 'down', lines: ['The pond turns the wheel all year. It would be nice if it paid as well.', 'The brook runs right through the village and comes out at Tom’s pool.'], beat: { everyMs: 2700, roam: [[-1, 0]], glances: ['left', 'up'] }, calls: ['Who left the sluice open?', 'Sacks for the Mart!'] },
        { x: 45, y: 10, name: 'Old Wick', look: 'fisherman', facing: 'down', lines: ['Nothing in this pond but Magikarp and regret.', 'Forty years I\u2019ve sat here. The Magikarp have sat here longer.'], calls: ['Shh. They can hear you.', 'Nearly had that one.'] },
        { x: 54, y: 20, name: 'Carter', look: 'heavy-man', facing: 'left', lines: ['I lost my purse somewhere round this yard. Don\u2019t tell the notice board.', 'Too late. It\u2019s told everyone.'], beat: { everyMs: 3300, glances: ['up', 'down'] }, calls: ['Anyone seen my purse?'] },
        // -- Old Row ---------------------------------------------------------------
        { x: 11, y: 15, name: 'Grandpa Ott', look: 'old-man', facing: 'right', lines: ['This is the oldest cottage in the vale.', 'When I was a boy there was snow on the peaks all summer.'], beat: { everyMs: 4100, roam: [[0, -1]], glances: ['down'] }, calls: ['Snow! All summer!', 'In my day...'] },
        { x: 22, y: 11, name: 'Digger', look: 'hiker', facing: 'down', lines: ['Dig, plant, chase off the Oddish. Dig, plant, chase off the Oddish.', 'It\u2019s a living. It\u2019s not a good one.'], beat: { everyMs: 2300, roam: [[0, 1]], glances: ['left', 'right'] }, calls: ['Oi! Off my seedlings!', 'Go on, shoo!'] },
        { x: 14, y: 21, name: 'Mrs Marlow', look: 'woman', facing: 'left', lines: ['I grow beans. Ott says he grows beans. Those are not beans.'], beat: { everyMs: 3500, roam: [[0, 1]], glances: ['right'] }, calls: ['Those are NOT beans.'] },
        { x: 21, y: 21, name: 'Fern', look: 'lass', facing: 'right', lines: ['There\u2019s a garden behind the woodcutter\u2019s, walled off by one small tree.', 'Old Hazel left it. Nobody with a Cut has been past in years.'], beat: { everyMs: 3900, roam: [[0, 1]], glances: ['up'] }, calls: ['Hazel\u2019s garden, past the logs.'] },
        // -- The green and the south street -----------------------------------------
        // NAN BIRCH stands in the one gap between the green's tree and its bench, so
        // her beat has the tree's foot in it: walked into, she steps aside (`giveWay`)
        // rather than holding the player against the tree (Pat, usability test, 12 Dec).
        { x: 18, y: 35, name: 'Nan Birch', look: 'old-woman', facing: 'right', lines: ['Sit down, you look terrible.', "Everybody who comes through here looks terrible. It's the raids."], beat: { everyMs: 4300, roam: [[-1, 0]], glances: ['up'] }, calls: ['Sit down a minute, love.'] },
        { x: 13, y: 41, name: 'Bram', look: 'boy', facing: 'right', lines: ['My mum says never to go down to the pool on your own.', 'Tom goes down there on his own. Tom is ten.'], beat: { everyMs: 2500, roam: [[-1, 0]], glances: ['down'] }, calls: ['Tam always wins.'] },
        // LINNET races anybody to THE LAST HOUSE (`src/game/world/races.ts`), and is
        // stood here from a save's second raid on: what she says is the race's.
        { x: 20, y: 41, name: 'Linnet', look: 'cooltrainer-woman', facing: 'down', lines: ['I race people. Ask me when you have the legs for it.'], calls: ['I\u2019ll race you!', 'Race you to the mere!', 'Nobody beats me!'] },
        { x: 40, y: 37, name: 'Gardener', look: 'woman', facing: 'left', lines: ['Every Pidgey in the vale nests in my roof.', 'I\u2019ve stopped counting the eggs. I\u2019ve nearly stopped counting the roof.'], beat: { everyMs: 3000, roam: [[1, 0]], glances: ['down', 'up'] }, calls: ['Get off my roof!', 'Shoo, Pidgey!'] },
        { x: 56, y: 38, name: 'Mrs Lark', look: 'beauty', facing: 'left', lines: ['Best in show, nine years running. There\u2019s no show. I started it. I judge it.'], beat: { everyMs: 3300, roam: [[1, 0]], glances: ['down'] }, calls: ['Mind my dahlias!'] },
        // -- The ends of the village ---------------------------------------------------
        { x: 38, y: 54, name: 'Lost Walker', look: 'hiker', facing: 'right', lines: ['Is this the way to the marsh? I\u2019ve been going round this tree for some time.', 'South, you say. Down the lane. Yes. Obviously.'], beat: { everyMs: 2700, glances: ['down', 'left'] }, calls: ['Is this the marsh?'] },
        { x: 37, y: 5 + 2, name: 'Drover', look: 'camper', facing: 'left', lines: ['That Tauros has walked off this moor and back four times this year.', 'Up the road, mind the ledges. They only go down.'], beat: { everyMs: 3400, roam: [[0, -1]], glances: ['down'] }, calls: ['Come back here, you lump!', 'Whoa! Whoa there!'] },
        { x: 58, y: 32, name: 'Gatekeeper', look: 'gentleman', facing: 'down', lines: ['I keep the gate. There\u2019s no gate. It\u2019s a very quiet job.', 'East: The Crossing, and the only bridge for miles.'], beat: { everyMs: 3600, glances: ['left', 'right'] }, calls: ['Mind the gate. There\u2019s none.'] },
        { x: 6, y: 28, name: 'Wayfarer', look: 'picnicker', facing: 'right', lines: ['I came in by the Westward Road for one night. That was in the spring.', 'Everyone who leaves in a hurry goes out that way. I keep meaning to.'], beat: { everyMs: 3800, glances: ['down'] }, calls: ['Long road out.'] },
        { x: 47, y: 58, name: 'Picker', look: 'picnicker', facing: 'up', lines: ['I just pick. Don\u2019t ask me anything else. I just pick.'], beat: { everyMs: 2600, roam: [[1, 0], [2, 0]], glances: ['left'] }, calls: ['Berries! Help yourself!', 'They grow back, you know.'] },
        { x: 28, y: 58, name: 'Woodcutter', look: 'black-belt', facing: 'left', lines: ['A proper axe would clear that little tree by the garden in one go.', 'The ride at the back of my glade ran straight down to the reeds, once. Quickest way to the mere there was.', 'I have a blunt one and a bad back. You want a Pokémon that knows Cut.'], beat: { everyMs: 3200, roam: [[1, 0]], glances: ['up'] }, calls: ['Timber!', 'Mind your feet.', 'LINNET never comes this way.'] },
        { x: 12, y: 45, name: 'Tom', look: 'youngster', facing: 'right', lines: ['The pool is full of Magikarp!', 'Nobody believes me. There\u2019s something on the island too. Mind the gaps.'], calls: ['Magikarp! Loads of them!', 'There IS something out there!'] },
      ],
      pokemon: [
        // The square's Pidgey, after what the stalls drop. The second pecks where
        // it stands, in the square's corner by the sacks, six steps from the landing:
        // walking a beat out on the square it could be pinned in the way, and a
        // newcomer's first walk leant on it for nine seconds (`roomOffALanding`).
        { x: 26, y: 28, species: 'pidgey', beat: { everyMs: 1500, roam: [[1, 0], [0, -1]] } },
        { x: 37, y: 36, species: 'pidgey', beat: { everyMs: 1300, glances: ['left', 'up'] } },
        // A dog at the east gate and a cat in the mill yard, who say their names and nothing else.
        { x: 59, y: 28, species: 'growlithe', beat: { everyMs: 2100, roam: [[-1, 0]] } },
        { x: 51, y: 21, species: 'meowth', level: 4, beat: { everyMs: 1800, roam: [[0, -1]] } },
        // What the signs complain about.
        { x: 26, y: 13, species: 'oddish', level: 4, beat: { everyMs: 2400, roam: [[0, 1], [-1, 1]] } },
        { x: 25, y: 4, species: 'tauros', level: 4, beat: { everyMs: 2800, roam: [[1, 0]] } },
        { x: 37, y: 50, species: 'psyduck', level: 4, beat: { everyMs: 2500, roam: [[0, -1]] } },
        { x: 57, y: 35, species: 'butterfree', beat: { everyMs: 1600, roam: [[0, 1], [0, 2]] } },
        { x: 45, y: 47, species: 'caterpie', level: 3, beat: { everyMs: 2200, glances: ['down'] } },
        { x: 29, y: 46, species: 'slowpoke', level: 4 },
        { x: 12, y: 57, species: 'vulpix', level: 6 },
      ],
      berryTrees: [
        { x: 49, y: 49, berry: 'oran' },
        { x: 51, y: 52, berry: 'pecha' },
        { x: 49, y: 55, berry: 'oran' },
        { x: 56, y: 56, berry: 'cheri' },
        { x: 14, y: 58, berry: 'sitrus' },
        { x: 24, y: 20, berry: 'rawst' },
      ],
      // Two you can walk up to and fight, for anybody who stops to.
      trainers: [
        { x: 16, y: 36, name: 'Scout Tam', team: 'scout', look: 'bug-catcher', facing: 'right', sight: 0, lines: ["You look like you've got a minute. You haven't. Battle me anyway!"] },
        { x: 56, y: 57, name: 'Orchardist Bea', team: 'orchardist', look: 'picnicker', facing: 'left', sight: 0, lines: ['Berries are free. My ladder isn\u2019t!'] },
      ],
      landmarks: [
        { x: 24, y: 13, name: 'Tool Shed', kind: 'shed' },
        { x: 23, y: 33, name: 'Village Pump', kind: 'spring' },
      ],
    },
  });
  return { file: withInsides(file), notes: p.notes, limits: planLimits(GREYSTONE_VALE) };
}

/**
 * What a village has that a route does not: doors that open. Each is FireRed's
 * own room for the building it is (`maker/areas.ts`), named for who keeps it,
 * with somebody at home.
 */
function withInsides(file: MapFile): MapFile {
  let next = file;
  const inside = (
    kind: MapFileOutdoorBuildingKind,
    x: number,
    y: number,
    name: string,
    people: NonNullable<MapFile['people']>,
    more: InsideExtras = {},
  ) => {
    next = withInside(next, 'millbrook', kind, x, y, name, people, more);
  };
  // The mill is a working floor, not a kitchen: FireRed's warehouse, with the
  // machine the wheel drives at the back of it and the day's grain stacked up.
  inside(
    'warden-house',
    42,
    16,
    'The Mill',
    [{ x: 8, y: 5, name: 'Miller\u2019s Boy', look: 'youngster', facing: 'left', lines: ['Mind the sacks. I\u2019ve counted them. I\u2019m going to count them again.', 'The wheel hasn\u2019t stopped in eighty years. Nobody knows how to stop it.'] }],
    {
      room: {
        style: 'warehouse',
        width: 12,
        height: 8,
        ground: ['BBBBBBBBBBBB', 'BBBBBBBBBBBB', ...Array<string>(6).fill('PPPPPPPPPPPP')],
        buildings: [
          { kind: 'generator', x: 4, y: 0 },
          { kind: 'boxes', x: 0, y: 2 },
          { kind: 'tall-box', x: 2, y: 2 },
          { kind: 'big-crate', x: 9, y: 2 },
          { kind: 'box', x: 11, y: 5 },
          { kind: 'stool', x: 9, y: 5 },
        ],
      },
      itemSpots: [{ x: 11, y: 7, hidden: true }],
    },
  );
  inside('pokemon-center', 38, 25, 'Millbrook Center', [
    { x: 4, y: 6, name: 'Waiting Trainer', look: 'beauty', facing: 'right', lines: ['Nobody\u2019s been behind that counter all day. Gone out on a raid, I heard.', 'I\u2019ve been sat here since lunch. I\u2019m not giving up my seat now.'] },
  ]);
  inside('poke-mart', 44, 36, 'Millbrook Mart', [
    { x: 2, y: 2, name: 'Clerk', look: 'boy', facing: 'down', lines: ['Sorry, nothing on the shelves till the boat comes in.', 'Professor Oak\u2019s parcel? We sent it out by the lane. It\u2019ll be lying about somewhere.'] },
  // The till comes out, so the back of the shop can be walked to and the clerk spoken to:
  // nobody here can talk across a counter, and shut off it is ground nobody can reach.
  ], { without: ['mart-till'] });
  inside('grey-house', 12, 13, 'Ott’s Cottage', [
    { x: 2, y: 3, name: 'Mrs Ott', look: 'old-woman', facing: 'down', lines: ['He told you about the snow, did he.', 'There was no snow.'] },
  ]);
  inside('shed', 20, 54, 'The Woodshed', [], { room: STORE_ROOM, itemSpots: [{ x: 7, y: 5 }] });
  return next;
}

