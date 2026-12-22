import { DUSK_BAND_HEIGHT, duskAlphaAt, TITLE_TOWN, townDrift, VIGNETTE_REACH, vignetteBands } from '../ui/titleScenery';
import { LOGO_GAP, LOGO_PAD, logoAt, NAME_DEPTH_PX, NAME_EDGE, NAME_SIZE, OVERLINE_FILL, OVERLINE_SIZE } from '../ui/titleLettering';
import { TITLE_TOWN_BAND } from '../ui/titleTown';
import { standPerson, stepping } from './figures';
import type { FilmPainter, FilmSetting, FilmSheet } from './film';
import { coatsOf, letterbox, sayInBubble, setLine, stampedWords, STAMP_PAD, stampRound, TITLE_LETTERING, type Coats } from './letters';
import { ringLoad, STREET_THINGS } from './loot';
import { bar, blank, chance, clamp, dither, easeIn, easeOut, glow, ink, lay, layTurned, lerp, overshoot, shake, share, smooth, type Picture } from './pixels';
import { drawShip, ridingAt, sparkle, type Riding } from './planetShip';
import { drawTiles, TILE } from './tiles';

/**
 * PALLET TOWN is turned into PLANET TOWN, on the title the player is looking
 * at: the same town drifting by, the same letters to the pixel, and then
 * TEAM PLANET stood on top of them.
 */

/** The moments of it. */
const SHIP_IN = [120, 1250] as const;
const HE_DROPS = [1100, 1600] as const;
const SHE_DROPS = [1240, 1760] as const;
/** The ship lets them down by the name, and sinks to where the whole of it is seen. */
const SINKS = [1400, 2100] as const;
/**
 * What they do to the name is seen from close to, twice the size: the joke is
 * how near PALLET is to PLANET, and from across the street, on a phone, with a
 * ship coming down beside it, that was over in half a second. One thing at a
 * time in here - the A and the L change places, the L comes off, the gap is
 * looked at, the N goes in.
 */
const CLOSE = [1820, 4130] as const;
const CLOSER = 2;
/** He jumps on the A, and up it goes; the L slides under it. */
const STAMP = [1960, 2200] as const;
const A_FLIES = [2200, 2600] as const;
/** The spare L is had away up to the ring. */
const L_TAKEN = [2620, 3260] as const;
/** The why of it, while there is a gap where it was. */
const OFF_AT = 2700;
/** The N comes down, and goes in crooked. */
const N_FALLS = [3580, 3810] as const;
const SAID_AT = 4180;
/** The ship comes at whoever is watching. */
const RUSH = [5180, 5490] as const;

export const TITLE_SHOT_MS = 5560;
/** When everything they do to the name is heard: they land, one and two; up goes the A, off goes the L, in goes the N; and she says so. */
export const TITLE_BEATS = { heLands: HE_DROPS[1], sheLands: SHE_DROPS[1], stamp: STAMP[1], off: L_TAKEN[0], in: N_FALLS[1], said: SAID_AT, rush: RUSH[0] } as const;
/** His, and it is off both ways; and the words over the woman's head, and what they have done to the name. */
export const TITLE_WORDS = ['One letter off!', "It's PLANET TOWN now!"] as const;

export const TITLE_SHEETS: readonly FilmSheet[] = [
  { kind: 'person', design: 'planet-grunt' },
  { kind: 'person', design: 'planet-grunt-woman' },
  ...TITLE_TOWN_BAND.sources.map(({ textureKey }) => ({ kind: 'tiles', textureKey }) as const),
];

const DUSK = ink('#0a1428');
const DUST = ink('#ffe9b0');
const DUST_DARK = ink('#c8a070');

/** The L they pinched, small enough to ride the ring for the rest of the film. */
export const pinchedLetter = (): Picture => stampedWords('L', OVERLINE_SIZE, TITLE_LETTERING);
/** Where on the ring it rides, between two of the six. */
export const PINCHED_AT = 1 / 12;

