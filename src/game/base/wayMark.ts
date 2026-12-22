import type Phaser from 'phaser';
import { ARENA_MAT, ARENA_TILE } from './arenaHall';
import type { Direction, GridPosition } from '../movement/gridMovement';
import { CHARACTER_FEET_PIXEL_Y, CHARACTER_HEAD_PIXEL_Y } from '../playerFrames';
import { FLOOR_FURNITURE_DEPTH, HARBOUR_CLOUD_SPILL_DEPTH } from '../world/depths';

/**
 * The one thing a player is shown to do next, with no words: FireRed's floor
 * arrow, painted on the tile to stand on and pointing the way to face there -
 * at the keeper it is for, into a door, out over a room's mat - and blinking
 * as an exit mat's arrow does; while that tile is off the screen, the dialogue
 * box's small red arrow at the screen's edge, pointing the way to it; and
 * floor arrows up the hall's runner to the rail, a light running up them. The
 * runner's are there until the first raid has begun; the door's stays for a
 * newcomer's next two homecomings too (`showsTheWayToTheArena` in
 * `hub/firstRaid.ts`), and Oak's walks and Joy's floor put it on the spot
 * they lead to. It was a gold chevron stood over the spot, drawn at twice the
 * world's pixels, on a keeper's face or a thought; the captain said it "looks
 * really silly" (9 Dec 2026) and chose this from four looks shot in the game
 * (`docs/screens/way-mark-designs/`). Where each goes is a pure function of
 * the time and the view, so it is held by a test rather than by eye.
 */

type Inks = Readonly<Record<string, readonly [number, number, number]>>;

/** FireRed's floor arrow, pointing up: white, shaded down its right, outlined in the dark blue of its mats. */
const FLOOR_ARROW: readonly string[] = [
  '....D....',
  '...DWD...',
  '..DWWSD..',
  '.DWWWWSD.',
  'DDDWWSDDD',
  '..DWWSD..',
  '..DWWSD..',
  '..DDDDD..',
];
const FLOOR_INKS: Inks = { W: [248, 248, 248], S: [192, 200, 216], D: [56, 64, 88] };
const FLOOR_TEXTURE = 'way-mark-floor-arrow';
/** The same arrow unlit, on the runner while the light is on another: its own darker inks, never a see-through white that turned pink on the red carpet. */
const FLOOR_UNLIT_INKS: Inks = { W: [144, 152, 176], S: [112, 120, 144], D: [56, 64, 88] };
const FLOOR_UNLIT_TEXTURE = 'way-mark-floor-arrow-unlit';

/** The dialogue box's arrow, red, pointing up: the one at the screen's edge. */
const EDGE_ARROW: readonly string[] = [
  '....D....',
  '...DLD...',
  '..DLRRD..',
  '.DLRRRRD.',
  'DLRRRRRRD',
  'DDDDDDDDD',
];
const EDGE_INKS: Inks = { R: [232, 64, 48], L: [248, 152, 128], D: [112, 24, 16] };
const EDGE_TEXTURE = 'way-mark-edge-arrow';

/** A picture of so few pixels, once a game. Canvas, so no art file stands behind so small a thing. */
function ensureArt(scene: Phaser.Scene, key: string, rows: readonly string[], inks: Inks): string {
  if (!scene.textures.exists(key)) {
    const width = rows[0].length;
    const height = rows.length;
    const data = new Uint8ClampedArray(width * height * 4);
    rows.forEach((row, y) =>
      [...row].forEach((cell, x) => {
        const ink = inks[cell];
        if (ink) {
          data.set([...ink, 255], (y * width + x) * 4);
        }
      }),
    );
    const texture = scene.textures.createCanvas(key, width, height);
    texture?.context.putImageData(new ImageData(data, width, height), 0, 0);
    texture?.refresh();
  }
  return key;
}

/** The turn that points an arrow drawn pointing up each way. */
const ANGLE: Readonly<Record<Direction, number>> = { up: 0, right: 90, down: 180, left: 270 };

export interface ScreenRect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** How far inside the screen's edge the arrow there stands, and its hop: the dialogue box's, a pixel and back. */
const EDGE_CLEAR = 16;
const HOP_PX = 1;
const HOP_MS = 260;
/**
 * How much ground the edge arrow keeps between itself and a sign, caption or
 * plate it slides off. Slid to a pixel off the keys line's outline, it read as
 * the plate's own arrow rather than the way to go
 * (`docs/screens/edge-arrow-gap/`).
 */
