import type Phaser from 'phaser';
import { ARENA_MAT, ARENA_TILE } from './arenaHall';
import type { PaintedPicture } from '../world/minimap';
import { FLOOR_FURNITURE_DEPTH, HARBOUR_CLOUD_SPILL_DEPTH } from '../world/depths';
import { requestedTestMode } from '../dev/testMode';

/**
 * The one thing a new save is shown to do next, with no words: a gold chevron over
 * the Raid Arena's door, or at the edge of the screen on the way to it, and chevrons
 * running up the hall's runner to the rail. The runner's are there until the first
 * raid has begun; the door's stays for a newcomer's next two homecomings too
 * (`showsTheWayToTheArena` in `hub/firstRaid.ts`). Where each goes is a pure function of
 * the time and the view, so it is held by a test rather than by eye.
 */

const CHEVRON: readonly string[] = [
  '.....D.....',
  '....DGD....',
  '...DGGGD...',
  '..DGGDGGD..',
  '.DGGD.DGGD.',
  'DGGD...DGGD',
  'DGD.....DGD',
  '.D.......D.',
];

const GOLD: Readonly<Record<string, readonly [number, number, number]>> = {
  G: [248, 208, 88],
  D: [96, 56, 16],
};

const TEXTURE = 'way-mark-chevron';

/*
 * PROTOTYPE (the captain, 9 Dec 2026: the gold arrow "looks really silly").
 * Four other ways to say "stand here", each at the world's own pixel size -
 * the chevron is drawn at twice it - cycled in test mode with 0, so each can
 * be shot at the same moment of the same walk. Not for merging as it stands.
 */
export const WAY_MARK_DESIGNS = ['chevron', 'prompt', 'floor-arrow', 'sparkle', 'glow'] as const;
export type WayMarkDesign = (typeof WAY_MARK_DESIGNS)[number];
let design: WayMarkDesign = 'chevron';
let cycling = false;
export function wayMarkDesign(): WayMarkDesign {
  return design;
}
function cycleDesignsOnZero(): void {
  if (cycling || typeof window === 'undefined' || requestedTestMode() === 'off') {
    return;
  }
  cycling = true;
  window.addEventListener('keydown', (event) => {
    if (event.code === 'Digit0') {
      design = WAY_MARK_DESIGNS[(WAY_MARK_DESIGNS.indexOf(design) + 1) % WAY_MARK_DESIGNS.length];
    }
  });
}

type Inks = Readonly<Record<string, readonly [number, number, number]>>;

/** A look on the tile: over the cloud's edge lapping round feet (the READER stands at it), under every caption and figure. */
const ON_THE_FLOOR = HARBOUR_CLOUD_SPILL_DEPTH + 0.01;

/** FireRed's text box arrow, red, standing over the tile: drawn pointing up, as the chevron is. */
const PROMPT: readonly string[] = [
  '....D....',
  '...DLD...',
  '..DLRRD..',
  '.DLRRRRD.',
  'DLRRRRRRD',
  'DDDDDDDDD',
];
const PROMPT_INKS: Inks = { R: [232, 64, 48], L: [248, 152, 128], D: [112, 24, 16] };

/** FireRed's exit arrow, white, on the tile to stand on, pointing the way to face: drawn pointing up. */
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

/** A twinkle on the tile: a dot, a cross, a star, unoutlined. */
const SPARKLES: readonly (readonly string[])[] = [
  ['..O..', '.OWO.', 'OWYWO', '.OWO.', '..O..'],
  ['...O...', '..OWO..', '.OYWYO.', 'OWWWWWO', '.OYWYO.', '..OWO..', '...O...'],
  [
    '.....O.....',
    '....OWO....',
    '....OYO....',
    '...OYWYO...',
    '..OYWWWYO..',
    'OWYWWWWWYWO',
    '..OYWWWYO..',
    '...OYWYO...',
    '....OYO....',
    '....OWO....',
    '.....O.....',
  ],
];
const SPARKLE_INKS: Inks = { W: [255, 255, 255], Y: [248, 208, 72], O: [152, 96, 24] };