export interface Letter {
  readonly coats: Coats;
  readonly x: number;
}

/** The title as a film has it: the town drifting by under its dusk, and the name over it in its own letters, to be taken to pieces. */
export interface Sign {
  /** The town `ms` in. */
  readonly street: (ms: number) => Picture;
  /** ESCAPE FROM, and where it stands. */
  readonly overline: { readonly picture: Picture; readonly x: number; readonly y: number };
  readonly nameX: number;
  readonly nameY: number;
  readonly width: number;
  readonly height: number;
  /** PALLET TOWN's letters where they belong, and the N where it is not wanted. */
  readonly letters: readonly Letter[];
  readonly n: Letter;
  /** Where the A and the L stand in PLANET TOWN, and how far everything past the N is shoved along to let it in. */
  readonly aNow: number;
  readonly lNow: number;
  readonly shoved: number;
}

export interface LaidLetter {
  readonly letter: Letter;
  readonly x: number;
  readonly y: number;
  readonly turn?: number;
  readonly scale?: number;
}

/** How crooked they hammered the N in. */
export const N_LEANS = 0.15;
/** And how far it stands up out of the line. */
export const N_STANDS_UP = 2;

/** `driftMs` is how long the title had been up: the town goes on from where it had got to, for `lengthMs`. */
export function openSign({ width, height, sheet }: FilmSetting, driftMs: number, lengthMs: number): Sign {
  // --- the town, dusk and all, as the title lays it
  const span = Math.max(0, TITLE_TOWN_BAND.width * TILE - width);
  const start = Math.min(span, Math.max(0, Math.round(TITLE_TOWN_BAND.width * TILE * 0.42 - width / 2)));
  const drifts = Array.from({ length: Math.ceil(lengthMs / 60) + 2 }, (_step, index) => townDrift(driftMs + index * 60, span, start));
  const west = Math.floor(Math.min(...drifts) / TILE);
  const east = Math.ceil((Math.max(...drifts) + width) / TILE);
  const top = Math.floor((height - TITLE_TOWN.rows * TILE) / 2);
  const firstRow = Math.max(0, Math.floor(-top / TILE));
  const town = drawTiles(sheet, TITLE_TOWN_BAND.sources, TITLE_TOWN_BAND.layers, { left: west, top: firstRow, width: east - west, height: TITLE_TOWN.rows - firstRow });
  const dark = duskOver(width, height);
  const street = blank(width, height);
  let laidAt = Number.NaN;

  // --- the name, as its own letters
  const before = setLine('PALLET TOWN', NAME_SIZE);
  const after = setLine('PLANET TOWN', NAME_SIZE);
  const over = setLine('ESCAPE FROM', OVERLINE_SIZE);
  const logoWidth = Math.max(before.width, over.width) + LOGO_PAD * 2;
  const logo = logoAt(width, height, logoWidth);
  const overline = blank(over.width + 4, over.height + 5);
  over.glyphs.forEach((glyph) => stampRound(overline, glyph.ink, 1 + glyph.x, 1 + glyph.y, ink(NAME_EDGE), 1, 1));
  over.glyphs.forEach((glyph) => lay(overline, glyph.ink, 1 + glyph.x, 1 + glyph.y, { colour: ink(OVERLINE_FILL) }));

  return {
    street: (ms) => {
      const drift = townDrift(driftMs + ms, span, start);
      if (drift !== laidAt) {
        laidAt = drift;
        underDusk(street, town, drift - west * TILE, -top - firstRow * TILE, dark);
      }
      return street;
    },
    overline: { picture: overline, x: logo.x + Math.round((logoWidth - over.width) / 2) - 1, y: logo.y + LOGO_PAD - 1 },
    nameX: logo.x + Math.round((logoWidth - before.width) / 2),
    nameY: logo.y + LOGO_PAD + over.height + LOGO_GAP,
    width: before.width,
    height: before.height,
    letters: before.glyphs.map((glyph) => ({ coats: coatsOf(glyph, before.height, TITLE_LETTERING), x: glyph.x })),
    n: theirN(),
    aNow: after.glyphs[2].x,
    lNow: after.glyphs[1].x,
    shoved: after.glyphs[4].x - before.glyphs[4].x,
  };
}

