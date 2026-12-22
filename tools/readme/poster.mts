/**
 * The game in one picture: TEAM PLANET's ship over the evening, with the town
 * they took stood round its ring, and whoever is going after it underneath.
 * Every part is the game's own - the ship and the sky off the films
 * (`src/game/film/`), the houses off the harbour's tiles, the name as the title
 * letters it - so it is drawn with no browser and can be drawn again.
 */
import { BASE_TILESET } from '../../src/game/base/baseTileset';
import { DUSK_CLOUD, GOLD_CLOUD, pour } from '../../src/game/film/cloud';
import { drawSkyline, drawStars, duskSky, skyline, SKYLINE_HEIGHT } from '../../src/game/film/duskSky';
import { standFollower, standPerson } from '../../src/game/film/figures';
import { setLine, stampedWords, stampRound, TITLE_LETTERING } from '../../src/game/film/letters';
import { PIKACHU_SHEET } from '../../src/game/film/loot';
import { bar, blank, clamp, disc, ink, lay, type Picture } from '../../src/game/film/pixels';
import { drawShip, ridingAt } from '../../src/game/film/planetShip';
import { drawTiles } from '../../src/game/film/tiles';
import { NAME_EDGE, NAME_SIZE, OVERLINE_FILL, OVERLINE_SIZE } from '../../src/game/ui/titleLettering';
import { sheet } from '../film/sheets.mts';

type PropName = keyof typeof BASE_TILESET.props;

/** FireRed's lawn, and the shadow and the light on it. */
const GRASS: ReadonlySet<number> = new Set(['#70c8a0', '#40b088', '#88d8b8', '#a0e0c0'].map(ink));

/** One of the harbour's own things as a picture, with the row of it that is drawn over its own footprint. */
function thing(name: PropName): Picture {
  const { width, height, cells, brim } = BASE_TILESET.props[name];
  const over = brim ? 1 : 0;
  const tiles = Array.from({ length: height + over }, (_row, row) => Array.from({ length: width }, (_cell, column) => (row < over ? (brim!.tiles[column] ?? -1) : (cells[(row - over) * width + column]?.tile ?? -1))));
  const picture = drawTiles(sheet, BASE_TILESET.sources, [{ tiles, tints: tiles.map((row) => row.map(() => -1)) }], { left: 0, top: 0, width, height: height + over });
  // Lifted off its lawn: the grass its tiles are drawn on goes, in from the edges.
  const at = (x: number, y: number): number => y * picture.width + x;
  const edge: number[] = [];
  for (let x = 0; x < picture.width; x += 1) edge.push(at(x, 0), at(x, picture.height - 1));
  for (let y = 0; y < picture.height; y += 1) edge.push(at(0, y), at(picture.width - 1, y));
  while (edge.length > 0) {
    const pixel = edge.pop()!;
    if (GRASS.has(picture.data[pixel])) {
      picture.data[pixel] = 0;
      const x = pixel % picture.width;
      if (x > 0) edge.push(pixel - 1);
      if (x < picture.width - 1) edge.push(pixel + 1);
      if (pixel >= picture.width) edge.push(pixel - picture.width);
      if (pixel < picture.data.length - picture.width) edge.push(pixel + picture.width);
    }
  }
  return picture;
}

/** A thing at half its size, each pixel the middle of the four it stands for, with whatever was see-through still so. */
function half(from: Picture): Picture {
  const to = blank(from.width >> 1, from.height >> 1);
  for (let y = 0; y < to.height; y += 1) {
    for (let x = 0; x < to.width; x += 1) {
      const four = [0, 1, from.width, from.width + 1].map((step) => from.data[y * 2 * from.width + x * 2 + step]).filter((pixel) => pixel !== 0);
      if (four.length >= 2) {
        const middle = (shift: number): number => Math.round(four.reduce((sum, pixel) => sum + ((pixel >>> shift) & 0xff), 0) / four.length);
        to.data[y * to.width + x] = (0xff000000 | (middle(16) << 16) | (middle(8) << 8) | middle(0)) >>> 0;
      }
    }
  }
  return to;
}

/** Where each thing is stood: how far round the ring, 0 its right-hand end and on round by the front, and how near its edge. */
interface Stood {
  readonly name: PropName;
  readonly at: number;
  readonly off?: number;
}
const TOWN: readonly Stood[] = [
  { name: 'greatLibrary', at: 0.615 }, { name: 'treeAlt', at: 0.565 }, { name: 'billsCottage', at: 0.92 }, { name: 'treeAlt', at: 0.86 }, { name: 'workshop', at: 0.985 },
  { name: 'oakLab', at: 0.49 }, { name: 'pokemonCentre', at: 0.39 }, { name: 'promenadeLamp', at: 0.33 }, { name: 'boutique', at: 0.115 }, { name: 'bolthole', at: 0.03 }, { name: 'pine', at: 0.44 }, { name: 'promenadeLamp', at: 0.17 }, { name: 'pineAlt', at: 0.075 },
];

