import type Phaser from 'phaser';
import { CAPTION_BAND } from '../world/depths';

/**
 * The second camera of a scene that draws its world more than once over
 * (`roomZoom.ts`, `base/harbourZoom.ts`): the main one draws the world, larger,
 * and this one everything fixed to the screen, at the screen's own size.
 */

/**
 * Whether the screen's own camera draws a thing: one fixed to the screen and
 * drawn over the world - the dialogue box, the hint, the raid's chips, the
 * place's board, the way mark's arrow at the edge. One fixed to the screen but
 * laid among the world's layers, under the captions, is the world's: the
 * night's wash (`harbourNight.ts`), drawn by the screen's camera after the
 * whole world, washed every caption and figure at night.
 */
export function drawnByTheScreen(thing: { readonly scrollFactorX?: number; readonly scrollFactorY?: number; readonly depth?: number }): boolean {
  return thing.scrollFactorX === 0 && thing.scrollFactorY === 0 && (thing.depth ?? 0) >= CAPTION_BAND;
}

export interface ZoomRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Where the camera's view starts, in the world's pixels: Phaser's `worldView`. */
export interface ViewCorner {
  readonly left: number;
  readonly top: number;
}

/** A rectangle drawn on the screen, in the world's pixels under it. */
export function screenRectOnWorld(rect: ZoomRect, view: ViewCorner, zoom: number): ZoomRect {
  return { x: view.left + rect.x / zoom, y: view.top + rect.y / zoom, width: rect.width / zoom, height: rect.height / zoom };
}

/** A rectangle of the world, where it is drawn on the screen. */
export function worldRectOnScreen(rect: ZoomRect, view: ViewCorner, zoom: number): ZoomRect {
  return { x: (rect.x - view.left) * zoom, y: (rect.y - view.top) * zoom, width: rect.width * zoom, height: rect.height * zoom };
}

/**
 * Where a camera's view starts, off its own scroll: `startFollow` and
 * `centerOn` set that at once, where `worldView` waits for the first draw. A
 * zoomed camera's scroll is not its corner: it draws about its middle.
 */
export function viewCorner(camera: { readonly scrollX: number; readonly scrollY: number; readonly width: number; readonly height: number; readonly zoom?: number }): ViewCorner {
  const { zoom = 1 } = camera;
  if (zoom === 1) {
    return { left: camera.scrollX, top: camera.scrollY };
  }
  return {
    left: camera.scrollX + (camera.width - camera.width / zoom) / 2,
    top: camera.scrollY + (camera.height - camera.height / zoom) / 2,
  };
}

export class ScreenCamera {
  private camera: Phaser.Cameras.Scene2D.Camera | null = null;
  /**
   * What the main camera was told to leave to the screen's: only these, so
   * what it was told to ignore for a camera of its own - THE POINT's telescope
   * draws its sea and its glass with two - stays ignored.
   */
  private leftToScreen = new WeakSet<Phaser.GameObjects.GameObject>();
  private away = false;

  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  /** A scene starting again has its cameras made afresh. */
  public forget(): void {
    this.camera = null;
    this.leftToScreen = new WeakSet();
    this.away = false;
  }

  /** Nothing fixed to the screen is drawn from here on: the world alone is being pictured. */
  public putAway(): void {
    this.away = true;
    this.camera?.setVisible(false);
  }

  /**
   * Made while the world is drawn more than once over and taken away when it
   * is not (a phone turned on its side, a door back out to the street), with
   * everything the main camera was told to leave to it given back.
   */
  public fit(zoom: number): void {
    const { cameras, scale, children } = this.scene;
    if (zoom > 1) {
      this.camera ??= cameras.add(0, 0, scale.width, scale.height, false, 'screen').setRoundPixels(true);
      this.camera.setSize(scale.width, scale.height);
      this.route();
      return;
    }
    const screen = this.camera;
    if (!screen) {
      return;
    }
    const main = cameras.main.id;
    for (const object of children.list) {
      // The screen's id is free again, and a camera made later may be given it.
      object.cameraFilter &= ~screen.id;
      if (this.leftToScreen.has(object)) {
        object.cameraFilter &= ~main;
        this.leftToScreen.delete(object);
      }
    }
    cameras.remove(screen);
    this.camera = null;
  }

  /**
   * Before every frame is drawn, while there is a screen camera: what is fixed
   * to the screen and drawn over the world is drawn by it at the screen's
   * size, and everything else by the main camera with the world
   * (`drawnByTheScreen`). A door's fade is the main camera's, and the screen's
   * things go with it, as they did when one camera drew both; so does the main
   * camera being put away (behind the telescope's glass). What the main camera
   * ignores for a camera of its own is drawn by neither. A camera is also the
   * only one that answers a press on what it draws (Phaser asks `willRender`),
   * so a tap on YES is the screen's.
   */
  public route(): void {
    const screen = this.camera;
    if (!screen) {
      return;
    }
    const { main } = this.scene.cameras;
    for (const object of this.scene.children.list) {
      // Anything without a scroll factor of its own scrolls with the world.
      const fixed = drawnByTheScreen(object as Partial<Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth>);
      const left = this.leftToScreen.has(object);
      if ((object.cameraFilter & main.id) !== 0 && !left) {
        object.cameraFilter |= screen.id;
      } else if (fixed) {
        object.cameraFilter = (object.cameraFilter | main.id) & ~screen.id;
        this.leftToScreen.add(object);
      } else {
        object.cameraFilter = (object.cameraFilter | screen.id) & ~main.id;
        this.leftToScreen.delete(object);
      }
    }
    screen.setVisible(main.visible && !this.away);
    // How dark the main camera's fade is: Phaser's own sum, which its types keep private.
    const fade = main.fadeEffect;
    const dark = fade.isRunning ? (fade.direction ? fade.progress : 1 - fade.progress) : fade.isComplete && fade.direction ? 1 : 0;
    screen.setAlpha(1 - dark);
  }
}
