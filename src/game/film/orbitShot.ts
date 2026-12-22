import { CAT_ALONE, fromBehind, onHisFeet, onlyTheCat, rimLit, roomRound, wallLights, windowOn } from './bossRoom';
import { drawStars } from './duskSky';
import { standPerson } from './figures';
import { shotInSteps, type FilmPainter, type FilmSetting, type Shot } from './film';
import { letterbox, sayInBubble } from './letters';
import { bar, blank, chance, clamp, dither, easeOut, flash, glow, ink, lay, layTurned, lerp, share, smooth, type Picture } from './pixels';
import { drawShip } from './planetShip';
import { layLetters, theirN } from './titleShot';

/**
 * Where TEAM PLANET got to. They have shouted LEAVING ORBIT! at the end of
 * everything they ever did, and now they are in one: round and round the whole
 * world for good, which gives it the gold ring he always wanted - and THE BOSS,
 * his chair and his cat have nothing holding them down any more.
 */

/** The world and its new ring, and then the window. */
const INSIDE = 1650;
const ROUND = [100, 1450] as const;
const THEY_PASS = [INSIDE + 80, INSIDE + 2700] as const;
const THEY_SAY = [INSIDE + 560, INSIDE + 2150] as const;
/** The cat comes to see who is watching. */
const CAT_COMES = [INSIDE + 1750, INSIDE + 2650] as const;
const SHUTS = [INSIDE + 2620, INSIDE + 3020] as const;
const BLINKS = [INSIDE + 3150, INSIDE + 3260] as const;
const GONE = INSIDE + 3520;

export const ORBIT_SHOT_MS = INSIDE + 3700;
export const ORBIT_WORDS = ["We can't leave orbit!"] as const;
export const ORBIT_SOUNDS = [
  { atMs: ROUND[0], effect: 'roundTheWorld' },
  { atMs: INSIDE + 60, effect: 'adrift' },
  { atMs: THEY_SAY[0], effect: 'textAdvance' },
  { atMs: INSIDE + 1620, effect: 'adrift' },
  { atMs: SHUTS[0], effect: 'irisShuts' },
  { atMs: BLINKS[0], effect: 'catBlinks' },
  { atMs: GONE - 240, effect: 'catMews' },
] as const;

const DARK = ink('#05040b');
const SPACE = ['#07050f', '#0c0a1c', '#14102c'].map(ink);
const WHITE = ink('#fffaf0');
const RING = ['#5c3e0c', '#d09c24', '#f8d448', '#fff6bc'].map(ink);
const EYE = ['#c89020', '#ffe26a', '#fff4a8'].map(ink);

// --- the world -----------------------------------------------------------------------

const SKIN = { width: 256, height: 128 } as const;
let skin: Picture | null = null;

/** The whole of it laid flat: seas, land and weather, and it meets itself. A few rows of it at a time, and kept. */
function* worldSkin(): Generator<void, Picture> {
  if (skin) {
    return skin;
  }
  const lumps = (across: number, salt: number) => (x: number, y: number): number => {
    const [u, v] = [(x / SKIN.width) * across, (y / SKIN.height) * (across / 2)];
    const at = (column: number, row: number): number => chance((column % across) + Math.floor(row) * across, salt);
    const [left, top] = [Math.floor(u), Math.floor(v)];
    const [right, down] = [smooth(u - left), smooth(v - top)];
    return lerp(lerp(at(left, top), at(left + 1, top), right), lerp(at(left, top + 1), at(left + 1, top + 1), right), down);
  };
  const [broad, fine, weather, wisps] = [lumps(8, 191), lumps(24, 192), lumps(10, 193), lumps(32, 194)];
  const sea = ['#1c3c90', '#2850b0', '#3c78d0'].map(ink);
  const land = ['#2c7848', '#48a058', '#8cc068'].map(ink);
  const cloud = ['#c8d8f0', '#f8fcff'].map(ink);
  const flat = blank(SKIN.width, SKIN.height);
  for (let y = 0; y < SKIN.height; y += 1) {
    if (y % 10 === 0) {
      yield;
    }
    const pole = Math.abs(y / SKIN.height - 0.5) * 2;
    for (let x = 0; x < SKIN.width; x += 1) {
      const high = broad(x, y) * 0.72 + fine(x, y) * 0.28;
      const over = weather(x, y * 2 % SKIN.height) * 0.6 + wisps(x, y) * 0.4;
      const grain = (dither(x, y) - 0.5) * 0.06;
      flat.data[y * SKIN.width + x] =
        over + grain > 0.63 || pole > 0.9 ? cloud[over > 0.68 ? 1 : 0] : high + grain > 0.53 ? land[high > 0.68 ? 2 : high > 0.59 ? 1 : 0] : sea[high > 0.49 ? 2 : high > 0.36 ? 1 : 0];
    }
  }
  skin = flat;
  return flat;
}

