import { writeTune, type Tune } from '../score';

/** A fight in the grass. Quick on its feet and pleased about it, and it drops to a mutter in the middle. */
const CHORDS = `
  Am | Am | F | G | Am | C | Dm | E7 |
  Am | C/G | F | Dm | Bb | E7 | Am | E7 |
  F | G | Em7 | Am | Dm7 | G7 | C | E7 |
  Dm | Dm | Am | Am | Bb | Bb | E7 | E7 |
  F | G | Am | C | Dm7 | E7 | Am | E7
`;

const TUNE = `
  a4':.5 a4':.5 c5':.5 e5:1 d5:.5 c5:.5 r:.5 |
  b4':.5 c5:1 a4:1.5 r:1 |
  a4':.5 a4':.5 c5':.5 f5:1 e5:.5 c5:.5 r:.5 |
  d5':.5 g5:1 b4:1.5 r:1 |
  a4':.5 c5':.5 e5':.5 a5:1 g5:.5 e5:.5 r:.5 |
  g5':.5 e5:1 c5:1.5 r:1 |
  f5:1 e5:.5 d5:.5 a4:1 d5:1 |
  e5:1.5 b4:.5 g#4:1 r:1 |

  c5:1.5 b4:.5 a4:1 e4:1 |
  g4:1 c5:1 e5:1.5 r:.5 |
  a4:.5 c5:.5 f5:1 e5:.5 c5:.5 a4:1 |
  d5:2.5 r:.5 d5:.5 e5:.5 |
  f5:1.5 d5:.5 bb4:1 d5:1 |
  e5:1 d5:.5 b4:.5 g#4:1 b4:1 |
  a4:1 e5:1 a4:1.5 r:.5 |
  r:4 |

  c5:1.5 a4:.5 f5:2 |
  d5:1.5 b4:.5 g5:2 |
  e5:1 g5:.5 e5:.5 b4:2 |
  c5:1 e5:1 a4:1.5 r:.5 |
  f5:1.5 e5:.5 d5:1 a4:1 |
  b4:1 d5:1 f5:1 d5:1 |
  e5:1.5 g5:.5 c5:2 |
  b4:1 g#4:1 b4:1 r:1 |

  d4:1.5 f4:.5 a4:1 f4:1 |
  e4:.5 f4:.5 d4:2 r:1 |
  c4:1.5 e4:.5 a4:1 e4:1 |
  b3:.5 c4:.5 a3:2 r:1 |
  bb3:1 d4:1 f4:1 bb4:1 |
  a4:.5 bb4:.5 f4:2 r:1 |
  g#4:1 b4:1 d5:1 e5:1 |
  g#5:1 e5:2 r:1 |

  a5:1.5 g5:.5 f5:1 c5:1 |
  b4:.5 d5:.5 g5:1.5 r:.5 d5:1 |
  e5':.5 e5':.5 c5':.5 a4:1 b4:.5 c5:.5 r:.5 |
  e5:1 g5:1 e5:2 |
  d5':.5 d5':.5 f5':.5 a5:1 f5:.5 d5:.5 r:.5 |
  e5:1 b4:1 g#4:1 b4:1 |
  a4:3 r:1 |
  r:4
`;

export function fightTune(): Tune {
  return writeTune({
    id: 'fight',
    bpm: 134,
    db: -24.7,
    chords: CHORDS,
    comesBack: 'another way in',
    waysIn: [0, 16, 32],
    parts: [
      { name: 'tune', on: 'reed', db: 0, pan: -0.1, room: 0.25, line: TUNE, bars: '1-16,33-40' },
      { name: 'tune plucked', on: 'harp', db: -5, pan: 0.15, room: 0.3, line: TUNE, bars: '1-16,33-40' },
      { name: 'tune on flute', on: 'flute', db: 0, pan: -0.1, room: 0.32, line: TUNE, bars: '17-24' },
      { name: 'tune low', on: 'cello', db: 1, pan: -0.2, room: 0.3, line: TUNE, bars: '25-32', hold: 0.9 },
      { name: 'horns', on: 'horn', db: -10, pan: -0.4, room: 0.35, floor: 'e3', hold: 0.9, figures: { a: '13 - - .', b: '. . 23 -', c: '12 - 23 -' }, plan: '.... .... .... .... cccc ccca .... bbba cc.b cca.' },
      {
        name: 'engine', on: 'pizz', db: -7, pan: 0.3, room: 0.22, floor: 'c4', hold: 0.5,
        figures: { a: '1 . 2 1 . 3 2 .', b: '1 2 3 2 1 2 3 2', c: '. 1 . 2 . 1 . 3', z: '123 . . . . . . .' },
        plan: 'aaaa aaaa aaaa aaaz bbbb bbbb cccc ccbb aaaa bbaz',
      },
      { name: 'bass', on: 'bassPluck', db: -2, room: 0.08, floor: 'e2', hold: 0.7, figures: { a: 'r . r . f . r n', b: 'r . . r . . f .', c: 'r . . . f . . .', z: 'r . . . . . n .' }, plan: 'aaaa aaaa bbbb bbaz aaaa aaaa cccc ccaa aaaa aaaz' },
      { name: 'under', on: 'cello', db: -9, pan: -0.25, room: 0.2, floor: 'e2', hold: 0.5, figures: { a: 'r . r r . r r .' }, plan: 'aaaa aaaa .... .... aaaa aaaa .... .... aaaa aaa.' },
      { name: 'velvet', on: 'strings', db: -13, pan: 0.05, room: 0.4, floor: 'b3', hold: 1, figures: { a: '12 - - -', b: '23 - - -', c: '13 - - -' }, plan: '.... .... accc ccac bbcb abab aacc cccc bbab aac.' },
      { name: 'kick', on: 'kick', db: -3, room: 0.05, figures: { a: 'x . . . x . o .', b: 'x . . x . . x .', c: 'x . . . . . . .' }, plan: 'aaaa aaaa bbbb bbb. aaaa aaaa cccc ccaa aaaa bba.' },
      { name: 'brush', on: 'brush', db: -6, pan: 0.08, room: 0.18, figures: { a: '. . x . . . x .', b: '. . x . . o x o', z: '. . . . x . x x' }, plan: 'aaab aaab aaab aaaz aaab aaab .... ..ab aaab aaaz' },
      { name: 'shaker', on: 'shaker', db: -8, pan: -0.3, room: 0.12, figures: { a: 'o x o x o x o x', b: 'x . o . x . o .' }, plan: 'aaaa aaaa aaaa aaa. aaaa aaaa bbbb bbbb aaaa aaa.' },
      { name: 'tom', on: 'tom', db: -7, pan: 0.3, room: 0.25, figures: { a: 'x . . . . . o .', z: 'x . o x . o x .' }, plan: '.... .... .... ...z .... .... aaaa aaa. .... ...z' },
    ],
  });
}
