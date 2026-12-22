import { writeTune, type Tune } from '../score';
/**
 * The title. Dusk over the town and somebody about to set off: the harbour's
 * own first notes, taken slower and further. It keeps off the ground until the
 * second eight bars, because it is the tune TEAM PLANET's barges into when they
 * rob the title, and a thing has to be peaceful before it can be robbed.
 */
const CHORDS = `
  D | A/C# | Bm7 | G | D/F# | G | A7sus4 | A7 |
  D | A/C# | Bm7 | G6 | Em7 | A7 | D | D |
  G | A | F#m7 | Bm7 | Em7 | F#7 | Bm | E7 |
  G | Gm6 | D/F# | B7 | Em7 | A7sus4 A7 | D | A7sus4
`;

const TUNE = `
  f#4:1.5 e4:.5 d4:1 a4:1 |
  a4:3 r:.5 b4:.5 |
  d5:1.5 c#5:.5 b4:1 f#4:1 |
  b4:2.5 r:.5 a4:.5 b4:.5 |
  a4:1 d5:1 f#5:1.5 e5:.5 |
  d5:1.5 b4:.5 g4:1 r:1 |
  a4:1 b4:.5 a4:.5 e5:2 |
  c#5:2 r:1 d4:.5 e4:.5 |

  f#4:1 a4:1 d5:1.5 e5:.5 |
  e5:2 c#5:1 a4:1 |
  f#5:1.5 e5:.5 d5:1 b4:1 |
  d5:2 b4:1 r:1 |
  g5:1.5 f#5:.5 e5:1 b4:1 |
  c#5:1 e5:1 g5:1 e5:1 |
  f#5:1 d5:3 |
  r:4 |

  b4:1 d5:1 g5:2 |
  f#5:.5 e5:.5 c#5:1 e5:2 |
  a5:1.5 f#5:.5 e5:1 c#5:1 |
  d5:3 r:1 |
  e5:1.5 d5:.5 b4:1 g4:1 |
  a#4:1 c#5:1 f#5:1.5 r:.5 |
  f#5:1 d5:1 b4:2 |
  g#4:1 b4:1 e5:1 d5:1 |

  b4:1.5 d5:.5 g5:2 |
  e5:1 d5:1 bb4:2 |
  a4:1.5 d5:.5 f#5:1 a5:1 |
  b4:1 d#5:1 f#5:1.5 r:.5 |
  g5:1 f#5:.5 e5:.5 b4:2 |
  d5:1 e5:1 c#5:1.5 a4:.5 |
  d5:3 r:1 |
  r:3 d4:.5 e4:.5
`;

const BOWED = `
  r:4 | r:4 | r:4 | r:4 |
  f#3:2 a3:2 | b3:2 d4:2 | d4:3 e4:1 | e4:2 c#4:2 |
  a3:2 f#3:2 | a3:2 e4:2 | d4:2 f#3:2 | g3:2 b3:2 |
  b3:2 g3:2 | g3:2 e3:2 | f#3:2 a3:2 | d4:2 a3:2 |
  d4:2 b3:2 | c#4:2 a3:2 | c#4:2 e4:2 | d4:2 b3:2 |
  b3:2 e4:2 | c#4:2 f#3:2 | b3:2 d4:2 | d4:2 b3:2 |
  d4:4 | d4:2 e4:2 | d4:2 a3:2 | a3:2 b3:2 |
  b3:2 g3:2 | g3:2 e3:2 | f#3:2 a3:2 | d4:4
`;

const BELLS = `
  r:4 | r:1 c#5:.5 e5:.5 a5:1 r:1 | r:4 | r:1 d5:.5 g5:.5 r:2 |
  r:4 | r:3 b5:.5 d6:.5 | r:4 | r:2 g5:.5 e5:.5 r:1 |
  r:4 | r:4 | r:4 | r:3 g5:.5 b5:.5 |
  r:4 | r:4 | r:2 a5:.5 f#5:.5 d5:1 | a5:.5 d6:.5 f#6:1 e6:.5 d6:1.5 |
  r:4 | r:4 | r:4 | r:1 f#5:.5 a5:.5 b5:1 r:1 |
  r:4 | r:3 r:.5 c#6:.5 | r:4 | r:4 |
  r:4 | r:4 | r:4 | r:3 r:.5 b5:.5 |
  r:4 | r:4 | r:1 f#5:.5 a5:.5 d6:2 | r:1 e5:.5 a5:.5 d6:1 r:1
`;

export function titleTune(): Tune {
  return writeTune({
    id: 'title',
    bpm: 98,
    db: -27.5,
    chords: CHORDS,
    parts: [
      { name: 'tune', on: 'ocarina', db: 0, pan: -0.05, room: 0.4, line: TUNE, bars: '1-16,25-32' },
      { name: 'tune on horn', on: 'horn', db: 1, pan: -0.1, room: 0.42, line: TUNE, bars: '17-24', shift: -12 },
      { name: 'tune on bells', on: 'celesta', db: -9, pan: 0.2, room: 0.45, line: TUNE, bars: '9-15,17-23,25-31', shift: 12 },
      { name: 'bells', on: 'celesta', db: -8, pan: 0.4, room: 0.5, line: BELLS },
      { name: 'bowed', on: 'cello', db: -8, pan: -0.3, room: 0.45, hold: 0.99, line: BOWED },
      {
        name: 'harp', on: 'harp', db: -7, pan: 0.25, room: 0.4, floor: 'd3',
        figures: { a: '1 3 5 6 5 3 4 .', b: '1 3 4 5 7 5 4 3', c: '1 4 5 7 6 5 4 5', z: '1 3 5 7 - - - -' },
        plan: 'aaaa aaaz bbbb bbbz cccc cccc bbbb bbzz',
      },
      { name: 'bass', on: 'bassPluck', db: -4, room: 0.12, floor: 'd2', figures: { a: 'r - - -', b: 'r . . f r . . .', c: 'r . . f . . r n', z: 'r - - .' }, plan: '.... aaaa bbbb bbbz cccc cccb bbbb bbaz' },
      { name: 'velvet', on: 'strings', db: -12, pan: 0.1, room: 0.5, floor: 'd4', hold: 1, figures: { a: '13 - - -', b: '12 - - -', c: '23 - - -', d: '1 - 1 -' }, plan: '.... .... abab abaa cbcb bcba abab bdab' },
      { name: 'heart', on: 'thud', db: -6, room: 0.2, figures: { a: 'x . . . . . o .', b: 'x . . o . . x .' }, plan: '.... .... aaaa aaa. bbbb bbbb aaaa aa..' },
      { name: 'road', on: 'shaker', db: -11, pan: -0.3, room: 0.2, figures: { a: 'o . x . o . x .', b: 'o o x o o o x o' }, plan: '.... .... aaaa aaa. bbbb bbbb aaaa aa..' },
      { name: 'brush', on: 'brush', db: -12, pan: 0.15, room: 0.25, figures: { a: '. . x . . . x .' }, plan: '.... .... .... .... aaaa aaaa aaaa aa..' },
    ],
  });
}
