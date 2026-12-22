import { writeTune, type Tune } from '../score';

/**
 * A hunter's fight. The footsteps from the raid (`steps` in `raid.ts`) come up
 * off the ground and become the riff everything stands on. Heavier than a fight
 * in the grass and lower down, with one long breath in the middle.
 */
const CHORDS = `
  Dm | Dm | Bb | A7 |
  Dm | Dm | Bb | Gm | Dm/A | Dm | Eb | A7 |
  Gm | C | F | Bb | Gm | Eb | A7sus4 | A7 |
  Dm | C | Bb | A7 | Dm | F/C | Bb | A7 |
  Bb | C | Dm | Dm | Bb | C | F | A7 |
  Dm | Eb | Dm | A7
`;

const TUNE = `
  r:4 | r:4 | r:4 | r:3 a4:.5 c#5:.5 |

  d5:1.5 c5:.5 d5:1 f5:1 |
  e5:.5 f5:.5 d5:1 a4:2 |
  bb4:1.5 a4:.5 bb4:1 d5:1 |
  c5:.5 d5:.5 bb4:1 g4:1.5 r:.5 |
  a4:1 d5:1 f5:1 a5:1 |
  g5:.5 f5:.5 e5:.5 f5:.5 d5:2 |
  g5:1.5 eb5:.5 bb4:2 |
  c#5:1 e5:1 a4:1 r:1 |

  d5:2 bb4:1 g4:1 |
  e5:2 c5:1 g4:1 |
  f5:1.5 e5:.5 c5:1 a4:1 |
  d5:3 r:1 |
  bb4:.5 d5:.5 g5:2 f5:1 |
  eb5:1.5 f5:.5 g5:1 bb5:1 |
  a5:2 e5:1 d5:1 |
  c#5:2 r:2 |

  r:.5 a4:.5 d5:.5 f5:1 e5:.5 d5:1 |
  r:.5 g4:.5 c5:.5 e5:1 d5:.5 c5:1 |
  r:.5 f4:.5 bb4:.5 d5:1 c5:.5 bb4:1 |
  a4:1 c#5:1 e5:1 g5:1 |
  f5:1.5 e5:.5 d5:1 a4:1 |
  c5:1.5 a4:.5 f5:2 |
  d5:1 f5:1 bb5:1.5 a5:.5 |
  g5:1 e5:1 c#5:1 r:1 |

  d5:3 c5:1 |
  e5:3 g4:1 |
  f5:2 e5:1 d5:1 |
  a4:3 r:1 |
  bb4:2 d5:2 |
  c5:2 g5:2 |
  f5:1 c5:1 a4:2 |
  c#5:1.5 e5:.5 a5:1 r:1 |

  d5':.5 r:1 a4':.5 d5':.5 r:1.5 |
  eb5':.5 r:1 bb4':.5 eb5':.5 r:1.5 |
  d5':.5 a4':.5 f4':.5 d4':.5 r:2 |
  r:4
`;

export function hunterFightTune(): Tune {
  return writeTune({
    id: 'hunter-fight',
    bpm: 144,
    db: -24.5,
    chords: CHORDS,
    parts: [
      { name: 'tune', on: 'horn', db: 1, pan: -0.12, room: 0.3, line: TUNE, bars: '1-28,37-40' },
      { name: 'tune in reeds', on: 'reed', db: -5, pan: 0.12, room: 0.28, line: TUNE, bars: '5-12,21-28,37-40' },
      { name: 'tune breathing', on: 'flute', db: 0, pan: -0.05, room: 0.42, line: TUNE, bars: '29-36' },
      { name: 'riff', on: 'cello', db: -3, pan: -0.25, room: 0.18, floor: 'd2', hold: 0.5, figures: { a: 'r r . t . r . f', b: 'r r . t . r f t', c: 'r . . . . . . .' }, plan: 'abab abababab abababac abababab ........ abac' },
      { name: 'riff in reeds', on: 'reed', db: -9, pan: 0.3, room: 0.2, floor: 'd3', hold: 0.45, figures: { a: 'r r . t . r . f', b: 'r r . t . r f t' }, plan: 'abab ........ ........ abababab ........ aba.' },
      { name: 'bass', on: 'bassPluck', db: -2, room: 0.06, floor: 'd2', hold: 0.7, figures: { a: 'r . r . . r . f', b: 'r . . r . . r .', c: 'r - - - . . f .', z: 'r . . . . . n .' }, plan: 'aaaa aaaaaaaa bbbbbbbb aaaaaaaa cccccccb aaaz' },
      { name: 'engine', on: 'pizz', db: -9, pan: 0.35, room: 0.25, floor: 'd4', hold: 0.5, figures: { a: '1 2 1 3 1 2 1 3', b: '. 1 2 . 1 2 . 3' }, plan: '.... bbbbbbbb aaaaaaaa bbbbbbbb ........ ....' },
      { name: 'harp', on: 'harp', db: -7, pan: 0.3, room: 0.4, floor: 'f3', figures: { a: '1 3 4 5 4 3 5 3' }, plan: '.... ........ ........ ........ aaaaaaaa ....' },
      { name: 'velvet', on: 'strings', db: -11, pan: 0.05, room: 0.4, floor: 'a3', hold: 1, figures: { a: '12 - - -', b: '13 - - -', c: '23 - - -' }, plan: '.... aabbaabb abababab ........ babaabcb ....' },
      { name: 'kick', on: 'kick', db: -2, room: 0.05, figures: { a: 'x . . x . . x .', b: 'x . x . . x . .', c: 'x . . . . . . .' }, plan: 'aaaa aaabaaab aaabaaab aaabaaab cccccccc aaa.' },
      { name: 'tom', on: 'tom', db: -5, pan: 0.25, room: 0.25, figures: { a: 'x o . x . o x .', b: '. . . . x . x o', c: 'x . . . . . o .' }, plan: 'aaab ...b...b ...b...b aaabaaab cccccccb aaab' },
      { name: 'brush', on: 'brush', db: -6, pan: 0.05, room: 0.2, figures: { a: '. . x . . . x .', b: '. . x . . x x o' }, plan: '.... aaabaaab aaabaaab aaabaaab ........ aaa.' },
      { name: 'shaker', on: 'shaker', db: -9, pan: -0.35, room: 0.12, figures: { a: 'x o o x o o x o', b: 'o . x . o . x .' }, plan: 'bbbb aaaaaaaa aaaaaaaa aaaaaaaa bbbbbbbb aaa.' },
    ],
  });
}
