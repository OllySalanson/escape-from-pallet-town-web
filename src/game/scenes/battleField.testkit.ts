/**
 * A fight's field as a picture, made the way `BattleScene` makes it - the same
 * backdrop (`singleBattleBackdrop`/`doubleBattleBackdrop`, carried to the
 * screen's edges by `widenedBackdrop` and drawn at 320 / 255 by 180 / 143),
 * each Pokémon's own picture at the scale and seat the scene stands it at
 * (`combatantSpot`, `seatedSpriteY`), and the plates and the panel drawn over
 * them - so a test can ask where every species stands against the pixels of
 * the platform under it, and `tools/battle/contactSheet.mts` can draw every
 * species on its platform for a person to look through.
 *
 * Everything is in the battle's own composition: 320x240, with the widest and
 * tallest screen (400x256) reaching 40 pixels past each side and 8 under and
 * over it.
 */
import { readFileSync } from 'node:fs';
import { BASE_STAGE_HEIGHT, BASE_STAGE_WIDTH, MAX_STAGE_HEIGHT, MAX_STAGE_WIDTH } from '../display/stage';
import { decodePng, type PngPixels } from '../testing/pngPixels';
import {
  BACKDROP_SIDE,
  BACKDROP_SKY,
  DOUBLE_PLAYER_PLATFORM,
  FOE_PLATFORM,
  SINGLE_FOE_PLATFORM,
  SINGLE_PLAYER_PLATFORM,
  doubleBattleBackdrop,
  platformRowMask,
  singleBattleBackdrop,
  widenedBackdrop,
  type RgbaImage,
} from './battleBackdrop';
import { battlePanelFrame, combatantSpot, seatedSpriteY, statusPlateLayout, type SpotLayout } from './battlePresentation';

export type Side = 'player' | 'enemy';

/** The art as the scene crops it (`GRASS_BACKDROP_ART`): the file without its top row, 255x143. */
const ART = { y: 1, width: 255, height: 143 } as const;
/** How far down the field the art reaches (`GRASS_BACKDROP_DEPTH`). */
const ART_DEPTH = 180;
export const ACROSS = BASE_STAGE_WIDTH / ART.width;
export const DOWN = ART_DEPTH / ART.height;

let grassArt: RgbaImage | undefined;
/** The battle backdrop's art, as the scene crops it. */
export const backdropArt = (): RgbaImage => {
  if (!grassArt) {
    const png = decodePng(readFileSync('public/assets/battle/background-grass.png'));
    const data = new Uint8ClampedArray(ART.width * ART.height * 4);
    for (let y = 0; y < ART.height; y += 1) {
      for (let x = 0; x < ART.width; x += 1) {
        data.set(png.at(x, y + ART.y), (y * ART.width + x) * 4);
      }
    }
    grassArt = { width: ART.width, height: ART.height, data };
  }
  return grassArt;
};

const pictures = new Map<string, PngPixels>();
/** A Pokémon's battle picture as the game ships it: `public/assets/pokemon/[shiny/]{front,back}/<dexId>.png`. */
export const picturePath = (view: 'front' | 'back', dexId: number, shiny = false): string =>
  `public/assets/pokemon/${shiny ? 'shiny/' : ''}${view}/${dexId}.png`;
export const battlePicture = (view: 'front' | 'back', dexId: number, shiny = false): PngPixels => {
  const path = picturePath(view, dexId, shiny);
  let picture = pictures.get(path);
  if (!picture) {
    picture = decodePng(readFileSync(path));
    pictures.set(path, picture);
  }
  return picture;
};

/** The rows and columns a picture actually draws on, by its own alpha. */
export interface PictureBounds {
  readonly top: number;
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
  /** The columns its lowest row draws on. */
  readonly lowestRow: readonly number[];
  /** How many of its pixels are drawn at all. */
  readonly drawn: number;
}

export const pictureBounds = (picture: PngPixels): PictureBounds => {
  let top = picture.height;
  let bottom = -1;
  let left = picture.width;
  let right = -1;
  let drawn = 0;
  for (let y = 0; y < picture.height; y += 1) {
    for (let x = 0; x < picture.width; x += 1) {
      if (picture.at(x, y)[3] > 0) {
        drawn += 1;
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
        left = Math.min(left, x);
        right = Math.max(right, x);
      }
    }
  }
  const lowestRow: number[] = [];
  for (let x = 0; bottom >= 0 && x < picture.width; x += 1) {
    if (picture.at(x, bottom)[3] > 0) {
      lowestRow.push(x);
    }
  }
  return { top, bottom, left, right, lowestRow, drawn };
};