/** The N they brought with them. */
export function theirN(): Letter {
  const { glyphs, height } = setLine('PLANET TOWN', NAME_SIZE);
  return { coats: coatsOf(glyphs[3], height, TITLE_LETTERING), x: glyphs[3].x };
}

/** What the title's sign says while the town is still TEAM PLANET's, as they left it: laid out as the title lays its own, with which of its pixels are the letters' faces for the shine to run along. */
export function planetLogo(): { readonly picture: Picture; readonly faces: Uint8Array; readonly name: { readonly x: number; readonly y: number; readonly width: number; readonly height: number } } {
  const line = setLine('PLANET TOWN', NAME_SIZE);
  const over = setLine('ESCAPE FROM', OVERLINE_SIZE);
  const width = Math.max(line.width, over.width) + LOGO_PAD * 2;
  const name = { x: Math.round((width - line.width) / 2), y: LOGO_PAD + over.height + LOGO_GAP, width: line.width, height: line.height };
  const picture = blank(width, name.y + name.height + NAME_DEPTH_PX + LOGO_PAD);
  const laid = line.glyphs.map((glyph, index) => ({
    letter: { coats: coatsOf(glyph, line.height, TITLE_LETTERING), x: glyph.x },
    x: name.x + glyph.x,
    y: name.y - (index === 3 ? N_STANDS_UP : 0),
    turn: index === 3 ? N_LEANS : 0,
  }));
  layLetters(picture, laid);
  const faces = blank(picture.width, picture.height);
  layLetters(faces, laid.map(({ letter, ...at }) => ({ ...at, letter: { ...letter, coats: [letter.coats[3], letter.coats[3], letter.coats[3], letter.coats[3]] } })));
  const overX = Math.round((width - over.width) / 2);
  over.glyphs.forEach((glyph) => stampRound(picture, glyph.ink, overX + glyph.x, LOGO_PAD + glyph.y, ink(NAME_EDGE), 1, 1));
  over.glyphs.forEach((glyph) => lay(picture, glyph.ink, overX + glyph.x, LOGO_PAD + glyph.y, { colour: ink(OVERLINE_FILL) }));
  return { picture, faces: Uint8Array.from(faces.data, (pixel) => (pixel === 0 ? 0 : 1)), name };
}

/** Letters by their middles, leaning, a coat at a time with whatever stands beside them. */
export function layLetters(screen: Picture, laid: readonly LaidLetter[]): void {
  for (const coat of [0, 1, 2, 3] as const) {
    for (const { letter, x, y, turn = 0, scale = 1 } of laid) {
      const picture = letter.coats[coat];
      if (turn === 0 && scale === 1) {
        lay(screen, picture, x - STAMP_PAD, y - STAMP_PAD);
      } else {
        layTurned(screen, picture, x - STAMP_PAD + picture.width / 2, y - STAMP_PAD + picture.height / 2, scale, turn);
      }
    }
  }
}

