import type { WindowLight } from '../base/homeClock';
import { DITHER, HOURS, RIPPLES_ACROSS, RIPPLES_AWAY, ink, inkOf, into, layRipples, paintSkyInto, unit } from '../homeward/homewardInks';
import type { Inked } from './inks';
import type { StandingLand, StandingThing } from './landStanding';

/**
 * A stretch of a raid's map seen from over it (`landStanding.ts`), painted a frame
 * at a time into one canvas's pixels: the sky, the ground laid out to the horizon,
 * and whatever stands on it, furthest first, going into the haze. Phaser-free.
 */

/** A point of the map, in its pixels, or of the screen, in the game's. */
export interface Spot {
  readonly x: number;
  readonly y: number;
}

export interface Screen {
  readonly width: number;
  readonly height: number;
}

/** Where the view is: a point of the map, how high over it, which way it looks (0 is up the map, turning right), and the row of the screen the ground runs away to. */
export interface LandCamera extends Spot {
  readonly high: number;
  readonly yaw: number;
  readonly horizon: number;
  /** How long its lens is, in pixels of the screen, and how far off is whoever it is on. */
  readonly focal: number;
  readonly back: number;
}

/** A view of somewhere: how many times its own size it is, the row of the screen it is on, and how flat the ground lies there - 1 is the map as the raid draws it. */
export interface LandView extends Spot {
  readonly yaw: number;
  readonly size: number;
  readonly row: number;
  readonly tilt: number;
  readonly back: number;
}

/** How wide a view down on the ground is, as the distance to the screen in screen-widths: the jump's (`base/overTheShoulder.ts`). */
const FOCAL_SHARE = 0.62;
/** How far off the map's own view is: far enough that nothing on it moves by a pixel as it takes over. */
const FAR = 9_000;

/** How much of the way from one time to another this one is, going gently at both ends. */
export const eased = (ms: number, from = 0, to = 1): number => {
  const t = unit((ms - from) / (to - from));
  return t * t * (3 - 2 * t);
};

/** In from the map and out to it again: how much of the way down the view is, 0 to 1. */
export const downAndBack = (ms: number, length: number, down: number, back: number): number => Math.min(eased(ms, 0, down), 1 - eased(ms, length - back, length));

/** Down behind somebody, looking where they look. */
export const behind = (who: Spot, yaw: number, { width, height }: Screen, more: Partial<LandView> = {}): LandView => ({
  x: who.x, y: who.y, yaw, size: 3, row: height * 0.94, tilt: 0.5, back: (width * FOCAL_SHARE) / 3, ...more,
});

/** When somebody looks up: from when, how far the ground goes down the screen as they do, and how near the view is to them. */
export interface LookingUp {
  readonly from: number;
  readonly length: number;
  readonly up: number;
  /** Which way they look, for something that is not straight up the map. */
  readonly yaw?: number;
}

/** Down behind the player and up at the sky, and back: the camera, how much of the way down it is and how much of the way up they look. */
export function lookingUp(ms: number, { from, length, up, yaw = 0 }: LookingUp, middle: Spot, you: Spot, screen: Screen): { readonly camera: LandCamera; readonly down: number; readonly up: number } {
  const down = Math.min(eased(ms, from, from + 600), 1 - eased(ms, length - 420, length));
  const lift = eased(ms, from + 250, from + 850) * (1 - eased(ms, length - 560, length - 160));
  const to = behind(you, yaw, screen, { size: 2, back: (screen.width * FOCAL_SHARE) / 2, tilt: 0.4, row: screen.height * 0.8 });
  const camera = cameraFor(viewBetween(mapView(middle, screen), to, down));
  return { camera: { ...camera, horizon: camera.horizon + lift * screen.height * up }, down, up: lift };
}

/** Which way one point of the map is from another, as a view looks (0 is up the map, turning right), and the nearest way to turn to face it. */
export const wayTo = (from: Spot, to: Spot): number => Math.atan2(to.x - from.x, from.y - to.y);

/** The map as the raid draws it, with this point of it in the middle of the screen. */
export const mapView = (middle: Spot, { height }: Screen): LandView => ({ x: middle.x, y: middle.y, yaw: 0, size: 1, row: height / 2, tilt: 1, back: FAR });

/**
 * The camera a view is seen through. With the ground lying flat (`tilt` 1), at its
 * own size and from far enough away, what is seen is the raid's own map to the
 * pixel, since that is how FireRed draws one: so a view that ends there is the map
 * itself, lying down under whoever lands on it, with no cut in it.
 */
