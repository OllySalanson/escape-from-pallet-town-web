/**
 * FROSTREEF, an island of ice out on the outer reef, south-east of the vale.
 *
 * The one idea: an island nobody walks to. The Ice Run puts in at the
 * Wreck's pier on the flood tide and runs out to the reef, and
 * lands at the Ice Jetty on the island's north shore, and that is the only
 * way here. From the shore the berg stands over everything, and the ridge
 * behind it walls off the frozen lagoon, which is the island's best ground:
 * Lapras waits on the ice there, and the NeverMeltIce is found nowhere else.
 * The only way into the lagoon is under the berg, through Berg Cave, whose
 * floors are FireRed's sliding ice; the only way off the lagoon is the
 * whalers' boat that puts in at its channel late in a raid, or back the way
 * you came, under the berg and out on The Ice Run before the tide turns.
 *
 * Drawn letter for letter, because a sheet of ice is a puzzle and a puzzle is
 * the drawing: `I` is ice, which carries a step on until something stops it
 * (`slidingFloor.ts`), and `o` a snowy boulder standing on it, which is what
 * stops one. The frozen pool on the shore teaches the rule where getting it
 * wrong costs nothing; the lagoon and the cave are where it costs the tide.
 * Every one of them is held to being fair by `frostreef.test.ts`.
 *
 * Filled on 1 December 2026, the fifth ring out from Mill Square: an island
 * nobody walks to keeps its own people. Granny Floe's granddaughter, a woman
 * who counts the seals, a man who swims every winter morning and started
 * this one, a sculptor carving the ice, a lookout who cannot see over the
 * ridge, and the whalers waiting at their channel. Nobody stands on the ice:
 * a figure is a boulder to a slide, and the lagoon's puzzle is drawn.
 */
import { plantCaveMouth } from '../../caves';
import type { Point } from '../../program';
import type { MapcraftResult } from '../../report';
import { districtFile } from '../../stitch';
import { planLimits, startDistrict } from '../../worldPlan';
import { bergCave } from './bergCave';
import { GREYSTONE_VALE } from './plan';

