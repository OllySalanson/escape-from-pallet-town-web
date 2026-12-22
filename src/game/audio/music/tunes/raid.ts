import { writeTune, type Tune, type TuneState } from '../score';

/** How long it goes on before anything of it comes round again: the bars `PLANET` is written over. */
const BARS = 40;

/**
 * A raid. Two minutes before anything comes round again, and most of it is
 * room: a harp a long way off, one breath of flute every few bars. It is on for
 * the whole of every raid, so it says little and never the same thing twice.
 *
 * Four dials (`audio/raidMusic.ts` works them out). **clock** (0 with the clock
 * full, 1 at nothing) lets in a tick, a walking bass, then strings that will not
 * sit down: it tightens by getting busier and never by getting faster, so the
 * bar line stays where it is. At nothing the tune is taken away and there are
 * only drums. **hunter** (0 nobody, 1 on your heels) is
 * footsteps low down, and no heartbeat: the player's own is a sound the game
 * makes (`feel/heartbeat.ts`), and two hearts out of step are nobody's.
 * **planet** is TEAM PLANET's first few notes, low and far off, for as long as
 * they are about. **carry** (1 with what the raid was for in the bag) takes the
 * top off it: the flute, the glint and most of the harp go, and a cello walks
 * underneath, so the way home is the same tune with its head down. All of it sits on the same chords as the quiet, so any
 * mixture is in tune.
 */
const CHORDS = `
  Em7 | Em7 | Cmaj7 | Cmaj7 | G | G | D | D |
  Em7 | Em7 | A | A | C6 | C6 | Bm7 | Bm7 |
  Am7 | Am7 | Em/G | Em/G | C6 | C6 | D | D |
  F6 | F6 | Em | Em | F6 | F6 | D/F# | D/F# |
  G | G | Bm7 | Bm7 | C6 | C6 | Bm7 | Bm7
`;

const BREATH = `
  r:4 | r:4 | r:1 b4:1 e5:2 | d5:3 r:1 |
  r:4 | r:4 | r:2 a4:1 d5:1 | f#5:1 d5:2 r:1 |
  r:4 | r:4 | r:1 c#5:1 e5:2 | a4:3 r:1 |
  r:4 | r:4 | r:2 b4:.5 d5:.5 f#5:1 | e5:1 d5:2 r:1 |
  r:4 | r:4 | b4:1 g4:1 e4:2 | r:4 |
  r:4 | r:4 | r:1 a4:1 f#5:1 e5:1 | d5:3 r:1 |
  c5:3 a4:1 | d5:4 | b4:3 r:1 | r:4 |
  r:2 a4:1 c5:1 | f5:1 d5:3 | a4:3 r:1 | r:4 |
  r:4 | r:4 | r:1 f#4:1 b4:1 d5:1 | f#5:2 d5:2 |
  e5:3 g4:1 | a4:3 r:1 | r:2 f#4:1 b4:1 | r:4
`;

const GLINT = `
  r:4 | r:3 g5:.5 b5:.5 | r:4 | r:4 |
  r:4 | r:2 b5:1 d6:1 | r:4 | r:4 |
  r:3 b5:1 | r:4 | r:4 | r:3 e5:.5 a5:.5 |
  r:4 | r:2 g5:.5 a5:.5 e6:1 | r:4 | r:4 |
  r:4 | r:1 e5:.5 a5:.5 c6:2 | r:4 | r:2 b5:1 g5:1 |
  r:4 | r:3 c6:1 | r:4 | r:3 a5:.5 f#5:.5 |
  r:4 | r:4 | r:4 | r:1 e5:.5 g5:.5 b5:2 |
  r:4 | r:4 | r:4 | r:2 a5:1 d6:1 |
  r:4 | r:1 d5:.5 g5:.5 b5:2 | r:4 | r:4 |
  r:4 | r:4 | r:4 | r:1 d5:1 f#5:1 b5:1
`;

/** `PLANET_CALL` in this tune's key, in the bars where both the breath and the glint are resting. */
const CALLS_IN = [1, 5, 10, 17, 21, 28, 33];
const PLANET = Array.from({ length: BARS }, (_, bar) => (CALLS_IN.includes(bar + 1) ? "e4':.5 g4':.5 e4':.5 r:.5 a#3':.5 b3:1.5" : 'r:4')).join(' | ');

/** How far along between two points of a dial, 0 before the first and 1 after the second. */
const between = (value: number, from: number, to: number): number => Math.max(0, Math.min(1, (value - from) / (to - from)));

export function raidLayers(state: TuneState): Record<string, number> {
  const clock = state.clock ?? 0;
  const hunter = state.hunter ?? 0;
  const carry = state.carry ?? 0;
  // Everything with a note in it, gone as the clock is.
  const notes = clock >= 1 ? 0 : 1;
  return {
    drums: between(hunter, 0.5, 1),
    last: between(clock, 0.8, 0.95),
    left: 1 - notes,
    ground: notes,
    // The far-off things give way as it closes in, so it tightens rather than piling up.
    far: notes * (1 - 0.55 * between(clock, 0.5, 1)) * (1 - carry),
    harp: notes * (1 - 0.6 * carry),
    tick: notes * between(clock, 0.2, 0.5),
    walk: notes * Math.max(between(clock, 0.4, 0.65), 0.8 * carry),
    nerves: notes * between(clock, 0.6, 0.85),
    steps: notes * between(hunter, 0, 0.5),
    heels: notes * between(hunter, 0.5, 1),
    planet: notes * (state.planet ?? 0),
  };
}

