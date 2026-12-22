/**
 * Draws the front page's banner and the picture a shared link shows, both of
 * them `poster.mts`, in a second and with no browser:
 *
 *   npx vite-node tools/readme/art.mts
 */
import { copyFileSync } from 'node:fs';
import { save } from '../film/sheets.mts';
import { poster } from './poster.mts';

// Two pixels to one of the game's, at the 800 the page shows it.
save('docs/readme/banner.png', poster({ width: 400, height: 200, radius: 66, ship: { x: 212, y: 121 }, nameY: 4, hill: { x: 40, y: 172 }, roofs: 30 }), 2);

// A chat app shows this one no bigger than a thumb, so it is fewer of the game's pixels and
// each is four, with the ship in the middle of the square some of them cut.
const SHARED = 'docs/readme/social-preview.png';
save(SHARED, poster({ width: 320, height: 160, radius: 50, ship: { x: 166, y: 104 }, nameY: 1, hill: { x: 28, y: 138 }, roofs: 36, without: ['billsCottage', 'treeAlt'] }), 4);
copyFileSync(SHARED, 'public/stolen-town.png');