/** A ring of light round the tile's middle, amber with a pale inside edge, dithered at its ends: a small and a large breath. */
function glowRows(width: number, height: number): string[] {
  const rows: string[] = [];
  for (let y = 0; y < height; y += 1) {
    let row = '';
    for (let x = 0; x < width; x += 1) {
      const dx = (x + 0.5 - width / 2) / (width / 2);
      const dy = (y + 0.5 - height / 2) / (height / 2);
      const d = Math.sqrt(dx * dx + dy * dy);
      row += d > 1 ? '.' : d > 0.78 ? 'A' : d > 0.6 ? 'W' : d > 0.45 && (x + y) % 2 === 0 ? 'Y' : '.';
    }
    rows.push(row);
  }
  return rows;
}
const GLOWS = [glowRows(12, 7), glowRows(16, 9)];
const GLOW_INKS: Inks = { A: [216, 136, 32], W: [255, 248, 208], Y: [248, 208, 96] };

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

/** The chevron's picture, once a game. Canvas, so no art file stands behind so small a thing. */
function ensureChevron(scene: Phaser.Scene, key = TEXTURE, inks = GOLD): void {
  if (scene.textures.exists(key)) {
    return;
  }
  const picture = paintChevron(inks);
  const texture = scene.textures.createCanvas(key, picture.width, picture.height);
  texture?.context.putImageData(new ImageData(picture.data, picture.width, picture.height), 0, 0);
  texture?.refresh();
}

function paintChevron(inks: Readonly<Record<string, readonly [number, number, number]>>): PaintedPicture {
  const width = CHEVRON[0].length;
  const height = CHEVRON.length;
  const data = new Uint8ClampedArray(width * height * 4);
  CHEVRON.forEach((row, y) =>
    [...row].forEach((cell, x) => {
      const ink = inks[cell];
      if (ink) {
        data.set([...ink, 255], (y * width + x) * 4);
      }
    }),
  );
  return { width, height, data };
}

export interface ScreenRect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** How far inside the screen's edge the chevron stands when what it points at is off it, and how far it bobs. */
const EDGE_CLEAR = 22;
const BOB_PX = 2;
const BOB_MS = 170;
/** The chevron over a door stands clear of the door's top. */
const OVER_THE_DOOR = 14;

const isOnScreen = (target: { readonly x: number; readonly y: number }, view: ScreenRect): boolean =>
  target.x >= view.left && target.x < view.left + view.width && target.y - OVER_THE_DOOR >= view.top && target.y < view.top + view.height;

/**
 * Where the chevron stands on the screen for a target in the world, and which way
 * it points: over the target while that is on the screen, else at the screen's edge
 * pointing at it. Whole pixels, because anything else is a blurred one.
 *
 * `figures` are people standing still, from the top of their heads to their
 * feet: it never stands on one. Over a spot with somebody stood right behind
 * it, it stood on their face - BROCK's, at the workshop's cloud with the player
 * to stand at his feet, all the way along Oak's walk to him (the second
 * session's look, 9 Dec 2026) - so there it stands on the spot itself, the
 * whole of its bob under their feet. Somebody beside the spot is stood
 * beside, not behind: the READER on THE GREEN is spoken to from the tile on
 * her right, the fountain filling the one below her, and the edge of the
 * chevron over that tile touched her figure, so it was put down under her
 * feet, a tile below the spot, on the player waiting there, and the player
 * waited on (the mid-game look, 9 Dec 2026). Over the spot it stood on her
 * thought bubble, so there too it stands on the spot itself.
 */
