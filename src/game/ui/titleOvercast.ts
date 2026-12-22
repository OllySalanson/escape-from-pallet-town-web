import type Phaser from 'phaser';
import { cloudInSteps, DUSK_CLOUD, pour } from '../film/cloud';
import { filmIsReady, filmSheets } from '../film/filmSheets';
import { PIKACHU_SHEET, pikachuRiding, RING_SHEETS, ringLoad } from '../film/loot';
import { blank, clamp, easeOut, lerp, share, type Picture } from '../film/pixels';
import { drawShip, holdsWith, RING_CHUNKS } from '../film/planetShip';

/**
 * What the title says about the save under CONTINUE without a word: TEAM
 * PLANET's cloud over the town and their ship hung over that, its ring a chunk
 * the shorter for every piece of THE HARBOUR brought home and the cloud that
 * much thinner. A device with no game on it has the town as it always was,
 * because nothing has happened to it yet; and with the last piece home it is
 * again.
 *
 * It costs the title nothing it has to wait for: the town is up first, the
 * cloud is made a sliver a frame, and then it rolls in and the ship comes down
 * over it.
 */

/** How long between two pictures of the ship: its ring goes round slowly. */
const SHIP_STEP_MS = 90;
/** The cloud goes by a pixel in this long, against the town's own drift. */
const CLOUD_STEP_MS = 110;
/** The cloud meets itself again at this width, so any stage is a row of them. */
const CLOUD_WIDTH = 256;
/** The chase runs along the foot of the screen, clear of it. */
const CLEAR_FOOT = 46;
/** Over the town and under its dusk; the ship is over the dusk, and under the sparkles. */
const CLOUD_DEPTH = 4.5;
const SHIP_DEPTH = 5.5;
const CLOUD_KEY = 'titleOvercastCloud';
const SHIP_KEY = 'titleOvercastShip';
/** From its middle to the tip of its ring, and from its middle to the top of what rides it, for a ship a pixel round. */
export const RING_REACH = 1.95;
export const SHIP_REACH = 1.35;
/** How long the cloud is rolling in, and the ship coming down. */
const ROLLS_IN_MS = 700;
const COMES_DOWN_MS = 1500;
/** The least room between the name and the menu that the ship is hung in; with less, it hangs beside the menu. */
const ROOM_FOR_IT = 84;

/** How much cloud is over the town with this much of it home: from a town seen through the gaps in it to a few wisps. */
export const overcast = (piecesHome: number): number => lerp(0.47, 0.18, piecesHome / RING_CHUNKS);

/**
 * Where the ship hangs: between the name and the menu where a tall screen has
 * the room, and beside the menu where it has not. All of its ring shows either
 * way, since what is gone from the ring is what it is there to say.
 */
export function mooring(
  { width, height }: { readonly width: number; readonly height: number },
  titleBottom: number,
  menu: { readonly x: number; readonly y: number; readonly width: number },
): { readonly x: number; readonly y: number; readonly radius: number } {
  const gap = menu.y - titleBottom;
  if (gap >= ROOM_FOR_IT) {
    return { x: Math.round(width / 2), y: Math.round(titleBottom + gap * 0.53), radius: Math.min(48, Math.round(gap * 0.36)) };
  }
  // From the menu's shadow to the edge of the stage.
  const right = menu.x + menu.width + 2;
  const beside = width - right;
  return {
    x: Math.round(right + beside / 2),
    y: Math.round(titleBottom + (height - titleBottom) * 0.36),
    radius: Math.floor((beside - 2) / 2 / RING_REACH),
  };
}

export class TitleOvercast {
  private readonly scene: Phaser.Scene;
  private readonly stage: { readonly width: number; readonly height: number };
  private readonly piecesHome: number;
  private readonly at: ReturnType<typeof mooring>;
  private readonly making: Generator<void, void>;
  private clouds: readonly Phaser.GameObjects.Image[] = [];
  private ship: Phaser.GameObjects.Image | null = null;
  private draw: (ms: number) => void = () => {};
  private step = -1;
  /** When it was all made, on the title's clock: what it rolls in from. */
  private madeAt: number | null = null;
  private visible = true;

