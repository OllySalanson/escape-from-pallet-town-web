import type { GridPosition } from '../movement/gridMovement';

/**
 * THE RAID ARENA's gate: the way through the rail into the pit, at the head of
 * the runner (the captain's pick of 22 Dec 2026). It is a Poké Ball split down
 * the middle, half on each leaf, between two great posts with a fire on each.
 * Coming up the runner to it, it swings open out over the pit, and the way in
 * is plain: the carpet runs through the gate and off the edge, an arrow in it is
 * lit, and through the first two raids `[SPACE] JUMP` is on the screen.
 *
 * It says no to nobody. A new game with a partner still to choose finds it shut,
 * the three Poké Balls waiting on its sill, and the moment one is chosen it opens.
 * And through the first chapter it is shut while somebody still has to ask for the
 * next thing (`firstChapter.ts`; Olly, 22 Dec 2026: "it should be quite strict
 * until you're at the free roam stage"): they come after whoever walked past
 * them, ask, and it opens.
 *
 * Here is the rule and the painting, and nothing of Phaser (`railGateView.ts`
 * draws it). Its posts and its sill are the hall's own art
 * (`scripts/draw-arena-hall.mts`), read from the same numbers.
 */

type Rgb = readonly [number, number, number];

const TILE = 16;

/**
 * The gateway: the three tiles of the rail between the gate's posts, the
 * runner's own and one either side of it, which are floor while the gate is
 * open. Three, so nobody has to line themselves up with it, and so whoever goes
 * down with the player stands in it beside them.
 */
export const GATEWAY = { x: 34, y: 52, width: 3 } as const;
const GATE_COLUMN = GATEWAY.x + 1;

/** The middle of the runner, and so of the gate, in hall pixels. */
export const GATE_MIDDLE_X = (GATE_COLUMN + 0.5) * TILE;

/** How far either side of the middle there is no rail, in hall pixels: a leaf's length and the post's own half. */
export const GATE_GAP_HALF = 28;

/** The foot of the great posts and of the shut leaves, in hall pixels: the middle of the kerb there. */
export const GATE_FOOT_Y = 836;

/** The two great posts, by the middle of the foot of each, and how tall they stand. */
export const GATE_POSTS: readonly { readonly x: number; readonly y: number; readonly height: number }[] = [-1, 1].map((side) => ({
  x: GATE_MIDDLE_X + side * 33,
  y: GATE_FOOT_Y,
  height: 24,
}));

/** How far from its middle the gate reaches, a post's own width past where it stands. */
const GATE_POST_REACH = 40;

/** How far below a post's fire its cap is: the brazier's own height. */
export const GATE_FIRE_RISE = 5;

export function isGateTile(tile: GridPosition): boolean {
  return tile.y === GATEWAY.y && tile.x >= GATEWAY.x && tile.x < GATEWAY.x + GATEWAY.width;
}

/** Whether a tile is in the gate or straight in front of it, at the head of the runner. */
export function beforeTheGate(tile: GridPosition): boolean {
  return isGateTile(tile) || isGateTile({ x: tile.x, y: tile.y - 1 });
}

/** Whether a point of the hall is on the gate as it is drawn, posts and all: a big thing in the way of the pit, and what a finger at the door goes for. */
export function onTheGate(x: number, y: number): boolean {
  const [{ height }] = GATE_POSTS;
  return Math.abs(x - GATE_MIDDLE_X) <= GATE_POST_REACH && y >= GATE_FOOT_Y - height - GATE_FIRE_RISE && y < (GATEWAY.y + 1) * TILE;
}

/** How long the leaves take to swing, either way. */
export const GATE_SWING_MS = 420;
/** How far through its swing the gate lets somebody by. */
export const GATE_PASSABLE = 0.6;
/** From how many tiles down the runner it opens, and how far along the rail: far enough that it is open before anybody reaches it. */
const GATE_OPENS_FROM = 4;
const GATE_OPENS_BESIDE = 3;

/** Whether the gate should stand open with the player here: coming up the runner to it, or along the rail. */
export function gateWantsOpen(player: GridPosition): boolean {
  return Math.abs(player.x - GATE_COLUMN) <= GATE_OPENS_BESIDE && player.y >= GATEWAY.y && player.y <= GATEWAY.y + GATE_OPENS_FROM;
}

/** How much of the hall's light the gate is drawn in behind the balls being chosen from, so the ball held up stands out from the great one. */
const GATE_LIGHT_CHOOSING = 0.55;

/** The gate's light on the hall stone's, as a tint: dim while there is a partner to choose, and up to the whole of it as the gate swings. */
export function gateTint(stone: number, waking: number): number {
  const share = GATE_LIGHT_CHOOSING + (1 - GATE_LIGHT_CHOOSING) * Math.max(0, Math.min(1, waking));
  const channel = (shift: number): number => Math.round(((stone >> shift) & 0xff) * share) << shift;
  return channel(16) | channel(8) | channel(0);
}

/** The swing `deltaMs` on: 0 shut, 1 thrown right back. */
export function gateSwing(swing: number, wantsOpen: boolean, deltaMs: number): number {
  const by = deltaMs / GATE_SWING_MS;
  return Math.max(0, Math.min(1, swing + (wantsOpen ? by : -by)));
}