const KEEP_OFF_GAP = 4;
/** The floor arrow's blink, as an exit mat's: shown for most of each beat and gone for the rest. */
const BLINK_MS = 700;
const BLINK_SHOWN_MS = 480;

/**
 * The edge arrow as it comes on: twice its size and bouncing, until it has been
 * up this long and the player has set off. Oak says they are free to explore
 * and goes, and for the first time there is nobody to follow: the newcomer
 * looked round for ten seconds with a red arrow nine pixels wide at the edge
 * of the screen (22 Dec 2026, finding 7; `docs/screens/arrow-calls/`). Once
 * they are on their way it is the small one it always was.
 */
export const ARROW_CALLS_MS = 4000;
const CALLING_SCALE = 2;
/** Its bounce, in the arrow's own small pixels in from the edge, a step at a time: up fast, over the top, and down. */
const BOUNCE_PX: readonly number[] = [0, 3, 5, 6, 6, 5, 3, 0, 0];
const BOUNCE_STEP_MS = 60;

/** Whether the edge arrow is still calling: up less than `ARROW_CALLS_MS`, or nobody has moved since it came. */
export const arrowCalls = (shownMs: number, setOff: boolean): boolean => shownMs < ARROW_CALLS_MS || !setOff;

/** Half of each arrow, standing pointing up: across it, and along the way it points. */
const FLOOR_HALF = { across: Math.ceil(FLOOR_ARROW[0].length / 2), along: FLOOR_ARROW.length / 2 } as const;
const EDGE_HALF = { long: Math.ceil(EDGE_ARROW[0].length / 2), short: EDGE_ARROW.length / 2 } as const;

/** The whole of the floor arrow on the spot's tile is on the screen. */
const isOnScreen = (spot: { readonly x: number; readonly y: number }, view: ScreenRect): boolean =>
  spot.x - FLOOR_HALF.across >= view.left &&
  spot.x + FLOOR_HALF.across <= view.left + view.width &&
  spot.y - FLOOR_HALF.along >= view.top &&
  spot.y + FLOOR_HALF.along <= view.top + view.height;

/** Where the way mark is this frame: on the spot's floor, in the world's pixels, or at the screen's edge, in the screen's. */
export type WayMarkPlace =
  | { readonly on: 'floor'; readonly x: number; readonly y: number; readonly angle: number; readonly shown: boolean }
  | { readonly on: 'edge'; readonly x: number; readonly y: number; readonly angle: number; readonly scale: number };

/**
 * The way mark for a spot in the world - the middle of its tile - and the way
 * to face on it: the floor arrow on the spot while the whole of it is on the
 * screen, pointing that way, else the red arrow at the screen's edge pointing
 * at the spot. Whole pixels, because anything else is a blurred one.
 *
 * On the floor it lies under everybody and every caption, so it is never on a
 * face or a thought: the chevron it replaced stood over the spot, on BROCK's
 * face at his feet (the second session's look) and on the READER's thought
 * beside her (the mid-game look, 9 Dec 2026). `keepOff` is what the edge
 * arrow never stands over: a sign it hid was a sign nobody read (playtest 51,
 * finding 12).
 */
