import { MoveTarget, type MoveBase } from '../pokemon/MoveBase';
import { PokemonType } from '../pokemon/PokemonType';
import { MOVE_ART, MOVE_INK, type MoveArtName } from './moveArt';
import { moveBits, moveLook, type MoveLook, type Spot } from './moveMotion';

/**
 * What a move looks like while nobody is using it: a small picture of it, for
 * where one move is told from another at a glance (`ui/moveChooser.ts`). It is
 * put together from the pieces the move is thrown as (`moveArt.ts`), so the
 * picture and the attack are one thing. A move with no attack of its own has
 * what it does - up for a stat that rises, down for one that falls, a Z for
 * sleep - or else its type's. And there is more of it the harder it hits, so
 * the stronger of two is seen before a number is read. Pure.
 */
export type SignRows = readonly string[];

/** One piece of it, its middle this far from the middle of the whole. */
export interface SignBit {
  readonly rows: SignRows;
  readonly x: number;
  readonly y: number;
  readonly flipX?: boolean;
  readonly flipY?: boolean;
}

const INK: Readonly<Record<string, string>> = {
  ...MOVE_INK,
  // A mind's.
  m: '#f878b0', M: '#a83878',
  // The dark's.
  n: '#584868', N: '#282038',
};

const UP: SignRows = ['.....r.....', '....ryr....', '...rywyr...', '..rywwyyr..', '.rywwyyyyr.', 'rrrrwyyrrrr', '...rwyyr...', '...rwyyr...', '...rwyyr...', '...rwyyr...', '...rrrrr...'];
const ROCK: SignRows = ['....UUUUU....', '..UUttttuUU..', '.UttttttuuuU.', '.UttttttuuuUU', 'UttttuuutttuU', 'UtttuuutttuuU', 'UttuuuutuuuuU', '.UuuuuuuuuUU.', '..UUuuuuUUU..', '....UUUUU....'];
const ROCK_SMALL: SignRows = ['...UUUU..', '.UUttuuU.', 'UtttuuuUU', 'UttuutuuU', '.UuuuuuU.', '..UUUUU..'];

const dyed = (rows: SignRows, dye: Readonly<Record<string, string>>): SignRows => rows.map((row) => [...row].map((letter) => dye[letter] ?? letter).join(''));

/** Drawn a pixel at a time from how far each is from the middle. */
const drawn = (size: number, ink: (dx: number, dy: number) => string): SignRows =>
  Array.from({ length: size }, (_row, y) => Array.from({ length: size }, (_cell, x) => ink(x - (size - 1) / 2, y - (size - 1) / 2)).join(''));

const DOWN = dyed([...UP].reverse(), { r: 'b', y: 'd' });
const [, BLAZE] = MOVE_ART.blaze;
/** A ghost's flame, and a dragon's. */
const WISP = dyed(BLAZE, { r: 'P', o: 'P', y: 'p' });
const BREATH = dyed(BLAZE, { r: 'P', o: 'b', y: 'l' });
/** A mind's rings. */
const ringed = (size: number): SignRows => drawn(size, (dx, dy) => {
  const out = Math.hypot(dx, dy);
  return out < 1.6 ? 'w' : out >= 3.4 && out < 5.4 ? 'm' : out >= 7.4 && out < 9.4 ? 'M' : out >= 11.4 && out < 13.4 ? 'm' : '.';
});
const [MIND, MIND_WIDE] = [ringed(19), ringed(27)];
const MOON = drawn(15, (dx, dy) => {
  const out = Math.hypot(dx, dy);
  const bitten = Math.hypot(dx - 3.4, dy + 2.4);
  return out >= 7.4 || bitten < 4.6 ? '.' : out >= 6.3 || bitten < 5.7 ? 'N' : 'n';
});
/** A glint off metal. */
const GLINT = drawn(21, (dx, dy) => {
  const [across, down] = [Math.abs(dx), Math.abs(dy)];
  const near = (across + 1.2) * (down + 1.2);
  return across + down > 10.5 ? '.' : near < 7 ? 'w' : near < 11 ? 's' : near < 15.5 ? 'S' : '.';
});
const SUN = drawn(23, (dx, dy) => {
  const out = Math.hypot(dx, dy);
  const turn = ((Math.atan2(dy, dx) / (Math.PI * 2)) * 8 + 8.5) % 1;
  return out < 3.4 ? 'w' : out < 5.6 ? 'y' : out < 6.7 ? 'o' : out > 7.7 && out < 11.4 && Math.abs(turn - 0.5) < 0.17 ? 'o' : '.';
});
/** Wind, thread and a voice are white in the air: here they are on something pale. */
const inked = (art: MoveArtName, frame = 0): SignRows => dyed(MOVE_ART[art][frame], { w: 's', s: 'S' });
const [GUST, EDDY, THREAD, VOICE] = [inked('gust'), inked('gust', 1), inked('thread'), inked('voice')];

