import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { drawOnlyWhatCouldShow, mayShowIn, VIEW_MARGIN } from './viewCulling';

/** The camera's view: 390 by 460 of the world, from (1000, 2000). */
const VIEW = { x: 1000, y: 2000, right: 1390, bottom: 2460 } as Phaser.Geom.Rectangle;

/** A picture as culling sees one: a 16 by 32 figure, its origin at its top left, in the world. */
function picture(at: Partial<Phaser.GameObjects.Image> & { readonly x: number; readonly y: number }): Phaser.GameObjects.GameObject {
  return {
    type: 'Sprite',
    displayWidth: 16,
    displayHeight: 32,
    originX: 0,
    originY: 0,
    scrollFactorX: 1,
    scrollFactorY: 1,
    rotation: 0,
    willRender: () => true,
    ...at,
  } as unknown as Phaser.GameObjects.GameObject;
}

describe('what the camera draws', () => {
  it('draws a figure in the view, and one whose rectangle reaches into the view or the margin round it', () => {
    expect(mayShowIn(picture({ x: 1100, y: 2100 }), VIEW)).toBe(true);
    // Mostly off the left edge, a pixel still on.
    expect(mayShowIn(picture({ x: 985, y: 2100 }), VIEW)).toBe(true);
    // All of it off the left edge, but within the margin.
    expect(mayShowIn(picture({ x: 1000 - 16 - VIEW_MARGIN + 1, y: 2100 }), VIEW)).toBe(true);
  });

  it('leaves out a figure further off than the margin, on every side', () => {
    expect(mayShowIn(picture({ x: 1000 - 16 - VIEW_MARGIN, y: 2100 }), VIEW)).toBe(false);
    expect(mayShowIn(picture({ x: 1390 + VIEW_MARGIN, y: 2100 }), VIEW)).toBe(false);
    expect(mayShowIn(picture({ x: 1100, y: 2000 - 32 - VIEW_MARGIN }), VIEW)).toBe(false);
    expect(mayShowIn(picture({ x: 1100, y: 2460 + VIEW_MARGIN }), VIEW)).toBe(false);
    expect(mayShowIn(picture({ x: 40, y: 40 }), VIEW)).toBe(false);
  });

  it('measures a picture from its origin and at its drawn size', () => {
    // Centred on a point just past the margin: half of it reaches back in.
    expect(mayShowIn(picture({ x: 1390 + VIEW_MARGIN + 7, y: 2100, originX: 0.5 }), VIEW)).toBe(true);
    expect(mayShowIn(picture({ x: 1390 + VIEW_MARGIN + 9, y: 2100, originX: 0.5 }), VIEW)).toBe(false);
    // Drawn four times its size, a picture off the view's top reaches down into it.
    expect(mayShowIn(picture({ x: 1100, y: 1880, displayHeight: 128 }), VIEW)).toBe(true);
  });

  it('draws anything it cannot place in the world as Phaser does, wherever it stands', () => {
    const far = { x: 40, y: 40 };
    // Pinned to the screen, a corner chip or a panel.
    expect(mayShowIn(picture({ ...far, scrollFactorX: 0, scrollFactorY: 0 }), VIEW)).toBe(true);
    // Turned, so its rectangle is not where its sides are.
    expect(mayShowIn(picture({ ...far, rotation: 0.5 }), VIEW)).toBe(true);
    // A tile layer, a container, a graphics, a text: not a sprite or an image.
    for (const type of ['TilemapLayer', 'Container', 'Graphics', 'Text', 'TileSprite']) {
      expect(mayShowIn(picture({ ...far, type }), VIEW)).toBe(true);
    }
    expect(mayShowIn(picture({ ...far, type: 'Image' }), VIEW)).toBe(false);
  });

  it('has the cameras hand the renderer only what will render and could show', () => {
    const cameras = {} as Phaser.Cameras.Scene2D.CameraManager;
    drawOnlyWhatCouldShow(cameras);
    const inView = picture({ x: 1100, y: 2100 });
    const hidden = picture({ x: 1100, y: 2100, willRender: () => false });
    const away = picture({ x: 40, y: 40 });
    const camera = { worldView: VIEW } as Phaser.Cameras.Scene2D.Camera;
    expect(cameras.getVisibleChildren([inView, hidden, away], camera)).toEqual([inView]);
  });
});
