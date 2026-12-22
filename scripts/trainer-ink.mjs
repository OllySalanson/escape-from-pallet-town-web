// The kit the hunters who stay for their fight are drawn with
// (`draw-blue-watching.mjs`, `draw-lorelei-freezing.mjs`): a FireRed picture as rows
// of letters, one for each of its colours, letters to lay over it, an arm to
// bend, and a row of pictures to write out.
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { picture } from './planet-ink.mjs';

export const SIZE = 64;

/** A picture as rows of letters, so what is drawn over it is read beside it. */
export function letters(path, inks) {
  const file = readFileSync(path);
  let body = Buffer.alloc(0);
  for (let at = 8; at < file.length; at += 12 + file.readUInt32BE(at)) {
    if (file.toString('ascii', at + 4, at + 8) === 'IDAT') body = Buffer.concat([body, file.subarray(at + 8, at + 8 + file.readUInt32BE(at))]);
  }
  const raw = inflateSync(body);
  const wide = SIZE * 4;
  const rows = [];
  let above = Buffer.alloc(wide);
  for (let y = 0; y < SIZE; y += 1) {
    const kind = raw[y * (wide + 1)];
    const row = Buffer.from(raw.subarray(y * (wide + 1) + 1, (y + 1) * (wide + 1)));
    for (let i = 0; i < wide; i += 1) {
      const [left, up, corner] = [i > 3 ? row[i - 4] : 0, above[i], i > 3 ? above[i - 4] : 0];
      const guess = left + up - corner;
      const [toLeft, toUp, toCorner] = [Math.abs(guess - left), Math.abs(guess - up), Math.abs(guess - corner)];
      const paeth = toLeft <= toUp && toLeft <= toCorner ? left : toUp <= toCorner ? up : corner;
      row[i] = (row[i] + [0, left, up, (left + up) >> 1, paeth][kind]) & 255;
    }
    const named = Object.fromEntries(Object.entries(inks).map(([letter, hex]) => [hex, letter]));
    rows.push([...Array(SIZE).keys()].map((x) => (row[x * 4 + 3] === 0 ? '.' : named[`#${row.subarray(x * 4, x * 4 + 3).toString('hex')}`])));
    above = row;
  }
  return rows;
}

export const copy = (rows) => rows.map((row) => [...row]);
/** Letters over him: a full stop leaves what is there and an underscore takes it away. */
export function over(him, left, top, rows) {
  rows.forEach((row, y) => [...row].forEach((ink, x) => {
    if (ink !== '.' && him[top + y]?.[left + x] !== undefined) him[top + y][left + x] = ink === '_' ? '.' : ink;
  }));
  return him;
}
/** An arm or a leg of somebody: skin round a bent line, lit from above and lined, in these letters, and in front of everything but `hair`. */
export function limb(him, points, { light, mid, dark, line, under, hair = '' }, wide = 2.1) {
  const near = (x, y) => Math.min(...points.slice(1).map(([bx, by], at) => {
    const [ax, ay] = points[at];
    const along = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1)));
    return Math.hypot(x - ax - along * (bx - ax), y - ay - along * (by - ay));
  }));
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const off = near(x, y);
      if (off > wide + 1) continue;
      if (off > wide) {
        him[y][x] = hair.includes(him[y][x]) || near(x + 1, y + 1) < off ? line : under;
      } else him[y][x] = near(x - 1, y - 1) > wide ? light : near(x + 1, y + 1) > wide ? dark : mid;
    }
  }
  return him;
}
export function sheet(cells, size, inks) {
  const into = picture(size * cells.length, size);
  cells.forEach((rows, cell) => rows.forEach((row, y) => [...row].forEach((ink, x) => {
    if (ink === '.' || ink === undefined) return;
    const hex = inks[ink];
    into.data.set([1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16)).concat(255), (y * into.width + cell * size + x) * 4);
  })));
  return into;
}
