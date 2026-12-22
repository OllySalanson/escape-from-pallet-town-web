/**
 * The mist drifting over the portal's floor (`arenaPortalView.ts`): a tile of
 * mist slid a pixel a step, and wherever it lies over the floor the floor's
 * colour is drawn a share of the way to the mist's ink.
 *
 * It is laid every mist step for as long as the portal is up - the rim card,
 * the jump, the replay coming home - over the whole hole, some 90,000 pixels.
 * Worked out pixel by pixel, with a remainder and a blend per pixel, it took 20
 * to 35 ms of a phone's frame at a quarter of a laptop's speed, seven times a
 * second (the phone hunt, 9 Dec 2026). The same pixels come from three tables:
 * which column of the mist each column of the floor reads this step, whether
 * the mist is there at all, and for each of a channel's 256 values what the
 * blend makes of it. The table is filled by the very blend it stands for, on a
 * `Uint8ClampedArray`, so every value rounds exactly as it did. Phaser-free.
 */

/** A picture's pixels: RGBA, row by row. */
export interface MistPixels {
  readonly data: Uint8ClampedArray;
  readonly width: number;
  readonly height: number;
}

/** Where each picture of mist is there at all: its alpha, as one byte a pixel. */
const coverage = new WeakMap<Uint8ClampedArray, Uint8Array>();

function mistCoverage(mist: MistPixels): Uint8Array {
  let on = coverage.get(mist.data);
  if (!on) {
    on = new Uint8Array(mist.width * mist.height);
    for (let at = 0; at < on.length; at += 1) {
      on[at] = mist.data[at * 4 + 3] === 0 ? 0 : 1;
    }
    coverage.set(mist.data, on);
  }
  return on;
}

/** What the blend makes of each of a channel's values, by ink and share. */
const blends = new Map<string, Uint8ClampedArray>();

function blendTable(ink: number, share: number): Uint8ClampedArray {
  const key = `${ink}:${share}`;
  let table = blends.get(key);
  if (!table) {
    table = new Uint8ClampedArray(256);
    for (let value = 0; value < 256; value += 1) {
      table[value] = value;
      table[value] += (ink - table[value]) * share;
    }
    blends.set(key, table);
  }
  return table;
}

/** The remainder of `value` by `size`, never below nothing. */
const wrapped = (value: number, size: number): number => ((value % size) + size) % size;

/**
 * Lays the mist over `floor` where it has drifted to, `step` pixels across and
 * a third of that down, drawing each floor pixel under it `share` of the way to
 * `ink`. `floor` is written; a pixel with no alpha is left as it is.
 */
export function layMist(floor: MistPixels, mist: MistPixels, ink: readonly [number, number, number], step: number, share: number): void {
  const { data, width, height } = floor;
  const on = mistCoverage(mist);
  const red = blendTable(ink[0], share);
  const green = blendTable(ink[1], share);
  const blue = blendTable(ink[2], share);
  const shiftX = step;
  const shiftY = Math.floor(step / 3);
  const columns = new Int32Array(width);
  for (let x = 0; x < width; x += 1) {
    columns[x] = wrapped(x + shiftX, mist.width);
  }
  for (let y = 0; y < height; y += 1) {
    const row = wrapped(y + shiftY, mist.height) * mist.width;
    let at = y * width * 4;
    for (let x = 0; x < width; x += 1, at += 4) {
      if (data[at + 3] === 0 || on[row + columns[x]] === 0) {
        continue;
      }
      data[at] = red[data[at]];
      data[at + 1] = green[data[at + 1]];
      data[at + 2] = blue[data[at + 2]];
    }
  }
}