/** One Pokémon on the field: its picture, and the frame's top-left and scale where the scene draws it. */
export interface SeatedPicture {
  readonly side: Side;
  readonly slot: number;
  readonly dexId: number;
  readonly picture: PngPixels;
  readonly spot: SpotLayout;
  /** The 64x64 frame's top-left corner on the field (the sprite is drawn about its centre). */
  readonly frameLeft: number;
  readonly frameTop: number;
  readonly scale: number;
}

/** Where the scene draws this Pokémon: the frame centred on `seatedSpriteY`, at its spot's scale. */
export const seatPicture = (side: Side, slot: number, unitCount: number, dexId: number, shiny = false): SeatedPicture => {
  const spot = combatantSpot(side, slot, unitCount);
  const picture = battlePicture(side === 'player' ? 'back' : 'front', dexId, shiny);
  const y = seatedSpriteY(spot, side, dexId);
  return {
    side,
    slot,
    dexId,
    picture,
    spot,
    frameLeft: spot.x - (picture.width / 2) * spot.scale,
    frameTop: y - (picture.height / 2) * spot.scale,
    scale: spot.scale,
  };
};

/** Where a seated picture's drawn pixels reach on the field: its top, its lowest edge, its sides. */
export interface FieldExtent {
  readonly top: number;
  /** The bottom edge of the picture's lowest drawn row: its feet, or a back picture's cut. */
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
}

export const fieldExtent = (seated: SeatedPicture): FieldExtent => {
  const bounds = pictureBounds(seated.picture);
  return {
    top: seated.frameTop + bounds.top * seated.scale,
    bottom: seated.frameTop + (bounds.bottom + 1) * seated.scale,
    left: seated.frameLeft + bounds.left * seated.scale,
    right: seated.frameLeft + (bounds.right + 1) * seated.scale,
  };
};