export function openTitleShot(setting: FilmSetting, driftMs: number): FilmPainter {
  const { width, height, sheet } = setting;
  const { street, overline, nameX, nameY, letters, n, aNow, lNow, shoved, ...before } = openSign(setting, driftMs, TITLE_SHOT_MS);
  const [, , lost] = letters;
  const wide = (letter: Letter): number => letter.coats[0].width;

  // --- who and what
  const him = sheet({ kind: 'person', design: 'planet-grunt' });
  const her = sheet({ kind: 'person', design: 'planet-grunt-woman' });
  const radius = Math.round(Math.min(64, width * 0.17, height * 0.2));
  const arrives = { x: Math.min(width - Math.round(radius * 1.15), nameX + before.width + 14), y: Math.round(nameY + 14) };
  const moored = { x: width - Math.round(radius * 1.82), y: Math.round(nameY + 34 + (height - nameY - 34) * 0.47) };
  const load = ringLoad(sheet, 0.62, 0);
  const pinched: Riding = { picture: pinchedLetter(), place: PINCHED_AT, scale: 0.8 };
  const takenTo = ridingAt(PINCHED_AT, L_TAKEN[1], radius);
  const headroom = nameY - 2;
  const heStands = { from: letters[1].x + 12, to: aNow + 12 };
  // On the T, so the two of them and the whole of PALLET are in the one picture close to.
  const sheStands = letters[5].x + 11;
  const near = { width: Math.ceil(width / CLOSER), height: Math.ceil(height / CLOSER) };
  const nearX = Math.round(clamp(nameX + (letters[5].x + wide(letters[5])) / 2 - near.width / 2, 0, width - near.width));
  const nearY = Math.round(clamp(nameY + before.height / 2 - near.height * 0.42, 0, height - near.height));

  /** What is lifted off the streets while they are at it: each from its own corner, up to the ring. */
  const lifted = Array.from({ length: 16 }, (_thing, index) => ({
    picture: STREET_THINGS[index % STREET_THINGS.length],
    x: width * (0.04 + chance(index, 71) * 0.92),
    y: lerp(nameY + 60, height - 26, chance(index, 72)),
    from: 2050 + index * 130,
  }));

  // The ship once, for the moment it is blown up past the edges of the screen.
  const rushing = blank(Math.ceil(radius * 4), Math.ceil(radius * 2.6));
  drawShip(rushing, rushing.width / 2, rushing.height / 2, radius, { ms: RUSH[0], riding: [...load, pinched], evening: 0.4 });

  return (screen, ms) => {
    const slam = shake(ms, N_FALLS[1], N_FALLS[1] + 320, 7);
    const thud = shake(ms, HE_DROPS[1], HE_DROPS[1] + 140, 3);
    const stamp = shake(ms, STAMP[1], STAMP[1] + 160, 4);
    // It is felt before it is seen.
    const rumble = ms < SHIP_IN[1] && Math.floor(ms / 45) % 2 === 1 && ms > 220 ? 1 : 0;
    const jolt = { x: slam.x + thud.x + stamp.x, y: slam.y + thud.y + stamp.y + rumble };

    const come = easeOut(share(ms, ...SHIP_IN));
    const rush = easeIn(share(ms, ...RUSH));
    const sunk = smooth(share(ms, ...SINKS));
    const ship = {
      x: Math.round(lerp(lerp(arrives.x + radius * 3.4, arrives.x, come), moored.x, sunk)),
      y: Math.round(lerp(lerp(arrives.y - radius * 2.9, arrives.y, come), moored.y, sunk)) + Math.round(Math.sin(ms / 420) * 1.6 * come),
    };

    if (jolt.x !== 0 || jolt.y !== 0) {
      screen.data.fill(DUSK);
    }
    lay(screen, { ...street(ms), solid: true }, jolt.x, jolt.y);
    // Its shadow goes over the town ahead of it, ring and all.
    shadowOf(screen, lerp(width * 1.25, width * 0.4, come), lerp(-20, moored.y, come) + sunk * radius * 0.55, radius * 1.3);

    drawShip(screen, ship.x, ship.y, radius, { ms, lit: 1 + (Math.sin(ms / 190) + 1) * 0.12, riding: ms >= L_TAKEN[1] ? [...load, pinched] : load, evening: 0.4 });
    lifted.forEach(({ picture, x, y, from }, index) => {
      const k = share(ms, from, from + 1050);
      if (k > 0 && k < 1) {
        const j = easeIn(k);
        const bend = Math.sin(k * Math.PI) * (index % 2 === 0 ? 22 : -14);
        layTurned(screen, picture, lerp(x, ship.x, j) + bend, lerp(y, ship.y + 8, j), lerp(1, 0.5, j), Math.round(k * 9) * 0.5);
      }
    });

    // --- the name
    lay(screen, overline.picture, overline.x + jolt.x, overline.y + jolt.y);
    const at = (x: number): number => nameX + x + jolt.x;
    const row = nameY + jolt.y;
    const flying = share(ms, ...A_FLIES);
    const squash = ms >= HE_DROPS[1] && ms < HE_DROPS[1] + 90 ? 2 : ms >= STAMP[1] - 40 && ms < STAMP[1] ? 2 : 0;
    const aUp = Math.sin(flying * Math.PI) * 25;
    const a = { x: Math.round(lerp(letters[1].x, aNow, smooth(flying))), y: Math.round(squash - aUp), turn: flying > 0 && flying < 1 ? flying * Math.PI * 2 : 0 };
    const l = Math.round(lerp(letters[2].x, lNow, overshoot(share(ms, STAMP[1] + 30, STAMP[1] + 260))));
    const push = ms < N_FALLS[1] ? 0 : Math.round(shoved * overshoot(share(ms, N_FALLS[1], N_FALLS[1] + 220)));
    const falls = share(ms, ...N_FALLS);
    const rocking = ms < N_FALLS[1] ? 0 : Math.cos((ms - N_FALLS[1]) / 38) * 0.13 * (1 - share(ms, N_FALLS[1], N_FALLS[1] + 420));
    const laid = [
      { letter: letters[0], x: at(letters[0].x), y: row },
      { letter: letters[2], x: at(l), y: row },
      ...letters.slice(4).map((letter, index) => ({ letter, x: at(letter.x) + push + (ms >= N_FALLS[1] && ms < N_FALLS[1] + 60 ? (index < 2 ? 2 : 1) : 0), y: row })),
      { letter: letters[1], x: at(a.x), y: row + a.y, turn: a.turn },
    ];
    const going = share(ms, ...L_TAKEN);
    const spare = letters[3];
    if (going === 0) {
      laid.push({ letter: spare, x: at(spare.x), y: row });
    }
    if (falls >= 1) {
      laid.push({ letter: n, x: at(n.x), y: row - N_STANDS_UP, turn: N_LEANS + rocking });
    }
    layLetters(screen, laid);
    if (going > 0 && going < 1) {
      const j = easeIn(going);
      const x = lerp(at(spare.x) + wide(spare) / 2 - STAMP_PAD, ship.x + takenTo.x, j);
      const y = lerp(row + 15, ship.y + takenTo.y, j) - Math.sin(going * Math.PI) * 26;
      glow(screen, x, y, 26, ink('#ffc840'), 0.9);
      layLetters(screen, [{ letter: spare, x: x - wide(spare) / 2 + STAMP_PAD, y: y - lost.coats[0].height / 2 + STAMP_PAD, turn: going * Math.PI * 2, scale: lerp(1, 0.45, j) }]);
    }
    sparkle(screen, ship.x + takenTo.x, ship.y + takenTo.y, ms - L_TAKEN[1]);
    if (falls > 0 && falls < 1) {
      const j = easeIn(falls);
      layLetters(screen, [{ letter: n, x: lerp(ship.x - 40, at(n.x), j), y: lerp(-60, row - N_STANDS_UP, j), turn: lerp(-1.4, N_LEANS, j), scale: lerp(2, 1, j) }]);
    }

    // --- the pair on top of it
    const hop = Math.sin(share(ms, ...STAMP) * Math.PI) * 17;
    const bounce = ms >= N_FALLS[1] ? Math.abs(Math.sin(share(ms, N_FALLS[1], N_FALLS[1] + 200) * Math.PI)) * 6 : 0;
    const drop = ({ from, to, x }: { from: number; to: number; x: number }): { x: number; y: number; turn: number } | null => {
      const k = share(ms, from, to);
      if (k <= 0) {
        return null;
      }
      return { x: lerp(ship.x, at(x), k), y: lerp(ship.y + radius * 0.5, headroom + jolt.y, k * k) - Math.sin(k * Math.PI) * 14, turn: k < 1 ? Math.round(k * 8) * (Math.PI / 4) : 0 };
    };
    const he = drop({ from: HE_DROPS[0], to: HE_DROPS[1], x: heStands.from });
    if (he) {
      const x = ms < A_FLIES[0] ? he.x : at(lerp(heStands.from, heStands.to, smooth(flying)));
      const facing = ms < STAMP[0] ? 'right' : ms < N_FALLS[0] ? 'down' : 'right';
      standPerson(screen, him, x, he.y - hop - aUp + squash, { facing: he.turn === 0 ? facing : 'down', step: hop > 0 || flying > 0 && flying < 1 ? 1 : 0, up: bounce, shadow: false, turn: he.turn });
    }
    const she = drop({ from: SHE_DROPS[0], to: SHE_DROPS[1], x: sheStands });
    if (she) {
      const laughing = ms > SAID_AT ? Math.abs(Math.sin((ms - SAID_AT) / 75)) * 3 * (1 - share(ms, SAID_AT, SAID_AT + 700)) : 0;
      standPerson(screen, her, she.x + push, she.y, { facing: ms > SAID_AT - 120 || she.turn !== 0 ? 'down' : 'left', step: ms > L_TAKEN[0] - 200 && ms < L_TAKEN[0] + 60 ? stepping(ms, 60) : 0, up: bounce + laughing, shadow: false, turn: she.turn });
    }

    dust(screen, at(heStands.from), row + 1, ms - HE_DROPS[1], 5, 81);
    dust(screen, at(sheStands), row + 1, ms - SHE_DROPS[1], 5, 82);
    dust(screen, at(aNow) + 12, row + 32, ms - A_FLIES[1], 7, 83);
    dust(screen, at(n.x) + 10, row + 33, ms - N_FALLS[1], 14, 84);

    if (ms > OFF_AT && ms < N_FALLS[0] + 120) {
      sayInBubble(screen, TITLE_WORDS[0], at(heStands.to), row + before.height + 8, true);
    }
    if (ms >= CLOSE[0] && ms < CLOSE[1]) {
      comeCloser(screen, nearX, nearY);
    }
    if (ms > SAID_AT && ms < RUSH[0] + 60) {
      sayInBubble(screen, TITLE_WORDS[1], at(sheStands) + push, row + before.height + 8, true);
    }
    letterbox(screen, smooth(share(ms, 250, 900)), false);
    if (rush > 0) {
      const scale = lerp(1, 9, rush);
      layTurned(screen, rushing, lerp(ship.x, width / 2, clamp(rush * 1.6)), lerp(ship.y, height / 2, clamp(rush * 1.6)), scale, 0);
      if (ms >= RUSH[1]) {
        screen.data.fill(ink('#07050d'));
      }
    }
  };
}

