import { clamp, share, smooth, type Picture } from './pixels';

/**
 * The camera going in on something small, to twice the size: whoever a homecoming is about
 * is no bigger than a letter on a phone (`sackHome.ts`, `jackpot.ts`). The picture is painted
 * as it always is and drawn again nearer, `left`, `top` of the harbour being at its corner;
 * once it is there every pixel of it is two by two.
 */
export function goIn(to: Picture, ms: number, left: number, top: number, when: readonly [number, number], at: { readonly x: number; readonly y: number }): void {
  const near = smooth(share(ms, ...when));
  if (near === 0) {
    return;
  }
  const { width, height } = to;
  const from = to.data.slice();
  const [across, down] = [width * (1 - near / 2), height * (1 - near / 2)];
  const x0 = clamp(Math.round(near * (at.x - left - width / 4)), 0, width - across);
  const y0 = clamp(Math.round(near * (at.y - top - height / 4)), 0, height - down);
  const columns = Int32Array.from({ length: width }, (_column, x) => Math.floor(x0 + ((x + 0.5) * across) / width));
  for (let y = 0, cell = 0; y < height; y += 1) {
    const row = Math.floor(y0 + ((y + 0.5) * down) / height) * width;
    for (let x = 0; x < width; x += 1, cell += 1) {
      to.data[cell] = from[row + columns[x]];
    }
  }
}
