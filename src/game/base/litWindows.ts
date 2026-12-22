/**
 * Which pixels of a building light up at night.
 *
 * FireRed draws its windows in a few pale glass blues. Read off the art, a
 * patch of glass that is window-sized is a window - a roof drawn in the same
 * blue (Bill's cottage) is far too big to be one, and the blue flowers in the
 * Bolthole's window boxes far too small - so nobody has to say where any
 * building's windows are, and a building swapped for another lights its own.
 * A window's glints break its glass into pieces a pixel apart; those are one
 * pane. Panes too narrow to be windows alone, side by side with a bar between
 * each (the terraced houses' three-pane window), are one window of several.
 * What lights is everything inside a window's panes but their frame.
 *
 * Pure: handed RGBA pixels, it answers in pixels. `harbourNight.ts` draws it.
 */

export interface PixelBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/**
 * A window: the box round its glass, which its glow is laid round, and, for a
 * window of several panes, each pane's own box, so the bars between them stay
 * dark when it lights.
 */
export interface WindowBox extends PixelBox {
  readonly panes?: readonly PixelBox[];
}

/** What of a window lights: each of its panes, or the whole of a window of one. */
export function windowPanes(window: WindowBox): readonly PixelBox[] {
  return window.panes ?? [window];
}

/** FireRed's window glass: a pale blue, bluer than it is green. */
export function isGlass(r: number, g: number, b: number): boolean {
  return b >= 180 && b - r >= 50 && g >= 120 && g < b;
}

/** A window is at least this many pixels of glass, and no bigger than this box. */
const WINDOW = { minGlass: 20, minWidth: 5, minHeight: 4, maxWidth: 16, maxHeight: 14 } as const;

/** Every window in a picture of a building, as the box round its glass. */
export function findWindows(pixels: ArrayLike<number>, width: number, height: number): WindowBox[] {
  // The glass not yet counted into a piece, read off the picture in one pass:
  // most of a building is none, and the ride home reads the whole town at once.
  const left = new Uint8Array(width * height);
  for (let at = 0, i = 0; at < left.length; at += 1, i += 4) {
    if (pixels[i + 3] > 0 && isGlass(pixels[i], pixels[i + 1], pixels[i + 2])) left[at] = 1;
  }
  const pieces: { box: { left: number; top: number; right: number; bottom: number }; glass: number }[] = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (left[y * width + x] === 0) continue;
      const box = { left: x, top: y, right: x, bottom: y };
      let glass = 0;
      const stack = [x, y];
      left[y * width + x] = 0;
      while (stack.length > 0) {
        const cy = stack.pop()!;
        const cx = stack.pop()!;
        glass += 1;
        box.left = Math.min(box.left, cx);
        box.right = Math.max(box.right, cx);
        box.top = Math.min(box.top, cy);
        box.bottom = Math.max(box.bottom, cy);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height || left[ny * width + nx] === 0) continue;
          left[ny * width + nx] = 0;
          stack.push(nx, ny);
        }
      }
      pieces.push({ box, glass });
    }
  }
  // Glints split one pane into pieces: a piece within a pixel of another is
  // the same pane. Measured between the pieces as found, never the box round
  // what has been joined so far: a box that grows reaches pieces none of its
  // own are near (the terraced house's door and the pale step under it took
  // in the first pane of its window).
  type Box = (typeof pieces)[number]['box'];
  const panes = joined(
    pieces,
    (a, b) => a.box.left <= b.box.right + 2 && b.box.left <= a.box.right + 2 && a.box.top <= b.box.bottom + 2 && b.box.top <= a.box.bottom + 2,
  ).map((group) => ({ box: around(group.map((piece) => piece.box)), glass: group.reduce((sum, piece) => sum + piece.glass, 0) }));
  // A row of panes too narrow to be windows alone, upright and on the same
  // rows, with a bar up to two pixels wide between each, is one window:
  // FireRed's three-pane window, on the terraced houses and THE BOUTIQUE. A
  // row of flowers is never taller than it is wide, and a pair of glass
  // doors, each a window's width, stay two.
  const narrow = (box: Box): boolean => box.bottom - box.top > box.right - box.left && box.right - box.left + 1 < WINDOW.minWidth;
  const windows = joined(
    panes,
    (a, b) =>
      a.box.top === b.box.top &&
      a.box.bottom === b.box.bottom &&
      narrow(a.box) &&
      narrow(b.box) &&
      a.box.left <= b.box.right + 3 &&
      b.box.left <= a.box.right + 3,
  );
  const asPixels = (box: Box): PixelBox => ({ x: box.left, y: box.top, width: box.right - box.left + 1, height: box.bottom - box.top + 1 });
  return windows
    .map((group) => ({
      glass: group.reduce((sum, pane) => sum + pane.glass, 0),
      box: asPixels(around(group.map((pane) => pane.box))),
      panes: group.length > 1 ? [...group].sort((a, b) => a.box.left - b.box.left).map((pane) => asPixels(pane.box)) : undefined,
    }))
    .filter(
      ({ glass, box }) =>
        glass >= WINDOW.minGlass &&
        box.width >= WINDOW.minWidth &&
        box.height >= WINDOW.minHeight &&
        box.width <= WINDOW.maxWidth &&
        box.height <= WINDOW.maxHeight,
    )
    .map(({ box, panes: each }) => (each ? { ...box, panes: each } : box));
}

