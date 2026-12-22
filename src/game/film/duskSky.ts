import { bar, blank, chance, clamp, disc, dither, ink, lay, shape, type Picture } from './pixels';

/** The evening sky over PALLET TOWN, and the town along the foot of it, black against the last of the light. */

const RAMP = ['#0d0820', '#1a1038', '#31174f', '#571f62', '#8a2f68', '#c24c62', '#f07f58', '#ffb56c', '#ffe0a0'].map(ink);
/** How far down the sky each colour has come in full: most of it is night, and the light is all along the foot. */
const STOPS = [0, 0.16, 0.32, 0.46, 0.57, 0.67, 0.76, 0.85, 0.93];

export function duskSky(width: number, height: number): Picture {
  const sky = blank(width, height);
  for (let y = 0; y < height; y += 1) {
    const down = y / height;
    const next = STOPS.findIndex((stop) => stop > down);
    const from = next === -1 ? RAMP.length - 2 : next - 1;
    const into = clamp((down - STOPS[from]) / ((STOPS[from + 1] ?? 1) - STOPS[from]));
    for (let x = 0; x < width; x += 1) {
      sky.data[y * width + x] = RAMP[from + (into > dither(x, y) ? 1 : 0)];
    }
  }
  return { ...sky, solid: true };
}

/** The stars that are out `ms` in: they come and go. */
export function drawStars(to: Picture, ms: number, foot: number): void {
  const star = ink('#fff3dc');
  for (let index = 0; index < 90; index += 1) {
    if (Math.sin(ms / 500 + index) > -0.4) {
      const bright = chance(index, 55) > 0.88;
      const x = Math.floor(chance(index, 52) * to.width);
      const y = Math.floor(chance(index, 53) * foot);
      bar(to, x, y, 1, 1, star);
      if (bright) {
        bar(to, x - 1, y, 3, 1, star);
        bar(to, x, y - 1, 1, 3, star);
      }
    }
  }
}

export const SKYLINE_HEIGHT = 62;
const NIGHT = ink('#0b0719');
const WINDOW = ink('#ffd27a');

interface House {
  readonly x: number;
  readonly width: number;
  readonly height: number;
}

/** The roofs of the town, left to right, and THE RAID ARENA's great bowl among them. */
export function skyline(width: number): { readonly picture: Picture; readonly houses: readonly House[] } {
  const picture = blank(width, SKYLINE_HEIGHT);
  const ground = SKYLINE_HEIGHT - 20;
  bar(picture, 0, ground, width, 20, NIGHT);
  const arena = Math.round(width * 0.27);
  bar(picture, arena - 44, ground - 17, 88, 18, NIGHT);
  disc(picture, arena, ground - 17, 47, 10, NIGHT);
  for (let post = -4; post <= 4; post += 1) {
    bar(picture, arena + post * 10 - 1, ground - 31, 2, 10, NIGHT);
  }
  const houses: House[] = [];
  for (let x = arena + 58, index = 0; x < width + 8; index += 1) {
    const house = { x, width: 14 + Math.round(chance(index, 41) * 14), height: 6 + Math.round(chance(index, 42) * 12) };
    houses.push(house);
    bar(picture, house.x, ground - house.height, house.width, house.height + 2, NIGHT);
    shape(picture, [[house.x - 2, ground - house.height], [house.x + house.width / 2, ground - house.height - 8], [house.x + house.width + 2, ground - house.height]], NIGHT);
    x += house.width - 1;
  }
  // Trees up to the bowl on one side of it, and one either way on the other.
  for (let x = 0, index = 0; x < arena + 66; x += 9, index += 1) {
    disc(picture, x, ground, 8, 7 + chance(index, 43) * 7, NIGHT);
  }
  return { picture, houses };
}

/** The town along the foot of the sky, with the windows still lit that `lit` says are. */
export function drawSkyline(to: Picture, { picture, houses }: ReturnType<typeof skyline>, y: number, lit: (index: number) => boolean): void {
  lay(to, picture, 0, y);
  houses.forEach(({ x, width, height }, index) => {
    const row = y + SKYLINE_HEIGHT - 20 - height + 4;
    for (let pane = x + 3; pane < x + width - 3; pane += 5) {
      if (lit(index * 7 + pane)) {
        bar(to, pane, row, 2, 2, WINDOW);
      }
    }
  });
}
