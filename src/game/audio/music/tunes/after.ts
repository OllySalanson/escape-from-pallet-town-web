import { writeTune, type Tune } from '../score';

/**
 * Out, and safe. Four bars of running up the hill and over the top, played
 * once, and then a stroll home on the harbour's own first notes.
 */
export function gettingOutTune(): Tune {
  return writeTune({
    id: 'getting-out',
    bpm: 104,
    db: -27,
    swing: 0.54,
    loopFrom: 4,
    chords: `
      Bb C | Dm C/E | F | F |
      F | Am7 | Bb | C | F/A | Dm7 | Gm7 | C7sus4 |
      F | Am7 | Bb | Bbm6 | F/C | D7 | Gm7 C7 | F |
      Bb | F/A | Gm7 | Am7 | Bb | Dm Am7 | Gm7 | C7 |
      F | Bb/F | F | C7sus4
    `,
    parts: [
      { name: 'tune', on: 'ocarina', db: 0, pan: -0.06, room: 0.38, line: OUT_TUNE },
      { name: 'fanfare', on: 'horn', db: -2, pan: -0.3, room: 0.4, line: OUT_TUNE, bars: '1-3,21-28', shift: -12 },
      { name: 'bells', on: 'celesta', db: -8, pan: 0.4, room: 0.48, line: OUT_BELLS },
      { name: 'harp', on: 'harp', db: -7, pan: 0.25, room: 0.35, floor: 'f3', figures: { a: '1 3 4 5 4 3 5 3', b: '1 2 4 5 6 5 4 2', z: '1 3 5 7 - - - -', x: '1 2 3 4 5 6 7 8' }, plan: 'xxz. aaaa aaaz bbbb bbbz aaaa aaaz a.zz' },
      { name: 'bass', on: 'bassPluck', db: -3, room: 0.1, floor: 'e2', figures: { a: 'r . . f . . r .', b: 'r . . f . . n .', c: 'r - r -', z: 'r - - -' }, plan: 'cczz aaab aaaz aaab aaaz aaab aaaz zzzz' },
      { name: 'velvet', on: 'strings', db: -12, pan: 0.05, room: 0.45, floor: 'a3', hold: 1, figures: { a: '12 - - -', b: '13 - - -', c: '23 - 13 -' }, plan: 'ccb. .... .... aaaa aaca aaaa aaaa ....' },
      { name: 'kick', on: 'kick', db: -6, room: 0.05, figures: { a: 'x . . . x . . o', b: 'x . x . x . x .' }, plan: 'bba. aaaa aaa. aaaa aaa. aaaa aaa. ....' },
      { name: 'brush', on: 'brush', db: -9, pan: 0.1, room: 0.2, figures: { a: '. . x . . . x .', b: 'o o x o o o x x' }, plan: 'bb.. aaaa aaa. aaaa aaa. aaaa aaa. ....' },
      { name: 'shaker', on: 'shaker', db: -11, pan: -0.3, room: 0.12, figures: { a: 'o . x . o . x .' }, plan: '.... .... .... aaaa aaa. aaaa aaa. ....' },
    ],
  });
}

const OUT_TUNE = `
  f4:.5 g4:.5 a4:.5 bb4:.5 c5:1 e5:1 | f5:1 a4:1 c5:1 g5:1 | f5:3 r:1 | r:4 |
  a4:1.5 g4:.5 f4:1 c5:1 | e5:1.5 d5:.5 c5:1 a4:1 | d5:1 bb4:.5 d5:.5 f5:2 | e5:1 g4:1 c5:1.5 r:.5 |
  c5:1 a4:1 f5:1.5 e5:.5 | d5:1 a4:1 f4:2 | g4:.5 a4:.5 bb4:1 d5:1 g5:1 | f5:1.5 g5:.5 c5:1 r:1 |
  a5:1.5 g5:.5 f5:1 c5:1 | e5:2 c5:1 a4:1 | bb4:1 d5:1 f5:1.5 d5:.5 | db5:1.5 bb4:.5 g4:1 r:1 |
  c5:1 f5:1 a5:1.5 f5:.5 | f#5:1 d5:1 a4:1 c5:1 | bb4:1 g4:1 e5:1 g5:1 | f5:3 r:1 |
  d5:2 bb4:1 f4:1 | c5:2 a4:1 f4:1 | bb4:1 g4:1 d5:1 bb4:1 | c5:1 e5:1 g5:1.5 r:.5 |
  f5:1.5 d5:.5 bb4:2 | a4:1 f5:1 e5:1 c5:1 | d5:1.5 bb4:.5 g4:1 bb4:1 | e5:2 r:2 |
  f5:2 c5:2 | d5:2 bb4:2 | c5:3 r:1 | r:4
`;