/** A round of a picture: nothing outside of it is seen. */
interface Round {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

/** The world `radius` across, lit from the top left and turning: only what of it is on the screen is ever drawn. */
function* openWorld(radius: number): Generator<void, (to: Picture, x: number, y: number, ms: number, seen?: Round) => void> {
  const flat = yield* worldSkin();
  const size = radius * 2;
  const place = new Int32Array(size * size).fill(-1);
  const shade = new Float32Array(size * size);
  for (let row = 0; row < size; row += 1) {
    if (row % 24 === 0) {
      yield;
    }
    const ny = (row + 0.5) / radius - 1;
    for (let column = 0; column < size; column += 1) {
      const nx = (column + 0.5) / radius - 1;
      const out = nx * nx + ny * ny;
      if (out < 1) {
        const near = Math.sqrt(1 - out);
        const along = Math.round((Math.atan2(nx, near) / (Math.PI * 2)) * SKIN.width) + SKIN.width;
        const down = Math.min(SKIN.height - 1, Math.floor((Math.asin(ny) / Math.PI + 0.5) * SKIN.height));
        place[row * size + column] = down * 1024 + along;
        shade[row * size + column] = clamp(-nx * 0.5 - ny * 0.5 + near * 0.75 + 0.22);
      }
    }
  }
  const air = ink('#9cd0ff');
  return (to, x, y, ms, seen = { x: to.width / 2, y: to.height / 2, radius: Math.hypot(to.width, to.height) }) => {
    const [left, top] = [Math.round(x - radius), Math.round(y - radius)];
    const turned = Math.floor(ms / 60);
    for (let row = Math.max(0, -top, Math.floor(seen.y - seen.radius) - top); row < Math.min(size, to.height - top, Math.ceil(seen.y + seen.radius) - top); row += 1) {
      const reach = Math.ceil(Math.sqrt(Math.max(0, seen.radius ** 2 - (top + row - seen.y) ** 2))) + 1;
      for (let column = Math.max(0, -left, Math.floor(seen.x - reach) - left); column < Math.min(size, to.width - left, Math.ceil(seen.x + reach) - left); column += 1) {
        const at = row * size + column;
        if (place[at] < 0) {
          continue;
        }
        const down = place[at] >> 10;
        const pixel = flat.data[down * SKIN.width + (((place[at] & 1023) + turned) & (SKIN.width - 1))];
        const light = shade[at] * 3 + dither(column, row) * 0.9;
        const rim = place[at - 1] === undefined || place[at - 2] < 0 || place[at - size * 2] === undefined || place[at - size * 2] < 0;
        to.data[(top + row) * to.width + left + column] =
          rim && light > 1.6 ? air : light > 2 ? pixel : light > 1.2 ? darker(pixel, 0xb0) : light > 0.7 ? darker(pixel, 0x68) : darker(pixel, 0x34);
      }
    }
  };
}

const darker = (pixel: number, by: number): number =>
  (0xff000000 | ((((pixel & 0xff00ff) * by) >>> 8) & 0xff00ff) | ((((pixel & 0x00ff00) * by) >>> 8) & 0x00ff00)) >>> 0;

function spaceBehind(width: number, height: number): Picture {
  const sky = blank(width, height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const deep = clamp(Math.hypot(x / width - 0.7, y / height - 0.3) * 2.2);
      sky.data[y * width + x] = SPACE[Math.floor(clamp((1 - deep) * 2 + dither(x, y) * 0.9, 0, 2))];
    }
  }
  return { ...sky, solid: true };
}

/** The ring they make of themselves leans as their own did (`planetShip.ts`). */
const LEAN = -0.2;
const FLAT = 0.24;
const REACH = 1.62;

export const openOrbitShot = (setting: FilmSetting): Shot => shotInSteps(orbitInSteps(setting));

