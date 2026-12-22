import { CLOUD_BANK_COUNT } from '../base/harbourCloud';
import { bar, blank, chance, clamp, dither, glow, ink, lay, layTurned, lerp, type Picture } from './pixels';

/**
 * TEAM PLANET's ship as a film sees it, from a speck to filling the sky: the
 * same black steel world with a gold P and a gold ring round it that goes down
 * THE RAID ARENA's pit (`base/planetHeist.ts`), drawn a pixel at a time so it is
 * whole at any size. What they took rides on the ring, each thing at its own
 * place, so the ring can be emptied a thing at a time.
 */

const STEEL = ['#07050d', '#100d1c', '#1d1930', '#302a4a', '#4c446c', '#766c98'].map(ink);
/** The evening on the underside of it. */
const EVENING = ['#4a2438', '#94504a', '#e89850', '#ffdc94'].map(ink);
const GOLD = ['#3a2604', '#7c5410', '#c89020', '#f8d030', '#fff4a8'].map(ink);
const RING = ['#241606', '#5c3e0c', '#946814', '#d09c24', '#f8d448', '#fff6bc'].map(ink);
const PANE = [ink('#c08818'), ink('#ffe27a')];

/** The ring leans up to the right, as their hats do, and is seen from a little above. */
const LEAN = -0.2;
const FLAT = 0.24;
const RING_INNER = 1.42;
const RING_OUTER = 1.86;
/** The gap in it, and where the things ride. */
const RING_GAP = [1.6, 1.655] as const;
const RIDES_AT = 1.68;
/** Once round in this long. */
const TURN_MS = 15_000;

/** The P, and past a certain size the little ring struck round it, on a square of 64. */
const LOGO = 64;
const logos = new Map<boolean, Uint8Array>();
function logo(ringed: boolean): Uint8Array {
  const known = logos.get(ringed);
  if (known) {
    return known;
  }
  const mask = new Uint8Array(LOGO * LOGO);
  const orbit = Array.from({ length: 90 }, (_point, index) => {
    const turn = lerp(-0.75, 2.5, index / 89);
    const x = Math.cos(turn) * 28;
    const y = Math.sin(turn) * 7;
    return [33 + x * Math.cos(-0.42) - y * Math.sin(-0.42), 23 + x * Math.sin(-0.42) + y * Math.cos(-0.42)] as const;
  });
  for (let y = 0; y < LOGO; y += 1) {
    for (let x = 0; x < LOGO; x += 1) {
      const bowl = Math.hypot(x + 0.5 - 33, y + 0.5 - 23);
      let on = (x >= 11 && x < 25 && y >= 5 && y < 59) || (x >= 25 && x < 33 && y >= 5 && y < 41) || bowl < 18;
      if (bowl < 7) {
        on = false;
      }
      if (ringed) {
        let near = Number.POSITIVE_INFINITY;
        for (const [ox, oy] of orbit) {
          near = Math.min(near, (x + 0.5 - ox) ** 2 + (y + 0.5 - oy) ** 2);
        }
        on = near < 2.2 ** 2 || (on && near > 4.6 ** 2);
      }
      mask[y * LOGO + x] = on ? 1 : 0;
    }
  }
  logos.set(ringed, mask);
  return mask;
}

/** What is the same about every pixel of a hull this size, whatever the moment. */
interface Hull {
  readonly shade: Float32Array;
  readonly longitude: Float32Array;
  readonly latitude: Float32Array;
  readonly evening: Float32Array;
  readonly letter: Uint8Array;
  /** Which rows of it have been worked out: one is the first time it is on the screen, and most of a ship overhead never is. */
  readonly rows: Uint8Array;
}
const hulls = new Map<number, Hull>();
/** A film that rushes the ship at the camera asks for a new size every frame. */
const HULLS_KEPT = 12;