export function wayMarkAt(
  spot: { readonly x: number; readonly y: number },
  face: Direction,
  view: ScreenRect,
  player: { readonly x: number; readonly y: number },
  elapsedMs: number,
  keepOff: readonly ScreenRect[] = [],
  still = false,
  edgeScale = 1,
  leaves: { readonly x: number; readonly y: number } | null = null,
  calling = false,
): WayMarkPlace {
  if (isOnScreen(spot, view)) {
    return { on: 'floor', x: Math.round(spot.x), y: Math.round(spot.y), angle: ANGLE[face], shown: still || elapsedMs % BLINK_MS < BLINK_SHOWN_MS };
  }
  // The edge arrow drawn `size` times over takes that much more room, and hops that much further.
  const size = edgeScale * (calling ? CALLING_SCALE : 1);
  const hopPx = calling ? Math.max(...BOUNCE_PX) * edgeScale : HOP_PX * edgeScale;
  const hop = still ? 0 : calling ? BOUNCE_PX[Math.floor(elapsedMs / BOUNCE_STEP_MS) % BOUNCE_PX.length] * edgeScale : Math.floor(elapsedMs / HOP_MS) % 2 === 0 ? 0 : hopPx;
  const signs = keepOff.map((rect): ScreenRect => ({ ...rect, left: rect.left - view.left, top: rect.top - view.top }));
  // Where the walk to the spot leaves the screen, the arrow stands there and
  // points out of it (`whereTheWalkLeaves`); with no walk known, at the
  // player's own height or column, pointing at the spot as the crow flies.
  const aim = leaves ?? spot;
  const beside = leaves ?? player;
  const dx = aim.x - player.x;
  const dy = aim.y - player.y;
  const offX = !leaves ? 0 : leaves.x < view.left ? -1 : leaves.x > view.left + view.width ? 1 : 0;
  const offY = !leaves ? 0 : leaves.y < view.top ? -1 : leaves.y > view.top + view.height ? 1 : 0;
  const across =
    offX !== 0 && offY === 0
      ? true
      : offY !== 0 && offX === 0
        ? false
        : Math.abs(dx) / Math.max(1, view.width) >= Math.abs(dy) / Math.max(1, view.height);
  const west = offX !== 0 ? offX < 0 : dx < 0;
  const north = offY !== 0 ? offY < 0 : dy < 0;
  // Whether it is clear is asked of the whole of its hop, from where it rests:
  // asked of where it is this frame, a caption a pixel off it was covered on
  // the way in and clear on the way out, and it hopped along the edge and back.
  const reach = EDGE_HALF.short * size + hopPx;
  const long = EDGE_HALF.long * size;
  if (across) {
    const rest = west ? EDGE_CLEAR : view.width - EDGE_CLEAR;
    const y = Math.round(Math.max(EDGE_CLEAR, Math.min(view.height - EDGE_CLEAR, beside.y - view.top)));
    return {
      on: 'edge',
      x: west ? rest + hop : rest - hop,
      y: slideClear(y, rest, long, reach, signs, 'top', view.height),
      angle: west ? ANGLE.left : ANGLE.right,
      scale: size,
    };
  }
  const rest = north ? EDGE_CLEAR : view.height - EDGE_CLEAR;
  const x = Math.round(Math.max(EDGE_CLEAR, Math.min(view.width - EDGE_CLEAR, beside.x - view.left)));
  return {
    on: 'edge',
    x: slideClear(x, rest, long, reach, signs, 'left', view.width),
    y: north ? rest + hop : rest - hop,
    angle: north ? ANGLE.up : ANGLE.down,
    scale: size,
  };
}

/**
 * Where a walk leaves the screen: the middle of the first tile of it that is
 * off the screen, in the world's pixels, or null for a walk that never leaves
 * it. `walk` is tiles, from where the player stands to the spot.
 *
 * The edge arrow pointed at the spot as the crow flies, and on FOSSIL AVENUE
 * the crow flies through a fire bowl and a statue's plinth: a player back on
 * CONTINUE with a walk of Oak's owed followed it two steps east into the bowl,
 * with the way round a dozen tiles down the carpet (the launch rounds, 11 Dec
 * 2026; `docs/screens/edge-arrow-walk/`). Standing where the walk goes off
 * the screen, it is followed by walking at it.
 */
export function whereTheWalkLeaves(
  walk: readonly { readonly x: number; readonly y: number }[],
  view: ScreenRect,
  tileSize: number,
): { readonly x: number; readonly y: number } | null {
  for (const tile of walk) {
    const x = tile.x * tileSize + tileSize / 2;
    const y = tile.y * tileSize + tileSize / 2;
    if (x < view.left || x > view.left + view.width || y < view.top || y > view.top + view.height) {
      return { x, y };
    }
  }
  return null;
}

/**
 * `wayMarkAt` with the world drawn `zoom` times over, as a room is on a phone
 * held upright (`harbourZoom.ts`): worked out in the screen's pixels, which the
 * edge arrow is drawn in, so it stands at the screen's own edge and beside the
 * player where they are drawn. Everything is given in the world's pixels, and
 * a floor answer comes back in them.
 *
 * And the edge arrow is drawn `zoom` times over too (`edgeArrowScale`), as the
 * floor arrow and everybody it points past are. At its own nine pixels on a
 * phone's 390, it was a quarter of the player's size and a millimetre and a
 * half across: home on CONTINUE with Oak's walk owed, it was the one thing on
 * the screen saying where to go, and it was missed twice in still pictures by
 * somebody looking for it (the launch rounds, 11 Dec 2026;
 * `docs/screens/edge-arrow-phone/`).
 */