const bit = (art: MoveArtName | SignRows, x = 0, y = 0, frame = 0, flips: Pick<SignBit, 'flipX' | 'flipY'> = {}): SignBit => ({ rows: typeof art === 'string' ? MOVE_ART[art][frame] : art, x, y, ...flips });

const BY_LOOK: Readonly<Record<MoveLook, readonly SignBit[]>> = {
  fire: [bit('blaze')],
  bubbles: [bit('bubbleBig', -4, 3), bit('bubble', 6, -4), bit('bubbleSmall', 6, 7), bit('bubbleSmall', -5, -8)],
  water: [bit('drop', 0, -6), bit('drop', -7, 5), bit('drop', 7, 5), bit('drop', 0, 5)],
  leaves: [bit('leaf', -5, -4), bit('leaf', 5, 4), bit('leafFlat', -4, 7), bit('leafFlat', 5, -7)],
  whip: [...Array.from({ length: 13 }, (_link, at) => bit('vine', at * 1.6 - 11, Math.round(Math.sin(at / 2.1) * 6))), bit('leaf', 10, -4)],
  claws: [bit('claws', 0, 0, 2)],
  blow: [bit('star', 0, 0, 1)],
  dash: [...[-7, 0, 7].flatMap((y) => [0, 1, 2, 3].map((at) => bit(THREAD, -11 + at * 3 + (y === 0 ? -2 : 0), y))), bit('star', 5, 0)],
  peck: [bit('star', -2, 3), ...[-1, 0, 1].map((at) => bit(THREAD, 5 + at * 3, -4 - at * 3))],
  sting: [bit('needle', -2, -6), bit('needle', 3, 1), bit('venomBig', -6, 7), bit('venom', 6, 8)],
  gust: [bit(GUST, 0, -7), bit(EDDY, 1, 0), bit(GUST, -1, 7)],
  // Flung up and to the right, spreading as it goes.
  sand: Array.from({ length: 20 }, (_grain, at) => bit('grain', -10 + (at % 5) * 5 + (at % 3), 7 - (at % 5) * 1.5 - ((at * 7) % 11) * (0.4 + (at % 5) * 0.2), at % 2)).filter(({ x, y }) => Math.hypot(x, y) < 14),
  thread: Array.from({ length: 15 }, (_link, at) => bit(THREAD, at * 1.7 - 12, Math.round(Math.sin(at / 1.6) * 6))),
  spark: [bit('bolt'), bit('spark', -9, 1), bit('spark', 9, -1, 1)],
  voice: [bit(VOICE, -7, 0), bit(VOICE, 0, 0), bit(VOICE, 7, 0)],
  seeds: [bit('sprout', 0, -5), bit('seed', -6, 6), bit('seed', 6, 6), bit('seed', 0, 8)],
  sip: [bit('glow', -6, 5), bit('glow', 5, -5), bit('glow', 6, 6), bit('glow', -4, -6, 1), bit('glow', 0, 0, 1)],
  sweep: [bit('foot', 1, 0), bit('grain', -9, 6), bit('grain', -6, 8, 1)],
};