export function chevronTowards(
  target: { readonly x: number; readonly y: number },
  view: ScreenRect,
  player: { readonly x: number; readonly y: number },
  elapsedMs: number,
  keepOff: readonly ScreenRect[] = [],
  figures: readonly ScreenRect[] = [],
  shape: MarkShape = CHEVRON_SHAPE,
): { readonly x: number; readonly y: number; readonly angle: number } {
  const CHEVRON_HALF = shape;
  const BOB_PX = shape.bobPx;
  const OVER_THE_DOOR = shape.over;
  const bob = shape.bob(elapsedMs);
  const onScreen = (rect: ScreenRect): ScreenRect => ({ ...rect, left: rect.left - view.left, top: rect.top - view.top });
  // What it must not stand over, on the screen: a sign it hid was a sign nobody read (playtest 51, finding 12).
  const signs = keepOff.map(onScreen);
  const people = figures.map(onScreen);
  if (isOnScreen(target, view)) {
    const x = Math.round(target.x - view.left);
    const over = Math.round(target.y - view.top - OVER_THE_DOOR);
    // Asked of the whole of its bob, from where it rests, as at the edge.
    const reach = CHEVRON_HALF.short + BOB_PX;
    const near = people.filter(
      (rect) => x + CHEVRON_HALF.long > rect.left && x - CHEVRON_HALF.long < rect.left + rect.width && over + reach > rect.top && over - reach < rect.top + rect.height,
    );
    // Somebody in the spot's own column stands behind it; beside it, only the
    // edge of the chevron would touch them.
    const behind = people.filter((rect) => x >= rect.left && x < rect.left + rect.width);
    const rest =
      near.length === 0 ? over : Math.max(Math.round(target.y - view.top), ...behind.filter((rect) => near.includes(rect)).map((rect) => Math.ceil(rect.top + rect.height))) + reach;
    return { x, y: riseClear(x, rest + bob, [...signs, ...behind], shape), angle: 180 };
  }
  const dx = target.x - player.x;
  const dy = target.y - player.y;
  const across = Math.abs(dx) / Math.max(1, view.width) >= Math.abs(dy) / Math.max(1, view.height);
  // Whether it is clear is asked of the whole of its bob, from where it rests:
  // asked of where it is this frame, a caption two pixels off it was covered
  // on the way in and clear on the way out, and it hopped along the edge and
  // back with every bob.
  const reach = CHEVRON_HALF.short + BOB_PX;
  if (across) {
    const rest = dx < 0 ? EDGE_CLEAR : view.width - EDGE_CLEAR;
    const y = Math.round(Math.max(EDGE_CLEAR, Math.min(view.height - EDGE_CLEAR, player.y - view.top)));
    return {
      x: dx < 0 ? rest + bob : rest - bob,
      y: slideClear(y, rest, CHEVRON_HALF.long, reach, signs, 'top', view.height),
      angle: dx < 0 ? 270 : 90,
    };
  }
  const rest = dy < 0 ? EDGE_CLEAR : view.height - EDGE_CLEAR;
  const x = Math.round(Math.max(EDGE_CLEAR, Math.min(view.width - EDGE_CLEAR, player.x - view.left)));
  return {
    x: slideClear(x, rest, CHEVRON_HALF.long, reach, signs, 'left', view.width),
    y: dy < 0 ? rest + bob : rest - bob,
    angle: dy < 0 ? 0 : 180,
  };
}

/** Half the chevron's size as it stands, drawn at twice its pixels: along the edge it runs, and out from it. */
const CHEVRON_HALF = { long: CHEVRON[0].length, short: CHEVRON.length } as const;

interface MarkShape {
  readonly long: number;
  readonly short: number;
  readonly over: number;
  readonly bobPx: number;
  readonly bob: (elapsedMs: number) => number;
}
const CHEVRON_SHAPE: MarkShape = {
  ...CHEVRON_HALF,
  over: OVER_THE_DOOR,
  bobPx: BOB_PX,
  bob: (elapsedMs) => Math.round(Math.sin(elapsedMs / BOB_MS) * BOB_PX),
};
/** The text box's arrow: half its size, just over the tile, and its one-pixel hop, as the box's own. */
const PROMPT_SHAPE: MarkShape = { long: 5, short: 3, over: 6, bobPx: 1, bob: (elapsedMs) => Math.floor(elapsedMs / 260) % 2 };

/**
 * Where along the screen's edge the chevron stands clear of every sign: where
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
      return at + halfAlong > sign.from && at - halfAlong < sign.to && out + halfOut > sign.outFrom && out - halfOut < sign.outTo;
    });
  if (!covers(along)) return along;
  const candidates = signs.flatMap((rect) => {
    const sign = span(rect);
    return [Math.floor(sign.from - halfAlong - 1), Math.ceil(sign.to + halfAlong + 1)];
  });
  const fits = candidates
    .filter((at) => at >= EDGE_CLEAR && at <= room - EDGE_CLEAR && !covers(at))
    .sort((a, b) => Math.abs(a - along) - Math.abs(b - along));
  return fits[0] ?? along;
}

/**
 * Where the chevron over a thing stands clear of every caption: where it would
 * be, or just above whatever it would cover - still over the thing and pointing
 * down at it, because rising never puts it below what it points at - as long
 * as that is still on the screen (the north bug hunt of 11 Nov 2026 saw it sat
 * on THE WEEPING PINE's caption, which is seated round the very thing it marks).
 */
