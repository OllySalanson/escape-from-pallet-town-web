import type Phaser from 'phaser';
import { TILE_SIZE } from '../worldMap';

/**
 * How far outside the camera's view a picture's own rectangle may lie and
 * still be drawn: two tiles, for what is drawn a little off its rectangle -
 * a mark's bob, a figure's stride.
 */
export const VIEW_MARGIN = 2 * TILE_SIZE;

/**
 * Whether a game object could show in the camera's view this frame.
 *
 * Only a sprite or an image in the world is ever left out, and only when its
 * rectangle is more than `VIEW_MARGIN` outside the view. Everything else is
 * drawn as Phaser draws it: a tile layer leaves out its own tiles, a container
 * draws what is in it, and a picture pinned to the screen, turned, or of any
 * other kind is drawn wherever it stands.
 */
export function mayShowIn(child: Phaser.GameObjects.GameObject, view: Phaser.Geom.Rectangle): boolean {
  if (child.type !== 'Sprite' && child.type !== 'Image') {
    return true;
  }
  const picture = child as Phaser.GameObjects.Image;
  if (picture.scrollFactorX !== 1 || picture.scrollFactorY !== 1 || picture.rotation !== 0) {
    return true;
  }
  const left = picture.x - picture.displayWidth * picture.originX;
  const top = picture.y - picture.displayHeight * picture.originY;
  return (
    left - VIEW_MARGIN < view.right &&
    left + picture.displayWidth + VIEW_MARGIN > view.x &&
    top - VIEW_MARGIN < view.bottom &&
    top + picture.displayHeight + VIEW_MARGIN > view.y
  );
}

/**
 * Has a scene's cameras draw only what could show in their view.
 *
 * Phaser draws every sprite and image on a scene's list for every camera,
 * wherever it stands. A raid on Greystone Vale holds about 1,500 of them -
 * every townsperson, trainer, Pokemon, cache and mark on the whole map - and
 * about 140 are ever on the screen: drawing the rest cost a frame 5 ms of a
 * phone's time at a quarter of a laptop's speed (the phone hunt, 9 Dec 2026;
 * `docs/screens/raid-drawn-in-view/`). The same frame is drawn, to the pixel.
 *
 * Only the drawing is filtered: what is on the list, visible and placed is
 * untouched, so nothing the game asks of a picture changes.
 */
export function drawOnlyWhatCouldShow(cameras: Phaser.Cameras.Scene2D.CameraManager): void {
  cameras.getVisibleChildren = (children, camera) =>
    children.filter((child) => child.willRender(camera) && mayShowIn(child, camera.worldView));
}