/** The things in `items` joined into groups, where `near` joins two directly and anything joined to either is in their group. */
function joined<T>(items: readonly T[], near: (a: T, b: T) => boolean): T[][] {
  const joinedTo = items.map((_, index) => index);
  const groupOf = (index: number): number => (joinedTo[index] === index ? index : (joinedTo[index] = groupOf(joinedTo[index])));
  for (let i = 0; i < items.length; i += 1) {
    for (let j = i + 1; j < items.length; j += 1) {
      if (near(items[i], items[j])) joinedTo[groupOf(j)] = groupOf(i);
    }
  }
  const groups = new Map<number, T[]>();
  items.forEach((item, index) => {
    const group = groups.get(groupOf(index)) ?? [];
    group.push(item);
    groups.set(groupOf(index), group);
  });
  return [...groups.values()];
}

/** The box round several boxes. */
function around(boxes: readonly { left: number; top: number; right: number; bottom: number }[]): {
  left: number;
  top: number;
  right: number;
  bottom: number;
} {
  return {
    left: Math.min(...boxes.map((box) => box.left)),
    top: Math.min(...boxes.map((box) => box.top)),
    right: Math.max(...boxes.map((box) => box.right)),
    bottom: Math.max(...boxes.map((box) => box.bottom)),
  };
}

/** The pixels inside a window that are glass or glint rather than frame. */
export function isPane(r: number, g: number, b: number): boolean {
  return (r * 299 + g * 587 + b * 114) / 1000 >= 110;
}

const luminance = (r: number, g: number, b: number): number => (r * 299 + g * 587 + b * 114) / 1000;

/**
 * A ship's portholes: the little dark dashes along its white hull, each no
 * more than three pixels across and two high. Its outline is dark too, but one
 * long line of it, and its funnels' mouths are bigger than a porthole.
 */
export function findPortholes(pixels: ArrayLike<number>, width: number, height: number): PixelBox[] {
  const seen = new Uint8Array(width * height);
  const darkAt = (x: number, y: number): boolean => {
    const i = (y * width + x) * 4;
    return pixels[i + 3] > 0 && luminance(pixels[i], pixels[i + 1], pixels[i + 2]) < 80;
  };
  const found: PixelBox[] = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (seen[y * width + x] || !darkAt(x, y)) continue;
      let [left, right, top, bottom] = [x, x, y, y];
      const stack = [x, y];
      seen[y * width + x] = 1;
      while (stack.length > 0) {
        const cy = stack.pop()!;
        const cx = stack.pop()!;
        left = Math.min(left, cx);
        right = Math.max(right, cx);
        top = Math.min(top, cy);
        bottom = Math.max(bottom, cy);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height || seen[ny * width + nx] || !darkAt(nx, ny)) continue;
          seen[ny * width + nx] = 1;
          stack.push(nx, ny);
        }
      }
      if (right - left < 3 && bottom - top < 2) {
        found.push({ x: left, y: top, width: right - left + 1, height: bottom - top + 1 });
      }
    }
  }
  return found;
}