export function wayMarkAtZoom(
  zoom: number,
  spot: { readonly x: number; readonly y: number },
  face: Direction,
  view: ScreenRect,
  player: { readonly x: number; readonly y: number },
  elapsedMs: number,
  keepOff: readonly ScreenRect[] = [],
  still = false,
  leaves: { readonly x: number; readonly y: number } | null = null,
  calling = false,
): WayMarkPlace {
  const scaled = (rect: ScreenRect): ScreenRect => ({ left: rect.left * zoom, top: rect.top * zoom, width: rect.width * zoom, height: rect.height * zoom });
  const at = wayMarkAt(
    { x: spot.x * zoom, y: spot.y * zoom },
    face,
    scaled(view),
    { x: player.x * zoom, y: player.y * zoom },
    elapsedMs,
    keepOff.map(scaled),
    still,
    edgeArrowScale(zoom),
    leaves && { x: leaves.x * zoom, y: leaves.y * zoom },
    calling,
  );
  return at.on === 'floor' ? { ...at, x: Math.round(spot.x), y: Math.round(spot.y) } : at;
}

/** How many times over the edge arrow is drawn: the world's whole zoom, and never under once. */
export const edgeArrowScale = (zoom: number): number => Math.max(1, Math.round(zoom));

/**
 * Where along the screen's edge the arrow stands clear of every sign: where
 * it would be, or slid along the edge to the nearer side of whatever it would
 * cover, as long as that is still on the screen. `along` is the coordinate it
 * slides on, `out` the other; `axis` says which of a rect's sides is `along`.
 */
function slideClear(
  along: number,
  out: number,
  halfAlong: number,
  halfOut: number,
  signs: readonly ScreenRect[],
  axis: 'top' | 'left',
  room: number,
): number {
  const span = (rect: ScreenRect) =>
    axis === 'top'
      ? { from: rect.top, to: rect.top + rect.height, outFrom: rect.left, outTo: rect.left + rect.width }
      : { from: rect.left, to: rect.left + rect.width, outFrom: rect.top, outTo: rect.top + rect.height };
  const covers = (at: number) =>
    signs.some((rect) => {
      const sign = span(rect);
      return (
        at + halfAlong + KEEP_OFF_GAP > sign.from &&
        at - halfAlong - KEEP_OFF_GAP < sign.to &&
        out + halfOut + KEEP_OFF_GAP > sign.outFrom &&
        out - halfOut - KEEP_OFF_GAP < sign.outTo
      );
    });
  if (!covers(along)) return along;
  const candidates = signs.flatMap((rect) => {
    const sign = span(rect);
    return [Math.floor(sign.from - halfAlong - KEEP_OFF_GAP), Math.ceil(sign.to + halfAlong + KEEP_OFF_GAP)];
  });
  const fits = candidates
    .filter((at) => at >= EDGE_CLEAR && at <= room - EDGE_CLEAR && !covers(at))
    .sort((a, b) => Math.abs(a - along) - Math.abs(b - along));
  return fits[0] ?? along;
}

/** How far apart the runner's arrows are, in tiles, how long the light takes from one to the next, and how many it passes before it comes round again. */
const RUNNER_EVERY_TILES = 2;
const RUNNER_STEP_MS = 160;
const RUNNER_WAVE = 4;
/**
 * How far over the middle of the player's tile the arrow in the gate keeps, so
 * the whole of it is over their hair, two pixels clear: stood before the gate
 * their head is on the lower half of its tile, and their own mark was on the
 * rest, so the one thing saying go could not be seen (a newcomer, 22 Dec 2026,
 * finding 3; `docs/screens/gate-arrow-seen/`).
 */
const OVER_THE_HAIR = CHARACTER_FEET_PIXEL_Y - CHARACTER_HEAD_PIXEL_Y - ARENA_TILE / 2 + FLOOR_HALF.along + 2;
/** How near the gate's arrow the player's own head mark gives way to it: nearer than this, the two would touch. */
const HEAD_MARK_GIVES_WAY = 28;

/** The middle of the runner, in the hall's pixels. */
const RUNNER_X = ARENA_MAT.x * ARENA_TILE + ARENA_TILE / 2;