export interface PosterLook {
  readonly width: number;
  readonly height: number;
  readonly radius: number;
  readonly ship: { readonly x: number; readonly y: number };
  readonly nameY: number;
  /** What there is no room for on a small one. */
  readonly without?: readonly PropName[];
  /** The top of the hill they are stood on. */
  readonly hill?: { readonly x: number; readonly y: number };
  /** How far down the town's roofs are let. */
  readonly roofs?: number;
  readonly ms?: number;
}

export function poster({ width, height, radius, ship, nameY, hill, roofs = 14, without = [], ms = 2600 }: PosterLook): Picture {
  const screen = blank(width, height);
  lay(screen, duskSky(width, height), 0, 0);
  drawStars(screen, ms, height * 0.6);
  const warm = (x: number, y: number): number => clamp(1.2 - Math.hypot(x - ship.x, (y - ship.y) * 1.3) / (radius * 2.3));
  pour(screen, { ms, cover: (x, y) => clamp(1 - Math.abs(y - ship.y * 0.8) / (radius * 0.9)) * clamp(Math.abs(x - ship.x) / (radius * 2.2) - 0.35) * 0.9, colours: DUSK_CLOUD, lit: { colours: GOLD_CLOUD, amount: warm } });
  const stand = (stood: Stood): void => {
    const at = ridingAt(stood.at, 0, radius, stood.off);
    const picture = half(thing(stood.name));
    lay(screen, picture, Math.round(ship.x + at.x - picture.width / 2), Math.round(ship.y + at.y - picture.height + 3));
  };
  const taken = TOWN.filter(({ name }) => !without.includes(name));
  const far = taken.filter(({ at }) => at >= 0.5).sort((a, b) => ridingAt(a.at, 0, radius).y - ridingAt(b.at, 0, radius).y);
  const near = taken.filter(({ at }) => at < 0.5).sort((a, b) => ridingAt(a.at, 0, radius).y - ridingAt(b.at, 0, radius).y);
  // The far half of the ring, what is on it, then the hull over them and the near half over that.
  drawShip(screen, ship.x, ship.y, radius, { ms: 0, lit: 1.1 });
  far.forEach(stand);
  const whole = blank(width, height);
  drawShip(whole, ship.x, ship.y, radius, { ms: 0, lit: 1.1 });
  const hullOnly = blank(width, height);
  drawShip(hullOnly, ship.x, ship.y, radius, { ms: 0, lit: 1.1, ringed: false });
  lay(screen, hullOnly, 0, 0);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      // Whatever of the ring is this side of its own middle line is in front.
      const lean = ship.y + (x - ship.x) * -0.2;
      if (y >= lean && whole.data[y * width + x] !== 0) screen.data[y * width + x] = whole.data[y * width + x];
    }
  }
  near.forEach(stand);
  const his = ridingAt(0.24, 0, radius);
  standFollower(screen, sheet(PIKACHU_SHEET), Math.round(ship.x + his.x), Math.round(ship.y + his.y + 4), { shadow: false });
  // Only its houses: THE RAID ARENA is behind the hill.
  const town = blank(width * 2, SKYLINE_HEIGHT);
  drawSkyline(town, skyline(width * 2), 0, () => false);
  lay(screen, town, 0, height - SKYLINE_HEIGHT + roofs, { cut: { x: Math.round(width * 0.54) + 66, y: 0, width: Math.round(width * 1.46) - 66, height: SKYLINE_HEIGHT } });
  pour(screen, { ms: ms * 1.6 + 9000, cover: (_x, y) => clamp(1 - Math.abs(y - (height - 24)) / 22) * 0.45, colours: DUSK_CLOUD, lit: { colours: GOLD_CLOUD, amount: warm } });
  // Whoever is going up there after it, on the last of the hill.
  if (hill) {
    disc(screen, hill.x, hill.y + 40, 74, 40, ink('#0b0719'));
    standFollower(screen, sheet({ kind: 'follower', species: 'charmander' }), hill.x - 11, hill.y + 3, { facing: 'up', shadow: false });
    standPerson(screen, sheet({ kind: 'person', design: 'protagonist-red' }), hill.x + 9, hill.y + 3, { facing: 'up', shadow: false });
  }
  // The name, as the title has it.
  const over = setLine('ESCAPE FROM', OVERLINE_SIZE);
  const overline = blank(over.width + 6, over.height + 8);
  over.glyphs.forEach((glyph) => stampRound(overline, glyph.ink, 2 + glyph.x, 2 + glyph.y, ink(NAME_EDGE), 2, 1));
  over.glyphs.forEach((glyph) => lay(overline, glyph.ink, 2 + glyph.x, 2 + glyph.y, { colour: ink(OVERLINE_FILL) }));
  lay(screen, overline, Math.round((width - overline.width) / 2), nameY);
  const name = stampedWords('PALLET TOWN', NAME_SIZE, TITLE_LETTERING);
  lay(screen, name, Math.round((width - name.width) / 2), nameY + over.height + 4);
  void bar;
  return screen;
}