export function cameraFor({ x, y, yaw, size, row, tilt, back }: LandView): LandCamera {
  const high = tilt * back;
  return { x: x - Math.sin(yaw) * back, y: y + Math.cos(yaw) * back, high, yaw, focal: size * back, horizon: row - high * size, back };
}

/** One view going into another. */
export function viewBetween(from: LandView, to: LandView, share: number): LandView {
  const even = (a: number, b: number): number => a + (b - a) * share;
  const byTimes = (a: number, b: number): number => a * (b / a) ** share;
  return {
    x: even(from.x, to.x),
    y: even(from.y, to.y),
    yaw: even(from.yaw, to.yaw),
    row: even(from.row, to.row),
    size: byTimes(from.size, to.size),
    tilt: byTimes(from.tilt, to.tilt),
    back: byTimes(from.back, to.back),
  };
}

/** Somebody or something standing on the land for a while, over and above what always does: their feet, and their picture. */
export interface LandFigure extends Spot {
  readonly picture: Inked;
  /** Seen whole however far off: never in the haze, with a shadow under them, and nothing that stands on the land drawn between them and the view. */
  readonly kept?: boolean;
  /** In somebody's hand, so it has no shadow of its own. */
  readonly held?: boolean;
  /** How far up off the ground they are, over their own shadow, in pixels of the map. */
  readonly lift?: number;
  /** Draws itself in its turn, from the furthest to the nearest, given where its feet are on the screen, and says how dark whatever is nearer than it is, in sixteenths. */
  readonly draws?: (at: { readonly x: number; readonly y: number; readonly scale: number }) => number;
}

/** The shadow of something big going over: where its middle is on the ground, how far it reaches across and along, and which way it is going. */
export interface GroundShadow extends Spot {
  readonly wide: number;
  readonly deep: number;
  readonly yaw: number;
  /** What it is, from under it: whether this much across and along it, -1 to 1, is dark. */
  readonly shape: (across: number, along: number) => boolean;
}

/**
 * Something laid on the ground, under whatever stands on it, and coming over it a
 * pixel at a time: its picture, where on the map its top left is, how far into it
 * each of its pixels is there, and how far into it this is.
 */
export interface GroundLaid {
  readonly picture: Inked;
  readonly left: number;
  readonly top: number;
  readonly when: Uint16Array;
  readonly upTo: number;
  /** What the very edge of it is as it comes, and how deep that edge is. */
  readonly edge: number;
  readonly edgeDeep: number;
}

/** How a view is painted, over and above its land and who is on it. */
export interface LandLook {
  /** The view is down behind somebody, so whatever is tall enough to hide them is left out. */
  readonly down?: boolean;
  readonly over?: GroundShadow | null;
  readonly laid?: GroundLaid | readonly GroundLaid[] | null;
  /** How far into its drift the sea is, for a land with open water on it. */
  readonly sea?: number;
}

/** Nothing nearer than this share of the way to what the view is on is drawn, and nothing this much further than it is. */
const NEAREST = 0.45;
const FURTHEST = 560;
const HAZE_FROM = 130;
/** How much of the land, in from each edge, is mist. */
const MIST_SHARE = 0.2;
const TILE = 16;
/** Half how much of the ground somebody kept in sight takes up, in pixels of the map. */
const KEPT_WIDE = 9;
/** Half of a great bird, which a stone in front of it may cover. */
const LOW = 60;
const SHADOW = ink(24, 40, 48);
/** What it goes as something shining comes down out of the sky. */
export const NIGHTFALL = ink(12, 12, 40);
const hazeAt = (away: number): number => Math.min(14, Math.floor(unit((away - HAZE_FROM) / 480) * 15));

/** The first of `count` steps from here that is on something this long, and the one after the last. */
function within(from: number, step: number, long: number, count: number): readonly [number, number] {
  if (Math.abs(step) < 1e-9) {
    return from >= 0 && from < long ? [0, count] : [0, 0];
  }
  const [a, b] = [-from / step, (long - from) / step];
  return [Math.max(0, Math.floor(Math.min(a, b))), Math.min(count, Math.ceil(Math.max(a, b)) + 1)];
}

export class LandPainter {
  private readonly width: number;
  private readonly height: number;
  private readonly land: StandingLand;
  /** The land's size in pixels, and how far in from its edges the mist comes. */
  private readonly wide: number;
  private readonly deep: number;
  private readonly clear: number;
  private readonly low: number;
  private readonly skyRows: number;
  private readonly skyInks: Uint32Array;
  private readonly unders = new Map<Inked, number>();
  private inks: Uint32Array = new Uint32Array(0);
  private readonly sky: WindowLight;
  private ripples?: Uint8Array;
  private wet?: Uint8Array;