/**
 * The arrows on the hall's runner: one on every other tile from the rail down
 * to the tile ahead of the player, rows of the hall in pixels, painted on the
 * floor where they lie and pointing up; and a light running up them to the
 * rail, one arrow in `RUNNER_WAVE` lit at a time and the rest unlit, never
 * gone, so the floor itself says which way to go. The last of them, in the gate,
 * has no light to wait for: it blinks as the floor arrow does, and slides up
 * ahead of the player's hair rather than under it. For anybody who asked for less movement every one is lit
 * and nothing runs.
 */
export function runnerArrows(elapsedMs: number, playerY: number, railY: number, still = false): readonly { readonly y: number; readonly lit: boolean }[] {
  const beat = Math.floor(elapsedMs / RUNNER_STEP_MS);
  const arrows: { y: number; lit: boolean }[] = [];
  for (let index = 0; ; index += 1) {
    const y = railY + index * RUNNER_EVERY_TILES * ARENA_TILE;
    if (y > playerY - ARENA_TILE) {
      return arrows;
    }
    arrows.push({ y, lit: still || (index + beat) % RUNNER_WAVE === 0 });
  }
}

/** The arrow in the gate, once it is the only one left ahead of the player: where it is drawn, and lit for most of each beat. */
export function gateArrow(elapsedMs: number, playerY: number, railY: number, still = false): { readonly y: number; readonly lit: boolean } {
  return { y: Math.min(railY, Math.floor(playerY) - OVER_THE_HAIR), lit: still || elapsedMs % BLINK_MS < BLINK_SHOWN_MS };
}

/** The edge arrow's depth: over the map and its markers, under anything that is being read. */
export const YARD_WAY_MARK_DEPTH = FLOOR_FURNITURE_DEPTH + 3;

/**
 * A floor arrow's depth: over the night's wash and the cloud's edge lapping
 * round feet - the READER stands at it - so it is as bright at night as by day
 * and never lost in the cloud, and under every caption and figure, so it is
 * never on anybody.
 */
export const WAY_MARK_FLOOR_DEPTH = HARBOUR_CLOUD_SPILL_DEPTH + 0.01;

/** The way shown in the yard or a room: the floor arrow on one spot, or the edge arrow on the way to it. */
export class YardWayMark {
  /** The spot's tile and the way its arrow points, as a driver following it reads them (`tools/playtest/followTheWay.mjs`). */
  public readonly spot: GridPosition;
  public readonly face: Direction;
  private readonly scene: Phaser.Scene;
  /** The middle of the spot's tile, in the world's pixels. */
  private readonly middle: { readonly x: number; readonly y: number };
  private readonly tileSize: number;
  private readonly still: boolean;
  /** The signs the edge arrow never stands over, in the world's pixels. */
  private readonly keepOff: readonly ScreenRect[];
  private readonly floor: Phaser.GameObjects.Image;
  private readonly edge: Phaser.GameObjects.Image;
  /** How long the edge arrow has been up, by the clock it is handed, and where the player stood as it came: null until it has. */
  private came: { readonly atMs: number; readonly player: { readonly x: number; readonly y: number } } | null = null;
  private setOff = false;

  public constructor(scene: Phaser.Scene, spot: GridPosition, face: Direction, tileSize: number, still: boolean, keepOff: readonly ScreenRect[] = []) {
    this.scene = scene;
    this.spot = { x: spot.x, y: spot.y };
    this.face = face;
    this.middle = { x: spot.x * tileSize + tileSize / 2, y: spot.y * tileSize + tileSize / 2 };
    this.tileSize = tileSize;
    this.still = still;
    this.keepOff = keepOff;
    this.floor = scene.add
      .image(this.middle.x, this.middle.y, ensureArt(scene, FLOOR_TEXTURE, FLOOR_ARROW, FLOOR_INKS))
      .setAngle(ANGLE[face])
      .setDepth(WAY_MARK_FLOOR_DEPTH)
      .setVisible(false);
    this.edge = scene.add.image(0, 0, ensureArt(scene, EDGE_TEXTURE, EDGE_ARROW, EDGE_INKS)).setScrollFactor(0).setDepth(YARD_WAY_MARK_DEPTH).setVisible(false);
  }

