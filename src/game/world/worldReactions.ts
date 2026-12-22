import type Phaser from 'phaser';
import { ICON_SIZE, iconTextureKey } from '../ui/icons';
import {
  CRATE_LANDS_MS,
  CRATE_OPEN_MS,
  LEAVES_MS,
  PICK_TURNS_MS,
  REACTION_MS,
  SNAP_MS,
  WANTED_SHOWN_MS,
  crateOpening,
  headNod,
  headShake,
  shakenLeaves,
  snappedHalves,
  type CratePose,
} from '../ui/reactions';
import { prefersReducedMotion } from '../ui/reducedMotion';
import { CANOPY_BAND, FIGURE_BAND, atRow } from './depths';
import { DUST_MS, dustAt } from './raidArrival';

/**
 * The things of a raid answering a press where they stand: a locked crate
 * rattles and the shape of a Lockpick shakes no over it, a crate hops and its
 * lid comes up, a berry tree shakes its leaves down, a gate clanks.
 *
 * Every one of them was a box of words over the very thing it was about (the
 * game-feel audit, 22 Dec 2026). The moves themselves are `ui/reactions.ts`,
 * the set the clock, the pack and a guard answer from too; this only draws
 * them on the map. Kept on the frame's own time, so a long frame lands where a
 * short one would, and nothing waits for one: a second press on a thing still
 * answering starts it again from rest.
 */

/** Something on the map that can be stood a pixel or two from its place. */
export interface Movable {
  x: number;
  y: number;
}

/** Where a picture is put up: the middle of its foot, in the map's pixels, and the row it is drawn in front of. */
export interface Above {
  readonly x: number;
  readonly y: number;
  readonly row: number;
}

/** A picture on a card: an icon by its name, or a frame of a sheet and where its art begins and how big it is. */
export type Pictured =
  | string
  | { readonly texture: string; readonly frame: number; readonly art: { readonly x: number; readonly y: number; readonly width: number; readonly height: number } };

/** A crate being opened, as the scene draws it. */
export interface OpeningCrate {
  /** The middle of the crate's foot on the ground, for the dust. */
  readonly foot: Above;
  /** Stands it so far off the ground with its lid so. Asked every frame, because its caption's redraw makes it again. */
  readonly pose: (pose: CratePose) => void;
  /** Spent on its lock: the pick goes in, turns and snaps. */
  readonly pick?: { readonly icon: string; readonly at: Above };
}

const CARD_SIZE = ICON_SIZE + 4;
const CARD_INK = 0x171717;
const CARD_PAPER = 0xfdf6e3;
/** How far a picture jumps as it comes up, and for how long: the "!"'s own (`WorldScene.placeSpottedMark`). */
const CARD_POP_PX = 3;
const CARD_POP_MS = 90;

const DUST_INKS = { light: 0xb8a880, dark: 0x806848 } as const;

interface Playing {
  readonly key: string;
  readonly lengthMs: number;
  readonly draw: (sinceMs: number) => void;
  readonly end: () => void;
  sinceMs: number;
}

export class WorldReactions {
  private readonly scene: Phaser.Scene;
  private readonly still: () => boolean;
  private playing: Playing[] = [];

  public constructor(scene: Phaser.Scene, still: () => boolean = prefersReducedMotion) {
    this.scene = scene;
    this.still = still;
  }

  /** Called once a frame, before anything a press does this frame: what begins now is drawn from its first moment. */
  public update(deltaMs: number): void {
    for (const each of [...this.playing]) {
      each.sinceMs += deltaMs;
      if (each.sinceMs >= each.lengthMs) {
        this.finish(each.key);
      } else {
        each.draw(each.sinceMs);
      }
    }
  }

  /** Whatever is still answering is put back at rest: the map is about to be drawn again. */
  public clear(): void {
    for (const each of [...this.playing]) {
      this.finish(each.key);
    }
  }