function* orbitInSteps(setting: FilmSetting): Generator<void, FilmPainter> {
  const { width, height } = setting;
  const upright = height > width;
  const sky = spaceBehind(width, height);
  const n = theirN();
  const wide = n.coats[0].width;
  const tall = n.coats[0].height;

  // --- from outside
  const radius = Math.round(Math.min(height * 0.27, width * (upright ? 0.26 : 0.2)));
  const world = yield* openWorld(radius);
  const middle = { x: Math.round(width / 2), y: Math.round(height / 2) };
  const onRing = (turn: number): { readonly x: number; readonly y: number; readonly near: boolean } => {
    const x = Math.cos(turn) * REACH * radius;
    return { x: middle.x + x, y: middle.y + Math.sin(turn) * REACH * radius * FLAT + x * LEAN, near: Math.sin(turn) >= 0 };
  };
  const outside: FilmPainter = (screen, ms) => {
    lay(screen, sky, 0, 0);
    drawStars(screen, ms * 0.3, height);
    const from = Math.PI * 1.15;
    const gone = lerp(0, Math.PI * 2.22, share(ms, ...ROUND) * 0.86 + smooth(share(ms, ...ROUND)) * 0.14);
    const shipAt = onRing(from + gone);
    const nAt = onRing(from + gone - 0.42);
    const drawOn = (near: boolean): void => {
      // What they leave behind them, all the way round.
      for (let step = 0; step < Math.min(gone, Math.PI * 2); step += 0.012) {
        const turn = from + gone - step;
        const point = onRing(turn);
        if (point.near === near) {
          const glints = Math.max(0, 1 - Math.abs(((step + ms / 300) % 2) - 1) * 6);
          bar(screen, Math.round(point.x), Math.round(point.y), 2, near ? 2 : 1, RING[near ? (glints > 0.4 ? 3 : 2) : 1]);
          bar(screen, Math.round(point.x), Math.round(point.y) + (near ? 2 : 1), 2, 1, RING[near ? 1 : 0]);
        }
      }
      if (nAt.near === near && gone > 0.42) {
        layLetters(screen, [{ letter: n, x: nAt.x - wide / 2 + 4, y: nAt.y - tall / 2 + 4, turn: ms / 130, scale: near ? 0.42 : 0.32 }]);
      }
      if (shipAt.near === near) {
        drawShip(screen, shipAt.x, shipAt.y, near ? 11 : 8, { ms: ms * 3, lit: 0.8, ringed: false, evening: 0.2 });
      }
    };
    drawOn(false);
    world(screen, middle.x, middle.y, ms);
    drawOn(true);
  };

  // --- and from in there
  const window = windowOn(width, height);
  yield;
  const room = roomRound(width, height, window, false);
  const under = yield* openWorld(Math.round(window.radius * 1.5));
  yield;
  const him = upsideDown(onHisFeet(false));
  const chair = rimLit(fromBehind(true));
  const cat = rimLit(onlyTheCat());
  const he = setting.sheet({ kind: 'person', design: 'planet-grunt' });
  const she = setting.sheet({ kind: 'person', design: 'planet-grunt-woman' });
  /** How near the cat comes. */
  const close = upright ? 2.2 : 1.9;
  const inside: FilmPainter = (screen, at) => {
    const ms = at - INSIDE;
    if (at >= SHUTS[1]) {
      bar(screen, 0, 0, width, height, DARK);
      catLooks(screen, at, middle.x, middle.y - 6, close, 0);
      return;
    }
    lay(screen, sky, 0, 0);
    drawStars(screen, ms * 0.3, height);
    under(screen, window.x, window.y + window.radius * 1.16, ms * 2.4, window);

    // The pair of them go by, sat on the only thing they got away with.
    const passing = share(at, ...THEY_PASS);
    const ride = { x: lerp(window.x - window.radius - 26, window.x + window.radius + 30, passing), y: window.y - window.radius * 0.26 + Math.sin(ms / 340) * 4 };
    const leans = Math.sin(ms / 420) * 0.16 - 0.06;
    layLetters(screen, [{ letter: n, x: ride.x - wide / 2 + 4, y: ride.y, turn: leans }]);
    const kick = Math.floor(ms / 150) % 4;
    standPerson(screen, he, ride.x - 6, ride.y + 4 - leans * 6, { facing: 'right', step: kick, shadow: false });
    standPerson(screen, she, ride.x + 7, ride.y + 4 + leans * 6, { facing: 'down', step: kick, shadow: false, up: Math.abs(Math.sin(ms / 160)) * 2 });

    lay(screen, room, 0, 0);
    wallLights(screen, window, ms);
    // Nothing in here is on the floor any more, him least of all.
    const size = Math.min(1, (window.radius * 1.36) / him.height);
    layTurned(screen, chair, window.x + window.radius * 0.66, window.y - window.radius * 0.34 + Math.sin(ms / 700) * 4, size * 0.78, 0.5 + ms / 4200);
    // As if nothing had happened, which is how he would like it taken.
    layTurned(screen, him, window.x - window.radius * 0.42, window.y + window.radius * 0.08 + Math.sin(ms / 610 + 1) * 4, size, -0.16 + Math.sin(ms / 900) * 0.08);

    const comes = smooth(share(at, ...CAT_COMES));
    const scale = lerp(1, close, comes);
    const from = { x: window.x + window.radius * 0.62, y: window.y + window.radius * 0.72 + Math.sin(ms / 520) * 4 };
    const head = { x: lerp(from.x, middle.x, comes), y: lerp(from.y - 25, middle.y - 6, comes) };
    const turn = lerp(0.62 + Math.sin(ms / 800) * 0.2, 0, comes);
    const back = CAT_ALONE.eyes - (CAT_ALONE.feet - cat.height / 2);
    // Turned about its middle, so its eyes stay where they are asked for.
    const body = { x: head.x - Math.sin(turn) * back * scale * -1 * -1, y: head.y + Math.cos(turn) * back * scale };
    layTurned(screen, cat, body.x, body.y, scale, turn);
    if (at >= THEY_SAY[0] && at < THEY_SAY[1]) {
      sayInBubble(screen, ORBIT_WORDS[0], clamp(ride.x + 7, 20, width - 20), ride.y - 26);
    }

    // Shut up to two eyes in the dark; and then not even those.
    const shut = share(at, ...SHUTS);
    if (shut > 0) {
      closeIn(screen, head.x, head.y, lerp(Math.hypot(width, height) * 0.62, 0, easeOut(shut)));
    }
    catLooks(screen, at, head.x, head.y, scale, turn);
  };

  return (screen, ms) => {
    (ms < INSIDE ? outside : inside)(screen, ms);
    letterbox(screen, 1);
    flash(screen, WHITE, 1 - share(ms, 0, 240));
    flash(screen, DARK, ms < INSIDE ? share(ms, INSIDE - 130, INSIDE) : 1 - share(ms, INSIDE, INSIDE + 180));
  };
}

