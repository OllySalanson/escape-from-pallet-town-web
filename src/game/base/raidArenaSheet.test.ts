import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodePng } from '../testing/pngPixels';
import { animatedTileAt } from '../world/tileAnimation';
import { BASE_TILESET } from './baseTileset';
import { TUNNEL_CELLS } from './generated/raidArenaPieces';
import {
  COLOSSEUM_IN_PIECE,
  FIRE_BOWL,
  FIRE_BOWL_ANIMATION,
  RAID_ARENA_BUILDING,
  RAID_ARENA_CROWD_SHEET,
  RAID_ARENA_PIECES,
  RAID_ARENA_SHEET,
  RAID_ARENA_SHEET_SOURCE,
} from './raidArenaSheet';

const TILE = 16;
const png = (path: string) => decodePng(readFileSync(new URL(`../../../public/${path}`, import.meta.url)));
const sheet = png(RAID_ARENA_SHEET.imagePath);

function inkIn(column: number, row: number): number {
  let ink = 0;
  for (let y = 0; y < TILE; y += 1) {
    for (let x = 0; x < TILE; x += 1) {
      if (sheet.at(column * TILE + x, row * TILE + y)[3] > 0) ink += 1;
    }
  }
  return ink;
}

/** A tile on the sheet as one string of its pixels, to tell two tiles apart. */
function tileAt(index: number): string {
  const ordinal = index - RAID_ARENA_SHEET_SOURCE.source.firstIndex;
  const column = ordinal % RAID_ARENA_SHEET.columns;
  const row = Math.floor(ordinal / RAID_ARENA_SHEET.columns);
  const pixels: string[] = [];
  for (let y = 0; y < TILE; y += 1) {
    for (let x = 0; x < TILE; x += 1) pixels.push(sheet.at(column * TILE + x, row * TILE + y).join());
  }
  return pixels.join(';');
}

/**
 * The sheet is drawn by `scripts/draw-raid-arena.mjs` and addressed by
 * `raidArenaSheet.ts` through the table the script writes beside it, so the
 * two can only disagree if one was changed alone: this reads the pieces back
 * out of the PNG.
 */
describe('THE RAID ARENA sheet', () => {
  it('is the size its table says', () => {
    expect([sheet.width, sheet.height]).toEqual([RAID_ARENA_SHEET.columns * TILE, RAID_ARENA_SHEET.rows * TILE]);
  });

  it.each(Object.entries(RAID_ARENA_PIECES))('draws %s where its table says, and the collision is read off the art', (_name, piece) => {
    for (let y = 0; y < piece.height; y += 1) {
      for (let x = 0; x < piece.width; x += 1) {
        const ink = inkIn(piece.column + x, piece.row + y) / (TILE * TILE);
        const kind = piece.cells[y][x];
        const where = `cell ${x},${y}`;
        if (kind === ' ') expect(ink, where).toBe(0);
        // Thinly drawn: walked over, or on the colosseum's far side, against the wood.
        if (kind === '.' || kind === '^') expect([where, ink > 0 && ink < 0.1]).toEqual([where, true]);
        if (kind === '#') expect(ink, where).toBeGreaterThanOrEqual(0.1);
      }
    }
  });

  it('is the harbour\'s Arena, solid where it is drawn thickly, open at its tunnel, the three middle tiles of the colosseum\'s foot', () => {
    expect(BASE_TILESET.props.raidArena).toBe(RAID_ARENA_BUILDING);
    const piece = RAID_ARENA_PIECES.arena;
    expect([RAID_ARENA_BUILDING.width, RAID_ARENA_BUILDING.height]).toEqual([piece.width, piece.height]);
    const foot = COLOSSEUM_IN_PIECE.y + COLOSSEUM_IN_PIECE.height - 1;
    const middle = COLOSSEUM_IN_PIECE.x + Math.floor(COLOSSEUM_IN_PIECE.width / 2);
    expect(TUNNEL_CELLS).toEqual([
      [middle - 1, foot],
      [middle, foot],
      [middle + 1, foot],
    ]);
    const tunnel = new Set(TUNNEL_CELLS.map(([x, y]) => `${x},${y}`));
    const wrong = RAID_ARENA_BUILDING.cells.flatMap((cell, index) => {
      const x = index % piece.width;
      const y = Math.floor(index / piece.width);
      const kind = piece.cells[y][x];
      const solid = (kind === '#' || kind === '^') && !tunnel.has(`${x},${y}`);
      const drawn = kind !== ' ';
      return cell.solid === solid && cell.tile >= 0 === drawn ? [] : [`${x},${y}`];
    });
    expect(wrong).toEqual([]);
  });

  it('stands the colosseum symmetric about its tunnel, to the pixel, above the statues', () => {
    // The two AERODACTYL reach up to its arches; above them the building's
    // outline is mirrored exactly about the line between its two middle
    // pixels. Its colours are not: the light comes from the top left.
    const piece = RAID_ARENA_PIECES.arena;
    const left = (piece.column + COLOSSEUM_IN_PIECE.x) * TILE;
    const width = COLOSSEUM_IN_PIECE.width * TILE;
    const differs: string[] = [];
    for (let y = 0; y < 8 * TILE; y += 1) {
      for (let x = 0; x < width / 2; x += 1) {
        const a = sheet.at(left + x, piece.row * TILE + y)[3] > 0;
        const b = sheet.at(left + width - 1 - x, piece.row * TILE + y)[3] > 0;
        if (a !== b) differs.push(`${x},${y}`);
      }
    }
    // The flags on the far parapet fly to the east, all of them.
    expect(differs.length).toBeLessThan(width * 8 * TILE * 0.01);
  });

  it('lights its fire bowls with four frames of flame on the harbour\'s own clock', () => {
    expect(FIRE_BOWL.brim?.tiles).toEqual([FIRE_BOWL_ANIMATION.still]);
    const frames = FIRE_BOWL_ANIMATION.frames.map((frame) => tileAt(frame));
    expect(new Set(frames).size).toBe(4);
    expect(animatedTileAt(FIRE_BOWL_ANIMATION.still, FIRE_BOWL_ANIMATION.frameMs)).toBe(FIRE_BOWL_ANIMATION.frames[1]);
  });

  it('draws the stands\' crowd as three layers the colosseum\'s size, each fuller than the last', () => {
    const crowd = png(RAID_ARENA_CROWD_SHEET.imagePath);
    expect([crowd.width, crowd.height]).toEqual([
      RAID_ARENA_CROWD_SHEET.frameWidth * RAID_ARENA_CROWD_SHEET.frames,
      RAID_ARENA_CROWD_SHEET.frameHeight,
    ]);
    expect([RAID_ARENA_CROWD_SHEET.frameWidth, RAID_ARENA_CROWD_SHEET.frameHeight]).toEqual([
      COLOSSEUM_IN_PIECE.width * TILE,
      COLOSSEUM_IN_PIECE.height * TILE,
    ]);
    const people = Array.from({ length: RAID_ARENA_CROWD_SHEET.frames }, (_, frame) => {
      let inked = 0;
      for (let y = 0; y < crowd.height; y += 1) {
        for (let x = 0; x < RAID_ARENA_CROWD_SHEET.frameWidth; x += 1) {
          if (crowd.at(frame * RAID_ARENA_CROWD_SHEET.frameWidth + x, y)[3] > 0) inked += 1;
        }
      }
      return inked;
    });
    expect(people[0]).toBeGreaterThan(0);
    expect(people[1]).toBeGreaterThan(people[0]);
    expect(people[2]).toBeGreaterThan(people[1]);
  });
});
