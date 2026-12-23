import type Phaser from 'phaser';
import type { GridPosition } from '../movement/gridMovement';
import { iconTextureKey, itemIconName } from '../ui/icons';
import { TILE_SIZE } from '../worldMap';
import type { Rect } from '../ui/labelPlacement';

/**
 * Brock's workshop shown, the first time he leads the player in with his
 * crate home (the captain, 16 Dec 2026: "we didn't go in and see Brock after
 * he finished the mission and unlocked something. The whole purpose is for
 * you to learn about that thing"). Shown, never told: up at his bench, the
 * parts the next build takes hop out of his crate one by one into the bay he
 * has chalked for it, the chalk flashes as each lands and again once they are
 * all in, and then his screen opens on that build - the raids' materials go
 * to Brock, and Brock builds with them, before a word of it is read. The parts
 * are the player's (`partsInHisCrate`, `hub/workshop.ts`), so it opens full, and
 * one press of BUILD has it standing in their yard.
 *
 * The plan is a pure function (`planBrocksShow`), tested without Phaser; the
 * class only plays what it says, on the scene's own clock.
 */

/** Where the player stands to be served across his bench: below it, in line with his mat, facing him. */
export const BEFORE_BROCK: GridPosition = { x: 7, y: 9 };

/** The most parts that hop: a dear build is not a long wait. */
export const SHOW_MOST_HOPS = 6;
/** How long one part takes from the crate to the bay. */
export const HOP_MS = 420;
/** Between one part setting off and the next. */
export const HOP_EVERY_MS = 300;
/** How high a part goes over the straight line between crate and bay, in pixels. */
export const HOP_RISE = 18;
/** The bay's flash as the last part lands, and the breath after it before his screen opens. */
export const FLASH_MS = 260;
export const AFTER_MS = 420;

export interface ShowHop {
  readonly itemId: string;
  readonly from: { readonly x: number; readonly y: number };
  readonly to: { readonly x: number; readonly y: number };
  readonly startMs: number;
}

export interface ShowPlan {
  readonly hops: readonly ShowHop[];
  /** When the last part has landed and the bay flashes. */
  readonly flashMs: number;
  /** When the show is over and his screen opens. */
  readonly doneMs: number;
}

/**
 * The parts a build takes, one hop a part and no more than `SHOW_MOST_HOPS`,
 * kinds taken in turn so a build of two kinds shows both; each from the crate
 * (`crate`, room pixels of its icon's top left) to the middle of its bay
 * (`bay`, in tiles), a little apart so they do not land on one pixel.
 */
export function planBrocksShow(
  crate: { readonly x: number; readonly y: number },
  bay: Rect,
  supplies: readonly { readonly itemId: string; readonly quantity: number }[],
): ShowPlan {
  const left = supplies.map((stack) => ({ itemId: stack.itemId, left: Math.max(0, stack.quantity) }));
  const order: string[] = [];
  while (order.length < SHOW_MOST_HOPS && left.some((stack) => stack.left > 0)) {
    for (const stack of left) {
      if (stack.left > 0 && order.length < SHOW_MOST_HOPS) {
        order.push(stack.itemId);
        stack.left -= 1;
      }
    }
  }
  const middle = {
    x: (bay.x + bay.width / 2) * TILE_SIZE - TILE_SIZE / 2,
    y: (bay.y + bay.height / 2) * TILE_SIZE - TILE_SIZE / 2,
  };
  const hops = order.map((itemId, index) => {
    const spread = order.length === 1 ? 0 : (index / (order.length - 1) - 0.5) * Math.min(bay.width * TILE_SIZE - TILE_SIZE, TILE_SIZE * 2);
    return { itemId, from: { x: crate.x, y: crate.y }, to: { x: Math.round(middle.x + spread), y: Math.round(middle.y) }, startMs: index * HOP_EVERY_MS };
  });
  const flashMs = hops.length === 0 ? 0 : (hops.length - 1) * HOP_EVERY_MS + HOP_MS;
  return { hops, flashMs, doneMs: flashMs + FLASH_MS + AFTER_MS };
}