  public constructor({ width, height }: Screen, land: StandingLand, sky: WindowLight) {
    this.width = width;
    this.height = height;
    this.land = land;
    this.sky = sky;
    this.wide = land.floor.across * TILE;
    this.deep = land.floor.down * TILE;
    this.clear = Math.min(this.wide, this.deep) * MIST_SHARE;
    this.low = inkOf(HOURS[sky].low);
    this.skyRows = height;
    this.skyInks = paintSkyInto(width, this.skyRows, sky);
  }

  public paint(inks: Uint32Array, camera: LandCamera, figures: readonly LandFigure[] = [], look: LandLook = {}): void {
    this.inks = inks;
    this.paintSky(camera.horizon);
    this.paintFloor(camera);
    if (look.sea !== undefined) {
      this.paintSea(camera, look.sea);
    }
    if (look.laid) {
      for (const laid of [look.laid].flat()) {
        this.paintLaid(camera, laid);
      }
    }
    if (look.over) {
      this.paintShade(camera, look.over);
    }
    this.paintThings(camera, figures, look.down === true);
  }

  /** Where a point of the map is on the screen, and how big, or null behind the view. */
  public seen(camera: LandCamera, at: Spot): { readonly x: number; readonly y: number; readonly scale: number; readonly away: number } | null {
    const dx = at.x - camera.x;
    const dy = at.y - camera.y;
    const away = dx * Math.sin(camera.yaw) - dy * Math.cos(camera.yaw);
    if (away < 1) {
      return null;
    }
    const scale = camera.focal / away;
    const side = dx * Math.cos(camera.yaw) + dy * Math.sin(camera.yaw);
    return { x: this.width / 2 + side * scale, y: camera.horizon + camera.high * scale, scale, away };
  }

  /** A picture over it all, its foot in the middle of here on the screen, `white` for the shape of it in one ink, and `squash` for how tall it is of its own height. */
  public put(picture: Inked, x: number, foot: number, scale: number, white?: number, squash = 1): void {
    this.stand(white === undefined ? picture : { ...picture, inks: picture.inks.map((each) => (each === 0 ? 0 : white)) }, x, foot, scale, { squash });
  }

  /** One colour over everything painted so far, in sixteenths. */
  public wash(colour: number, amount: number): void {
    if (amount > 0) {
      const { inks } = this;
      for (let at = 0; at < inks.length; at += 1) {
        inks[at] = into(inks[at], colour, amount);
      }
    }
  }

  /**
   * The colour out of everything painted so far, in sixteenths, but for the ground
   * round here: as the last seconds of a raid have it on its own map (`ui/ColourDrain.ts`).
   */
  public drain(gone: number, { x, y, radius }: Spot & { readonly radius: number }): void {
    const { width, height, inks } = this;
    for (let row = 0, at = 0; row < height; row += 1) {
      const down = (row + 0.5 - y) ** 2;
      for (let column = 0; column < width; column += 1, at += 1) {
        const away = (column + 0.5 - x) ** 2 + down;
        const amount = away >= radius * radius ? gone : Math.round((gone * Math.max(0, Math.round(((Math.sqrt(away) / radius) * 2 - 1) * 4))) / 4);
        if (amount > 0) {
          const colour = inks[at];
          const grey = ((colour & 255) * 77 + ((colour >>> 8) & 255) * 150 + ((colour >>> 16) & 255) * 29) >>> 8;
          inks[at] = into(colour, 0xff000000 | (grey << 16) | (grey << 8) | grey, amount);
        }
      }
    }
  }

  public dot(x: number, y: number, size: number, colour: number): void {
    const left = Math.max(0, Math.round(x));
    const right = Math.min(this.width, Math.round(x) + size);
    for (let row = Math.max(0, Math.round(y)); right > left && row < Math.min(this.height, Math.round(y) + size); row += 1) {
      this.inks.fill(colour, row * this.width + left, row * this.width + right);
    }
  }