/** The island as drawn: W the sea, ~ the shore, C rock, M the jetty's stone, I ice, o a boulder on it. */
export const FROSTREEF = [
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWCCCCCCCCCCWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWCCCCCCCCCCWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWMMWWWWWWWWWWCCCCCCCCCCWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWMMWWWWWWWWWWCCCCCCCCCCWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWMMWWWWWWWWCCCCCCCCCCCCCCCCWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWMMWWWWWWWWCCCCCCCCCCCCCCCCWWWWWWWW',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWMMWWWWWWWWCCCCCCCCCCCCCCCCWWWWWWWW',
  'WWWWWWCCCCCCCCWWWWWWWWWWWWWWWWMMWWWWWWWWCCCCCCCCCCCCCCCCCCCWWWWW',
  'WWWWWWCCCCCCCCWWW~~~~~~~~~WWWWMMWWWWWWWWCCCCCCCCCCCCCCCCCCCWWWWW',
  'WWWWWWCCCCCCCC~~~~~~~~~~~~~~WWMMW~~~~~~WCCCCCCCCCCCCCCCCCCCWWWWW',
  'WWWWWWCCCCCCCC~~~~~~~~~~~~~~~~dd~~~~~~~~CCCCCCCCCCCCCCCCCCCWWWWW',
  'WWWWCCCCCCCCCC~~~~~~~~~~~~~~~~dd~~~~~~~~CCCCCCCCCCCCCCCCCCCWWWWW',
  'WWWWCCCCCC~~~~~~........TTTT..dd.......~CCCCCCCCCCCCCCCCCCCWWWWW',
  'WWWWCCCCCC.~~~~~~~~.....TTTT..dd...ggg..CCCCCCCCCCCCCCCCCCCWWWWW',
  'WWWWCCCCCC~IIIIIII~~......TT..dd.gggggg.CCCCCCCCCCCCCCCCCCCWWWWW',
  'WWWWCCCCCC~IIIIIIoII~....gTT..dd..ggggggCCCCCCCCCCCCCCCCCCCWWWWW',
  'WWWWCCCCCC~IIIIIIIIII~.ggggg..dd....ggggCCCCCCCCCCCCCCCCCCCWWWWW',
  'WWWWCCCCCC~IIoIIIIIII~ggggg...dd.....gg.CCCCCCCCCCCCCCCCWWWWWWWW',
  'WWWWCCCCCCC~IIIIIII~~..ggg....dd......ggCCCCCCCCCCCCCCCCWWWWWWWW',
  'WWWWCCCCCCCC~~~~~~~...........dd........CCCCCCCCCCCCCCCCWWWWWWWW',
  'WWWWCCCCCCCC........CCCC......dddddddddddddddddddCCCCCCCCCCCWWWW',
  'WWWWWWCCCCCCC......CCCCCCCC...dddddddddddddddddddCCCCCCCCCCCWWWW',
  'WWWWWWCCCCCCCC....CCCCCCCCCCC.......CCCCCCCCCCCCCCCCCCCCCCCCWWWW',
  'WWWWWWCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCWWWW',
  'WWWWWWCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC~~~dddddddddd',
  'WWWWWWCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC~~~~dddddddddd',
  'WWWWWWCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC~~~~~CCCCCCWWWW',
  'WWWWWWCCCC~~~IIIIIIIICCCCCCCCCCCCCIIIIICCCCCCCCC~~~~~CCCCCCCWWWW',
  'WWWWWWCCC~~~IIIIIIIIICCCCCCCCCCCIIIIIIIICCCCCC~~~~~~~CCCCCCCWWWW',
  'WWWWWWCCC~IIIIIIIIIIICCCCCCIIIICIIIIIIIIIIIIII~~~~~~~CCCCCCCWWWW',
  'WWWWWWCCCCIIIIIIIIIIIIIIIIIII~~~IIIIIIIIIIIIIIII~~~~~CCCCCCCWWWW',
  'WWWWWWCCCCIIIIIIIIIIIIIIIIII~~~~IIIIIIIIII~~~IICCCCCCCCCCCCCWWWW',
  'WWWWWWCCCCIIIIIIIIIIoIIIIIII~~~IIIIIIIIII~~~IIIIICCCCCCCCCCCWWWW',
  'WWWWWWCCCCCIIIIIIIIIIIIIIIIIIIIIIIIIIIIIICCCCIIIIICCCCCCCCCCWWWW',
  'WWWWWWCCCCCIIIIIIIIIIIIIIIIIIIIIIIIoIIIIICCCCIIIIICCCCCCCCCCWWWW',
  'WWWWWWCCCCCCIIIIIIIIIIIIIIIIIIIIIIIIIIIIICCCCIIIIICCCCCCCCCCWWWW',
  'WWWWWWCCCCCCIIIIIIIICCCCCCIIIIIIIIIIIIIIICCCCIIIICCCCCCCCCCCWWWW',
  'WWWWWWCCCCCCCIIIIIIICCCCCCIIIIIIIIoIIIIIICCCCIIICCCCCCCCCCCCWWWW',
  'WWWWWWCCCCCCCCCIIIIICCCCCCIIIIIIIIIIIIIIIIII~~~~CCCCCCCCCCCCWWWW',
  'WWWWWWCCCCCCCCCCCCIICCCCCCIIIIIIIIIIIIIIII~~~~~CCCCCCCCCCCCCWWWW',
  'WWWWWWCCCCCCCCCCCCCCCCCCCCIIIIIIIIIIIIIIICCCCCCCCCCCCCCCCCCCWWWW',
  'WWWWWWCCCCCCCCCCCCCCCCCCCCCIIIIIIIIIICCCCCCCCCCCCCCCCCWWWWWWWWWW',
  'WWWWWWWWWWCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCWWWWWWWWWW',
  'WWWWWWWWWWCCCCCCCCCCCCCCCCWWWWWWCCCCCCCCCCCCCCCCWWWWWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWCCCCCCCCCCCCWWWWWWCCCCCCCCCCCCCCCCWWWWWWWWWWWWWWWW',
  'WWWWWWWWWWWWWWCCCCCCWWWWWWWWWWWWWWWWWWCCCCCCWWWWWWWWWWWWWWWWWWWW',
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
];

/** The berg's foot over the jetty shore, and the ridge's foot over the lagoon: Berg Cave's two mouths. */
export const SHORE_MOUTH: Point = [46, 25];
export const LAGOON_MOUTH: Point = [11, 32];

/** Where Lapras waits: on the snow-bank in the middle of the frozen lagoon. */
export const LAPRAS: Point = [29, 37];

/** The boulders, varied by where they stand so no two neighbours are drawn alike. */
const BOULDERS = ['snowy-boulder', 'snowy-boulder-low', 'snowy-boulder', 'snowy-boulder-tall'] as const;