/** The part of a picture from `left`, `top`, `CLOSER` times the size and filling it: as a camera would, in whole pixels. */
function comeCloser(screen: Picture, left: number, top: number): void {
  const { data, width, height } = screen;
  const from = data.slice();
  for (let y = 0; y < height; y += 1) {
    const row = (top + Math.floor(y / CLOSER)) * width + left;
    for (let x = 0; x < width; x += 1) {
      data[y * width + x] = from[row + Math.floor(x / CLOSER)];
    }
  }
}

/** How much dusk is over each pixel of the title, in 256ths: its bands down the screen and in from both sides. */
function duskOver(width: number, height: number): Uint16Array {
  const sides = new Float32Array(width);
  const bands = vignetteBands();
  for (let x = 0; x < Math.min(width, VIGNETTE_REACH); x += 1) {
    const { alpha } = bands[Math.floor(x / DUSK_BAND_HEIGHT)];
    sides[x] = 1 - (1 - sides[x]) * (1 - alpha);
    sides[width - 1 - x] = 1 - (1 - sides[width - 1 - x]) * (1 - alpha);
  }
  const dark = new Uint16Array(width * height);
  for (let y = 0; y < height; y += 1) {
    const band = Math.floor(y / DUSK_BAND_HEIGHT) * DUSK_BAND_HEIGHT;
    const down = duskAlphaAt((band + Math.min(DUSK_BAND_HEIGHT, height - band) / 2) / height);
    for (let x = 0; x < width; x += 1) {
      dark[y * width + x] = Math.round(256 * (1 - (1 - down) * (1 - sides[x])));
    }
  }
  return dark;
}

