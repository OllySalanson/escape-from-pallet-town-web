import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodePng } from '../../testing/pngPixels';
import { animatedTileAt } from '../tileAnimation';
import { FLAG_ANIMATIONS, FLAG_FRAMES, FLAG_ROW, OVERWORLD } from './overworldSheet';
import { OVERWORLD_PROPS } from './overworldTileset';
import { PLAYER_MAP_TILESET } from './playerMapTileset';

const TILE = 16;
const sheet = decodePng(readFileSync(new URL(`../../../../public/${OVERWORLD.source.imagePath}`, import.meta.url)));
const { firstIndex, columns, rows } = OVERWORLD.source;
const onSheet = (tile: number) => tile >= firstIndex && tile < firstIndex + columns * rows;

/**
 * How many of the pixels along one edge of a prop's cell run on past it into
 * the sheet in the very same colour: art cut through the middle, not two
 * pictures that happen to touch, which meet outline to outline.
 */
function runsOn(tile: number, side: 'west' | 'east' | 'north' | 'south'): number {
  const column = (tile - firstIndex) % columns;
  const row = Math.floor((tile - firstIndex) / columns);
  const [dx, dy] = { west: [-1, 0], east: [1, 0], north: [0, -1], south: [0, 1] }[side];
  let count = 0;
  for (let k = 0; k < TILE; k += 1) {
    const x = column * TILE + (dx === 0 ? k : dx < 0 ? 0 : TILE - 1);
    const y = row * TILE + (dy === 0 ? k : dy < 0 ? 0 : TILE - 1);
    const [nx, ny] = [x + dx, y + dy];
    if (nx < 0 || ny < 0 || nx >= sheet.width || ny >= sheet.height) continue;
    const here = sheet.at(x, y);
    const there = sheet.at(nx, ny);
    if (here[3] > 0 && there[3] > 0 && here.join() === there.join()) count += 1;
  }
  return count;
}

/**
 * The props whose art does run on past their edge, each looked at on the sheet
 * and found whole - or known to be cut short and kept off every map.
 */
const RUNS_ON_BY_DESIGN: Readonly<Partial<Record<keyof typeof OVERWORLD_PROPS, string>>> = {
  barn: 'cut a column short, and nothing the maps draw from uses it (its own comment)',
  tower: 'its shadow on the sheet is left behind',
  fountain: 'its animation frames stand rim to rim',
  marketStall: 'its posts stand on the counter drawn below it',
  crate: 'one of a pair of crates drawn side by side',
  bedSeedlings: 'a bed is a ground tile, drawn to meet the next one',
  bedYellowCrop: 'a bed is a ground tile, drawn to meet the next one',
  bedRedCrop: 'a bed is a ground tile, drawn to meet the next one',
};

describe('the overworld sheet', () => {
  it('cuts every prop whole: no art runs on past its edge in its own colour', () => {
    const cut: string[] = [];
    for (const [name, prop] of Object.entries(OVERWORLD_PROPS)) {
      if (name in RUNS_ON_BY_DESIGN) continue;
      prop.cells.forEach((cell, index) => {
        if (!onSheet(cell.tile)) return;
        const x = index % prop.width;
        const y = Math.floor(index / prop.width);
        const edges = [
          x === 0 && 'west',
          x === prop.width - 1 && 'east',
          y === 0 && 'north',
          y === prop.height - 1 && 'south',
        ].filter((side): side is 'west' | 'east' | 'north' | 'south' => side !== false);
        for (const side of edges) {
          const pixels = runsOn(cell.tile, side);
          if (pixels >= TILE / 2) cut.push(`${name} at ${x},${y}: ${pixels} pixels run on ${side}`);
        }
      });
    }
    expect(cut).toEqual([]);
  });

  it('flies the flag from its pole, through the four frames the sheet draws', () => {
    // The flag's first frame is the prop a map plants, and every map draws it.
    expect(OVERWORLD_PROPS.flag.cells.map((cell) => cell.tile)).toEqual(FLAG_ANIMATIONS.map((animation) => animation.still));
    expect(PLAYER_MAP_TILESET.props.flag).toBe(OVERWORLD_PROPS.flag);
    // Each frame's pole stands in the same pixel column as the first's.
    const pole = (column: number) =>
      Array.from({ length: TILE * 2 }, (_, y) => Array.from({ length: TILE }, (_, x) => sheet.at(column * TILE + x, FLAG_ROW * TILE + y)[3] > 0 ? 1 : 0).join('').slice(0, 9));
    for (const column of FLAG_FRAMES) expect(pole(column)).toEqual(pole(FLAG_FRAMES[0]));
    for (const animation of FLAG_ANIMATIONS) {
      expect(animation.frames.map((_, frame) => animatedTileAt(animation.still, frame * animation.frameMs))).toEqual(animation.frames);
    }
  });

  it('flaps only the flag: no other prop is drawn from the frames it steps through', () => {
    const frames = new Set(FLAG_ANIMATIONS.flatMap((animation) => animation.frames));
    const borrowers = Object.entries(PLAYER_MAP_TILESET.props)
      .filter(([name]) => name !== 'flag')
      .filter(([, prop]) => prop.cells.some((cell) => frames.has(cell.tile)))
      .map(([name]) => name);
    expect(borrowers).toEqual([]);
  });
});