/** A rectangle on the field drawn over the Pokémon: a plate, or the panel. */
export interface Cover {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** The panel, on the narrowest and shortest screen, where it covers least (`battlePanelFrame`). */
export const PANEL_COVER: Cover = battlePanelFrame({ width: BASE_STAGE_WIDTH, height: BASE_STAGE_HEIGHT });

/** Everything drawn over the Pokémon in a fight of this size: every plate in play, and the panel. */
export const coversFor = (unitCount: number): readonly Cover[] => {
  const plates: Cover[] = [];
  for (const side of ['enemy', 'player'] as const) {
    for (let slot = 0; slot < unitCount; slot += 1) {
      const { x, y, width, height } = statusPlateLayout(side, slot, unitCount);
      plates.push({ x, y, width, height });
    }
  }
  return [...plates, PANEL_COVER];
};

export const covered = (covers: readonly Cover[], x: number, y: number): boolean =>
  covers.some((cover) => x >= cover.x && x < cover.x + cover.width && y >= cover.y && y < cover.y + cover.height);

/** The platforms on a fight's field, by where each copy of the foe's platform was stamped in the art. */
export const platformsFor = (unitCount: number): Readonly<Record<Side, { readonly left: number; readonly top: number }>> =>
  unitCount > 1
    ? { enemy: { left: FOE_PLATFORM.left, top: FOE_PLATFORM.top }, player: DOUBLE_PLAYER_PLATFORM }
    : { enemy: SINGLE_FOE_PLATFORM, player: SINGLE_PLAYER_PLATFORM };

/** A platform on the field, in the composition's pixels: its rim's top and bottom and its sides. */
export interface PlatformExtent {
  readonly rimTop: number;
  readonly rimBottom: number;
  readonly left: number;
  readonly right: number;
  /** Whether a point on the field is on this platform's own pixels (`platformRowMask`, moved to where it was stamped). */
  contains(x: number, y: number): boolean;
}

export const platformExtent = (at: { readonly left: number; readonly top: number }): PlatformExtent => {
  const art = backdropArt();
  const dx = at.left - FOE_PLATFORM.left;
  const dy = at.top - FOE_PLATFORM.top;
  const masks = new Map<number, readonly boolean[]>();
  const maskOf = (row: number): readonly boolean[] => {
    let mask = masks.get(row);
    if (!mask) {
      mask = platformRowMask(art, row);
      masks.set(row, mask);
    }
    return mask;
  };
  return {
    rimTop: (FOE_PLATFORM.rimTop + dy) * DOWN,
    rimBottom: Math.min(FOE_PLATFORM.bottom + dy + 1, art.height) * DOWN,
    left: (FOE_PLATFORM.left + dx) * ACROSS,
    right: (FOE_PLATFORM.right + dx + 1) * ACROSS,
    contains: (x, y) => {
      const ax = Math.floor(x / ACROSS) - dx;
      const ay = Math.floor(y / DOWN) - dy;
      if (ay < FOE_PLATFORM.top || ay > FOE_PLATFORM.bottom || ay + dy >= art.height) {
        return false;
      }
      if (ax < FOE_PLATFORM.left || ax > FOE_PLATFORM.right) {
        return false;
      }
      return maskOf(ay)[ax - FOE_PLATFORM.left];
    },
  };
};

/**
 * The drawn pixels of a seated picture, sampled nearest as the scene's
 * `pixelArt` draws it: the field pixel whose centre falls in a picture pixel
 * takes that pixel. Calls `each` with every field pixel the picture draws.
 */
export const forEachDrawnPixel = (
  seated: SeatedPicture,
  each: (x: number, y: number, colour: readonly [number, number, number, number]) => void,
): void => {
  const { picture, frameLeft, frameTop, scale } = seated;
  const fromX = Math.floor(frameLeft);
  const toX = Math.ceil(frameLeft + picture.width * scale);
  const fromY = Math.floor(frameTop);
  const toY = Math.ceil(frameTop + picture.height * scale);
  for (let y = fromY; y < toY; y += 1) {
    const v = Math.floor((y + 0.5 - frameTop) / scale);
    if (v < 0 || v >= picture.height) {
      continue;
    }
    for (let x = fromX; x < toX; x += 1) {
      const u = Math.floor((x + 0.5 - frameLeft) / scale);
      if (u < 0 || u >= picture.width) {
        continue;
      }
      const colour = picture.at(u, v);
      if (colour[3] > 0) {
        each(x, y, colour);
      }
    }
  }
};

/** A picture of the field, RGBA, in the composition's pixels from (`originX`, `originY`). */
export interface FieldPicture {
  readonly width: number;
  readonly height: number;
  readonly originX: number;
  readonly originY: number;
  readonly data: Uint8ClampedArray;
}

const PLATE_PAPER = [248, 248, 232] as const;
const PLATE_INK = [64, 64, 64] as const;
const PANEL_PAPER = [255, 255, 255] as const;

/**
 * The whole field for these Pokémon, as the widest screen shows it: the
 * backdrop, the foe side then the player side, then each plate as a framed
 * blank and the panel. The plates carry no words - this is a picture of where
 * things stand, not of what they say.
 */
export const drawField = (seated: readonly SeatedPicture[], unitCount: number): FieldPicture => {
  const width = MAX_STAGE_WIDTH;
  const height = MAX_STAGE_HEIGHT;
  const originX = -(MAX_STAGE_WIDTH - BASE_STAGE_WIDTH) / 2;
  const originY = -(MAX_STAGE_HEIGHT - BASE_STAGE_HEIGHT) / 2;
  const data = new Uint8ClampedArray(width * height * 4);
  const art = backdropArt();
  const field = unitCount > 1 ? doubleBattleBackdrop(art) : singleBattleBackdrop(art);
  const wide = widenedBackdrop(field);
  const put = (x: number, y: number, colour: readonly number[]): void => {
    const px = x - originX;
    const py = y - originY;
    if (px >= 0 && px < width && py >= 0 && py < height) {
      data.set([colour[0], colour[1], colour[2], 255], (py * width + px) * 4);
    }
  };
  for (let py = 0; py < height; py += 1) {
    for (let px = 0; px < width; px += 1) {
      const wx = Math.floor((px + originX + 0.5) / ACROSS) + BACKDROP_SIDE;
      const wy = Math.floor((py + originY + 0.5) / DOWN) + BACKDROP_SKY;
      const inside = wx >= 0 && wx < wide.width && wy >= 0 && wy < wide.height;
      const at = (wy * wide.width + wx) * 4;
      put(px + originX, py + originY, inside ? [wide.data[at], wide.data[at + 1], wide.data[at + 2]] : [0, 0, 0]);
    }
  }
  const order = [...seated].sort((a, b) => (a.side === b.side ? a.slot - b.slot : a.side === 'enemy' ? -1 : 1));
  for (const each of order) {
    forEachDrawnPixel(each, (x, y, colour) => put(x, y, colour));
  }
  for (const cover of coversFor(unitCount)) {
    const panel = cover === PANEL_COVER;
    // The panel as this picture's screen frames it, a few pixels in from its edges.
    const rect = panel ? battlePanelFrame({ width, height }) : cover;
    for (let y = rect.y; y < rect.y + rect.height; y += 1) {
      for (let x = rect.x; x < rect.x + rect.width; x += 1) {
        const edge = y === rect.y || y === rect.y + rect.height - 1 || x === rect.x || x === rect.x + rect.width - 1;
        put(x, y, edge ? PLATE_INK : panel ? PANEL_PAPER : PLATE_PAPER);
      }
    }
  }
  return { width, height, originX, originY, data };
};
