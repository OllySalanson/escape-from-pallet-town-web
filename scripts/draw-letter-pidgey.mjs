// Draws the PIDGEY that waits on the desk while a letter to the lab is written, and
// flies off with it (`src/game/feedback/letterDesk.ts`).
//
//   node scripts/draw-letter-pidgey.mjs
//
// Writes `public/assets/letter-pidgey.png`, five pictures of it in a row, 40x60 each:
// stood there, the same breathing in, and its wings up, folded and down. It is
// FireRed's own picture of PIDGEY from the front, and its wing is the one it lifts in
// FireRed's own picture of it from behind, both as they ship here
// (`public/assets/pokemon/front/16.png` and `back/16.png`): every pixel is one of theirs,
// those of its far wing in shade.
import { readFileSync } from 'node:fs';
import { readIndexedPng } from './gba.mjs';
import { asset, picture, write } from './planet-ink.mjs';

const FRONT = readIndexedPng(asset('pokemon/front/16.png'));
const BACK = readIndexedPng(asset('pokemon/back/16.png'));
/** A Pokémon's two pictures are in the one palette, and the first colour of it is clear. */
const file = readFileSync(asset('pokemon/front/16.png'));
const colours = file.subarray(file.indexOf('PLTE') + 4);
const inkOf = ({ pixels, width }, x, y) => {
  const at = pixels[y * width + x];
  return at === 0 ? null : [...colours.subarray(at * 3, at * 3 + 3), 255];
};
/** A picture of it, and where the corner of one is on FireRed's own. */
const [WIDE, TALL] = [40, 60];
const [LEFT, TOP] = [13, 4];
/** Its feet, which it tucks up to fly. */
const FEET = 45;
/** As it breathes in, everything over this row is a pixel lower. */
const CHEST = 41;
/** The wing it lifts, on the picture from behind: from its tip down to the shoulder, and how far that is from the shoulder it has on ours. */
const WING = { left: 46, right: 55, top: 8, foot: 37, shoulder: 35 };
const SHOULDER = [31, 33];
/** The one on its other side, behind it and in its shade. */
const FAR = { over: -8, shade: 0.7 };

const into = picture(WIDE * 5, TALL);
const put = (cell, x, y, ink) => {
  const [across, down] = [x - LEFT, y - TOP];
  if (ink === null || across < 0 || across >= WIDE || down < 0 || down >= TALL) return;
  into.data.set(ink, (down * into.width + cell * WIDE + across) * 4);
};
const body = (cell, { foot = 64, low = () => 0 } = {}) => {
  for (let y = 0; y < foot; y += 1) for (let x = 0; x < 64; x += 1) put(cell, x, y + low(y), inkOf(FRONT, x, y));
};
/** Its wing, up over its back or, the other way up, down past its feet. */
const wing = (cell, down, { over = 0, shade = 1 } = {}) => {
  for (let y = WING.top; y <= WING.foot; y += 1) {
    for (let x = WING.left; x <= WING.right; x += 1) {
      const from = y - WING.shoulder;
      const ink = inkOf(BACK, x, y)?.map((each, at) => (at < 3 ? Math.round(each * shade) : each)) ?? null;
      put(cell, SHOULDER[0] + over + x - WING.left, SHOULDER[1] + (down ? -from : from), ink);
    }
  }
};

body(0);
// Its chest comes down a row into the one it has least use for.
body(1, { low: (y) => (y < CHEST ? 1 : 0) });
wing(2, false, FAR);
body(2, { foot: FEET });
wing(2, false);
body(3, { foot: FEET });
wing(4, true, FAR);
body(4, { foot: FEET });
wing(4, true);
write(asset('letter-pidgey.png'), into);
