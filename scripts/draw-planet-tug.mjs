// Draws the DAY-CARE MAN's feed sack with TEAM PLANET at both ends of it
// (`src/game/world/planetTug.ts`): every pixel is this file's.
//
//   node scripts/draw-planet-tug.mjs
//
// Writes `public/assets/planet-tug.png`, two cells of 32x32, the sack on its side
// across the middle of each, its two bottom corners to the left and its neck to the
// right: as it is, and as one of them heaves at it.
import { asset, dots, picture, write } from './planet-ink.mjs';

const out = picture(64, 32);
const INK = { k: '#4c3414', a: '#8c6428', b: '#c89c50', c: '#e8c878', d: '#f8e8b0', g: '#50a850', G: '#2c7840', l: '#90d068', h: '#70482c' };
// As its icon is (`draw-errand-icons.mjs`): straw sacking, tied at the neck, a green sprig on it.
dots(out, 1, 8, [
  'kkk...........................',
  'kdckkkkkkkkkkkkkkkk...........',
  '.kccddddddddddddddckkk........',
  '..kccccccccccccccccccbkkk..kk.',
  '..kcccccccccllcclcccccbbakkck.',
  '..kccccccccclGccGlcccccbahbbak',
  '..kdcccccccccGGGGccccccbahcbak',
  '..kdccccccccccGGcccccccbahbcak',
  '..kcccccccccccGccccccccbahbbak',
  '..kcccccccccccGccccccccbakkck.',
  '..kbccccccccccccccccccbakk.kk.',
  '.kcbbccccccccccccccbbbkk......',
  'kcbakkbbbbbbbbbbbbbakk........',
  'kkkk..kkkkkkkkkkkkkk..........',
], INK);
// Heaved at: thinner, longer, and folded along the pull of it.
dots(out, 32, 10, [
  'kkkk............................',
  'kddckkkkkkkkkkkkkkkkkk..........',
  '.kkccdddddddddddddddcckkkkk..kk.',
  '...kccccccccllcclcccccccbbakkcck',
  '...kbbbbccccclGGlccccbbbbbahbbak',
  '...kccccccccccGGcccccccccbahcbak',
  '...kccccbbbbccGccbbbbccccbahbbak',
  '.kkcbcccccccccccccccccbbbakkcbak',
  'kccbkkbbbbbbbbbbbbbbbbkkkk..kkk.',
  'kkkk..kkkkkkkkkkkkkkkk..........',
], INK);
write(asset('planet-tug.png'), out);
