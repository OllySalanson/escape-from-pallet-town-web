/**
 * Draws first raids around Joy's bag, main beside this change, from the vale's
 * own tiles: the bag (white), the stake (gold), and the walk from the bag to
 * the nearest open way out (green dots). Run from the repo root, after
 * measure.mts has written main.json and branch.json:
 *   npx vite-node docs/screens/first-stake-always/draw.mts -- <dir> <out.png> seed seed ...
 */
import { readFileSync } from 'node:fs';
import { drawWorldMap } from '../../../tools/tileset/mapPicture.mts';
import { writePng } from '../../../tools/tileset/tileSheet.mjs';
import { box, canvas, label } from '../../../tools/tileset/draw.mjs';
import { stepDistances } from '../../../src/game/world/mapStructure';
import { playerLinks } from '../../../src/game/world/sailing';
import { getWorldMap } from '../../../src/game/worldMap';
import { cloudOver } from '../../../src/game/world/valeCloud';

const [dir, out, ...seedArgs] = process.argv.slice(2).filter((value) => value !== '--');
const seeds = seedArgs.map(Number);
type Raid = { seed: number; thing: { x: number; y: number }; exits: { x: number; y: number }[]; stake: null | { position: { x: number; y: number } } };
const read = (name: string): Raid[] => {
  const json = JSON.parse(readFileSync(`${dir}/${name}.json`, 'utf8'));
  return [...json.hard, ...json.fresh];
};
const main = read('main');
const branch = read('branch');
const map = getWorldMap('greystone-vale', cloudOver(0));
const links = playerLinks(map);

const ACROSS = 9;
const DOWN = 6;
const W = (ACROSS * 2 + 1) * 16;
const H = (DOWN * 2 + 1) * 16;
const SCALE = 2;
const GAP = 16;
const HEAD = 12;

/** The walk home from the bag, tile by tile, down the field from the nearest way out. */
function walkHome(raid: Raid): { x: number; y: number }[] {
  const fields = raid.exits.map((exit) => stepDistances(map.collision, exit, undefined, links));
  const at = (x: number, y: number) => {
    const walks = fields.map((field) => field[y]?.[x] ?? -1).filter((walk) => walk >= 0);
    return walks.length ? Math.min(...walks) : -1;
  };
  const path: { x: number; y: number }[] = [];
  let here = { ...raid.thing };
  for (let guard = 0; guard < 400 && at(here.x, here.y) > 0; guard += 1) {
    const now = at(here.x, here.y);
    const next = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .map(([dx, dy]) => ({ x: here.x + dx, y: here.y + dy }))
      .find((tile) => at(tile.x, tile.y) === now - 1);
    if (!next) break;
    path.push(next);
    here = next;
  }
  return path;
}

const picture = canvas(GAP + (W * SCALE + GAP) * 2, HEAD + seeds.length * (H * SCALE + GAP + 14) + GAP, [24, 28, 36]);
seeds.forEach((seed, row) => {
  const top = HEAD + row * (H * SCALE + GAP + 14);
  label(picture, `SEED ${seed}`, GAP, top, 2, [180, 190, 200]);
  [main, branch].forEach((raids, column) => {
    const raid = raids.find((one) => one.seed === seed)!;
    const cx = raid.thing.x - ACROSS;
    const cy = raid.thing.y - DOWN;
    const crop = drawWorldMap('greystone-vale', [cx, cy, ACROSS * 2 + 1, DOWN * 2 + 1]);
    const left = GAP + column * (W * SCALE + GAP);
    const y0 = top + 14;
    for (let y = 0; y < H; y += 1) {
      for (let x = 0; x < W; x += 1) {
        const from = (y * crop.width + x) * 4;
        box(picture, left + x * SCALE, y0 + y * SCALE, SCALE, SCALE, [crop.data[from], crop.data[from + 1], crop.data[from + 2]]);
      }
    }
    const tileBox = (tx: number, ty: number) => ({ x: left + (tx - cx) * 16 * SCALE, y: y0 + (ty - cy) * 16 * SCALE, inside: tx >= cx && ty >= cy && tx < cx + ACROSS * 2 + 1 && ty < cy + DOWN * 2 + 1 });
    for (const step of walkHome(raid)) {
      const at = tileBox(step.x, step.y);
      if (at.inside) box(picture, at.x + 12, at.y + 12, 8, 8, [60, 220, 90]);
    }
    const bag = tileBox(raid.thing.x, raid.thing.y);
    for (let i = 0; i < 3; i += 1) {
      box(picture, bag.x + i, bag.y + i, 32 - i * 2, 1, [255, 255, 255]);
      box(picture, bag.x + i, bag.y + 31 - i, 32 - i * 2, 1, [255, 255, 255]);
      box(picture, bag.x + i, bag.y + i, 1, 32 - i * 2, [255, 255, 255]);
      box(picture, bag.x + 31 - i, bag.y + i, 1, 32 - i * 2, [255, 255, 255]);
    }
    if (raid.stake) {
      const stake = tileBox(raid.stake.position.x, raid.stake.position.y);
      box(picture, stake.x + 4, stake.y + 4, 24, 24, [40, 30, 0]);
      box(picture, stake.x + 7, stake.y + 7, 18, 18, [255, 200, 40]);
    }
  });
});
writePng(out, picture);
console.log(`wrote ${out} ${picture.width}x${picture.height}`);