  public constructor(scene: Phaser.Scene, stage: { readonly width: number; readonly height: number }, at: ReturnType<typeof mooring>, piecesHome: number) {
    this.scene = scene;
    this.stage = stage;
    this.at = at;
    this.piecesHome = piecesHome;
    this.forget();
    this.making = this.make();
  }

  /** All of it, there already: a stage measured again, or somebody who asked for less motion. */
  public atOnce(): this {
    while (!this.making.next().done) {
      // Each step of it, one after another.
    }
    this.madeAt = -COMES_DOWN_MS;
    return this;
  }

  /** The title is `since` in. */
  public update(since: number): void {
    if (this.madeAt === null) {
      if (this.making.next().done) {
        this.madeAt = since;
      }
      return;
    }
    const up = since - this.madeAt;
    const drift = Math.floor(since / CLOUD_STEP_MS) % CLOUD_WIDTH;
    this.clouds.forEach((image, index) => image.setX(index * CLOUD_WIDTH - drift).setAlpha(share(up, 0, ROLLS_IN_MS)));
    const down = easeOut(share(up, 0, COMES_DOWN_MS));
    this.ship
      ?.setY(Math.round(lerp(-this.at.radius * SHIP_REACH, this.at.y, down) + Math.sin(since / 1300) * 2))
      .setVisible(this.visible);
    const step = Math.floor(since / SHIP_STEP_MS);
    if (step !== this.step) {
      this.step = step;
      this.draw(step * SHIP_STEP_MS);
    }
  }

  /** The ship goes with the name, while a screen is open over the title. */
  public setVisible(visible: boolean): void {
    this.visible = visible;
    this.ship?.setVisible(visible);
  }

  public destroy(): void {
    this.clouds.forEach((image) => image.destroy());
    this.ship?.destroy();
    this.forget();
  }

  private *make(): Generator<void, void> {
    yield;
    yield* cloudInSteps();
    const { width, height } = this.stage;
    const cloud = blank(CLOUD_WIDTH, height);
    const level = overcast(this.piecesHome);
    pour(cloud, { ms: 0, cover: (_x, y) => level * clamp((height - y) / CLEAR_FOOT - 0.4), colours: DUSK_CLOUD });
    this.put(CLOUD_KEY, cloud);
    this.clouds = Array.from({ length: Math.ceil(width / CLOUD_WIDTH) + 1 }, (_image, index) =>
      this.scene.add
        .image(index * CLOUD_WIDTH, 0, CLOUD_KEY)
        .setOrigin(0, 0)
        .setDepth(CLOUD_DEPTH)
        .setAlpha(0),
    );
    yield;
    this.moor();
  }

  private moor(): void {
    const { x, radius } = this.at;
    const { textures } = this.scene;
    const picture = blank(Math.ceil(radius * RING_REACH) * 2, Math.ceil(radius * SHIP_REACH) * 2);
    // The ship without its load is still the ship: a picture on its way is never waited for.
    const sheet = filmSheets(textures);
    const riding = filmIsReady(textures, [...RING_SHEETS, PIKACHU_SHEET])
      ? [...ringLoad(sheet, Math.max(0.6, radius / 58), Math.round(radius / 3)), pikachuRiding(sheet, Math.max(0.75, radius / 52))]
      : [];
    const holds = holdsWith(this.piecesHome);
    const show = this.put(SHIP_KEY, picture);
    this.draw = (ms) => {
      picture.data.fill(0);
      drawShip(picture, picture.width / 2, picture.height / 2, radius, { ms, riding, evening: 0.6, holds });
      show();
    };
    this.ship = this.scene.add.image(x, -picture.height, SHIP_KEY).setOrigin(0.5, 0.5).setDepth(SHIP_DEPTH).setVisible(false);
  }

  /** Puts a picture up as a texture, and says how to put it up again once it has been painted over. */
  private put(key: string, picture: Picture): () => void {
    const texture = this.scene.textures.createCanvas(key, picture.width, picture.height)!;
    const pixels = new ImageData(new Uint8ClampedArray(picture.data.buffer as ArrayBuffer), picture.width, picture.height);
    const show = (): void => {
      texture.context.putImageData(pixels, 0, 0);
      texture.refresh();
    };
    show();
    return show;
  }

  private forget(): void {
    for (const key of [CLOUD_KEY, SHIP_KEY]) {
      if (this.scene.textures.exists(key)) {
        this.scene.textures.remove(key);
      }
    }
  }
}
