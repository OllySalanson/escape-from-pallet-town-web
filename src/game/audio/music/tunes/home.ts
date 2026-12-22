import { writeTune, type PartSource, type Tune, type TuneState } from '../score';

/**
 * THE HARBOUR. One tune, and how much of it plays is how much of the town is
 * home: each of the fourteen banks of cloud that lifts lets another player in.
 *
 * With nothing home it is one whistle over the cloud's own low note, and TEAM
 * PLANET's call in the two gaps the tune leaves. The whistle's notes are the
 * same from first to last; it is the company that changes. With all fourteen
 * home the cloud's note and the call are both gone.
 */
export const TOWN_PIECES = 14;

const CHORDS = `
  F | C/E | Dm7 | Bb6 | F/A | Gm7 | Csus4 | C |
  F | C/E | Dm7 | Bb6 | Gm7 | C7 | F | F |
  Bb | C | Am7 | Dm7 | Gm7 | C7 | F6 | Cm7 F7 |
  Bb | Bbm6 | F/A | D7 | Gm7 | C7 | F | C7sus4
`;

/** Down three steps and up to the top of the chord: going out, and looking back at the house. */
export const HOME_CALL = 'a4:1.5 g4:.5 f4:1 c5:1';

const TUNE = `
  ${HOME_CALL} |
  g4:2.5 r:.5 a4:.5 bb4:.5 |
  c5:1.5 bb4:.5 a4:1 f4:1 |
  g4:1 f4:2 r:1 |
  a4:1.5 g4:.5 f4:1 d5:1 |
  c5:1 bb4:.5 a4:.5 g4:1 r:1 |
  f4:1 g4:1 c5:1.5 bb4:.5 |
  g4:3 r:1 |

  ${HOME_CALL} |
  e5:1 d5:.5 c5:.5 g4:1.5 r:.5 |
  f5:1.5 e5:.5 d5:1 a4:1 |
  d5:1 c5:.5 bb4:.5 f4:1 r:1 |
  bb4:1.5 a4:.5 g4:1 d5:1 |
  c5:1 bb4:.5 g4:.5 e4:1 g4:1 |
  f4:3 r:1 |
  r:4 |

  d5:2 f5:1 d5:1 |
  e5:1.5 d5:.5 c5:1 g4:1 |
  c5:2 e5:1 c5:1 |
  d5:1.5 c5:.5 a4:1 r:1 |
  bb4:2 d5:1 g5:1 |
  f5:.5 e5:.5 d5:.5 c5:.5 e5:1.5 r:.5 |
  c5:3 r:1 |
  r:1 eb5:1 d5:.5 c5:.5 a4:1 |

  bb4:1 d5:1 f5:1.5 d5:.5 |
  db5:2 bb4:1 g4:1 |
  c5:2 a4:1 f4:1 |
  f#4:1 a4:1 c5:1.5 r:.5 |
  bb4:1.5 a4:.5 g4:1 f4:1 |
  e4:1 g4:1 bb4:1 d5:1 |
  c5:1 a4:.5 g4:.5 f4:2 |
  r:4
`;

/** A second voice under the tune: somebody walking beside you. */
const BESIDE = `
  r:4 | r:4 | r:4 | r:4 |
  f4:1.5 e4:.5 c4:1 a4:1 | f4:1 g4:.5 f4:.5 d4:1 r:1 | c4:2 f4:1.5 g4:.5 | e4:3 r:1 |
  r:4 | r:4 | r:4 | r:4 |
  g4:1.5 f4:.5 d4:1 bb4:1 | e4:1 g4:.5 e4:.5 c4:1 e4:1 | c4:3 r:1 | r:4 |
  bb4:2 d5:1 bb4:1 | c5:1.5 bb4:.5 g4:1 e4:1 | r:4 | r:4 |
  g4:2 bb4:1 d5:1 | d5:.5 c5:.5 bb4:.5 g4:.5 c5:1.5 r:.5 | a4:3 r:1 | r:4 |
  f4:1 bb4:1 d5:1.5 bb4:.5 | bb4:2 g4:1 db4:1 | a4:2 f4:1 c4:1 | r:4 |
  g4:1.5 f4:.5 d4:1 d4:1 | c4:1 e4:1 g4:1 bb4:1 | a4:1 f4:.5 e4:.5 c4:2 | r:4
`;

/** Bells where the tune takes a breath: JOY's, the first thing back. */
const BELLS = `
  r:4 | r:1 e5:.5 g5:.5 c6:1 r:1 | r:4 | r:2 d5:.5 f5:.5 bb5:1 |
  r:4 | r:3 d5:.5 g5:.5 | r:4 | r:1 c5:.5 e5:.5 g5:.5 e5:.5 c5:1 |
  r:4 | r:3 g5:.5 c6:.5 | r:4 | r:3 f5:.5 d5:.5 |
  r:4 | r:4 | r:1 a5:.5 f5:.5 c5:.5 a4:.5 c5:1 | r:4 |
  r:4 | r:4 | r:4 | r:3 a5:.5 f5:.5 |
  r:4 | r:3 c5:.5 e5:.5 | r:1 f5:.5 a5:.5 d6:1 c6:1 | r:4 |
  r:4 | r:4 | r:4 | r:3 c6:.5 a5:.5 |
  r:4 | r:4 | r:2 a5:.5 c6:.5 f5:1 | r:4
`;

