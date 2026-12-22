// Draws what TEAM PLANET fish with at THE ANGLERS' STAGE, and what they leave
// behind there (`src/game/world/planetFishing.ts`): every pixel is this file's.
//
//   node scripts/draw-planet-fishing.mjs
//
// Writes `public/assets/planet-fishing.png`, 48 across and 16 down:
//   0,0   16x16  the ANGLER's float
//   16,0  16x16  a pair of boots with nobody in them, hers
//   32,0  16x16  and his, which are bigger and not so straight
import { asset, dots, picture, write } from './planet-ink.mjs';

const out = picture(48, 16);
const INK = { k: '#181020', r: '#e04038', p: '#ff9080', w: '#ffffff', g: '#b8b4cc', o: '#48404c', O: '#6e6484' };
dots(out, 4, 3, ['...k...', '...k...', '..krk..', '.kprrk.', '.krrrk.', '.kwwgk.', '.kwwgk.', '..kkk..'], INK);
const boot = (x, y, tall) => dots(out, x, y, [...Array.from({ length: tall }, () => 'kOok.'), 'kOokk', 'kooOk', 'kkkkk'], INK);
boot(18, 7, 5);
boot(24, 7, 5);
boot(33, 7, 5);
dots(out, 39, 10, ['.kkkkk.', 'kkOOOOk', 'kookook', 'kkkkkkk', '.......'], INK);
write(asset('planet-fishing.png'), out);