const OUT_BELLS = `
  r:4 | r:4 | r:1 a5:.5 c6:.5 f6:2 | r:4 |
  r:4 | r:4 | r:4 | r:3 r:.5 g5:.5 |
  r:4 | r:2 a5:.5 f5:.5 d5:1 | r:4 | r:3 c6:.5 bb5:.5 |
  r:4 | r:1 g5:.5 e5:.5 r:2 | r:4 | r:3 g5:.5 bb5:.5 |
  r:4 | r:4 | r:4 | r:1 c6:.5 a5:.5 f5:1 r:1 |
  r:1 f5:.5 bb5:.5 r:2 | r:1 f5:.5 a5:.5 r:2 | r:4 | r:3 r:.5 e5:.5 |
  r:2 d5:.5 f5:.5 bb5:1 | r:4 | r:4 | r:2 g5:.5 bb5:.5 c6:1 |
  r:4 | r:2 f5:.5 bb5:.5 d6:1 | r:1 a5:.5 c6:.5 f6:2 | r:2 c5:.5 f5:.5 g5:1
`;

/**
 * Lost. The harbour's first notes again, in the minor and slowly, and by the
 * end of it the chord has turned round to the major: a bad day, not the end.
 */
export function losingTune(): Tune {
  return writeTune({
    id: 'losing',
    bpm: 62,
    db: -28,
    chords: 'Dm | Dm/C | Bb | F/A | Gm7 | Dm/F | Em7b5 | A7 | Dm | Am7 | Bb | F/A | Gm7 | Bbm6 | F/C | C7sus4',
    parts: [
      { name: 'tune', on: 'flute', db: 0, pan: -0.06, room: 0.5, line: LOST_TUNE },
      { name: 'bells', on: 'celesta', db: -9, pan: 0.35, room: 0.55, line: LOST_BELLS },
      { name: 'harp', on: 'harp', db: -6, pan: 0.22, room: 0.45, floor: 'd3', figures: { a: '1 . 3 . 5 . 4 .', b: '1 . 3 4 5 . 3 .', z: '1 3 5 - - - - -' }, plan: 'aaaa bbbz aaaa bbzz' },
      { name: 'bowed', on: 'cello', db: -8, pan: -0.3, room: 0.45, hold: 0.99, line: LOST_BOWED },
      { name: 'velvet', on: 'strings', db: -13, pan: 0.05, room: 0.55, floor: 'a3', hold: 1, figures: { a: '12 - - -', b: '13 - - -' }, plan: '.... .... abaa aab.' },
      { name: 'ground', on: 'bassPluck', db: -5, room: 0.2, floor: 'e2', figures: { a: 'r - - -', b: 'r - f -' }, plan: '.... aaaa bbbb aaaa' },
    ],
  });
}

const LOST_TUNE = `
  a4:1.5 g4:.5 f4:1 c5:1 | a4:3 r:1 | d5:1.5 c5:.5 bb4:1 f4:1 | c5:2.5 r:1.5 |
  bb4:1 a4:.5 g4:.5 d5:2 | a4:1 f4:1 d4:1 r:1 | e4:1 g4:1 bb4:1 d5:1 | c#5:2.5 r:1.5 |
  f5:1.5 e5:.5 d5:1 a4:1 | c5:3 r:1 | bb4:1 d5:1 f5:1 d5:1 | c5:2 a4:1 r:1 |
  g4:1 bb4:1 d5:1 f5:1 | db5:2 bb4:1 g4:1 | a4:1.5 g4:.5 f4:2 | r:4
`;

const LOST_BELLS = `
  r:4 | r:2 d5:.5 f5:.5 a5:1 | r:4 | r:3 f5:.5 c5:.5 |
  r:4 | r:3 a5:1 | r:4 | r:3 e5:.5 a5:.5 |
  r:4 | r:2 g5:.5 e5:.5 c5:1 | r:4 | r:3 c6:.5 a5:.5 |
  r:4 | r:4 | r:3 a5:.5 c6:.5 | r:1 f5:.5 g5:.5 c6:2
`;

const LOST_BOWED = `
  r:4 | r:4 | r:4 | r:4 |
  g3:2 bb3:2 | a3:2 f3:2 | g3:2 bb3:2 | a3:2 e3:2 |
  a3:2 f3:2 | g3:2 e3:2 | f3:2 bb3:2 | a3:2 c4:2 |
  bb3:2 g3:2 | g3:2 db4:2 | c4:2 a3:2 | bb3:2 g3:2
`;