/** A long line low down, written against the tune rather than under it. */
const BOWED = `
  a3:2 c4:2 | c4:2 e3:2 | d4:2 f3:2 | f3:1 g3:1 d4:2 |
  c4:4 | bb3:2 d4:2 | c4:2 f3:2 | e3:2 g3:2 |
  a3:2 c4:2 | g3:4 | a3:2 d4:2 | bb3:2 d4:2 |
  d4:2 bb3:2 | bb3:2 e3:2 | a3:2 c4:1 d4:1 | c4:4 |
  bb3:2 d4:2 | c4:2 e4:2 | e4:2 c4:2 | a3:2 d4:2 |
  d4:2 bb3:2 | bb3:2 g3:2 | a3:3 c4:1 | bb3:2 a3:2 |
  bb3:1 c4:1 d4:2 | db4:3 bb3:1 | c4:2 a3:2 | c4:2 f#3:2 |
  g3:2 bb3:2 | bb3:2 c4:2 | a3:4 | bb3:2 g3:2
`;

/** TEAM PLANET's call, low and far off, in the two bars the tune leaves empty. */
const PLANET = `
  ${'r:4 | '.repeat(15)} d4':.5 f4':.5 d4':.5 r:.5 g#3':.5 a3:1.5 |
  ${'r:4 | '.repeat(15)} c4':.5 eb4':.5 c4':.5 r:.5 f#3':.5 g3:1.5
`;

/** What each piece of the town adds, in the order the cloud lifts (`base/harbourCloud.ts`). */
export function homeLayers(state: TuneState): Record<string, number> {
  const home = Math.max(0, Math.min(TOWN_PIECES, state.home ?? 0));
  const from = (piece: number): number => Math.max(0, Math.min(1, home - piece + 1));
  return {
    cloud: Math.max(0, 1 - home / 5),
    planet: home >= TOWN_PIECES ? 0 : 1 - (home / TOWN_PIECES) * 0.6,
    bells: from(1),
    bass: from(2),
    chords: from(3),
    knock: from(4),
    sea: from(5),
    beside: from(6),
    offbeat: from(7),
    bowed: from(8),
    pages: from(9),
    bounce: from(10),
    beat: from(11),
    horns: from(12),
    sparkle: from(13),
    everyone: from(14),
  };
}

interface Band {
  readonly lead: PartSource['on'];
  readonly bells: PartSource['on'];
  readonly bass: PartSource['on'];
  readonly chords: PartSource['on'];
  readonly beside: PartSource['on'];
  readonly offbeat: PartSource['on'];
  readonly bowed: PartSource['on'];
  readonly bounce: PartSource['on'];
  readonly horns: PartSource['on'];
  readonly sparkle: PartSource['on'];
  readonly everyone: PartSource['on'];
  readonly planet: PartSource['on'];
}