  /** A light round a point of the screen, in rings, `strength` 0 to 1. */
  public glow(x: number, y: number, reach: number, colour: number, strength: number): void {
    const { width, height, inks } = this;
    for (let row = Math.max(0, Math.floor(y - reach)); row < Math.min(height, y + reach); row += 1) {
      for (let column = Math.max(0, Math.floor(x - reach)); column < Math.min(width, x + reach); column += 1) {
        const near = (1 - Math.hypot(column - x, row - y) / reach) * strength + (DITHER[(row & 3) * 4 + (column & 3)] - 0.5) * 0.16;
        if (near > 0.06) {
          const at = row * width + column;
          inks[at] = into(inks[at], colour, near > 0.5 ? 9 : near > 0.28 ? 6 : 3);
        }
      }
    }
  }

  /** How many empty rows a picture has under its feet. */
  public under(picture: Inked): number {
    let rows = this.unders.get(picture);
    if (rows === undefined) {
      let last = picture.inks.length - 1;
      while (last > 0 && picture.inks[last] === 0) {
        last -= 1;
      }
      rows = picture.height - 1 - Math.floor(last / picture.width);
      this.unders.set(picture, rows);
    }
    return rows;
  }

  private paintSky(horizon: number): void {
    const rows = Math.min(this.height, Math.max(0, Math.ceil(horizon) + 1));
    const from = Math.max(0, this.skyRows - 1 - Math.ceil(horizon));
    this.inks.set(this.skyInks.subarray(from * this.width, (from + rows) * this.width), 0);
  }

  private paintFloor({ x, y, high, yaw, horizon, focal, back }: LandCamera): void {
    const { width, height, inks, low, wide, deep, clear } = this;
    const { cells, atlas, across, left, top } = this.land.floor;
    const near = focal / back;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    for (let row = Math.max(0, Math.ceil(horizon) + 1); row < height; row += 1) {
      // Asked at the middle of each pixel, never on the line between two.
      const away = (high * focal) / (row + 0.5 - horizon);
      const haze = hazeAt((away - back) * near);
      const step = away / focal;
      const stepX = step * cos;
      const stepY = step * sin;
      let fx = x - left + away * sin - (width / 2 - 0.5) * stepX;
      let fy = y - top - away * cos - (width / 2 - 0.5) * stepY;
      const last = row * width + width;
      for (let at = row * width; at < last; at += 1, fx += stepX, fy += stepY) {
        const px = fx < 0 ? 0 : fx >= wide ? wide - 1 : fx | 0;
        const py = fy < 0 ? 0 : fy >= deep ? deep - 1 : fy | 0;
        const colour = atlas[(cells[(py >> 4) * across + (px >> 4)] << 8) | ((py & 15) << 4) | (px & 15)];
        const thick = px < clear || py < clear || px > wide - clear || py > deep - clear ? Math.max(haze, this.mist(fx, fy)) : haze;
        inks[at] = thick > 0 ? into(colour, low, thick) : colour;
      }
    }
  }

  /** Whether open water is seen at a pixel of the screen, as it was last painted. */
  public isSea(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height && this.wet?.[y * this.width + x] === 1;
  }

  /** The open water, wherever the ground has none of its own: the hour's sea, with its ripples drifting on it. */
  private paintSea({ x, y, high, yaw, horizon, focal, back }: LandCamera, ms: number): void {
    const { width, height, inks, wide, deep } = this;
    const { cells, atlas, across, left, top } = this.land.floor;
    this.ripples ??= layRipples();
    this.wet ??= new Uint8Array(width * height);
    const { ripples, wet } = this;
    wet.fill(0);
    const { sea, foam } = HOURS[this.sky];
    const colours = sea.map(inkOf);
    const crest = inkOf(foam);
    const soft = into(colours[0], crest, 6);
    const drift = ms / 90;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    for (let row = Math.max(0, Math.ceil(horizon) + 1); row < height; row += 1) {
      const away = (high * focal) / (row + 0.5 - horizon);
      const step = away / focal;
      let fx = x - left + away * sin - (width / 2 - 0.5) * step * cos;
      let fy = y - top - away * cos - (width / 2 - 0.5) * step * sin;
      // The further off, the paler, by how far down the screen it is.
      const depth = unit((row - horizon) / (height - Math.max(0, horizon))) ** 0.55 * 2;
      const shade = Math.min(1, Math.floor(depth));
      const rippled = away - back < 1_500;
      const foamed = away - back > 700 ? soft : crest;
      for (let column = 0, at = row * width; column < width; column += 1, at += 1, fx += step * cos, fy += step * sin) {
        const px = fx < 0 ? 0 : fx >= wide ? wide - 1 : fx | 0;
        const py = fy < 0 ? 0 : fy >= deep ? deep - 1 : fy | 0;
        if (atlas[(cells[(py >> 4) * across + (px >> 4)] << 8) | ((py & 15) << 4) | (px & 15)] !== 0) {
          continue;
        }
        wet[at] = 1;
        inks[at] =
          rippled && ripples[((fy + drift) & (RIPPLES_AWAY - 1)) * RIPPLES_ACROSS + ((fx + drift * 0.4) & (RIPPLES_ACROSS - 1))] === 1 ? foamed
          : colours[depth - shade > DITHER[(row & 3) * 4 + (column & 3)] ? shade + 1 : shade];
      }
    }
  }