/** The piece of `town` from `left`, `top`, seen through the dusk. */
function underDusk(to: Picture, town: Picture, left: number, top: number, dark: Uint16Array): void {
  const cool = DUSK & 0xff00ff;
  const green = DUSK & 0x00ff00;
  for (let y = 0, at = 0; y < to.height; y += 1) {
    const row = y + top;
    const inside = row >= 0 && row < town.height;
    for (let x = 0; x < to.width; x += 1, at += 1) {
      const pixel = inside ? town.data[row * town.width + x + left] : 0;
      if (pixel === 0) {
        to.data[at] = DUSK;
        continue;
      }
      const over = dark[at];
      const through = 256 - over;
      const ends = (((pixel & 0xff00ff) * through + cool * over) / 256) & 0xff00ff;
      const middle = (((pixel & 0x00ff00) * through + green * over) / 256) & 0x00ff00;
      to.data[at] = (0xff000000 | ends | middle) >>> 0;
    }
  }
}

/** The ship's shadow on the ground under it: the ball of it, and its ring round it. */
export function shadowOf(to: Picture, x: number, y: number, radius: number): void {
  const midX = Math.round(x);
  const midY = Math.round(y);
  const ringX = radius * 1.86;
  const hole = 1.42 / 1.86;
  const flat = 0.46;
  for (let row = Math.max(0, Math.floor(midY - radius)); row < Math.min(to.height, midY + radius); row += 1) {
    const down = row + 0.5 - midY;
    const ball = Math.sqrt(Math.max(0, radius * radius * 0.62 - down * down * 1.5));
    const outer = ringX * Math.sqrt(Math.max(0, 1 - (down / (ringX * flat)) ** 2));
    const inner = ringX * hole * Math.sqrt(Math.max(0, 1 - (down / (ringX * hole * flat)) ** 2));
    for (let column = Math.max(0, Math.floor(midX - outer - 1)); column < Math.min(to.width, midX + outer + 1); column += 1) {
      const across = Math.abs(column + 0.5 - midX);
      // How far inside its edge: the last two pixels of it are dithered away.
      const deep = Math.max(ball - across, Math.min(inner === 0 ? outer : across - inner, outer - across));
      if (deep > 2 || deep > dither(column, row) * 2) {
        const at = row * to.width + column;
        // Half of every channel, and a little of the night put back.
        to.data[at] = (0xff000000 | (((to.data[at] >>> 1) & 0x7f7f7f) + 0x100804)) >>> 0;
      }
    }
  }
}

/** Dust knocked up where something landed `ms` ago. */
export function dust(to: Picture, x: number, y: number, ms: number, puffs: number, salt: number): void {
  if (ms < 0 || ms > 460) {
    return;
  }
  const k = ms / 460;
  for (let index = 0; index < puffs; index += 1) {
    const way = (index / (puffs - 1)) * 2 - 1;
    const far = 6 + chance(index, salt) * 16;
    const size = Math.max(1, Math.round((1 - k) * (2 + chance(index, salt + 7) * 3)));
    bar(to, x + way * far * easeOut(k) - size / 2, y - Math.sin(k * Math.PI) * (3 + chance(index, salt + 3) * 9), size, size, index % 3 === 0 ? DUST_DARK : DUST);
  }
}
