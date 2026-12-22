/**
 * THE SUNKEN QUARTER, the drowned lower town of the old port, south of Gull
 * Strand.
 *
 * The one idea: a town the sea took. The jetty from the strand runs on out
 * over the water to the Old Quay, the one stretch of the port still dry, with
 * the fish market along its lip and two streets of houses behind it. From the
 * lower street the old high street walks on into the sea: the streets of the
 * lower town are under the tide now, stone just awash, the roofs of the houses
 * along them stand in the water and their gardens have gone to sea-grass. In
 * the middle of it the mansion stands on its own walled terrace; from the
 * terrace one drowned street runs west to the shingle under the cliffs, where
 * the trail comes round from Smugglers' Cove, and another south to the Low
 * Water Stair, the way off the map that only shows when the tide is out.
 *
 * Stone laid over water is a drowned street, as the jetty is at Gull Strand;
 * the sea runs to the map's edges, which needs no wood to seal it.
 *
 * Since 5 November 2026 it is half of THE COAST, the quarter Misty's gym on
 * Gull Strand holds: the jetty in is her front door, sandbagged until she is
 * beaten, and the reed trail into Smugglers' Cove is her second.
 *
 * And it is the vale's one keeper's ground. Boatswain Cragg holds the old
 * high street where it leaves the lower street for the drowned town: his
 * sandbags are across it, and he stands on the sandbag line beside them, off
 * the street. The only other way into the drowned town - the street in from
 * the shingle under the west cliff - is sandbagged too: two doors
 * (`MapFileDoor` 'boss'), the keeper authored and measured in
 * `src/game/world/trainers.ts` as every boss is. The quay, the two streets,
 * the smugglers' path and the shingle are on his side of them; the mansion and
 * the Low Water Stair are behind. Beat him and both come down.
 *
 * Filled on 31 October 2026, the third ring out from Mill Square, and gone over
 * on 1 December 2026, when the captain walked it: "it's too cluttered ... the
 * top promenade, I can't walk all the way through it because there's like a
 * blue bazaar in the way ... too many crates and barrels ... You can't go in
 * the houses. There isn't any grass here. ... What is the purpose of this
 * area?" A pair could not get past the foot of the jetty: forty-four places
 * were out of its reach. Now the promenade runs clear from end to end with the market on the quay's lip, every street is
 * held clear its whole width (`sunkenQuarter.test.ts`), every door on the dry
 * half opens on somebody or something, the drowned roofs that stand in the sea
 * have no door to promise one, and the place does three things: the fish market
 * where a raid lands, the smugglers' path down the cliff from the lower street
 * to the shingle - through the sea-grass beds, where the Coast's swimmers are
 * caught - and the sandbag line where Cragg waits, with the drowned town and its
 * two open doors past him.
 */
import type { MapFile, MapFileOutdoorBuildingKind } from '../../../../src/game/world/mapFile';
import type { MapcraftResult } from '../../report';
import { districtFile } from '../../stitch';
import { openingsOf, openingTiles, planLimits, startDistrict } from '../../worldPlan';
import { BEDROOM_ROOM, BIG_STORE_ROOM, GATEHOUSE_ROOM, OFFICE_ROOM, PARLOUR_ROOM, TAPROOM_ROOM, withInside } from './insides';
import { MISTY_BOSS_ID } from '../../../../src/game/world/valeQuarters';
import { GREYSTONE_VALE } from './plan';