  private paintLaid({ x, y, high, yaw, horizon, focal }: LandCamera, { picture, left, top, when, upTo, edge, edgeDeep }: GroundLaid): void {
    const { width, height, inks } = this;
    const { width: wide, height: deep, inks: laid } = picture;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    for (let row = Math.max(0, Math.ceil(horizon) + 1); row < height; row += 1) {
      const away = (high * focal) / (row + 0.5 - horizon);
      const stepX = (away / focal) * cos;
      const stepY = (away / focal) * sin;
      const fromX = x - left + away * sin - (width / 2 - 0.5) * stepX;
      const fromY = y - top - away * cos - (width / 2 - 0.5) * stepY;
      // Only as much of the row as it is on.
      const [firstX, lastX] = within(fromX, stepX, wide, width);
      const [firstY, lastY] = within(fromY, stepY, deep, width);
      for (let column = Math.max(firstX, firstY); column < Math.min(lastX, lastY); column += 1) {
        const px = Math.floor(fromX + column * stepX);
        const py = Math.floor(fromY + column * stepY);
        if (px < 0 || py < 0 || px >= wide || py >= deep) {
          continue;
        }
        const at = py * wide + px;
        if (laid[at] !== 0 && when[at] <= upTo) {
          inks[row * width + column] = when[at] > upTo - edgeDeep ? edge : laid[at];
        }
      }
    }
  }

  /** A shadow over the ground, under whatever stands on it. */
  private paintShade({ x, y, high, yaw, horizon, focal }: LandCamera, { x: midX, y: midY, wide, deep, yaw: turned, shape }: GroundShadow): void {
    const { width, height, inks } = this;
    // A pixel's step over the ground, as steps across and along the shadow.
    const cos = Math.cos(yaw - turned);
    const sin = Math.sin(yaw - turned);
    const [turnCos, turnSin] = [Math.cos(turned), Math.sin(turned)];
    const [dx, dy] = [x - midX, y - midY];
    const [offAcross, offAlong] = [dx * turnCos + dy * turnSin, dy * turnCos - dx * turnSin];
    for (let row = Math.max(0, Math.ceil(horizon) + 1); row < height; row += 1) {
      const away = (high * focal) / (row + 0.5 - horizon);
      const step = away / focal;
      let across = (offAcross + away * sin - (width / 2 - 0.5) * step * cos) / wide;
      let along = (offAlong - away * cos - (width / 2 - 0.5) * step * sin) / deep;
      for (let at = row * width; at < (row + 1) * width; at += 1, across += (step * cos) / wide, along += (step * sin) / deep) {
        if (across > -1 && across < 1 && along > -1 && along < 1 && shape(across, along)) {
          inks[at] = into(inks[at], SHADOW, 7);
        }
      }
    }
  }

  /** How thick the mist is that the land goes into before it ends, in sixteenths. */
  private mist(x: number, y: number): number {
    const edge = Math.min(x, y, this.wide - x, this.deep - y);
    return edge >= this.clear ? 0 : Math.min(16, Math.floor((1 - edge / this.clear) * 19));
  }