/** THUNDER WAVE, beside THUNDER SHOCK: a bolt that spreads and does not strike. */
const HUM = dyed(VOICE, { s: 'o', S: 'o' });
const NUMBS = [bit('bolt', -5, 0), bit(HUM, 3, 0), bit(HUM, 9, 0)];
const SNOW = [bit('frost', 0, -6), bit('frost', -7, 5), bit('frost', 7, 5), bit('frostSmall', -9, -5), bit('frostSmall', 9, -5), bit('frostSmall', 0, 10)];
/** `count` of a thing in a ring, from the top round. */
const ringOf = (count: number, out: number, art: MoveArtName, frame = 0): readonly SignBit[] =>
  Array.from({ length: count }, (_each, at) => bit(art, Math.sin((at / count) * Math.PI * 2) * out, -Math.cos((at / count) * Math.PI * 2) * out, frame));
/** A move's picture when it is a light one, and when it is as hard as they come: in between it is the one it has. */
const LIGHT: Partial<Readonly<Record<MoveLook | PokemonType, readonly SignBit[]>>> = {
  blow: [bit('star')],
  fire: [bit('flame')],
  water: [bit('drop', 0, -4), bit('drop', -6, 4), bit('drop', 6, 4)],
  leaves: [bit('leaf', -3, -2), bit('leafFlat', 4, 6)],
  spark: [bit('bolt')],
  [PokemonType.Ice]: [bit('frost'), bit('frostSmall', -8, 5), bit('frostSmall', 8, -5)],
  [PokemonType.Rock]: [bit(ROCK_SMALL, -3, 1), bit('grain', 7, 5), bit('grain', 6, -6)],
};
const HEAVY: typeof LIGHT = {
  blow: [bit('star', 0, 0, 1), ...ringOf(8, 14, 'chip')],
  fire: [bit('flame', -9, 4), bit('flame', 9, 4), bit('blaze', 0, -2)],
  water: [bit('drop', 0, -10), bit('drop', -7, -4), bit('drop', 7, -4), bit('drop', 0, 1), bit('drop', -11, 5), bit('drop', 11, 5), bit('drop', -5, 9), bit('drop', 5, 9)],
  leaves: [bit('leaf', -6, -6), bit('leaf', 6, 6), bit('leaf', 6, -4), bit('leaf', -6, 4), bit('leafFlat', 0, 11), bit('leafFlat', 1, -11)],
  spark: [bit('bolt', -8, 1), bit('bolt', 0, -4), bit('bolt', 8, 1), bit('spark', 0, 9)],
  bubbles: [bit('bubbleBig', -4, 4), bit('bubble', 7, -4), bit('bubble', -5, -8), bit('bubble', 7, 8), bit('bubbleSmall', 3, -11), bit('bubbleSmall', -12, -2)],
  [PokemonType.Ice]: [bit('frost'), ...ringOf(5, 11, 'frost'), ...ringOf(5, 7, 'frostSmall').map(({ rows, x, y }) => ({ rows, x: -x, y: -y }))],
  [PokemonType.Psychic]: [bit(MIND_WIDE)],
  [PokemonType.Ground]: [bit(ROCK, -5, -4), bit(ROCK_SMALL, 8, 0), bit('grain', -10, 6), bit('grain', -4, 9, 1), bit('grain', 3, 10), bit('grain', 9, 9, 1), bit('grain', 3, -10)],
};
const BY_TYPE: Partial<Readonly<Record<PokemonType, readonly SignBit[]>>> = {
  [PokemonType.Ice]: SNOW,
  [PokemonType.Rock]: [bit(ROCK, 0, 1)],
  [PokemonType.Ground]: [bit(ROCK, 0, -2), bit('grain', -9, 6), bit('grain', -4, 8, 1), bit('grain', 4, 8), bit('grain', 9, 6, 1)],
  [PokemonType.Psychic]: [bit(MIND)],
  [PokemonType.Ghost]: [bit(WISP)],
  [PokemonType.Dragon]: [bit(BREATH)],
  [PokemonType.Dark]: [bit(MOON)],
  [PokemonType.Steel]: [bit(GLINT)],
  [PokemonType.Bug]: BY_LOOK.sip,
  [PokemonType.Fire]: BY_LOOK.fire,
  [PokemonType.Water]: BY_LOOK.water,
  [PokemonType.Grass]: BY_LOOK.leaves,
  [PokemonType.Electric]: BY_LOOK.spark,
  [PokemonType.Poison]: BY_LOOK.sting,
  [PokemonType.Flying]: BY_LOOK.gust,
};
const BY_STATUS: Partial<Readonly<Record<NonNullable<MoveBase['effects']['status']>, readonly SignBit[]>>> = {
  sleep: [bit('zedBig', 5, -6), bit('zed', -3, 1), bit('zedSmall', -8, 7)],
  confusion: [bit('bird', -7, 2), bit('bird', 0, -6), bit('bird', 7, 2)],
  paralysis: NUMBS,
  poison: [bit('venomBig', -4, 2), bit('venom', 5, -4), bit('venomSmall', 5, 6), bit('venomSmall', -4, -7)],
  burn: BY_LOOK.fire,
};
const BY_WEATHER: Partial<Readonly<Record<NonNullable<MoveBase['effects']['weather']>, readonly SignBit[]>>> = {
  rain: BY_LOOK.water,
  'harsh-sunlight': [bit(SUN)],
  sandstorm: BY_LOOK.sand,
};