export function sunkenQuarter(): MapcraftResult {
  const p = startDistrict(GREYSTONE_VALE, 'sunken-quarter');

  /** A thing stood on whatever ground is there, rather than on a lot of lawn. */
  const stand = (kind: MapFileOutdoorBuildingKind, x: number, y: number, lot = p.at(x, y) ?? '.') => {
    p.building(kind, x, y, { lot });
  };
  // The sea needs no wood to seal it: free the whole rim but the openings.
  const kept = new Set(
    openingsOf(GREYSTONE_VALE, 'sunken-quarter').flatMap((opening) =>
      openingTiles(p.width, opening, 4).map(([x, y]) => `${x},${y}`),
    ),
  );
  const rim: [number, number][] = [];
  for (let y = 0; y < p.height; y += 1)
    for (let x = 0; x < p.width; x += 1)
      if ((x < 2 || y < 2 || x >= p.width - 2 || y >= p.height - 2) && !kept.has(`${x},${y}`))
        rim.push([x, y]);
  p.unlock(rim);
  p.block(0, 0, 64, 64, 'W');

  // -- The headlands: the cliff the port stood under, and the open sea --
  // The west cliff runs off the map at both ends, so it reads as coast, not as
  // a block; east of the port is the open sea the wreck lies in. Below the
  // town it stands straight up out of the water, which is what the smugglers'
  // boards are laid along.
  p.draw(0, 10, ['CCCC', 'CCCCC', 'CCCCCC', 'CCCCCCC', ...Array<string>(24).fill('CCCCCCCC')]);
  p.draw(0, 46, [
    'CCCCCC', 'CCCCCCC', 'CCCCCCCC', 'CCCCCCCC', 'CCCCCCCCC', 'CCCCCCCCC', 'CCCCCCCC',
    'CCCCCCCC', 'CCCCCCC', 'CCCCCCC', 'CCCCCC', 'CCCCCC', 'CCCCC', 'CCCCC', 'CCCC', 'CCCC',
    'CCCC', 'CCC',
  ]);

  // -- The jetty, on from the strand to the quay: stone right to the edge -------
  p.unlock([[44, 0], [45, 0], [44, 1], [45, 1], [30, 62], [31, 62], [30, 63], [31, 63]]);
  p.block(44, 0, 2, 12, 'M');
  p.put(46, 4, 'M'); // the fishers' steps, where the boats still put in

  // -- The Old Quay: the market along its lip, the promenade behind it ----------
  // Rows 12-14 are the lip, where the boats tie up and the market stands with
  // its back to the sea; rows 15-17 are the promenade, three wide and clear
  // from the west steps to the east end. The quay wall steps back west.
  p.draw(0, 12, [
    '                PPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP',
    '              PPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP',
    '           PPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP',
    '         PPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP',
    '        PPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP',
    '        PPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP',
  ]);

  // -- The two streets of the dry half ------------------------------------------
  // Row A backs onto the promenade and fronts the upper street; Row B fronts
  // the lower street, the last dry ground. Between the houses, gardens and
  // alleys two wide; the high street runs down from the quay through both.
  p.block(8, 18, 46, 4, '.');
  p.block(8, 22, 46, 2, 'P'); // the upper street
  p.block(8, 24, 40, 4, '.');
  p.block(17, 18, 2, 4, 'P'); // the alley behind Mr Ledger's
  p.block(18, 24, 2, 4, 'P'); // the alley beside Grandad Finch's
  p.block(40, 24, 2, 4, 'P'); // the alley beside the Warden's Post
  p.block(30, 12, 2, 18, 'P'); // the high street, down from the quay
  // The boatyard, the one dry corner of the lower town.
  p.draw(47, 24, ['...', '...', '...', '...', '   .......', '   .......', '   ......']);
  p.block(8, 28, 42, 2, 'M'); // the lower street, awash at the kerb, from the cliff to the boatyard

  // -- The sandbag line, where the lower street stops being a street ------------
  p.block(26, 30, 10, 1, 'M');

  // -- The smugglers' path: boards down the cliff foot to the shingle -----------
  // Laid along the cliff from the lower street's west end, beside the sea-grass
  // where the smugglers hid their boats, to the shingle the cove trail comes in
  // on. Before Cragg it is the way round to the cove; from the cove it is the
  // way up to him.
  p.block(8, 30, 2, 9, '_');
  p.block(10, 30, 2, 1, '_'); // the lookout's corner at its head
  // The sea-grass beds: the Coast's swimmers live in them (`COAST_WILDLIFE`).
  p.bedRows([31, 12, 15], [32, 10, 17], [33, 10, 18], [34, 10, 18], [35, 10, 17], [36, 10, 16], [37, 11, 14]);

  // -- The tide: the drowned town -------------------------------------------------
  p.block(30, 31, 2, 1, 'M'); // the old high street, on under the sandbags
  // The mansion on its walled terrace, the garden gone to grass.
  p.draw(22, 32, [
    'BBBBBBBBPPBBBBBBBB',
    'B.......PP.......B',
    'B.......PP.......B',
    'B.......PP.......B',
    'B.......PP.......B',
    'B.......PP.......B',
    'BPPPPPPPPP.......B',
    'BPPPPPPPPP.......B',
    'B.......PP.......B',
    'B.......PP.......B',
    'BBBBBBBBPPBBBBBBBB',
  ]);
  p.bedRows([33, 34, 38], [34, 33, 38], [35, 33, 38], [36, 34, 38], [37, 34, 37]);
  p.block(30, 43, 2, 13, 'M'); // the high street, on through the gardens to the stair
  p.block(10, 46, 36, 2, 'M'); // the low street, from the shingle to Market Street's end
  p.put(32, 45, 'M').put(35, 45, 'M'); // two bollards' worth of kerb on Market Street
  p.block(36, 48, 2, 3, '_'); // the divers' stage, out over the drowned gardens
  // The drowned gardens either side of the high street, gone to sea-grass.
  p.bedRows([48, 12, 19], [49, 11, 21], [50, 10, 21], [51, 10, 21], [52, 11, 21], [53, 12, 20], [54, 14, 18]);
  p.bedRows([48, 32, 35], [49, 32, 35], [50, 32, 35], [51, 32, 39], [52, 33, 39], [53, 34, 38], [49, 38, 39], [50, 38, 39]);

  // -- The shingle under the west cliff, where the trail comes round ----------
  p.draw(2, 39, ['~~~~~~~~', '~~~~~~~~', '~~~~~~~~', '~~~~~~~~', '~~~~~~~~', '~~~~~~~~', '~~~~~~~~', '~~~~~~~~', '~~~~~~~', '~~~~~']);
  p.block(0, 38, 2, 2, 'C').block(0, 42, 2, 8, 'C');

  // -- The Low Water Stair: a landing at the foot of the high street ----------
  p.draw(26, 56, [' PPPPPPPP', 'PPPPPPPPPP', 'PPPPPPPPPP', ' PPPPPPPP', '   PPPP', '    PP', '    PP', '    PW']);

  // -- Row A, backs to the quay ---------------------------------------------------
  p.building('house', 12, 18).building('orange-house', 19, 18);
  p.building('grey-house', 34, 18).building('cottage', 45, 19); // the Tide House; the harbour office
  stand('bench', 24, 18); // Old Salt's, where you hear the bell
  stand('notice-board', 33, 20);
  p.flowers([23, 21], [25, 21], [29, 21], [32, 18], [39, 21], [44, 21], [45, 18], [49, 18], [53, 21], [53, 18]);

  // -- Row B, on the last dry ground, doors on the lower street ---------------------
  p.building('house-door', 13, 24).building('green-house', 21, 24);
  p.building('blue-house', 33, 24).building('purple-house', 42, 24);
  p.building('shed', 50, 24); // the shipwright's
  p.flowers([25, 27], [28, 24], [32, 24], [32, 25], [8, 27], [47, 27]);

  // -- The fish market on the Old Quay's lip ------------------------------------------
  stand('mooring-post', 16, 12, 'P');
  stand('striped-stall', 18, 12, 'P');
  stand('produce-crate', 23, 12, 'P');
  stand('market-stall', 26, 12, 'P');
  stand('market-stall', 33, 12, 'P');
  stand('barrels', 40, 13, 'P');
  stand('market-stall', 47, 12, 'P');
  stand('sack', 50, 14, 'P');
  stand('mooring-post', 52, 12, 'P');

  // -- The sandbag gang, along the line either side of the barricade -------------------
  stand('sack', 26, 30);
  stand('sack', 29, 30);
  stand('sack', 33, 30);
  stand('sack', 35, 30);

  // -- The boatyard ----------------------------------------------------------------------
  stand('crate-stack', 55, 29, '.');

  // -- The drowned town: the roofs that stand in the sea, and what lives in them ----------
  // Doorless, every one: a roof in the water promises no way in. The two doors
  // that open are the mansion's and Number Nine's.
  p.building('green-cottage', 12, 42, { lot: 'W' }).building('terrace', 17, 41, { lot: 'W' });
  p.building('house', 41, 42, { lot: 'W' }); // Number Nine, Market Street
  p.building('small-flats', 46, 44, { lot: 'W' }); // where Market Street ends
  p.building('terrace', 22, 49, { lot: 'W' }).building('green-cottage', 41, 51, { lot: 'W' });
  p.building('pokemon-mansion', 23, 33, { lot: 'P' });
  stand('gravestone-worn', 27, 40);
  p.flowers([36, 41], [38, 41], [24, 40], [33, 33]);
  stand('rock', 24, 59, 'W');
  stand('rock', 49, 38, 'W');
  stand('wet-rock', 44, 34, 'W');
  stand('wet-rock', 15, 57, 'W');
  stand('water-lily', 41, 37);
  stand('water-lily', 26, 45);
  stand('water-lily', 52, 49);
  stand('barrels', 34, 56, 'P');
  stand('bench', 26, 58, 'P');

  const file = districtFile(GREYSTONE_VALE, 'sunken-quarter', p, {
    // Without the fishers' boat the west cove under Gull Strand's cliffs is
    // past the hunter's blind window from every way out (`hunterFlee.test.ts`).
    exits: [{ x: 46, y: 4, name: "Fishers' Boat", opens: { when: 'always' } }],
    dropIns: [{ x: 37, y: 14, name: 'Old Quay', description: 'The quay of the drowned port, where the jetty from the strand comes in.' }],
    itemSpots: [
      { x: 36, y: 35, hidden: true },
      { x: 3, y: 40 },
      { x: 34, y: 58 },
      { x: 53, y: 30 },
      { x: 16, y: 33, hidden: true },
      { x: 51, y: 13 },
    ],
    extra: {
      // Behind the keeper's barricades, a place of its own: the drowned town,
      // the mansion on its terrace and the stair. Its own name is what keeps
      // what is only found there (`BUILT_IN_FILE_PRIZES`) behind the
      // barricades rather than anywhere on the quay - so the smugglers' path,
      // on the near side of them, is named first, and wins the corner where
      // the two overlap.
      districts: [
        { name: "THE SMUGGLERS' PATH", x: 2, y: 30, width: 18, height: 9, wildlife: 'coast', rain: true },
        { name: 'THE DROWNED TOWN', x: 12, y: 31, width: 52, height: 33, wildlife: 'coast', rain: true },
        { name: 'THE OLD QUAY', x: 8, y: 12, width: 46, height: 6, wildlife: 'coast', rain: true },
        { name: 'THE BOATYARD', x: 47, y: 24, width: 10, height: 7, wildlife: 'coast', rain: true },
      ],
      signs: [
        { x: 32, y: 27, lines: ['THE SUNKEN QUARTER', 'The old high street. Mind the tide.'] },
        { x: 29, y: 14, lines: ['THE OLD QUAY', 'Fish, when there is fish. The jetty north goes to Gull Strand. Boat steps at its elbow.'] },
        { x: 33, y: 19, lines: ['NOTICE', 'Rates are still due on all properties, wet or dry. By order. Yours, the Borough.'] },
        { x: 11, y: 24, lines: ['UPPER STREET', 'Formerly Middle Street. Before that, Hill Street. The sea has been very good for the view.'] },
        { x: 47, y: 24, lines: ['THE BOATYARD', 'Repairs to anything that floats. Everything else we can only sympathise with.'] },
        { x: 32, y: 45, lines: ['MARKET STREET', 'Market on Thursdays. Bring a boat.'] },
        // The stair opens once and stays open (`plan.ts`, `Low Water Stair`), so
        // the sign gives the clock it opens at and says it stays.
        { x: 27, y: 56, lines: ['LOW WATER', 'Stair to the sea, from when your clock reads 3:30.', 'Once the tide is out it stays out, to the end of the raid.'] },
        // The drowned bell (`src/game/world/secrets.ts`): the old church went
        // down with the lower town, and its bell rope comes up out of the sea
        // and is tied off to a bollard at Market Street's edge. Pulled at low
        // water with MISTY's badge won, it calls.
        { x: 35, y: 45, secret: 'the-drowned-bell', lines: ['A BELL ROPE comes up out of the sea, tied off to this bollard. Down there, where the church went under, hangs its bell.', 'Old Salt up the quay swears it only rings at LOW WATER: a minute in, until two.'] },
      ],
      // A Slowpoke asleep on the old west quay, a Krabby at the east end of the
      // quay where the sea comes in, what has moved in since, and what swims in
      // the sea-grass.
      pokemon: [
        { x: 8, y: 18, species: 'slowpoke', level: 12 },
        { x: 53, y: 13, species: 'krabby', level: 12 },
        { x: 32, y: 13, species: 'meowth', level: 12, beat: { everyMs: 1900, glances: ['up', 'left'] } },
        { x: 24, y: 12, species: 'pidgey', level: 12, beat: { everyMs: 1400, roam: [[1, 0]] } },
        { x: 23, y: 20, species: 'rattata', level: 12 },
        { x: 40, y: 21, species: 'pidgey', level: 11 },
        { x: 51, y: 30, species: 'krabby', level: 11 },
        { x: 17, y: 35, species: 'horsea', level: 12 },
        { x: 34, y: 40, species: 'krabby', level: 12 },
        { x: 23, y: 40, species: 'slowpoke', level: 14 },
        { x: 23, y: 41, species: 'shellder', level: 12 },
        { x: 18, y: 51, species: 'krabby', level: 12 },
        { x: 38, y: 51, species: 'psyduck', beat: { everyMs: 2400, roam: [[-1, 0]] } },
        { x: 4, y: 45, species: 'staryu', level: 11 },
        { x: 13, y: 52, species: 'shellder', level: 12, beat: { everyMs: 2100, roam: [[1, 0]] } },
        { x: 35, y: 58, species: 'krabby', level: 11 },
      ],
      berryTrees: [{ x: 37, y: 40, berry: 'oran' }],
      people: [
        // The place's local (`world/locals.ts`): their tale puts the whole of the place on THE MAP.
        { x: 42, y: 13, name: "CRIER CLEM", look: "old-man", facing: "down", local: true, lines: ["CRIER CLEM. I've cried the hours here since I was a boy. The town went under the sea. I didn't see why the hours should.", "Middle Street's the high street now. The old high street's under the harbour. The fish market's forty yards inland.", "Past Cragg's barricades the Drowned Town comes up at low water. The stair opens at half three. The bell says otherwise.", "Hear ye, hear ye: it's raining. It's always raining. That's the news."] },
        // -- The Old Quay -----------------------------------------------------------------
        { x: 20, y: 15, name: 'Fish Wife', look: 'old-woman', facing: 'down', lines: ['Same pitch as my mother and hers. It was forty yards inland in her day.', 'The fish are fresher now. They just swim up.'], beat: { everyMs: 2900, glances: ['left', 'right'] }, calls: ['Fresh off the street!'] },
        { x: 37, y: 12, name: 'Quay Porter', look: 'heavy-man', facing: 'right', lines: ['Boats still come. They tie up to what used to be the Town Hall, and I carry it over.', 'North is the jetty and Gull Strand. Fishers go out from the elbow if you need off quick.'], beat: { everyMs: 3100, glances: ['right', 'up'] }, calls: ['Mind your backs!'] },
        { x: 14, y: 13, name: 'Young Angler', look: 'tuber-boy', facing: 'left', lines: ['Grandad says I am fishing in his bedroom.', 'I have caught a slipper.'], beat: { everyMs: 2000, glances: ['left', 'up'] }, calls: ['Got another slipper!'] },
        // -- The upper street -----------------------------------------------------------------
        { x: 39, y: 19, name: 'Flood Warden', look: 'sailor', facing: 'right', lines: ['The sea came over the wall and never went home.', 'The sandbags hold the lower streets. Most days.'], beat: { everyMs: 3600, glances: ['down', 'right'] }, calls: ['Mind your feet down there!'] },
        { x: 51, y: 20, name: 'Harbourmaster', look: 'captain', facing: 'left', lines: ['The sea took the lower town in one winter.', 'At low water you can walk the old streets to the stair.'], beat: { everyMs: 3900, glances: ['down', 'left'] }, calls: ['High water at four.'] },
        { x: 28, y: 20, name: 'Mr Ledger', look: 'gentleman', facing: 'right', lines: ['I still pay rates on Number Nine, Market Street.', 'It has a Krabby in it. I have written to the Krabby.'], beat: { everyMs: 3800, glances: ['down', 'left'] }, calls: ['It is the principle!'] },
        { x: 41, y: 19, name: 'Mrs Tide', look: 'woman', facing: 'down', lines: ['We moved up a street. Then we moved up another. There is one more street.', 'Then there is the hill. I have my eye on the hill.'], beat: { everyMs: 3200, glances: ['down', 'left'] }, calls: ['One more street, I said.'] },
        { x: 27, y: 18, name: 'Old Salt', look: 'old-man', facing: 'left', lines: ['Sit here on a quiet night and you can hear the church bell, under the water, ringing the hours.', 'It is wrong by twenty minutes. It always was.'], calls: ['Hear that? Ten past.'] },
        // -- The sandbag gang, on the line beside their boatswain --------------------------------
        { x: 28, y: 30, name: 'Sandbagger', look: 'worker', facing: 'up', lines: ['Bag, stack, bag, stack. Boatswain Cragg says nobody goes down past him without a fight.', 'He means it kindly. He has seen what is down there. He wants it for himself.'], beat: { everyMs: 2800, roam: [[-1, 0]], glances: ['up'] }, calls: ['Another bag here!'] },
        { x: 34, y: 30, name: 'Sand Boy', look: 'youngster', facing: 'up', lines: ['My job is to fetch the sand. It comes from the beach. The beach is what the sea left.', 'So I am giving it back, really. I do not think it notices.'], beat: { everyMs: 1900, glances: ['up', 'left'] }, calls: ['Sand! Coming through!'] },
        // -- The smugglers' path ------------------------------------------------------------------
        { x: 11, y: 30, name: 'Lookout', look: 'fisherman', facing: 'left', lines: ['These boards go down the cliff to the shingle, and round to the cove. Nobody built them. Nobody uses them.', 'Mind the sea-grass: things in it bite boots. Cragg is at the sandbags on the high street, if it is him you want.'], beat: { everyMs: 3400, glances: ['left', 'down'] }, calls: ['Never saw you.'] },
        // -- The boatyard ----------------------------------------------------------------------------
        { x: 56, y: 28, name: 'Shipwright', look: 'bald-man', facing: 'left', lines: ['Ten years ago I had one boat a month. Now every house on the street wants one.', 'I did very well out of the flood. Do not repeat that.'], beat: { everyMs: 3000, glances: ['left', 'down'] }, calls: ['Tar! Who has the tar?'] },
        // -- The drowned town, past the keeper --------------------------------------------------------
        { x: 36, y: 50, name: 'Diver Ames', look: 'swimmer', facing: 'down', lines: ['The cellars are all there. You just need a good breath and no sense.', 'Coral got the good bottles. I have got a very nice doorknob.'], beat: { everyMs: 2600, glances: ['down', 'left'] }, calls: ['Going down!'] },
        { x: 26, y: 57, name: 'Salvage Woman', look: 'worker-woman', facing: 'right', lines: ['The bottom street was the good end. Look at the state of those roofs. Lovely slates.', 'I have been selling them back to the top street. They have no idea.'], beat: { everyMs: 3300, glances: ['left', 'down'] }, calls: ['Mind my slates!'] },
        { x: 33, y: 59, name: 'Stair Keeper', look: 'fisherman', facing: 'down', lines: ['The stair only shows at low water. When your clock is down to three and a half minutes, it starts to show.', 'People wait for it. Then they stand on the last step and look back, and it is very quiet.'], beat: { everyMs: 3700, glances: ['down', 'left'] }, calls: ['Not yet. Not yet.'] },
      ],
      // The keeper's two doors: across the high street where it leaves the
      // lower street, the boatswain standing on the sandbag line beside it;
      // and across the drowned street where it leaves the shingle.
      doors: [
        // Misty's front door: the jetty in from Gull Strand, sandbagged across
        // where it comes in over the quarter's edge, so the Old Quay, the
        // Fishers' Boat and everything past them are the Coast
        // (`world/valeQuarters.ts`).
        { kind: 'boss', keeper: MISTY_BOSS_ID, name: 'Coast Jetty', x: 44, y: 0, width: 2, height: 1 },
        { kind: 'boss', keeper: KEEPER, name: 'Street Barricade', x: 30, y: 30, width: 2, height: 1 },
        { kind: 'boss', keeper: KEEPER, name: 'Shingle Barricade', x: 11, y: 46, width: 1, height: 2 },
      ],
      // Its trainers are in `src/game/world/trainers.ts`, measured to the Coast's band
      // (`quarterPuzzle.test.ts`): a file trainer can only field a toll team.
    },
  });
  return { file: withInsides(file), notes: p.notes, limits: planLimits(GREYSTONE_VALE) };
}