function riseClear(x: number, y: number, captions: readonly ScreenRect[], shape: MarkShape = CHEVRON_SHAPE): number {
  const { long: halfAcross, short: halfUp } = shape;
  let at = y;
  // Each caption risen over can put it on the one above, so rise until clear.
  for (let step = 0; step <= captions.length; step += 1) {
    const covered = captions.filter(
      (rect) => x + halfAcross > rect.left && x - halfAcross < rect.left + rect.width && at + halfUp > rect.top && at - halfUp < rect.top + rect.height,
    );
    if (covered.length === 0) {
      return at;
    }
    at = Math.floor(Math.min(...covered.map((rect) => rect.top)) - halfUp - 1);
    if (at - halfUp < 0) {
      return y;
    }
  }
  return y;
}

/** How many run up the runner at once, how far apart in pixels, and how fast. */
const RUNNER_CHEVRONS = 4;
const RUNNER_SPACING = 40;
const RUNNER_SPEED_PX_PER_MS = 0.075;

/**
 * Where the chevrons on the runner are, from just ahead of the player to the rail:
 * rows of the hall in pixels, all of them moving north, so the floor itself says
 * which way to go. With nothing to run (reduced motion) they stand still.
 */
export function runnerChevrons(elapsedMs: number, playerY: number, railY: number, still = false): readonly number[] {
  const offset = still ? 0 : (elapsedMs * RUNNER_SPEED_PX_PER_MS) % RUNNER_SPACING;
  const rows: number[] = [];
  for (let index = 0; index < RUNNER_CHEVRONS * 3; index += 1) {
    const y = Math.round(playerY - ARENA_TILE - (index * RUNNER_SPACING + offset));
    if (y >= railY) {
      rows.push(y);
    }
  }
  return rows;
}

/** The yard's chevron's depth: over the map and its markers, under anything that is being read. */
export const YARD_WAY_MARK_DEPTH = FLOOR_FURNITURE_DEPTH + 3;

/** The chevron in the yard: over the Arena's door, or at the screen's edge on the way there. */
export class YardWayMark {
  private readonly scene: Phaser.Scene;
  private readonly target: { readonly x: number; readonly y: number };
  private readonly still: boolean;
  private readonly image: Phaser.GameObjects.Image;
  /** The signs it never stands over, in the world's pixels. */
  private readonly keepOff: readonly ScreenRect[];

  public constructor(scene: Phaser.Scene, target: { readonly x: number; readonly y: number }, still: boolean, keepOff: readonly ScreenRect[] = []) {
    this.scene = scene;
    this.target = target;
    this.still = still;
    this.keepOff = keepOff;
    ensureChevron(scene);
    this.image = scene.add.image(0, 0, TEXTURE).setScrollFactor(0).setScale(2).setDepth(YARD_WAY_MARK_DEPTH);
    this.second = scene.add.image(0, 0, TEXTURE).setScrollFactor(0).setVisible(false).setDepth(ON_THE_FLOOR);
    cycleDesignsOnZero();
  }

  private readonly second: Phaser.GameObjects.Image;

