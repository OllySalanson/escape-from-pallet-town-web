// Draws Oak's wireless onto `public/assets/oak-wireless.png`.
//
//   npx vite-node scripts/draw-oak-wireless.mts
//
// The set that comes up when the player calls Professor Oak on a raid
// (`src/game/ui/OakWireless.ts`). What it looks like is
// `src/game/ui/oakWirelessArt.ts`, which the scene also paints the moving
// parts from; this only writes down the part that never moves, so the game
// loads a picture rather than painting eleven thousand pixels as a raid opens.
// Two frames, one above the other: the plain aerial, and Brock's radio mast.
import { writePng } from '../tools/tileset/tileSheet.mjs';
import { WIRELESS_HEIGHT, WIRELESS_WIDTH, paintWirelessStill } from '../src/game/ui/oakWirelessArt';

const FRAMES = [false, true];
const data = Buffer.alloc(WIRELESS_WIDTH * WIRELESS_HEIGHT * FRAMES.length * 4);
FRAMES.forEach((mast, frame) => {
  paintWirelessStill((x, y, colour, width = 1, height = 1) => {
    for (let row = y; row < y + height; row += 1) {
      for (let column = x; column < x + width; column += 1) {
        if (column < 0 || column >= WIRELESS_WIDTH || row < 0 || row >= WIRELESS_HEIGHT) {
          continue;
        }
        const at = ((frame * WIRELESS_HEIGHT + row) * WIRELESS_WIDTH + column) * 4;
        data[at] = (colour >> 16) & 0xff;
        data[at + 1] = (colour >> 8) & 0xff;
        data[at + 2] = colour & 0xff;
        data[at + 3] = 0xff;
      }
    }
  }, mast);
});
const out = new URL('../public/assets/oak-wireless.png', import.meta.url).pathname;
writePng(out, { width: WIRELESS_WIDTH, height: WIRELESS_HEIGHT * FRAMES.length, data });
console.log(`wrote ${out}: ${WIRELESS_WIDTH}x${WIRELESS_HEIGHT * FRAMES.length}`);