/** Him the wrong way up, with the light on whichever edge of him is the top now, and on his own. */
function upsideDown(him: Picture): Picture {
  const over = { ...him, data: him.data.slice().reverse() };
  const [lit, own] = [rimLit(over), rimLit(him).data.reverse()];
  own.forEach((pixel, at) => {
    if (pixel !== over.data[at]) {
      lit.data[at] = pixel;
    }
  });
  return lit;
}

/** Everything but a round of the picture goes dark. */
function closeIn(to: Picture, x: number, y: number, radius: number): void {
  for (let row = 0; row < to.height; row += 1) {
    const reach = Math.floor(Math.sqrt(Math.max(0, radius * radius - (row - y) ** 2)));
    bar(to, 0, row, Math.max(0, x - reach), 1, DARK);
    bar(to, x + reach, row, Math.max(0, to.width - x - reach), 1, DARK);
  }
}

/** It has its eyes open but for the once, and then it has had enough of us. */
function catLooks(to: Picture, at: number, x: number, y: number, scale: number, turn: number): void {
  const blinking = at >= BLINKS[0] && at < BLINKS[1] ? 0 : 1 - share(at, GONE - 70, GONE);
  eyes(to, x, y, scale, turn, blinking * share(at, INSIDE + 120, INSIDE + 300));
}

/** The cat's eyes, as near as it is. */
function eyes(to: Picture, x: number, y: number, scale: number, turn: number, open: number): void {
  if (open <= 0.05) {
    return;
  }
  const wide = Math.round(5 * scale);
  const deep = Math.max(1, Math.round(4 * scale * open));
  for (const side of [-1, 1]) {
    const [midX, midY] = [x + Math.cos(turn) * side * 4.5 * scale, y + Math.sin(turn) * side * 4.5 * scale];
    glow(to, midX, midY, 9 * scale, EYE[0], 0.7 * open);
    const [left, top] = [Math.round(midX - wide / 2), Math.round(midY - deep / 2)];
    bar(to, left, top + (deep > 3 ? 1 : 0), wide, Math.max(1, deep - (deep > 3 ? 2 : 0)), EYE[1]);
    bar(to, left + 1, top, wide - 2, deep, EYE[1]);
    bar(to, left + 1, top, wide - 2, 1, EYE[2]);
    bar(to, Math.round(midX - scale / 2), top, Math.max(1, Math.round(scale)), deep, DARK);
  }
}