/** Every door that opens, and who has not left. */
function withInsides(file: MapFile): MapFile {
  // -- Row A, on the upper street --
  let next = withInside(file, 'quarter', 'house', 12, 18, 'Mr Ledger’s', [], { room: PARLOUR_ROOM,
    itemSpots: [{ x: 9, y: 3, hidden: true }],
    pokemon: [{ x: 2, y: 5, species: 'meowth' }],
  });
  next = withInside(next, 'quarter', 'orange-house', 19, 18, 'Mrs Tide’s', [
    { x: 9, y: 4, name: 'Mr Tide', look: 'old-man', facing: 'down', lines: ['She has packed again. I am sitting on the boxes.', 'Every time the sea comes up a street, so do we. I have stopped unpacking the good plates.'] },
  ], { room: BEDROOM_ROOM, itemSpots: [{ x: 2, y: 5 }] });
  next = withInside(next, 'quarter', 'grey-house', 34, 18, 'The Tide House', [
    { x: 3, y: 3, name: 'Old Mrs Dunn', look: 'old-woman', facing: 'down', lines: ['My husband went down to check the cellar.', 'I keep his dinner in the oven. It is a very good oven.'] },
  ], { room: PARLOUR_ROOM, itemSpots: [{ x: 1, y: 6, hidden: true }] });
  next = withInside(next, 'quarter', 'cottage', 45, 19, 'The Harbour Office', [
    { x: 3, y: 3, name: 'Clerk of Tides', look: 'clerk', facing: 'down', lines: ['High water, low water, high water. Three hundred years in these ledgers.', 'There is a gap of one night, marked: see outside.'] },
  ], { room: OFFICE_ROOM, itemSpots: [{ x: 1, y: 6, hidden: true }] });
  // -- Row B, on the lower street --
  next = withInside(next, 'quarter', 'house-door', 13, 24, 'Grandad Finch’s', [
    { x: 6, y: 3, name: 'Grandad Finch', look: 'old-man', facing: 'down', lines: ['My old bedroom is under the harbour. The boy fishes in it.', 'He caught my slipper. Then he caught the other one. I am proud of him and I want them back.'] },
  ], { room: BEDROOM_ROOM, itemSpots: [{ x: 1, y: 6, hidden: true }] });
  next = withInside(next, 'quarter', 'green-house', 21, 24, 'The Sand Store', [], { room: BIG_STORE_ROOM, itemSpots: [{ x: 9, y: 5 }] });
  next = withInside(next, 'quarter', 'blue-house', 33, 24, 'The High Water', [
    { x: 9, y: 2, name: 'Landlord', look: 'heavy-man', facing: 'down', lines: ['Last orders are at high water. After that the cellar is a swimming bath.', 'The Boatswain drinks here. He sits with his back to the wall and his eyes on the high street.'] },
  ], { room: TAPROOM_ROOM });
  next = withInside(next, 'quarter', 'purple-house', 42, 24, 'The Warden’s Post', [], { room: GATEHOUSE_ROOM,
    itemSpots: [{ x: 9, y: 5 }],
    pokemon: [{ x: 3, y: 4, species: 'psyduck' }],
  });
  next = withInside(next, 'quarter', 'shed', 50, 24, 'The Shipwright’s', [], { itemSpots: [{ x: 7, y: 5 }] });
  // -- The drowned town, past the keeper --
  next = withInside(next, 'quarter', 'pokemon-mansion', 23, 33, 'The Mayor’s House', [
    { x: 6, y: 5, name: 'The Old Mayor', look: 'rich-boy', facing: 'down', lines: ['This is the Mayor’s residence. I am the Mayor. I have not resigned.', 'The sea has not filed the proper forms. Until it does, I live here.'] },
  ], { without: ['computers', 'machine'], itemSpots: [{ x: 11, y: 10, hidden: true }] });
  next = withInside(next, 'quarter', 'house', 41, 42, 'Number Nine', [], {
    itemSpots: [{ x: 9, y: 3 }],
    pokemon: [{ x: 9, y: 5, species: 'krabby', level: 12 }],
  });
  return next;
}

/** The boss who holds the quarter's doors, by the id `trainers.ts` gives him. */
export const KEEPER = 'vale-quay-keeper';
