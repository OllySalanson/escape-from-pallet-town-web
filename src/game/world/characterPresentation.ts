import type { Direction } from '../movement/gridMovement';
import {
  CHARACTER_FRAME_WIDTH,
  CHARACTER_HEAD_PIXEL_Y,
  CHARACTER_SHEET_COLUMNS,
  getIdleFrame,
} from '../playerFrames';
import {
  CHARACTER_DESIGN_SHEET_COLUMNS,
  characterDesignTextureKey,
  isCastCharacterDesign,
  type CharacterDesignId,
} from './characterDesigns';

/**
 * Every overworld figure - the player, townsfolk, trainers and the hunter - is
 * drawn from the single `character` sprite sheet, so the art alone can never
 * say which one is you. A stationary player standing beside a townsperson was
 * genuinely indistinguishable, and was once read as a missing player sprite.
 *
 * Two rules fix that, and both hold while standing still:
 *  - role tinting: the player is the only figure in the sheet's true colours;
 *  - the player marker: the player is the only figure carrying it.
 *
 * An authored figure can now name a design of its own from
 * `characterDesigns.ts`, and one that does is drawn from that sheet in its own
 * colours: a multiply tint over finished art only muddies it, and the design
 * already says what the tint was standing in for. The first rule is unchanged
 * where it matters - no other figure is ever the player's sheet in the player's
 * colours - because a figure with no design is still tinted, and the designs
 * cut for the player are refused on every other role.
 *
 * The values live here rather than in `WorldScene` so the rules are assertable
 * without a running Phaser scene, the way `battlePresentation.ts` is.
 */

/** The sheet every figure without a design of its own is drawn from. */
export const SHARED_CHARACTER_TEXTURE = 'character';

export const WORLD_CHARACTER_ROLES = ['player', 'npc', 'trainer', 'hunter'] as const;

export type WorldCharacterRole = (typeof WORLD_CHARACTER_ROLES)[number];

export interface WorldCharacterLook {
  /** Multiply tint applied to the shared sheet, or null for its true colours. */
  readonly tint: number | null;
  /** Whether the persistent "this is you" marker is drawn on this character. */
  readonly marked: boolean;
}

/** A look resolved against a design: everything a scene needs to draw the figure. */
export interface WorldCharacterAppearance extends WorldCharacterLook {
  readonly textureKey: string;
  /** Frames across `textureKey`, which is what turns a facing into a frame. */
  readonly sheetColumns: number;
}

/**
 * Townsfolk are shaded rather than recoloured - a cool, gentle wash that reads
 * as background at a glance. A heavier tint turned their faces grey and looked
 * like broken art, and would in any case compete with the amber trainer and
 * red hunter, which are warnings and must stay the loudest figures on screen.
 */
export const WORLD_CHARACTER_LOOKS: Record<WorldCharacterRole, WorldCharacterLook> = {
  player: { tint: null, marked: true },
  npc: { tint: 0xc6d1e2, marked: false },
  trainer: { tint: 0xfbbf24, marked: false },
  hunter: { tint: 0xef4444, marked: false },
};

export function getWorldCharacterLook(role: WorldCharacterRole): WorldCharacterLook {
  return WORLD_CHARACTER_LOOKS[role];
}

/**
 * How a figure is drawn. With no design it is the shared sheet under its role's
 * tint, exactly as before. With one it is that design untinted - and still
 * unmarked, because the marker belongs to the role and not to the art.
 */
export function getWorldCharacterAppearance(
  role: WorldCharacterRole,
  design?: CharacterDesignId,
): WorldCharacterAppearance {
  const look = getWorldCharacterLook(role);
  if (design === undefined) {
    return { ...look, textureKey: SHARED_CHARACTER_TEXTURE, sheetColumns: CHARACTER_SHEET_COLUMNS };
  }

  if (role !== 'player' && !isCastCharacterDesign(design)) {
    throw new Error(`${design} is the player's design and cannot be worn by a ${role}`);
  }

  return {
    tint: null,
    marked: look.marked,
    textureKey: characterDesignTextureKey(design),
    sheetColumns: CHARACTER_DESIGN_SHEET_COLUMNS,
  };
}

/** The standing frame for a facing, on whichever sheet the figure is drawn from. */
export function worldCharacterIdleFrame(
  appearance: WorldCharacterAppearance,
  facing: Direction,
): number {
  return getIdleFrame(facing, appearance.sheetColumns);
}

/** Phaser's identity multiply: the sheet drawn in its own colours. */
export const NO_TINT = 0xffffff;

export function worldCharacterTint(role: WorldCharacterRole): number {
  return getWorldCharacterLook(role).tint ?? NO_TINT;
}

/**
 * `--player-mark` from `src/style.css`, and used nowhere else in the
 * overworld: extraction is green and red, loot amber, caches and the field kit
 * blue. Nothing else on the map can be mistaken for it, and it is not an alarm
 * colour. It was the menus' accent until the menus took the round-3 look (gold
 * is their chosen thing, and gold on the map is loot).
 */
export const PLAYER_MARKER_COLOUR = 0x55d6be;

/** Behind the accent, so the mark holds on sand, grass and water alike. */
export const PLAYER_MARKER_SHADE_COLOUR = 0x0d2b2c;

