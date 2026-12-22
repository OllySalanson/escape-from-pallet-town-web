import { writeTune, type PartSource, type Tune, type TuneSource } from '../score';

/**
 * TEAM PLANET. Two in black hats, tiptoeing: three quick notes, a wait, and
 * "uh-OH". Those first notes are the ones that turn up in other tunes when the
 * pair are near (`PLANET_CALL`).
 *
 * C minor, with the bass walking down a step at a time in the second eight
 * bars, a smug little anthem in the third and a tiptoe in the fourth. It ends
 * on nearly a bar of nothing before it comes round.
 */

/** The call: C, E flat, C ... F sharp, G. */
export const PLANET_CALL = "c5':.5 eb5':.5 c5':.5 r:.5 f#4':.5 g4:1.5";

const CHORDS = `
  Cm | Cm | Ab7 | G7 | Cm | Cm/Bb | Ab G7 | Cm |
  Cm | G7/B | Cm/Bb | F7/A | Ab6 | G7 | Cm G7 | Cm |
  Eb | Bb/D | Cm | Gm | Ab | Eb/G | F7 | Bb7 G7 |
  Cm | Cm | Db7 | Db7 | Cm/G | G7 | Cm G7 | Cm
`;

const TUNE = `
  ${PLANET_CALL} |
  r:1 ab4':.5 g4':.5 f#4':.5 g4':.5 eb4':.5 c4':.5 |
  c5':.5 eb5':.5 c5':.5 r:.5 f#4':.5 ab4:1.5 |
  r:1 b4':.5 ab4':.5 g4':.5 f4':.5 d4':.5 r:.5 |
  c5':.5 eb5':.5 c5':.5 r:.5 f#5':.5 g5:1.5 |
  r:.5 f5':.5 eb5':.5 c5':.5 bb4:1 r:1 |
  ab4:.5 c5:.5 eb5:.5 c5:.5 b4:.5 g4:.5 f4:.5 d4:.5 |
  c4':.5 r:.5 g4':.5 r:.5 c5!:1 r:1 |

  c5':.5 eb5':.5 c5':.5 r:.5 f#4':.5 g4:1.5 |
  r:1 d5':.5 c5':.5 b4':.5 d5':.5 g4:1 |
  c5':.5 eb5':.5 c5':.5 r:.5 g4':.5 bb4:1.5 |
  r:1 c5':.5 bb4':.5 a4':.5 c5':.5 f4:1 |
  ab4:1 c5:1 eb5:1.5 r:.5 |
  d5':.5 r:.5 b4':.5 r:.5 g4:1.5 r:.5 |
  c5':.5 eb5':.5 c5':.5 g4':.5 f#4':.5 g4':.5 b4':.5 d5':.5 |
  eb5':.5 r:.5 c5':.5 r:2.5 |

  g4:1.5 ab4:.5 bb4:2 |
  bb4:1 c5:.5 bb4:.5 f4:2 |
  eb5:1.5 d5:.5 c5:1 g4:1 |
  bb4:3 r:1 |
  c5:1.5 bb4:.5 ab4:1 eb5:1 |
  bb4:1.5 ab4:.5 g4:2 |
  a4:1 c5:1 eb5:1.5 d5:.5 |
  d5:1 f5:1 b4:1 r:1 |

  r:4 |
  r:4 |
  db5':.5 f5':.5 db5':.5 r:.5 g4':.5 ab4:1.5 |
  r:1 b4':.5 ab4':.5 g4':.5 ab4':.5 f4':1 |
  c5':.5 eb5':.5 g5':.5 r:.5 f#5':.5 g5:1.5 |
  f5:.5 d5:.5 b4:1 g4:1 r:1 |
  c5':.5 r:.5 c5':.5 r:.5 f#4':.5 g4:1.5 |
  c4':.5 r:3.5
`;

/** The tiptoe: the same call an octave down, all on its own. */
const TIPTOE = `
  ${'r:4 | '.repeat(24)}
  c4':.5 eb4':.5 c4':.5 r:.5 f#3':.5 g3:1.5 |
  r:1 ab3':.5 g3':.5 f#3':.5 g3':.5 eb3':.5 c3':.5 |
  ${'r:4 | '.repeat(6)}
`;