  /**
   * No: the thing rattles where it stands - every piece of it, for a door
   * drawn in several - and the picture of what would open it comes up over it
   * and shakes its head. With reduced motion the picture comes up and stands.
   * `answering` is asked every frame of it, and told false once it is over.
   */
  public refuse(
    key: string,
    things: readonly Movable[],
    wanted: Pictured,
    over: Above,
    answering: (now: boolean) => void = () => undefined,
  ): void {
    this.finish(key);
    const still = this.still();
    const rest = things.map((thing) => thing.x);
    const card = this.card(wanted, over);
    this.play(key, WANTED_SHOWN_MS, (sinceMs) => {
      const shake = headShake(sinceMs, REACTION_MS, still);
      things.forEach((thing, index) => {
        thing.x = rest[index] + shake;
      });
      // The other way from the thing under it, and twice as far: the thing
      // rattles, and the picture says no.
      card.stand(-2 * shake, !still && sinceMs < CARD_POP_MS ? -CARD_POP_PX : 0);
      answering(true);
    }, () => {
      answering(false);
      things.forEach((thing, index) => {
        thing.x = rest[index];
      });
      card.remove();
    });
  }

  /** Yes: the picture of what opened it nods over it, and the ground it stood on is thrown up. */
  public accept(key: string, icon: string, over: Above, ground: Above): void {
    this.finish(key);
    const still = this.still();
    const card = this.card(icon, over);
    const dust = this.scene.add.graphics().setDepth(atRow(FIGURE_BAND, ground.row) + 0.0005);
    this.play(key, WANTED_SHOWN_MS, (sinceMs) => {
      card.stand(0, headNod(sinceMs, still));
      this.drawDust(dust, ground, still ? DUST_MS : sinceMs);
    }, () => {
      card.remove();
      dust.destroy();
    });
  }

  /** A crate hops, its lid comes up, and it lands open in a little dust. `landed` is heard as it comes down. */
  public openCrate(key: string, crate: OpeningCrate, landed: () => void): void {
    this.finish(key);
    const still = this.still();
    const waits = crate.pick ? PICK_TURNS_MS : 0;
    const dust = this.scene.add.graphics().setDepth(atRow(FIGURE_BAND, crate.foot.row) + 0.0005);
    const pick = crate.pick ? this.pick(crate.pick.icon, crate.pick.at) : undefined;
    let down = false;
    this.play(key, waits + Math.max(CRATE_LANDS_MS + DUST_MS, pick ? SNAP_MS : 0), (sinceMs) => {
      const age = still ? CRATE_OPEN_MS : sinceMs - waits;
      crate.pose(crateOpening(age, still));
      pick?.stand(sinceMs - waits, still);
      if (age >= CRATE_LANDS_MS && !down) {
        down = true;
        landed();
      }
      this.drawDust(dust, crate.foot, still ? DUST_MS : age - CRATE_LANDS_MS);
    }, () => {
      crate.pose({ rise: 0, lid: 'open' });
      pick?.remove();
      dust.destroy();
    });
  }

  /** A tree shakes on its trunk and a few leaves come down off its crown, in its own colours. */
  public shakeTree(
    key: string,
    tree: Movable | undefined,
    crown: Above,
    inks: { readonly light: number; readonly dark: number },
  ): void {
    this.finish(key);
    const still = this.still();
    const rest = tree?.x ?? 0;
    const leaves = this.scene.add.graphics().setDepth(atRow(FIGURE_BAND, crown.row) + 0.0005);
    this.play(key, LEAVES_MS, (sinceMs) => {
      if (tree) {
        tree.x = rest + headShake(sinceMs, REACTION_MS, still);
      }
      leaves.clear();
      for (const leaf of shakenLeaves(sinceMs, still)) {
        leaves.fillStyle(leaf.light ? inks.light : inks.dark, 1);
        leaves.fillRect(crown.x + leaf.x, crown.y + leaf.y, 2, 1);
      }
    }, () => {
      if (tree) {
        tree.x = rest;
      }
      leaves.destroy();
    });
  }