// --- the leaves --------------------------------------------------------------

/** The leaves' canvas, in hall pixels: both leaves shut, and room for each thrown back past its post. */
export const GATE_BOX = { left: GATE_MIDDLE_X - 58, top: 790, width: 116, height: 50 } as const;

/** Drawn at this many steps of the swing and no more, as a sprite has frames. */
export const GATE_FRAMES = 9;

const LEAF_LENGTH = 28;
const LEAF_HEIGHT = 21;
/** The ball on the shut gate: its radius, and how high its middle is. */
const BALL_RADIUS = 13;
const BALL_RISE = 14;
/** Thrown right back, a leaf has gone past square to the rail and lies out over the pit behind its post. */
const FULL_TURN = Math.PI * 0.82;
/** How much a pixel into the pit counts up the picture: this game's view looks down at a slant. */
const DEPTH_SHARE = 0.55;

const IRON: Rgb = [32, 32, 48];
const IRON_LIGHT: Rgb = [88, 88, 104];
const IRON_SHINE: Rgb = [144, 144, 168];
const BRASS: Rgb = [248, 200, 64];
const BRASS_DARK: Rgb = [176, 120, 40];
const RED_SHINE: Rgb = [248, 120, 104];
const RED: Rgb = [216, 48, 48];
const RED_DARK: Rgb = [152, 24, 40];
const WHITE: Rgb = [248, 248, 240];
const WHITE_SHADE: Rgb = [184, 184, 200];

export type PutPixel = (x: number, y: number, ink: Rgb) => void;

/**
 * One point of a leaf seen square on, or null where the bars let the pit
 * through: `along` from its hinge, `up` from its foot. `back` is the side that
 * faces the pit, which is in shade.
 */
function leafInk(along: number, up: number, side: -1 | 1, back: boolean): Rgb | null {
  const fromMeet = LEAF_LENGTH - 1 - along;
  // The half of the ball this leaf carries, flat against the other leaf.
  const ballX = fromMeet + 0.5;
  const ballY = up - BALL_RISE;
  const reach = Math.hypot(ballX, ballY);
  if (reach <= BALL_RADIUS) {
    // Its rim, and the seam it opens along.
    if (reach > BALL_RADIUS - 1.2 || (fromMeet === 0 && reach >= 3.2)) {
      return IRON;
    }
    if (reach < 4.4) {
      return reach < 2.4 ? WHITE : reach < 3.2 ? WHITE_SHADE : IRON;
    }
    if (Math.abs(ballY) < 1.1) {
      return IRON;
    }
    // Lit from the top left, as everything is.
    const across = side * ballX;
    if (ballY > 0) {
      return back ? RED_DARK : across + -ballY < -11 && reach < BALL_RADIUS - 2.4 ? RED_SHINE : across > 6 ? RED_DARK : RED;
    }
    return back || across > 5 || ballY < -9 ? WHITE_SHADE : WHITE;
  }
  if (up < 0 || up > LEAF_HEIGHT + 2) {
    return null;
  }
  const stile = along <= 1;
  const bar = along % 4 === 3;
  if (up > LEAF_HEIGHT) {
    // A brass spear tip over each bar.
    return bar ? (up === LEAF_HEIGHT + 1 ? BRASS_DARK : BRASS) : null;
  }
  const rail = up <= 2 || up >= LEAF_HEIGHT - 1;
  if (rail) {
    return up === LEAF_HEIGHT ? IRON_SHINE : up === 2 ? IRON_LIGHT : IRON;
  }
  if (stile) {
    return along === 0 ? IRON : IRON_LIGHT;
  }
  if (bar) {
    return back ? IRON : IRON_LIGHT;
  }
  // The dark side of each bar.
  return along % 4 === 0 ? IRON : null;
}

/** The two leaves `swing` of the way open, on `GATE_BOX`. */
export function paintGateLeaves(put: PutPixel, swing: number): void {
  const angle = swing * FULL_TURN;
  const foot = GATE_FOOT_Y - GATE_BOX.top;
  const middle = GATE_BOX.width / 2;
  const back = angle > Math.PI / 2;
  for (const side of [-1, 1] as const) {
    const hinge = middle + side * LEAF_LENGTH;
    // The hinge is the near end: the far end is drawn first, so the near stands over it.
    // Half a pixel at a time, so a leaf nearly edge on has no gaps in it.
    for (let half = LEAF_LENGTH * 2 - 1; half >= 0; half -= 1) {
      const along = half >> 1;
      const inwards = (half / 2) * Math.cos(angle);
      const x = side < 0 ? Math.floor(hinge + inwards) : Math.ceil(hinge - inwards) - 1;
      const lift = Math.round((half / 2) * Math.sin(angle) * DEPTH_SHARE);
      for (let up = 0; up <= BALL_RISE + BALL_RADIUS; up += 1) {
        const ink = leafInk(along, up, side, back);
        if (ink) {
          put(x, foot - up - lift, ink);
        }
      }
    }
  }
}