/** The snigger behind a hand: bells in the gaps the tune leaves. */
const SNIGGER = `
  r:4 | r:4 | r:4 | r:3 r:.5 g5':.5 |
  r:4 | r:3 d5':.5 g5':.5 | r:4 | r:3 eb5':.5 c5':.5 |
  r:4 | r:4 | r:4 | r:4 |
  r:3 g5':.5 eb5':.5 | r:3 d5':.5 f5':.5 | r:4 | r:2 g5':.5 f#5':.5 g5':.5 r:.5 |
  r:4 | r:2 r:.5 d5':.5 f5':.5 bb5':.5 | r:4 | r:2 d5':.5 g5':.5 bb5:1 |
  r:4 | r:3 g5':.5 bb5':.5 | r:4 | r:3 g5':.5 f5':.5 |
  r:4 | r:4 | r:4 | r:4 |
  r:4 | r:3 g5':.5 b5':.5 | r:4 | r:4
`;

export function teamPlanetPocket(opening: 'none' | 'robbery' = 'none'): Tune {
  const parts: PartSource[] = [
    { name: 'tune', on: 'pocketLead', db: 0, pan: -0.08, room: 0.14, line: TUNE },
    { name: 'tiptoe', on: 'pocketLead', db: 0, pan: -0.08, room: 0.2, line: TIPTOE },
    { name: 'snigger', on: 'pocketBell', db: -9, pan: 0.4, room: 0.3, line: SNIGGER },
    {
      name: 'bass',
      on: 'pocketBass',
      db: -4,
      room: 0.05,
      floor: 'g2',
      hold: 0.55,
      figures: { a: 'r . f . r . f n', b: 'r . . . f . . .', c: 'r . f . o . f .', d: 'r . . f r . n .', e: 'r . r . r . . .', z: 'r . . . . . . .' },
      plan: 'adad adde adad accz ccac ccaa bbdd aaez',
    },
    {
      name: 'pips',
      on: 'pocketPluck',
      db: -12,
      pan: 0.25,
      room: 0.18,
      floor: 'g3',
      hold: 0.5,
      figures: { a: '. . 123 . . . 123 .', b: '. . 23 . . 23 . .', c: '. 12 . 23 . 12 . 23' },
      plan: 'abab aab. abab ab.. cccc cccb .... aba.',
    },
    { name: 'tick', on: 'shaker', db: -8, pan: 0.3, room: 0.1, figures: { a: '. o x o . o x o', b: '. . x . . . x .' }, plan: 'bbbb aaa. aaaa aab. aaaa aaaa .... bba.' },
    { name: 'step', on: 'wood', db: -7, pan: -0.35, room: 0.25, figures: { a: 'x . . . o . . .', b: 'x . o . x . o .' }, plan: 'aaaa aaa. aaaa aaa. .... .... bbbb aaa.' },
    { name: 'thump', on: 'kick', db: -5, room: 0.05, figures: { a: 'x . . . x . . .', b: 'x . . x . . x .' }, plan: '.... aaa. aaaa aa.. bbbb bbba .... aaa.' },
    { name: 'snap', on: 'brush', db: -7, pan: 0.1, room: 0.15, figures: { a: '. . x . . . x .', b: '. . x . . . x x' }, plan: '.... aab. aaab aa.. aaab aaab .... aab.' },
  ];
  return written({ id: 'team-planet-pocket', bpm: 116, db: -23, swing: 0.6, chords: CHORDS, parts }, opening);
}