export function frostreef(): MapcraftResult {
  const p = startDistrict(GREYSTONE_VALE, 'frostreef');
  p.draw(0, 0, FROSTREEF.map((row) => row.replace(/[Io]/g, 'i')));
  FROSTREEF.forEach((row, y) =>
    [...row].forEach((letter, x) => {
      if (letter === 'o') p.building(BOULDERS[(x * 7 + y * 3) % BOULDERS.length], x, y, { lot: 'i' });
    }),
  );
  plantCaveMouth(p, SHORE_MOUTH);
  plantCaveMouth(p, LAGOON_MOUTH);
  const cave = bergCave(SHORE_MOUTH, LAGOON_MOUTH);
  // The island's furniture: the sculptor's block, the whalers' barrels and
  // the jetty hand's crates, all on the shore and never on the ice.
  p.building('snowy-boulder-tall', 13, 26, { lot: '.' });
  p.building('barrels', 56, 31, { lot: 'd' });
  p.building('crate-pair', 36, 19, { lot: '.' });

  const file = districtFile(GREYSTONE_VALE, 'frostreef', p, {
    dropIns: [],
    itemSpots: [
      { x: 38, y: 22, hidden: true }, // in the tussocks, where the seal counter dropped her pencil
      // On the frozen pool under the headland: whoever slides across it picks it up.
      { x: 15, y: 22 },
      // On the far shore of the lagoon, under the berg's shadow.
      { x: 45, y: 45 },
      ...cave.secrets,
    ],
    extra: {
      areas: cave.areas,
      links: cave.links,
      districts: [
        // Listed first, so it names the whalers' landing inside the lagoon's rectangle.
        { name: "THE WHALERS' CHANNEL", x: 46, y: 29, width: 18, height: 8, wildlife: 'ice' },
        { name: 'THE FROZEN LAGOON', x: 6, y: 28, width: 58, height: 24, wildlife: 'ice' },
        { name: 'THE SEAL BEACH', x: 10, y: 13, width: 18, height: 6, wildlife: 'ice' },
        { name: 'THE JETTY FOOT', x: 28, y: 13, width: 12, height: 6, wildlife: 'ice' }, // the jetty itself is FROSTREEF's, the name a raid steps off the Ice Run into
        { name: 'THE FROZEN POOL', x: 4, y: 19, width: 18, height: 9, wildlife: 'ice' },
        { name: 'THE DRIFTS', x: 22, y: 19, width: 8, height: 9, wildlife: 'ice' },
        { name: 'THE TUSSOCKS', x: 30, y: 19, width: 10, height: 6, wildlife: 'ice' },
        { name: 'THE BERG FOOT', x: 30, y: 25, width: 24, height: 3, wildlife: 'ice' },
      ],
      signs: [
        { x: 22, y: 18, lines: ['SEAL BEACH', 'Count them. Then count again. They move.'] },
        { x: 53, y: 32, lines: ["WHALERS' LANDING", 'The boat puts in late. The boat does not wait.'] },
        {
          x: 33,
          y: 16,
          // THE ICE RUN by name, and its hours: "the launch" here was the
          // SALVAGE LAUNCH to a player who had just read the pier's sign say
          // that one only goes home (scenario loop, 23 Nov 2026), and a player
          // on the island needs to know when the last sailing back is.
          lines: [
            'FROSTREEF',
            'THE ICE RUN puts in at the ICE JETTY on the flood tide. When the tide turns, it does not.',
            'It sails back until your clock reads 1:00.',
          ],
        },
      ],
      people: [
        // The fill of 1 Dec 2026: the island's own, on the shore and never on the ice.
        { x: 33, y: 15, name: 'Jetty Hand', look: 'sailor', facing: 'right', lines: ['The Ice Run ties up here on the flood. She goes back to the Wreck till your clock says 1:00.', 'After that you are an islander. We have a form for it.'], beat: { everyMs: 3150, glances: ['left', 'down'] }, calls: ['Mind the gap!'] },
        { x: 21, y: 19, name: 'Seal Counter', look: 'scientist', facing: 'left', lines: ['Forty-one SEEL on this beach. Forty-two. Forty. They will not keep still.', 'I have counted them every day for a year. The answer is always about forty.'], beat: { everyMs: 2650, glances: ['left', 'up'] }, calls: ['Forty-one! Forty!'] },
        { x: 24, y: 15, name: 'Winter Swimmer', look: 'swimmer', facing: 'down', lines: ['A swim every winter morning. It is a tradition. I started it this morning.', 'The DEWGONG swims with me. It is better at it. It is also not blue.'], beat: { everyMs: 2250, glances: ['down', 'left'] }, calls: ['Bracing!'] },
        { x: 32, y: 21, name: 'Little Floe', look: 'little-girl', facing: 'down', lines: ["I'm Granny Floe's granddaughter. I've never been on the Ice Run. I don't see why I'd want to.", "Granny knits scarves for the thing in the lagoon. I knit the labels. They say FROM US."], beat: { everyMs: 1850, glances: ['down', 'right'] } },
        { x: 16, y: 27, name: 'Ice Sculptor', look: 'worker-woman', facing: 'left', lines: ['I carve the ice. That one is a LAPRAS. Before that it was a swan. Before that it was ice.', 'Out here nothing melts. I have to sell them to people who come in boats.'], beat: { everyMs: 3450, glances: ['left', 'down'] } },
        { x: 31, y: 28, name: 'Lookout', look: 'sailor', facing: 'down', lines: ['From here you can see over the ridge into the lagoon. If you are taller than me.', 'I am the lookout because I am the tallest. We are a short island.'], beat: { everyMs: 2950, glances: ['down', 'right'] } },
        { x: 52, y: 33, name: 'Whaler Captain', look: 'captain', facing: 'left', lines: ['We put in at this channel late in a raid. Be here. We do not wait.', 'We are whalers. We are very patient with whales. We are not patient with you.'], beat: { everyMs: 3850, glances: ['left', 'up'] }, calls: ['Boat soon!'] },
        { x: 51, y: 31, name: 'Harpooner', look: 'fisherman', facing: 'down', lines: ['There are no whales in the lagoon. There is a LAPRAS and something colder.', 'We do not hunt either of them. We just like the boat.'], beat: { everyMs: 2450, glances: ['down', 'left'] } },
        // The place's local (`world/locals.ts`): their tale puts the whole of the place on THE MAP.
        { x: 33, y: 19, name: "GRANNY FLOE", look: "old-woman", facing: "down", local: true, lines: ["GRANNY FLOE, born on the ice. Mother came out on the Ice Run for an afternoon, missed the tide, and had me. Never left.", "Out here the tide is read off your clock. The Ice Run sails back till it says 1:00. After that, you're mine.", "Berg Cave's floor is all ice: once you start sliding you go till something stops you. Like life. Like my late husband.", "A Lapras sings in the Frozen Lagoon. Something colder lives further in. I knit it scarves. It never says thank you."] },
        {
          x: 27,
          y: 17,
          name: 'Old Whaler',
          look: 'fisherman',
          facing: 'down',
          lines: [
            'The lagoon is the other side of the berg. The cave under it is ice the whole way.',
            'Once you are moving on ice you go till something stops you. Look before you step.',
            'Our boat comes into the lagoon late, for anyone who got that far.',
          ],
        },
        {
          area: 'berg-cave-1f',
          x: 16,
          y: 18,
          name: 'Ice Fisher',
          look: 'fisherman',
          facing: 'up',
          lines: ['The hole down is in the far corner, past the ice.', 'Stop against the right boulder and you are there. Stop against the wrong one and you go round again.'],
        },
      ],
      landmarks: [{ x: 31, y: 11, name: 'Ice Jetty', kind: 'jetty' }],
      pokemon: [
        { x: LAPRAS[0], y: LAPRAS[1], species: 'lapras', level: 10 },
        // A Seel hauled out by the landing, and a Jynx at the foot of the berg.
        { x: 19, y: 18, species: 'seel', level: 12 },
        { x: 14, y: 18, species: 'seel', level: 13, beat: { everyMs: 1350, roam: [[-1, 0]] } },
        { x: 17, y: 17, species: 'dewgong', level: 15 },
        { x: 22, y: 16, species: 'shellder', beat: { everyMs: 1650, roam: [[1, 0]] } },
        { x: 36, y: 24, species: 'slowpoke', level: 13 },
        { x: 16, y: 28, species: 'psyduck' },
        { x: 10, y: 33, species: 'seel', level: 13 }, // by the lagoon's cave mouth, in the corner no slide reaches
        { x: 34, y: 28, species: 'jynx', level: 14 },
        // Articuno in the far corner of the frozen lagoon, on the sand past the
        // ice, as FireRed keeps it at the bottom of the Seafoam Islands.
        { x: 47, y: 44, species: 'articuno', level: 50, legendary: true },
        // Under the berg, on the stone floors the ice runs off, where no slide
        // can meet it: a Cloyster at the foot of B1F.
        { area: 'berg-cave-b1f', x: 5, y: 14, species: 'cloyster', level: 15 },
      ],
    },
  });
  return { file, notes: p.notes, limits: planLimits(GREYSTONE_VALE) };
}