export function raidTune(): Tune {
  return writeTune({
    id: 'raid',
    bpm: 80,
    db: -23.5,
    chords: CHORDS,
    comesBack: 'where it was',
    layers: raidLayers,
    parts: [
      { name: 'breath', on: 'flute', db: -6, pan: -0.15, room: 0.6, layer: 'far', line: BREATH },
      { name: 'glint', on: 'celesta', db: -11, pan: 0.45, room: 0.65, layer: 'far', line: GLINT },
      {
        name: 'harp', on: 'harp', db: -6, pan: 0.25, room: 0.5, layer: 'harp', floor: 'e3',
        figures: { a: '1 . 3 . 4 . 5 .', b: '. . 5 . 4 . . .', c: '1 . 4 . . 3 . .', d: '. 2 . 4 . . 3 .', e: '1 - - - . . . .' },
        plan: 'abcb adeb cbad cbeb abdb cbab eb.. eb.. cbab adeb',
      },
      { name: 'air', on: 'strings', db: -13, pan: 0.05, room: 0.6, layer: 'ground', floor: 'b3', hold: 1, figures: { a: '13 - - -', b: '12 - - -', c: '23 - - -' }, plan: 'aa.. aa.. bb.. bbaa ..cc ..aa bbaa bb.. aa.. bbaa' },
      { name: 'ground', on: 'bassPluck', db: -7, room: 0.25, layer: 'ground', floor: 'e2', figures: { a: 'r - - -', b: '. . f -' }, plan: 'abab abab abab abab abab abab abab abab abab abab' },
      // The clock.
      { name: 'tick', on: 'pizz', db: -11, pan: -0.35, room: 0.3, layer: 'tick', floor: 'b3', hold: 0.4, figures: { a: '1 . 1 . 2 . 1 .', b: '1 . 1 . 1 . 3 .' }, plan: 'abab abab abab abab abab abab abab abab abab abab' },
      { name: 'walk', on: 'cello', db: -8, pan: -0.1, room: 0.2, layer: 'walk', floor: 'e2', hold: 0.6, figures: { a: 'r . r f . r . f', b: 'r . r f . r o f' }, plan: 'abab abab abab abab abab abab abab abab abab abab' },
      { name: 'nerves', on: 'pizz', db: -10, pan: 0.35, room: 0.3, layer: 'nerves', floor: 'e4', hold: 0.5, figures: { a: '. 1 2 1 . 1 3 1 . 1 2 1 . 3 2 1', b: '. 1 3 1 . 1 2 1 . 1 3 2 . 1 2 3' }, plan: 'aabb aabb aabb aabb aabb aabb aabb aabb aabb aabb' },
      { name: 'held breath', on: 'strings', db: -9, pan: -0.2, room: 0.5, layer: 'nerves', floor: 'e4', hold: 1, figures: { a: '1 - - -', b: '2 - - -', c: '3 - - -' }, plan: 'aabb aabb aabb aabb aabb aabb aabb aabb aabb aabb' },
      { name: 'last', on: 'tom', db: -5, pan: 0.15, room: 0.25, layer: 'last', figures: { a: 'x . o . x . o o', b: 'x . o o x . x o' }, plan: 'abab abab abab abab abab abab abab abab abab abab' },
      { name: 'hurry', on: 'shaker', db: -8, pan: -0.25, room: 0.15, layer: 'last', figures: { a: 'x o x o x o x o' }, plan: 'aaaa aaaa aaaa aaaa aaaa aaaa aaaa aaaa aaaa aaaa' },
      // And with none: a slow knock, and the drum under it, or taking the tune away would only be turning it
      // down. The knock is what a phone has of it: but for the shaker, the rest are lower than its speaker goes.
      { name: 'left', on: 'thud', db: 2, room: 0.45, layer: 'left', figures: { a: 'x . . . x . . .', b: 'x . . . x . x .' }, plan: 'aaab aaab aaab aaab aaab aaab aaab aaab aaab aaab' },
      { name: 'left hand', on: 'tom', db: 3, pan: -0.2, room: 0.45, layer: 'left', figures: { a: 'x . . . x . . .', b: 'x . . . x . x o' }, plan: 'aaab aaab aaab aaab aaab aaab aaab aaab aaab aaab' },
      { name: 'knock', on: 'wood', db: 4, pan: 0.1, room: 0.45, layer: 'left', figures: { a: 'x . . . x . . .', b: 'x . . . x . x .' }, plan: 'aaab aaab aaab aaab aaab aaab aaab aaab aaab aaab' },
      // The hunter: the riff their fight is built on.
      { name: 'steps', on: 'reed', db: -6, pan: 0.2, room: 0.3, layer: 'steps', floor: 'e2', hold: 0.5, figures: { a: 'r r . t . r . f', b: 'r r . t . . . .' }, plan: 'abab abab abab abab abab abab abab abab abab abab' },
      { name: 'heels', on: 'cello', db: -6, pan: -0.3, room: 0.25, layer: 'heels', floor: 'e2', hold: 0.5, figures: { a: 'r r o t r r o f', b: 'r r o t r o f t' }, plan: 'abab abab abab abab abab abab abab abab abab abab' },
      { name: 'chase', on: 'tom', db: -6, pan: 0.1, room: 0.25, layer: 'drums', figures: { a: 'x . . x . . x .', b: 'x . . x . x x .' }, plan: 'abab abab abab abab abab abab abab abab abab abab' },
      { name: 'planet', on: 'reed', db: -5, pan: 0.45, room: 0.55, layer: 'planet', line: PLANET },
    ],
  });
}