/** Where a part is `t` (0 to 1) of the way along its hop: the straight line, lifted in an arc. */
export function hopAt(hop: ShowHop, t: number): { readonly x: number; readonly y: number } {
  const along = Math.min(1, Math.max(0, t));
  return {
    x: Math.round(hop.from.x + (hop.to.x - hop.from.x) * along),
    y: Math.round(hop.from.y + (hop.to.y - hop.from.y) * along - HOP_RISE * 4 * along * (1 - along)),
  };
}

/**
 * The show, played: the parts drawn over the room at `depth`, the bay's flash
 * over its chalk, `landed` as each part lands (a sound, the bench's own), and
 * `done` once it is over. `still` plays none of it and is done at once.
 */
export class BrocksShow {
  private readonly parts: Phaser.GameObjects.Image[] = [];
  private readonly flash: Phaser.GameObjects.Rectangle | null;
  private readonly plan: ShowPlan;
  private readonly landed: () => void;
  private readonly flashed: () => void;
  private readonly done: () => void;
  private ms = 0;
  private landedCount = 0;
  private hasFlashed = false;
  private over = false;

  public constructor(
    scene: Phaser.Scene,
    plan: ShowPlan,
    bay: Rect | null,
    depth: number,
    still: boolean,
    { landed, flashed, done }: { readonly landed: () => void; readonly flashed: () => void; readonly done: () => void },
  ) {
    this.plan = plan;
    this.landed = landed;
    this.flashed = flashed;
    this.done = done;
    this.flash = bay
      ? scene.add
          .rectangle(bay.x * TILE_SIZE, bay.y * TILE_SIZE, bay.width * TILE_SIZE, bay.height * TILE_SIZE, 0xffffff)
          .setOrigin(0, 0)
          .setAlpha(0)
          .setDepth(depth)
      : null;
    for (const hop of plan.hops) {
      this.parts.push(
        scene.add
          .image(hop.from.x, hop.from.y, iconTextureKey(itemIconName(hop.itemId)))
          .setOrigin(0, 0)
          .setDepth(depth + 0.001)
          .setVisible(false),
      );
    }
    if (still) {
      this.finish();
    }
  }

  /** How many parts have landed in the bay so far, for a playtest driver. */
  public get partsLanded(): number {
    return this.landedCount;
  }

  /** A frame of the show. */
  public update(deltaMs: number): void {
    if (this.over) {
      return;
    }
    this.ms += deltaMs;
    this.plan.hops.forEach((hop, index) => {
      const part = this.parts[index];
      const t = (this.ms - hop.startMs) / HOP_MS;
      if (t < 0) {
        return;
      }
      if (t >= 1) {
        if (part.visible) {
          part.setVisible(false);
          this.landedCount += 1;
          this.landed();
          this.flash?.setAlpha(0.35);
        }
        return;
      }
      const at = hopAt(hop, t);
      part.setPosition(at.x, at.y).setVisible(true);
    });
    if (this.flash && this.flash.alpha > 0 && this.ms < this.plan.flashMs) {
      this.flash.setAlpha(Math.max(0, this.flash.alpha - deltaMs / 400));
    }
    if (this.ms >= this.plan.flashMs && !this.hasFlashed) {
      this.hasFlashed = true;
      this.flashed();
    }
    if (this.flash && this.hasFlashed) {
      const into = (this.ms - this.plan.flashMs) / FLASH_MS;
      this.flash.setAlpha(into < 1 ? 0.7 * (1 - into) : 0);
    }
    if (this.ms >= this.plan.doneMs) {
      this.finish();
    }
  }

  public destroy(): void {
    this.over = true;
    this.parts.forEach((part) => part.destroy());
    this.parts.length = 0;
    this.flash?.destroy();
  }

  private finish(): void {
    if (this.over) {
      return;
    }
    this.landedCount = this.plan.hops.length;
    this.destroy();
    this.done();
  }
}
