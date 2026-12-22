import type Phaser from 'phaser';
import { pictureTexture } from '../film/filmSheets';
import { blank } from '../film/pixels';
import { drawShip } from '../film/planetShip';
import { layLetters, theirN } from '../film/titleShot';

/**
 * TEAM PLANET, for a save that has seen the last of them (`film/ending.ts`):
 * every so often their ship goes over the title, no bigger than a thumbnail,
 * with the N tumbling along behind it, and round it goes again. They cannot
 * leave orbit.
 */

const FIRST_MS = 3_500;
const EVERY_MS = 21_000;
const CROSSES_MS = 6_500;
const PICTURE = { width: 76, height: 44 } as const;
const SHIP = { x: 58, y: 20, radius: 9 } as const;
const STEP_MS = 60;
/** Over the town's dusk, and under the name. */
const DEPTH = 5.5;
const KEY = 'titleOrbit';

/** Where it is across the title, from 0 to 1, or null while it is round the other side. */
export function orbitAt(since: number): number | null {
  const into = since - FIRST_MS;
  const at = into < 0 ? CROSSES_MS : into % EVERY_MS;
  return at < CROSSES_MS ? at / CROSSES_MS : null;
}

export class TitleOrbit {
  private readonly stage: { readonly width: number; readonly height: number };
  private readonly scene: Phaser.Scene;
  private readonly picture = blank(PICTURE.width, PICTURE.height);
  private readonly image: Phaser.GameObjects.Image;
  private readonly n = theirN();
  private visible = true;
  private step = -1;

  public constructor(scene: Phaser.Scene, stage: { readonly width: number; readonly height: number }) {
    this.scene = scene;
    this.stage = stage;
    this.forget();
    pictureTexture(scene.textures, KEY, this.picture);
    this.image = scene.add.image(0, 0, KEY).setOrigin(0.5, 0.5).setDepth(DEPTH).setVisible(false);
  }

  public update(since: number): void {
    const across = orbitAt(since);
    this.image.setVisible(across !== null && this.visible);
    if (across === null) {
      return;
    }
    const { width, height } = this.stage;
    this.image.setPosition(Math.round(-PICTURE.width / 2 + across * (width + PICTURE.width)), Math.round(height * 0.52 - Math.sin(across * Math.PI) * height * 0.13));
    const step = Math.floor(since / STEP_MS);
    if (step !== this.step) {
      this.step = step;
      this.draw(step * STEP_MS);
    }
  }

  public setVisible(visible: boolean): void {
    this.visible = visible;
    this.image.setVisible(visible && this.image.visible);
  }

  public destroy(): void {
    this.image.destroy();
    this.forget();
  }

  private draw(ms: number): void {
    const { picture, n } = this;
    picture.data.fill(0);
    const { width, height } = n.coats[0];
    layLetters(picture, [{ letter: n, x: 20 - width / 2 + 4, y: 24 - height / 2 + 4, turn: ms / 420, scale: 0.5 }]);
    drawShip(picture, SHIP.x, SHIP.y, SHIP.radius, { ms: ms * 2, lit: 0.8, ringed: false, evening: 0.5 });
    const texture = this.scene.textures.get(KEY) as Phaser.Textures.CanvasTexture;
    texture.context.putImageData(new ImageData(new Uint8ClampedArray(picture.data.buffer as ArrayBuffer), picture.width, picture.height), 0, 0);
    texture.refresh();
  }

  private forget(): void {
    if (this.scene.textures.exists(KEY)) {
      this.scene.textures.remove(KEY);
    }
  }
}