/** Two of an arrow where it is moved two at once, one where it is one. */
const arrows = (rows: SignRows, twice: boolean): readonly SignBit[] => (twice ? [bit(rows, -6, 2), bit(rows, 6, -2)] : [bit(rows)]);

/** The picture of a move. */
export function moveSign(move: MoveBase): readonly SignBit[] {
  const look = moveLook(move);
  const grown = move.power >= 85 ? HEAVY : move.power > 0 && move.power <= 40 ? LIGHT : {};
  if (look) {
    return look === 'spark' && move.power <= 0 ? NUMBS : (grown[look] ?? BY_LOOK[look]);
  }
  const { status, weather, boosts } = move.effects;
  const [boost] = boosts;
  if (move.power <= 0) {
    const does =
      (move.healing > 0 && [bit('mendBig', -3, 1), bit('mend', 7, -6), bit('mendSmall', 7, 7)]) ||
      (weather && BY_WEATHER[weather]) ||
      (status && BY_STATUS[status]) ||
      (boost && arrows(boost.stages > 0 ? UP : DOWN, Math.abs(boost.stages) > 1));
    if (does) {
      return does;
    }
  }
  // What is left is SPLASH.
  return grown[move.type] ?? BY_TYPE[move.type] ?? BY_LOOK.water;
}

/** Draws one piece with its middle at `x`, `y`, a pixel at a time. */
export function paintBit({ rows, flipX, flipY }: Pick<SignBit, 'rows' | 'flipX' | 'flipY'>, x: number, y: number, put: (x: number, y: number, ink: string) => void): void {
  const [wide, tall] = [rows[0].length, rows.length];
  const [left, top] = [Math.round(x - wide / 2), Math.round(y - tall / 2)];
  rows.forEach((row, dy) => [...row].forEach((letter, dx) => letter !== '.' && put(left + (flipX ? wide - 1 - dx : dx), top + (flipY ? tall - 1 - dy : dy), INK[letter])));
}

/** How long before it is there a move is let go of, and how long a move with no attack of its own takes to be seen. */
export const SHOWN_LANDS_MS = 420;
const RISES_MS = 620;

/**
 * Every piece in the air this long after somebody was asked to show a move,
 * from the middle of them, `to` being where the picture of it hangs. Its own
 * attack where it has one. What is done to oneself comes up round one's own
 * feet; anything else is three of its picture sent across.
 */
export function shownBits(move: MoveBase, since: number, to: Spot): readonly SignBit[] {
  const look = moveLook(move);
  if (look) {
    return moveBits(look, since, SHOWN_LANDS_MS, to).map(({ art, frame, ...where }) => ({ rows: MOVE_ART[art][frame], ...where }));
  }
  const [main] = moveSign(move);
  const own = move.target === MoveTarget.Self;
  return [0, 1, 2].flatMap((at): readonly SignBit[] => {
    const share = (since - at * 90) / (own ? RISES_MS : SHOWN_LANDS_MS - 180);
    if (share < 0 || share >= 1) {
      return [];
    }
    return own
      ? [{ rows: main.rows, x: (at - 1) * 21, y: 30 - share * 52 }]
      : [{ rows: main.rows, x: to.x * share, y: to.y * share - Math.sin(share * Math.PI) * 8 }];
  });
}