  /**
   * `captions` are the ones on show, in the world's pixels: the edge arrow
   * stands on none of them, as the raid's does not. At the screen's edge the
   * chevron stood on the first letter of whichever place's caption was seated
   * there, and THE WAREHOUSES read HE WAREHOUSES. `walk`, asked only while
   * the edge arrow is the one to show, is the tiles walked to the spot from
   * where the player stands: the arrow stands where they leave the screen.
   */
  public frame(
    elapsedMs: number,
    player: { readonly x: number; readonly y: number },
    hidden: boolean,
    captions: readonly ScreenRect[] = [],
    walk: () => readonly GridPosition[] | null = () => null,
  ): void {
    const camera = this.scene.cameras.main;
    const view = { left: camera.worldView.left, top: camera.worldView.top, width: camera.worldView.width, height: camera.worldView.height };
    const way = hidden || isOnScreen(this.middle, view) ? null : walk();
    const at = wayMarkAtZoom(
      camera.zoom,
      this.middle,
      this.face,
      view,
      player,
      this.still ? 0 : elapsedMs,
      captions.length > 0 ? [...this.keepOff, ...captions] : this.keepOff,
      this.still,
      way && whereTheWalkLeaves(way, view, this.tileSize),
      this.calls(elapsedMs, player),
    );
    if (!hidden && at.on === 'edge') {
      this.came ??= { atMs: elapsedMs, player: { x: player.x, y: player.y } };
    }
    this.floor.setVisible(!hidden && at.on === 'floor' && at.shown);
    this.edge.setVisible(!hidden && at.on === 'edge');
    if (at.on === 'edge') {
      this.edge.setPosition(at.x, at.y).setAngle(at.angle).setScale(at.scale);
    }
  }

  /** Whether the edge arrow is still calling (`arrowCalls`): a tile walked, whichever way, is setting off. */
  private calls(elapsedMs: number, player: { readonly x: number; readonly y: number }): boolean {
    if (this.came === null) {
      return true;
    }
    this.setOff ||= Math.abs(player.x - this.came.player.x) + Math.abs(player.y - this.came.player.y) >= this.tileSize;
    return arrowCalls(elapsedMs - this.came.atMs, this.setOff);
  }

  public destroy(): void {
    this.floor.destroy();
    this.edge.destroy();
  }
}

/** The arrows on the hall's runner, up to the rail. */
export class RunnerWayMarks {
  private readonly scene: Phaser.Scene;
  private readonly railY: number;
  private readonly still: boolean;
  private readonly images: Phaser.GameObjects.Image[] = [];
  /** Whether the arrow in the gate is where the player's own head mark would be: the mark gives way to it. */
  public overThePlayer = false;

  public constructor(scene: Phaser.Scene, railY: number, still: boolean) {
    this.scene = scene;
    this.railY = railY;
    this.still = still;
    ensureArt(scene, FLOOR_TEXTURE, FLOOR_ARROW, FLOOR_INKS);
    ensureArt(scene, FLOOR_UNLIT_TEXTURE, FLOOR_ARROW, FLOOR_UNLIT_INKS);
  }

  /** `player` is the middle of the tile they stand on, or are crossing, in the hall's pixels. */
  public frame(elapsedMs: number, player: { readonly x: number; readonly y: number }, hidden: boolean): void {
    const ahead = hidden ? [] : runnerArrows(elapsedMs, player.y, this.railY, this.still);
    const inTheGate = ahead.length === 1;
    const arrows = inTheGate ? [gateArrow(elapsedMs, player.y, this.railY, this.still)] : ahead;
    this.overThePlayer = inTheGate && player.y - this.railY < HEAD_MARK_GIVES_WAY;
    // The gate is three tiles wide, and the arrow in it is over the head of whoever is about to walk through.
    const x = this.overThePlayer ? Math.round(player.x) : RUNNER_X;
    while (this.images.length < arrows.length) {
      this.images.push(this.scene.add.image(RUNNER_X, 0, FLOOR_TEXTURE).setDepth(WAY_MARK_FLOOR_DEPTH));
    }
    this.images.forEach((image, index) => {
      const arrow = arrows[index];
      image.setVisible(arrow !== undefined);
      if (arrow !== undefined) {
        image.setPosition(x, arrow.y).setTexture(arrow.lit ? FLOOR_TEXTURE : FLOOR_UNLIT_TEXTURE);
      }
    });
  }

  public destroy(): void {
    this.images.forEach((image) => image.destroy());
    this.images.length = 0;
  }
}
