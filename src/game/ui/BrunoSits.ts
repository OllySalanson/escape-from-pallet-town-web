import type Phaser from 'phaser';
import type { BrunoSitting } from '../feel/brunoSits';
import type { FightTurn } from '../feel/fightTurns';
import type { Inked } from '../moments/inks';
import { MIDDLING, PEBBLES, SMALL, TALL } from '../moments/brunoCracks';
import type { HunterInFight, HunterStands } from './hunterInFight';

/** Every picture of him (`scripts/draw-bruno-unmoved.mjs`). */
export const BRUNO_UNMOVED_SHEET = { key: 'bruno-unmoved', path: 'assets/trainers/bruno-unmoved.png', size: 64 } as const;

/** Over the field, and lit when it goes dark for the last blow (1.9), but behind every Pokemon (2) and so under every plate. */
const STONE_DEPTH = 1.91;
const HIS_DEPTH = 1.92;
/** His picture has air under him, and he sits on the edge of the grass, not over it. */
const AIR = 5;
/** Where the eye he opens is, from the middle of his picture, in its own pixels, and what comes off it. */
const EYE = { x: 4.5, y: -10.5 } as const;
const GLINT_DEPTH = 1.93;
const GLINT = 0xffffff;
const GLINT_EDGE = 0xf8e070;

type Lies = readonly [picture: number, x: number, y: number];
const PICTURES: readonly Inked[] = [...PEBBLES, SMALL, MIDDLING, TALL];
/** The stones there are on the grass from the first: from where your Pokemon stands, and then from where his does. */
const YOURS_LIE: readonly Lies[] = [[0, 78, -12], [1, 88, -4], [0, -66, -26], [1, -48, -34], [1, 34, -38], [2, 98, -20]];
const HIS_LIE: readonly Lies[] = [[1, -88, 12], [0, -76, 22], [1, -52, 32], [0, -98, 4], [2, -108, 18], [1, 40, 33]];
/** And what his fists bring up out of the ground. */
const YOURS_COME: readonly Lies[] = [[4, -74, -14], [3, -56, -30], [4, 74, -28], [3, 90, -12]];
const HIS_COME: readonly Lies[] = [[4, -86, 22], [3, -70, 34], [3, -104, 10], [4, 66, 24], [3, 52, 34]];

interface Stone {
  readonly image: Phaser.GameObjects.Image;
  readonly lies: Lies;
  readonly yours: boolean;
  readonly comes: boolean;
  /** No two of them go up by the same. */
  readonly light: number;
}

/**
 * Draws BRUNO through his fight (`feel/brunoSits.ts` says what he does), and the stones
 * that jump with every blow of it, on the time his scene hands it.
 */
export class BrunoSits implements HunterInFight {
  private readonly sitting: BrunoSitting;
  private readonly him: Phaser.GameObjects.Image;
  private readonly glint: Phaser.GameObjects.Graphics;
  private readonly stones: readonly Stone[];

  constructor(scene: Phaser.Scene, sitting: BrunoSitting) {
    this.sitting = sitting;
    this.him = scene.add.image(0, 0, BRUNO_UNMOVED_SHEET.key, 0).setDepth(HIS_DEPTH).setVisible(false);
    this.glint = scene.add.graphics().setDepth(GLINT_DEPTH);
    PICTURES.forEach((picture, each) => {
      const key = `bruno-stone-${each}`;
      if (scene.textures.exists(key)) {
        return;
      }
      const texture = scene.textures.createCanvas(key, picture.width, picture.height);
      if (texture) {
        texture.context.putImageData(new ImageData(new Uint8ClampedArray(picture.inks.slice().buffer), picture.width, picture.height), 0, 0);
        texture.refresh();
      }
    });
    const all = ([[YOURS_LIE, true, false], [HIS_LIE, false, false], [YOURS_COME, true, true], [HIS_COME, false, true]] as const);
    this.stones = all.flatMap(([each, yours, comes]) =>
      each.map((lies, at) => ({
        image: scene.add.image(0, 0, `bruno-stone-${lies[0]}`).setOrigin(0.5, 1).setDepth(STONE_DEPTH).setVisible(false),
        lies, yours, comes, light: 1 + ((at * 5) % 3) * 0.6,
      })));
  }

  public get hop(): number {
    return this.sitting.seen().hop;
  }

  public update(deltaMs: number, { x, y, scale, spots }: HunterStands): void {
    this.sitting.update(deltaMs);
    const { cell, up, hop, stones, glint } = this.sitting.seen();
    this.him.setFrame(cell).setScale(scale).setPosition(x, Math.round(y) + AIR - up).setVisible(true);
    this.glints(Math.round(x + EYE.x * scale), Math.round(y + AIR + EYE.y * scale), glint);
    for (const { image, lies: [picture, awayX, awayY], yours, comes, light } of this.stones) {
      const spot = yours ? spots.yours : spots.his;
      const { width, height } = PICTURES[picture];
      const out = comes ? Math.ceil(height * stones) : height;
      image.setVisible(out > 0);
      if (out > 0) {
        // What is not out of the ground yet is not drawn: its foot stays where it is.
        image.setCrop(0, 0, width, out).setPosition(spot.x + awayX, spot.ground + awayY + (height - out) - Math.round(hop * (comes ? 0.4 : light)));
      }
    }
  }

  /** A star of four points, this far each way. */
  private glints(x: number, y: number, far: number): void {
    this.glint.clear();
    if (far === 0) {
      return;
    }
    const fat = Math.floor(far / 3);
    this.glint.fillStyle(GLINT_EDGE).fillRect(x - far, y, far * 2 + 1, 1).fillRect(x, y - far, 1, far * 2 + 1);
    for (let row = -fat; row <= fat; row += 1) {
      const wide = fat - Math.abs(row);
      this.glint.fillRect(x - wide - 1, y + row, wide * 2 + 3, 1);
    }
    this.glint.fillStyle(GLINT).fillRect(x - far + 2, y, Math.max(1, far * 2 - 3), 1).fillRect(x, y - far + 2, 1, Math.max(1, far * 2 - 3));
    for (let row = -fat; row <= fat; row += 1) {
      const wide = fat - Math.abs(row);
      this.glint.fillRect(x - wide, y + row, wide * 2 + 1, 1);
    }
  }

  public turned(turn: FightTurn): void {
    this.sitting.turned(turn);
  }

  public aims(lands: number): void {
    this.sitting.aims(lands);
  }

  public struck(): void {
    this.sitting.struck();
  }

  public answers(): void {
    this.sitting.bows();
  }
}