function hullOf(radius: number, from: number, to: number): Hull {
  const size = radius * 2;
  let hull = hulls.get(radius);
  if (!hull) {
    hull = {
      shade: new Float32Array(size * size).fill(-1),
      longitude: new Float32Array(size * size),
      latitude: new Float32Array(size),
      evening: new Float32Array(size * size),
      letter: new Uint8Array(size * size),
      rows: new Uint8Array(size),
    };
    if (hulls.size >= HULLS_KEPT) {
      hulls.delete(hulls.keys().next().value!);
    }
    hulls.set(radius, hull);
  }
  const mask = logo(radius >= 40);
  // On a small ship the ring is over its leg, and a P with no leg is a D: it
  // stands higher the smaller the ship, a little at a time so it never hops.
  const raised = clamp((40 - radius) / 16) * 0.2;
  for (let row = from; row < to; row += 1) {
    if (hull.rows[row] === 1) {
      continue;
    }
    hull.rows[row] = 1;
    const ny = (row + 0.5) / radius - 1;
    hull.latitude[row] = Math.asin(ny);
    for (let column = 0; column < size; column += 1) {
      const nx = (column + 0.5) / radius - 1;
      const out = nx * nx + ny * ny;
      if (out > 1) {
        continue;
      }
      const at = row * size + column;
      const near = Math.sqrt(1 - out);
      hull.shade[at] = clamp(-nx * 0.32 - ny * 0.62 + near * 0.3 + 0.1) * 3.1;
      hull.longitude[at] = Math.atan2(nx, near);
      hull.evening[at] = (out - 0.8) * 5 * clamp(ny * 0.9 + 0.35 - nx * 0.5);
      const u = Math.floor((nx / 0.56 + 1) * 32 + 2);
      const v = Math.floor(((ny + raised) / 0.56 + 1) * 32);
      hull.letter[at] = near > 0.3 && u >= 0 && v >= 0 && u < LOGO && v < LOGO ? mask[v * LOGO + u] : 0;
    }
  }
  return hull;
}

/** One thing riding on the ring. */
export interface Riding {
  readonly picture: Picture;
  /** How far round from the first of them, 0 to 1. */
  readonly place: number;
  readonly scale?: number;
  /** How far in or out of the middle of the ring it rides. */
  readonly off?: number;
}

export interface ShipLook {
  readonly ms: number;
  /** How brightly the P burns: 0 is dark. */
  readonly lit?: number;
  readonly riding?: readonly Riding[];
  /** The evening on its underside, 0 to 1. */
  readonly evening?: number;
  /** Without its ring, it is only a ball. */
  readonly ringed?: boolean;
  /** Whether a chunk of the ring is still on it (`RING_CHUNKS` of them): all of it, unless something says. */
  readonly holds?: (chunk: number) => boolean;
}

/** The ring is as many chunks as the harbour has places to bring back, and each one home snaps one off. */
export const RING_CHUNKS = CLOUD_BANK_COUNT;
/**
 * Which goes first. The things missions bring home are each on theirs when it
 * goes, the rest come from all round so it looks picked at, and the last one
 * left is PIKACHU's.
 */
const SNAPS = [0, 2, 5, 7, 3, 10, 6, 13, 4, 11, 12, 1, 9, 8] as const;
/** The chunk a place's coming home snaps off, and whether one is still there with this many home. */
export const chunkOf = (bank: number): number => SNAPS[bank];
export const holdsWith = (home: number) => (chunk: number): boolean => SNAPS.indexOf(chunk as (typeof SNAPS)[number]) >= home;
/** The chunk a place on the ring, 0 to 1 round it, is on. */
export const chunkAt = (place: number): number => ((Math.round(place * RING_CHUNKS) % RING_CHUNKS) + RING_CHUNKS) % RING_CHUNKS;

/** Where a thing on the ring is, off the middle of the ship, and whether it is this side of the hull. */
export function ridingAt(place: number, ms: number, radius: number, off = 0): { readonly x: number; readonly y: number; readonly near: boolean } {
  const turn = (place + ms / TURN_MS) * Math.PI * 2;
  const x = Math.cos(turn) * (RIDES_AT + off) * radius;
  return { x, y: Math.sin(turn) * (RIDES_AT + off) * radius * FLAT + x * LEAN, near: Math.sin(turn) >= 0 };
}

/**
 * Half of the ring: the far half behind the hull, or the near one in front of
 * it. Down each column of the screen the band is one run of pixels, so only
 * the band itself is ever looked at.
 */