/**
 * Figures sort at `2 + tile y / 1000` and world markers at `3 + tile y / 1000`,
 * so the head mark sits just under 3: above every figure any map can hold, and
 * below every marker, so it can neither be buried by a neighbour nor hide an
 * objective - which is what keeps the player findable when a figure stands in
 * front of them.
 */
export const PLAYER_MARKER_DEPTH = 2.999;

export interface MarkerRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface MarkerLayer {
  readonly colour: number;
  readonly alpha: number;
  readonly rects: readonly MarkerRect[];
}

/**
 * The head mark is centred on the tile, not on the figure: the sprite's own
 * centre shifts by a pixel between facings, and it is the tile the player is
 * standing on that the mark is pointing at. Every row is therefore an even
 * width, so the chevron stays symmetric about the seam at the tile's middle.
 */
const CENTRE_X = CHARACTER_FRAME_WIDTH / 2;
/** Clear of the hair by its own outline, close enough to belong to the figure. */
const CHEVRON_TIP_Y = CHARACTER_HEAD_PIXEL_Y - 3;
const CHEVRON_TOP_WIDTH = 8;

function row(y: number, width: number): MarkerRect {
  return { x: CENTRE_X - width / 2, y, width, height: 1 };
}

/** Rows shrinking by two, so the chevron narrows to a blunt point at the tip. */
function chevronRows(): MarkerRect[] {
  const rows: MarkerRect[] = [];
  for (let width = CHEVRON_TOP_WIDTH; width >= 2; width -= 2) {
    rows.push(row(CHEVRON_TIP_Y - (width - 2) / 2, width));
  }
  return rows;
}

/**
 * The one-pixel halo around a pixel shape: every four-neighbour of a filled
 * pixel that is not itself filled. Drawing the chevron's edge as the outline of
 * the chevron keeps the mark crisp at any zoom without hand-authoring a second
 * set of rows.
 */
export function outlineRects(rects: readonly MarkerRect[]): MarkerRect[] {
  const filled = new Set<string>();
  for (const rect of rects) {
    for (let y = rect.y; y < rect.y + rect.height; y += 1) {
      for (let x = rect.x; x < rect.x + rect.width; x += 1) {
        filled.add(`${x},${y}`);
      }
    }
  }

  const outline = new Set<string>();
  for (const key of filled) {
    const [x, y] = key.split(',').map(Number);
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const neighbour = `${x + dx},${y + dy}`;
      if (!filled.has(neighbour)) {
        outline.add(neighbour);
      }
    }
  }

  return [...outline]
    .map((key) => key.split(',').map(Number))
    .map(([x, y]) => ({ x, y, width: 1, height: 1 }))
    .sort((a, b) => a.y - b.y || a.x - b.x);
}

/**
 * The marker, in sprite-frame pixels: x from the left edge of the 16x32 frame,
 * y from its top, so it is drawn by offsetting from the player sprite's own
 * position. Each layer is painted in order, back to front.
 *
 * One mark, over the head, and nothing at the feet. There used to be a teal
 * ring under the boots as well (#73, when every figure was the one shared
 * sheet), painted over the sprite so it cut the player's feet off; once the
 * player wore a look of their own and stood among designed figures, all it
 * said was "a blue circle under you", which FireRed never draws (the captain,
 * 2026-11-05). The chevron is drawn over every figure, so it is the mark that
 * still finds the player when somebody stands in front of them. It is not
 * animated: it travels with the player, so it needs no motion of its own to be
 * found, and a pulse under a closing hunter would only add noise.
 */
export const PLAYER_MARKER_HEAD_LAYERS: readonly MarkerLayer[] = [
  { colour: PLAYER_MARKER_SHADE_COLOUR, alpha: 0.85, rects: outlineRects(chevronRows()) },
  { colour: PLAYER_MARKER_COLOUR, alpha: 1, rects: chevronRows() },
];

/** How far the head mark stands above the player's hair, its outline included: room for a caption over them to leave. */
export const PLAYER_MARKER_RISE =
  CHARACTER_HEAD_PIXEL_Y - Math.min(...PLAYER_MARKER_HEAD_LAYERS.flatMap((layer) => layer.rects.map((rect) => rect.y)));

/** Where a figure is drawn: the top-left of its frame, as the player's sprite is placed. */
export interface FigurePlace {
  readonly x: number;
  readonly y: number;
}

/**
 * Whether the head mark would sit on somebody's face: a figure standing in the
 * tile directly above the player, which is where the chevron is drawn. It is
 * exactly where a player stands to talk to anyone north of them, and painted
 * over every figure the chevron covered their face for the whole conversation.
 *
 * Hiding it there costs nothing. The mark exists for a figure standing in
 * *front* of the player, which covers them; a figure to the north sorts behind
 * the player, so the player's own sprite is drawn whole over theirs and is as
 * findable as it ever is. Positions are the sprites' own, so a figure partway
 * through a step (a townsperson's beat, a trainer walking up) counts once it is
 * mostly in that tile.
 */
export function headMarkCoversSomebody(
  player: FigurePlace,
  figures: Iterable<FigurePlace>,
  tileSize: number,
): boolean {
  for (const figure of figures) {
    const across = Math.abs(figure.x - player.x);
    const above = player.y - figure.y;
    if (across < tileSize / 2 && above > tileSize / 2 && above < tileSize * 1.5) {
      return true;
    }
  }
  return false;
}