  private play(key: string, lengthMs: number, draw: (sinceMs: number) => void, end: () => void): void {
    this.playing.push({ key, lengthMs, draw, end, sinceMs: 0 });
    draw(0);
  }

  private finish(key: string): void {
    const found = this.playing.find((each) => each.key === key);
    if (found) {
      this.playing = this.playing.filter((each) => each !== found);
      found.end();
    }
  }

  private drawDust(dust: Phaser.GameObjects.Graphics, foot: Above, sinceMs: number): void {
    dust.clear();
    for (const puff of dustAt(sinceMs, true)) {
      dust.fillStyle(puff.light ? DUST_INKS.light : DUST_INKS.dark, 1);
      dust.fillRect(foot.x + puff.x, foot.y + puff.y, puff.size, puff.size);
    }
  }

  /** A thing's picture on the card the "!" and the "?" are drawn on, wide enough for it, its tail on `over`. */
  private card(pictured: Pictured, over: Above): { stand(dx: number, dy: number): void; remove(): void } {
    const depth = atRow(CANOPY_BAND, over.row) + 0.1;
    const left = Math.round(over.x - CARD_SIZE / 2);
    const top = Math.round(over.y - CARD_SIZE - 2);
    const paper = this.scene.add.graphics().setDepth(depth);
    const box = (colour: number, x: number, y: number, w: number, h: number) => paper.fillStyle(colour, 1).fillRect(x, y, w, h);
    box(CARD_INK, 0, 0, CARD_SIZE, CARD_SIZE);
    box(CARD_PAPER, 1, 1, CARD_SIZE - 2, CARD_SIZE - 2);
    box(CARD_INK, CARD_SIZE / 2 - 2, CARD_SIZE, 4, 1);
    box(CARD_PAPER, CARD_SIZE / 2 - 1, CARD_SIZE - 1, 2, 2);
    box(CARD_INK, CARD_SIZE / 2 - 1, CARD_SIZE + 1, 2, 1);
    const image =
      typeof pictured === 'string'
        ? this.scene.add.image(0, 0, iconTextureKey(pictured))
        : this.scene.add.image(0, 0, pictured.texture, pictured.frame);
    const picture = image.setOrigin(0, 0).setDepth(depth + 0.0001);
    // An icon fills its square; anything else stands in the middle of it.
    const inset =
      typeof pictured === 'string'
        ? { x: 2, y: 2 }
        : {
            x: Math.floor((CARD_SIZE - pictured.art.width) / 2) - pictured.art.x,
            y: Math.floor((CARD_SIZE - pictured.art.height) / 2) - pictured.art.y,
          };
    return {
      stand: (dx, dy) => {
        paper.setPosition(left + dx, top + dy);
        picture.setPosition(left + inset.x + dx, top + inset.y + dy);
      },
      remove: () => {
        paper.destroy();
        picture.destroy();
      },
    };
  }

  /** A Lockpick in a lock, and its two halves once it has turned it. */
  private pick(icon: string, at: Above): { stand(sinceSnapMs: number, still: boolean): void; remove(): void } {
    const x = Math.round(at.x - ICON_SIZE / 2);
    const y = Math.round(at.y - ICON_SIZE);
    const half = ICON_SIZE / 2;
    const halves = [0, half].map((from) =>
      this.scene.add
        .image(x, y, iconTextureKey(icon))
        .setOrigin(0, 0)
        .setCrop(from, 0, half, ICON_SIZE)
        .setDepth(atRow(CANOPY_BAND, at.row) + 0.1),
    );
    return {
      stand: (sinceSnapMs, still) => {
        const loose = sinceSnapMs < 0 ? { left: { x: 0, y: 0 }, right: { x: 0, y: 0 } } : snappedHalves(sinceSnapMs, still);
        halves.forEach((each, index) => {
          const off = index === 0 ? loose?.left : loose?.right;
          each.setVisible(off !== undefined).setPosition(x + (off?.x ?? 0), y + (off?.y ?? 0));
        });
      },
      remove: () => halves.forEach((each) => each.destroy()),
    };
  }
}