function drawRing(to: Picture, midX: number, midY: number, radius: number, near: boolean, ms: number, holds?: ShipLook['holds']): void {
  const reach = Math.ceil(RING_OUTER * radius);
  // Its own thickness, so it is a band of metal and not a sheet of paper.
  const thick = Math.max(1, Math.round(radius / 26));
  const gapped = radius > 14;
  const under = RING[near ? 1 : 0];
  const turned = ms / TURN_MS;
  // Snapped rather than cut: a chunk's end is a step in and a step out.
  const held = (nx: number, ny: number, out: number): boolean => holds!(chunkAt(Math.atan2(ny, nx) / (Math.PI * 2) - turned + ((out * 11) & 1 ? 0.004 : -0.004)));
  for (let x = Math.max(0, midX - reach); x < Math.min(to.width, midX + reach); x += 1) {
    const nx = (x + 0.5 - midX) / radius;
    const outer = Math.sqrt(Math.max(0, RING_OUTER ** 2 - nx * nx));
    const inner = Math.sqrt(Math.max(0, RING_INNER ** 2 - nx * nx));
    const middle = midY + nx * LEAN * radius;
    const from = Math.round(middle + (near ? inner : -outer) * FLAT * radius);
    const foot = Math.round(middle + (near ? outer : -inner) * FLAT * radius);
    // Lit from the left, with a glint that runs round it.
    const glint = Math.max(0, 1 - Math.abs(((((nx / RING_OUTER + ms / 2600) % 2) + 2) % 2) - 1) * 7) * (near ? 1.4 : 0.5);
    const lit = (near ? 2.8 : 1.6) - nx * 0.75 + glint;
    let edge = 0;
    for (let y = from; y < foot + thick; y += 1) {
      const ny = (y + 0.5 - middle) / (FLAT * radius);
      const out = Math.sqrt(nx * nx + ny * ny);
      const on = y < foot && !(gapped && out > RING_GAP[0] && out < RING_GAP[1]) && (!holds || held(nx, ny, out));
      edge = on ? thick : edge - 1;
      if (edge < 0 || y < 0 || y >= to.height) {
        continue;
      }
      const at = y * to.width + x;
      if (on) {
        const band = ((out - RING_INNER) * 18) % 3 < 1 ? -0.6 : 0;
        to.data[at] = RING[clamp(lit + band + dither(x, y) * 0.9, 0, 5) | 0];
      } else {
        to.data[at] = under;
      }
    }
  }
}

function drawRiding(to: Picture, midX: number, midY: number, radius: number, near: boolean, { ms, riding = [], holds }: ShipLook): void {
  for (const [index, thing] of riding.entries()) {
    const at = ridingAt(thing.place, ms, radius, thing.off);
    if (at.near !== near || (holds && !holds(chunkAt(thing.place)))) {
      continue;
    }
    const scale = thing.scale ?? 1;
    // Rocking rather than tumbling: it is stood on something.
    const rock = Math.round(Math.sin(ms / 420 + index * 2) * 1.4) * 0.12;
    layTurned(to, thing.picture, midX + at.x, midY + at.y - (thing.picture.height * scale) / 3, scale, rock);
  }
}

/** Draws the ship with its middle on `x`, `y`. */
export function drawShip(to: Picture, x: number, y: number, size: number, look: ShipLook): void {
  const radius = Math.max(2, Math.round(size));
  const midX = Math.round(x);
  const midY = Math.round(y);
  const { ms, lit = 1, evening = 1, ringed = true } = look;
  if (ringed) {
    drawRing(to, midX, midY, radius, false, ms, look.holds);
  }
  drawRiding(to, midX, midY, radius, false, look);
  drawHull(to, midX, midY, radius, ms, lit, evening);
  if (lit > 0.05) {
    glow(to, midX, midY, Math.round(radius * 1.05), GOLD[2], lit * 0.34);
  }
  if (ringed) {
    drawRing(to, midX, midY, radius, true, ms, look.holds);
  }
  drawRiding(to, midX, midY, radius, true, look);
}