  private paintThings(camera: LandCamera, figures: readonly LandFigure[], down: boolean): void {
    const near = camera.focal / camera.back;
    const middle = this.width / 2;
    const { left, top } = this.land.floor;
    const seen: { readonly thing: StandingThing | LandFigure; readonly at: NonNullable<ReturnType<LandPainter['seen']>>; readonly haze: number }[] = [];
    // Where on the screen whoever is kept in sight stands, for nothing on the land to be drawn over them.
    const sight = !down ? [] : figures.flatMap((each) => {
      const at = each.kept ? this.seen(camera, each) : null;
      // Something as big as a bird is still seen over whatever only comes up to its middle.
      return at ? [{ away: at.away, from: at.x - KEPT_WIDE * at.scale, to: at.x + KEPT_WIDE * at.scale, over: each.draws ? at.y - LOW * at.scale : Infinity }] : [];
    });
    const row = camera.horizon + camera.high * near;
    const hides = (at: { readonly x: number; readonly y: number; readonly away: number; readonly scale: number }, picture: Inked): boolean => {
      const half = picture.width * at.scale * 0.5;
      return (
        sight.some((each) => at.away < each.away && at.x + half > each.from && at.x - half < each.to && at.y - picture.height * at.scale < each.over) ||
        (at.away < camera.back - 6 && Math.abs(at.x - middle) < middle * 0.8 && at.y - picture.height * at.scale < row - 4)
      );
    };
    const look = (thing: StandingThing | LandFigure, foot: Spot): void => {
      const at = this.seen(camera, foot);
      if (at && 'kept' in thing && thing.kept) {
        seen.push({ thing, at, haze: 0 });
        return;
      }
      if (!at || (down && 'wide' in thing && hides(at, thing.picture)) || at.away <= camera.back * NEAREST || (at.away - camera.back) * near >= FURTHEST || at.y - thing.picture.height * at.scale >= this.height || at.y <= 0 || Math.abs(at.x - middle) >= middle + thing.picture.width * at.scale * 0.5) {
        return;
      }
      const haze = Math.max(hazeAt((at.away - camera.back) * near), this.mist(thing.x - left, thing.y - top));
      if (haze < 16) {
        seen.push({ thing, at, haze });
      }
    };
    const sin = Math.sin(camera.yaw);
    const cos = Math.cos(camera.yaw);
    for (const thing of this.land.things) {
      // Its front is whichever side of its ground faces the view.
      const half = (Math.abs(sin) * thing.wide + Math.abs(cos) * thing.deep) / 2;
      look(thing, { x: thing.x - sin * half, y: thing.y + cos * half });
    }
    figures.forEach((figure) => look(figure, figure));
    seen.sort((a, b) => b.at.away - a.at.away);
    let dark = 0;
    for (const { thing, at, haze } of seen) {
      if ('draws' in thing && thing.draws) {
        dark = thing.draws(at);
        continue;
      }
      if (down && !('wide' in thing) && !thing.held) {
        this.shadow(at.x, at.y - (this.under(thing.picture) + 1) * at.scale, 7 * at.scale);
      }
      this.stand(thing.picture, at.x, at.y - ('lift' in thing ? (thing.lift ?? 0) * at.scale : 0), at.scale, { haze, dark, joined: 'wide' in thing });
    }
  }

  private shadow(x: number, y: number, reach: number): void {
    const { width, height, inks } = this;
    const deep = reach * 0.3;
    for (let row = Math.max(0, Math.round(y - deep)); row <= Math.min(height - 1, Math.round(y + deep)); row += 1) {
      const half = reach * Math.sqrt(Math.max(0, 1 - ((row - y) / (deep + 0.5)) ** 2));
      for (let at = Math.max(0, Math.round(x - half)); at < Math.min(width, Math.round(x + half)); at += 1) {
        inks[row * width + at] = into(inks[row * width + at], SHADOW, 6);
      }
    }
  }

  private stand(picture: Inked, x: number, foot: number, scale: number, { haze = 0, dark = 0, squash = 1, joined = false }): void {
    // A piece of a wall ends on the pixel the next begins on; a figure keeps its width as it moves.
    const reach = picture.width * scale;
    const left = Math.round(x - (joined ? reach : Math.max(1, Math.round(reach))) / 2);
    const wide = Math.max(1, joined ? Math.round(x + reach / 2) - left : Math.round(reach));
    const top = joined ? Math.round(foot - picture.height * scale) : Math.round(foot) - Math.max(1, Math.round(picture.height * scale * squash));
    const tall = Math.max(1, Math.round(foot) - top);
    const { width, height, inks, low } = this;
    const first = Math.max(0, -left);
    const last = Math.min(wide, width - left);
    const step = picture.width / wide;
    const stepY = picture.height / tall;
    for (let y = Math.max(0, -top); y < tall && top + y < height; y += 1) {
      const row = Math.floor((y + 0.5) * stepY) * picture.width;
      let at = (top + y) * width + left + first;
      let column = (first + 0.5) * step;
      for (let k = first; k < last; k += 1, at += 1, column += step) {
        const colour = picture.inks[row + (column | 0)];
        if (colour !== 0) {
          const far = haze > 0 ? into(colour, low, haze) : colour;
          inks[at] = dark > 0 ? into(far, NIGHTFALL, dark) : far;
        }
      }
    }
  }
}