  /** PROTOTYPE: the four other looks, on the same tile at the same moment (`WAY_MARK_DESIGNS`). */
  private frameDesign(
    elapsedMs: number,
    player: { readonly x: number; readonly y: number },
    hidden: boolean,
    keepOff: readonly ScreenRect[],
    figures: readonly ScreenRect[],
  ): void {
    const scene = this.scene;
    const view = scene.cameras.main.worldView;
    const rect = { left: view.left, top: view.top, width: view.width, height: view.height };
    const ms = this.still ? 0 : elapsedMs;
    this.second.setVisible(false);
    if (design === 'prompt' || !isOnScreen(this.target, rect)) {
      const at = chevronTowards(this.target, rect, player, ms, keepOff, figures, PROMPT_SHAPE);
      this.image
        .setTexture(ensureArt(scene, 'way-mark-prompt', PROMPT, PROMPT_INKS))
        .setScale(1)
        .setDepth(YARD_WAY_MARK_DEPTH)
        .setVisible(!hidden)
        .setPosition(at.x, at.y)
        .setAngle(at.angle);
      return;
    }
    // On the tile itself, under anybody standing on it.
    const x = Math.round(this.target.x - view.left);
    const y = Math.round(this.target.y - view.top + 8);
    this.image.setScale(1).setDepth(ON_THE_FLOOR).setAngle(0).setPosition(x, y);
    if (design === 'floor-arrow') {
      // Pointing the way to face: at whoever waits beside the tile, else up, as at a door or Joy's counter.
      const keeper = figures.find((figure) => Math.abs(figure.left + figure.width / 2 - this.target.x) <= 24 && Math.abs(figure.top + figure.height - (this.target.y + 16)) <= 24);
      const dx = keeper ? keeper.left + keeper.width / 2 - this.target.x : 0;
      const dy = keeper ? keeper.top + keeper.height - (this.target.y + 16) : -1;
      const angle = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 90 : 270) : dy > 0 ? 180 : 0;
      this.image
        .setTexture(ensureArt(scene, 'way-mark-floor-arrow', FLOOR_ARROW, FLOOR_INKS))
        .setAngle(angle)
        .setVisible(!hidden && ms % 700 < 480);
      return;
    }
    if (design === 'sparkle') {
      const twinkle = (phase: number): number | null => {
        const t = (ms + phase) % 1100;
        return t < 150 ? 0 : t < 300 ? 1 : t < 550 ? 2 : t < 700 ? 1 : t < 850 ? 0 : null;
      };
      const big = twinkle(0);
      const small = twinkle(550);
      this.image.setVisible(!hidden && big !== null);
      if (big !== null) {
        this.image.setTexture(ensureArt(scene, `way-mark-sparkle-${big}`, SPARKLES[big], SPARKLE_INKS));
      }
      this.second.setVisible(!hidden && small !== null).setPosition(x + 5, y - 4);
      if (small !== null) {
        const frame = Math.min(1, small);
        this.second.setTexture(ensureArt(scene, `way-mark-sparkle-${frame}`, SPARKLES[frame], SPARKLE_INKS));
      }
      return;
    }
    const breath = Math.floor(ms / 520) % 2;
    this.image.setTexture(ensureArt(scene, `way-mark-glow-${breath}`, GLOWS[breath], GLOW_INKS)).setVisible(!hidden).setPosition(x, y + 2);
  }

  /**
   * `captions` are the ones on show, in the world's pixels: it stands on none
   * of them, as the raid's does not. At the screen's edge it stood on the
   * first letter of whichever place's caption was seated there, and THE
   * WAREHOUSES read HE WAREHOUSES. `figures`, the people it never stands on
   * (`chevronTowards`), are in the world's pixels too.
   */
  public frame(
    elapsedMs: number,
    player: { readonly x: number; readonly y: number },
    hidden: boolean,
    captions: readonly ScreenRect[] = [],
    figures: readonly ScreenRect[] = [],
  ): void {
    if (design !== 'chevron') {
      this.frameDesign(elapsedMs, player, hidden, captions.length > 0 ? [...this.keepOff, ...captions] : this.keepOff, figures);
      return;
    }
    this.second.setVisible(false);
    this.image.setTexture(TEXTURE).setScale(2).setDepth(YARD_WAY_MARK_DEPTH);
    const view = this.scene.cameras.main.worldView;
    const at = chevronTowards(
      this.target,
      { left: view.left, top: view.top, width: view.width, height: view.height },
      player,
      this.still ? 0 : elapsedMs,
      captions.length > 0 ? [...this.keepOff, ...captions] : this.keepOff,
      figures,
    );
    this.image.setVisible(!hidden).setPosition(at.x, at.y).setAngle(at.angle);
  }

  public destroy(): void {
    this.image.destroy();
    this.second.destroy();
  }
}

/** The chevrons in the hall, running up the runner to the rail. */
export class RunnerWayMarks {
  private readonly scene: Phaser.Scene;
  private readonly railY: number;
  private readonly still: boolean;
  private readonly images: Phaser.GameObjects.Image[] = [];

  public constructor(scene: Phaser.Scene, railY: number, still: boolean) {
    this.scene = scene;
    this.railY = railY;
    this.still = still;
    ensureChevron(scene);
  }

  public frame(elapsedMs: number, playerY: number, hidden: boolean): void {
    const rows = hidden ? [] : runnerChevrons(elapsedMs, playerY, this.railY, this.still);
    while (this.images.length < rows.length) {
      this.images.push(
        this.scene.add
          .image(ARENA_MAT.x * ARENA_TILE + ARENA_TILE / 2, 0, TEXTURE)
          .setDepth(FLOOR_FURNITURE_DEPTH + 0.02)
          .setAlpha(0.85),
      );
    }
    this.images.forEach((image, index) => {
      const y = rows[index];
      image.setVisible(y !== undefined);
      if (y !== undefined) {
        image.setY(y);
      }
    });
  }

  public destroy(): void {
    this.images.forEach((image) => image.destroy());
    this.images.length = 0;
  }
}