/** A chunk of the ring by itself, as it is on a ship this size `ms` in, and where on that ship the middle of the picture is. */
export function ringChunk(chunk: number, radius: number, ms: number, riding: readonly Riding[]): { readonly picture: Picture; readonly x: number; readonly y: number } {
  const reach = Math.ceil(RING_OUTER * radius) + 24;
  const whole = blank(reach * 2, reach * 2);
  const holds = (each: number): boolean => each === chunk;
  for (const near of [false, true]) {
    drawRing(whole, reach, reach, radius, near, ms, holds);
    drawRiding(whole, reach, reach, radius, near, { ms, riding, holds });
  }
  const at = ridingAt(chunk / RING_CHUNKS, ms, radius);
  const size = Math.ceil(radius * 1.1);
  const picture = blank(size, size);
  lay(picture, whole, 0, 0, { cut: { x: Math.round(reach + at.x - size / 2), y: Math.round(reach + at.y - size / 2), width: size, height: size } });
  return { picture, x: at.x, y: at.y };
}

/** What is chance about each plate of the hull: how dark it is, and what is on it. */
const PLATES = 4096;
const plateShade = Float32Array.from({ length: PLATES }, (_plate, index) => (chance(index, 5) - 0.5) * 0.7);
const plateWindows = Float32Array.from({ length: PLATES }, (_plate, index) => chance(index, 9));

/** How far it turns in a millisecond, and the least it is drawn again for: about a pixel at its middle. */
const SPIN = 1 / 20_000;
const steelStep = (radius: number): number => Math.round(1 / SPIN / Math.max(60, radius));

interface Steel {
  readonly step: number;
  readonly evening: number;
  readonly picture: Picture;
  /** The rows of it that have been drawn. */
  readonly from: number;
  readonly to: number;
}
/** The steel as it was last drawn at each size: it is drawn again only once it has turned a pixel, or more of it is on the screen. */
const steels = new Map<number, Steel>();

function steelOf(radius: number, ms: number, evening: number, from: number, to: number): Picture {
  const step = Math.floor(ms / steelStep(radius));
  const known = steels.get(radius);
  if (known?.step === step && known.evening === evening && known.from <= from && known.to >= to) {
    return known.picture;
  }
  const picture = known?.picture ?? blank(radius * 2, radius * 2);
  drawSteel(picture, hullOf(radius, from, to), radius, step * steelStep(radius) * SPIN, evening, from, to);
  if (!known && steels.size >= HULLS_KEPT) {
    steels.delete(steels.keys().next().value!);
  }
  steels.set(radius, { step, evening, picture, from, to });
  return picture;
}

/** The hull without its letter, on a picture just its size. */
function drawSteel(to: Picture, hull: Hull, radius: number, turned: number, evening: number, first: number, last: number): void {
  const size = radius * 2;
  const plates = radius > 18;
  const seam = Math.max(0.09, 7.5 / radius);
  for (let row = first; row < last; row += 1) {
    for (let column = 0, at = row * size; column < size; column += 1, at += 1) {
      let shade = hull.shade[at];
      if (shade < 0) {
        continue;
      }
      const grain = dither(column, row);
      let colour = 0;
      if (plates) {
        const along = (hull.longitude[at] + turned) * 5.4 + 40;
        const down = hull.latitude[row] * 6.4 + 40;
        const inX = along % 1;
        const inY = down % 1;
        const plate = ((along | 0) * 31 + (down | 0)) & (PLATES - 1);
        shade += plateShade[plate];
        if (inX < seam || inY < seam) {
          shade -= 1.2;
        } else if (inX < seam * 2 || inY < seam * 2) {
          shade += 0.7;
        }
        // Rows of lit windows, on some of the plates.
        const windowed = plateWindows[plate];
        if (windowed > 0.45 && inY > 0.42 && inY < 0.6 && inX > 0.2 && inX < 0.82 && ((inX * 9) & 1) === 1) {
          colour = PANE[windowed > 0.75 ? 1 : 0];
        }
      }
      if (colour === 0) {
        colour = STEEL[clamp(shade + grain, 0, 5) | 0];
        const under = hull.evening[at] * evening * 3.4 + grain - 0.5;
        if (hull.evening[at] * evening > 0.1 && under > 0.5) {
          colour = EVENING[Math.min(3, under | 0)];
        }
      }
      to.data[at] = colour;
    }
  }
}