function homeParts(band: Band, room: number, figures: { readonly bass: Readonly<Record<string, string>>; readonly chords: Readonly<Record<string, string>> }): PartSource[] {
  return [
    { name: 'tune', on: band.lead, db: 0, pan: -0.05, room: room + 0.12, line: TUNE },
    {
      name: 'cloud',
      on: 'hollow',
      db: -9,
      room: 0.5,
      layer: 'cloud',
      floor: 'd3',
      hold: 0.97,
      figures: { a: 'r - - -', b: 'r - - .' },
      // The one note under everything is never the tune's own key: that is what is lonely about it.
      plan: 'abab abab abab abab abab abab abab abab',
    },
    { name: 'planet', on: band.planet, db: -8, pan: 0.45, room: 0.5, layer: 'planet', line: PLANET },
    { name: 'bells', on: band.bells, db: -7, pan: 0.38, room: room + 0.2, layer: 'bells', line: BELLS },
    { name: 'bass', on: band.bass, db: -4, room: 0.06, layer: 'bass', floor: 'e2', figures: figures.bass, plan: 'aaab aaab aaab aaac aaaa aaab aaaa aaac' },
    { name: 'chords', on: band.chords, db: -9, pan: 0.28, room, layer: 'chords', floor: 'f3', figures: figures.chords, plan: 'aaab aaab aaab aabc bbbb bbab aaaa aabc' },
    { name: 'knock', on: 'wood', db: -9, pan: -0.42, room: room + 0.1, layer: 'knock', figures: { a: '. . x . . . x x', b: '. . x . . x . .' }, plan: 'abab abab abab aba. abab abab abab aba.' },
    { name: 'sea', on: 'wash', db: -15, pan: 0.2, room: 0.3, layer: 'sea', hold: 1, figures: { a: 'x - - -', b: '. . x -' }, plan: 'a.b. a.b. a.b. a.b. a.b. a.b. a.b. a.b.' },
    { name: 'beside', on: band.beside, db: -8, pan: 0.18, room: room + 0.08, layer: 'beside', line: BESIDE },
    {
      name: 'offbeat',
      on: band.offbeat,
      db: -12,
      pan: -0.32,
      room,
      layer: 'offbeat',
      floor: 'a3',
      hold: 0.6,
      figures: { a: '. 12 . 12 . 12 . 23', b: '. 23 . 12 . . . 12', c: '. 23 . 23 . 23 . 3' },
      plan: 'abcb abab abcb aba. abab abab abab aba.',
    },
    { name: 'bowed', on: band.bowed, db: -8, pan: -0.25, room: room + 0.14, layer: 'bowed', hold: 0.99, line: BOWED },
    {
      name: 'pages',
      on: 'strings',
      db: -14,
      pan: 0.12,
      room: room + 0.18,
      layer: 'pages',
      floor: 'c4',
      hold: 1,
      figures: { a: '13 - - -', b: '23 - - -', c: '12 - 23 -' },
      plan: 'abab abcc abab abab bbbb baac bbbb bbab',
    },
    {
      name: 'bounce',
      on: 'marimba',
      db: -12,
      pan: 0.5,
      room,
      layer: 'bounce',
      floor: 'c5',
      hold: 0.7,
      figures: { a: '. . . 2 . . 3 1 . . . . . . . .', b: '. . . . . . . . . . 1 2 3 . 2 .' },
      plan: 'a.a. a.ab a.a. a.ab a.a. a.ab a.a. a.ab',
    },
    { name: 'beat', on: 'kick', db: -8, room: 0.05, layer: 'beat', figures: { a: 'x . . . x . . o', b: 'x . . o x . . .' }, plan: 'abab abab abab aba. abab abab abab aba.' },
    { name: 'brush', on: 'brush', db: -12, pan: 0.08, room: 0.15, layer: 'beat', figures: { a: '. . x . . . x .', b: '. . x . . o x o' }, plan: 'aaab aaab aaab aab. aaab aaab aaab aab.' },
    { name: 'shaker', on: 'shaker', db: -10, pan: -0.2, room: 0.1, layer: 'beat', figures: { a: 'o . x . o . x .', b: 'o o x o o o x o' }, plan: 'abab abab abab aba. bbbb bbbb bbbb bba.' },
    {
      name: 'horns',
      on: band.horns,
      db: -14,
      pan: -0.4,
      room: room + 0.2,
      layer: 'horns',
      floor: 'c4',
      hold: 0.98,
      figures: { a: '12 - - -', b: '. . 12 -', c: '. . 23 -' },
      plan: '..b. ..aa ..b. ..a. bcbc bca. aaa. bb..',
    },
    {
      name: 'sparkle',
      on: band.sparkle,
      db: -15,
      pan: 0.55,
      room: room + 0.2,
      layer: 'sparkle',
      floor: 'c5',
      hold: 0.5,
      figures: { a: '. . . . . . . . 1 2 3 4 . . . .', b: '. . . . . . . . . . . . 4 3 2 1' },
      plan: '...a ...a ...a ..a. .b.b .b.. .b.b ..a.',
    },
    { name: 'everyone', on: band.everyone, db: -7, pan: 0.1, room: room + 0.15, layer: 'everyone', shift: 12, line: TUNE, bars: '9-15,17-31' },
  ];
}

export function homePocket(): Tune {
  return writeTune({
    id: 'home-pocket',
    bpm: 96,
    db: -24.5,
    swing: 0.56,
    chords: CHORDS,
    layers: homeLayers,
    comesBack: 'where it was',
    parts: homeParts(
      { lead: 'pocketLead', bells: 'pocketBell', bass: 'pocketBass', chords: 'pocketPluck', beside: 'pocketLead', offbeat: 'pocketPluck', bowed: 'cello', bounce: 'marimba', horns: 'horn', sparkle: 'pocketBell', everyone: 'pocketBell', planet: 'reed' },
      0.16,
      {
        bass: { a: 'r . . f . . r .', b: 'r . . f . . n .', c: 'r . . . . . . .' },
        chords: { a: '1 . 3 2 . 4 3 .', b: '. 2 3 4 . 3 2 .', c: '123 - - . . . . .' },
      },
    ),
  });
}

export function homeStrings(): Tune {
  return writeTune({
    id: 'home-strings',
    bpm: 84,
    db: -25,
    chords: CHORDS,
    layers: homeLayers,
    comesBack: 'where it was',
    parts: homeParts(
      { lead: 'ocarina', bells: 'celesta', bass: 'bassPluck', chords: 'harp', beside: 'flute', offbeat: 'pizz', bowed: 'cello', bounce: 'marimba', horns: 'horn', sparkle: 'celesta', everyone: 'celesta', planet: 'reed' },
      0.28,
      {
        bass: { a: 'r - - f', b: 'r - f n', c: 'r - - .' },
        chords: { a: '1 3 4 5 4 3 5 3', b: '1 2 4 5 6 5 4 2', c: '1 3 5 - - . . .' },
      },
    ),
  });
}