export function teamPlanetStrings(opening: 'none' | 'robbery' = 'none'): Tune {
  const parts: PartSource[] = [
    { name: 'tune', on: 'reed', db: 0, pan: -0.12, room: 0.28, line: TUNE, shift: -12 },
    { name: 'tune on strings', on: 'pizz', db: -5, pan: 0.15, room: 0.3, line: TUNE, bars: '5-8,13-16,27-32' },
    { name: 'tiptoe', on: 'pizz', db: 1, pan: -0.1, room: 0.4, line: TIPTOE },
    { name: 'snigger', on: 'celesta', db: -7, pan: 0.42, room: 0.45, line: SNIGGER },
    {
      name: 'bass',
      on: 'bassPluck',
      db: -3,
      room: 0.16,
      floor: 'g1',
      figures: { a: 'r . f .', b: 'r . . .', c: 'r . f n', d: 'r . . n' },
      plan: 'aaac aaca aaaa aaab aaaa aaaa bbbd aaab',
    },
    {
      name: 'plucks',
      on: 'pizz',
      db: -9,
      pan: 0.28,
      room: 0.35,
      floor: 'g3',
      figures: { a: '. . 12 . . . 23 .', b: '. . 23 . . 12 . .', c: '1 . 3 2 4 . 3 2' },
      plan: 'abab aab. abab ab.. .... .... .... aba.',
    },
    { name: 'harp', on: 'harp', db: -8, pan: 0.2, room: 0.35, floor: 'eb3', figures: { a: '1 3 4 5 . 5 4 3', b: '1 3 5 . 4 . 3 .' }, plan: '.... .... .... .... abab abab .... ....' },
    { name: 'velvet', on: 'cello', db: -12, pan: -0.3, room: 0.4, floor: 'c3', hold: 0.98, figures: { a: '13 - - -', b: '12 - 23 -' }, plan: '.... .... aaaa ab.. aaaa aaab .... ....' },
    { name: 'step', on: 'wood', db: -6, pan: -0.4, room: 0.4, figures: { a: 'x . o . x . o .', b: 'x . . . o . . .' }, plan: 'bbbb bbb. bbbb bbb. .... .... aaaa bbb.' },
    { name: 'brush', on: 'brush', db: -11, pan: 0.1, room: 0.25, figures: { a: '. . x . . . x .' }, plan: '.... aaa. aaaa aa.. .... .... .... aaa.' },
  ];
  return written({ id: 'team-planet-strings', bpm: 100, db: -24.5, swing: 0.56, chords: CHORDS, parts }, opening);
}

/**
 * How they come in on somebody else's tune. Everything stops on one ugly
 * chord, the title tries its own first notes again, small, and the second
 * chord shuts it up. Then three stamps and they are off. Heard once: the tune
 * goes round without it.
 */
const ROBBERY: readonly PartSource[] = [
  { name: 'bang', on: 'horn', db: 0, pan: -0.2, room: 0.5, floor: 'c3', hold: 0.8, figures: { a: '123 - . . . . . .', b: '123 . . . . . . .' }, plan: 'ab' },
  { name: 'bang low', on: 'cello', db: -1, pan: 0.2, room: 0.4, floor: 'c2', hold: 0.8, figures: { a: 'r - . . . . . .', b: 'r . . . r . r r' }, plan: 'ab' },
  { name: 'bang drum', on: 'tom', db: 3, room: 0.35, figures: { a: 'x . . . . . . .', b: 'x . . . x . x x' }, plan: 'ab' },
  { name: 'bang thump', on: 'kick', db: 1, room: 0.1, figures: { a: 'x . . . . . . .', b: 'x . . . x . x x' }, plan: 'ab' },
  { name: 'title', on: 'ocarina', db: -3, pan: 0.1, room: 0.4, line: 'r:2 f#4:1 e4:.5 d4:.5 | r:4' },
];

function written(source: TuneSource, opening: 'none' | 'robbery'): Tune {
  if (opening === 'none') {
    return writeTune(source);
  }
  const bars = source.chords.split('|').length;
  const later = (range: string): string => range.replace(/\d+/g, (bar) => String(Number(bar) + 2));
  return writeTune({
    ...source,
    id: `${source.id}-robbery`,
    loopFrom: 2,
    chords: `Cdim | Cdim | ${source.chords}`,
    parts: [
      ...source.parts.map((part) =>
        'line' in part ? { ...part, line: `r:4 | r:4 | ${part.line}`, ...(part.bars ? { bars: later(part.bars) } : {}) } : { ...part, plan: `..${part.plan}` },
      ),
      ...ROBBERY.map((part) => ('line' in part ? { ...part, line: `${part.line} | ${'r:4 | '.repeat(bars)}` } : { ...part, plan: `${part.plan}${'.'.repeat(bars)}` })),
    ],
  });
}