function drawHull(to: Picture, midX: number, midY: number, radius: number, ms: number, lit: number, evening: number): void {
  const left = midX - radius;
  const top = midY - radius;
  const size = radius * 2;
  const first = Math.max(0, -top);
  const last = Math.min(size, to.height - top);
  if (first >= last) {
    return;
  }
  lay(to, steelOf(radius, ms, evening, first, last), left, top);
  // The P, brightest at its shoulder.
  const { letter } = hullOf(radius, first, last);
  for (let row = Math.max(first, radius >> 2); row < last; row += 1) {
    for (let column = Math.max(0, -left, radius >> 2); column < Math.min(size, to.width - left); column += 1) {
      if (letter[row * size + column] === 1) {
        const burn = lit * 2.7 + clamp(1 - Math.hypot(row - radius * 0.7, column - radius * 0.9) / radius) * 1.1 * lit + dither(column, row) * 0.8;
        to.data[(top + row) * to.width + left + column] = GOLD[clamp(burn, 0, 4) | 0];
      }
    }
  }
}

/**
 * The light the ship takes things up in, from `fromX`, `fromY` down to a pool on
 * the ground `width` to either side of `x`, `y`. Rings of it go up the inside,
 * one after another, because it lifts and does not only shine.
 */
export function drawBeam(to: Picture, fromX: number, fromY: number, x: number, y: number, width: number, ms: number, k: number): void {
  if (k <= 0 || width < 2) {
    return;
  }
  const flat = 0.3;
  const top = Math.max(0, Math.round(fromY));
  const bottom = Math.min(to.height, Math.round(y + width * flat));
  const across = (py: number): { readonly mid: number; readonly half: number } => {
    const down = clamp((py - fromY) / Math.max(1, y - fromY));
    return { mid: lerp(fromX, x, down), half: lerp(width * 0.45, width, down) };
  };
  for (let py = top; py < bottom; py += 1) {
    const { mid, half: straight } = across(py);
    const half = py > y ? straight * Math.sqrt(Math.max(0, 1 - ((py - y) / (width * flat)) ** 2)) : straight;
    for (const [reach, bright] of [[1, 0.13], [0.82, 0.12], [0.45, 0.1]] as const) {
      lightRow(to, Math.round(mid - half * reach), Math.round(mid + half * reach), py, BEAM, bright * k);
    }
  }
  const apart = Math.max(16, width * 1.1);
  for (let ring = y - ((ms / 11) % apart); ring > fromY; ring -= apart) {
    const { mid, half } = across(ring);
    // Only the near side of each ring, a pixel thick, so it reads as round.
    for (let dx = -Math.floor(half); dx <= half; dx += 1) {
      const py = Math.round(ring + Math.sqrt(Math.max(0, 1 - (dx / half) ** 2)) * half * flat);
      if (py >= top && py < bottom) {
        lightRow(to, Math.round(mid + dx), Math.round(mid + dx) + 1, py, BEAM, 0.5 * k);
      }
    }
  }
}

const BEAM = ink('#e0a834');

function lightRow(to: Picture, left: number, right: number, y: number, colour: number, amount: number): void {
  const red = (colour & 0xff) * amount;
  const green = ((colour >> 8) & 0xff) * amount;
  const blue = ((colour >> 16) & 0xff) * amount;
  for (let at = y * to.width + Math.max(0, left); at < y * to.width + Math.min(to.width, right); at += 1) {
    const pixel = to.data[at];
    const r = Math.min(255, (pixel & 0xff) + red);
    const g = Math.min(255, ((pixel >> 8) & 0xff) + green);
    const b = Math.min(255, ((pixel >> 16) & 0xff) + blue);
    to.data[at] = (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
  }
}

/** A spark or two off the ship, for a thing just taken on to its ring. */
export function sparkle(to: Picture, x: number, y: number, ms: number, colour = ink('#fff4a8')): void {
  if (ms < 0 || ms > 420) {
    return;
  }
  const out = 3 + (ms / 420) * 12;
  for (let index = 0; index < 8; index += 1) {
    const turn = (index / 8) * Math.PI * 2;
    const size = ms < 210 ? 2 : 1;
    bar(to, x + Math.cos(turn) * out, y + Math.sin(turn) * out * 0.7, size, size, colour);
  }
}
