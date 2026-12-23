import type Phaser from 'phaser';
import { iconTextureKey, itemIconName } from './icons';

/**
 * A thought bubble with a thing in it: what somebody is waiting to have
 * carried home, out in THE HARBOUR, the medicine a hurt partner wants on a raid
 * (`base/partnerFigure.ts`), and the ride a PIDGEY is showing somebody the way to
 * (`base/pidgeyFigure.ts`). Drawn a pixel at a time, as FireRed's
 * bubbles are: an ink rim, a cream inside, and a tail at its left foot.
 */

/** The bubble's size, tail and all. */
export const THOUGHT_WIDTH = 20;
export const THOUGHT_HEIGHT = 25;

export interface ThoughtBubble {
  readonly bubble: Phaser.GameObjects.Container;
  /** Turns it to lean left, its tail at its right foot, or back. */
  turn(left: boolean): void;
}

/** A thought of `itemId`, at the world's origin until its owner seats it. */
export const thoughtBubble = (scene: Phaser.Scene, itemId: string, depth: number): ThoughtBubble => thoughtOf(scene, itemIconName(itemId), depth);

/** A thought of anything with an icon (`ui/icons.ts`): a ride home, say. */
export function thoughtOf(scene: Phaser.Scene, icon: string, depth: number): ThoughtBubble {
  const cloud = scene.add.image(0, 0, thoughtBubbleTexture(scene)).setOrigin(0, 0);
  const thing = scene.add.image(3, 2, iconTextureKey(icon)).setOrigin(0, 0);
  const bubble = scene.add.container(0, 0, [cloud, thing]).setDepth(depth);
  return {
    bubble,
    turn: (left) => {
      cloud.setFlipX(left);
      thing.setX(left ? 1 : 3);
    },
  };
}

function thoughtBubbleTexture(scene: Phaser.Scene): string {
  const key = 'thought-bubble';
  // A stand-in scene has no textures to paint in.
  if (!scene.textures?.createCanvas || scene.textures.exists(key)) {
    return key;
  }
  const rows = [
    '..oooooooooooooooo..',
    '.occcccccccccccccco.',
    'occcccccccccccccccco',
    'occcccccccccccccccco',
    'occcccccccccccccccco',
    'occcccccccccccccccco',
    'occcccccccccccccccco',
    'occcccccccccccccccco',
    'occcccccccccccccccco',
    'occcccccccccccccccco',
    'occcccccccccccccccco',
    'occcccccccccccccccco',
    'occcccccccccccccccco',
    'occcccccccccccccccco',
    'occcccccccccccccccco',
    'occcccccccccccccccco',
    'occcccccccccccccccco',
    'occcccccccccccccccco',
    '.occcccccccccccccco.',
    '..oooooooooooooooo..',
    '....ooo.............',
    '...occco............',
    '....ooo.............',
    '.....oo.............',
    '.....oo.............',
  ];
  const width = rows[0].length;
  const texture = scene.textures.createCanvas(key, width, rows.length);
  if (!texture) {
    return key;
  }
  const image = texture.context.createImageData(width, rows.length);
  const inks: Readonly<Record<string, readonly [number, number, number]>> = { o: [23, 23, 23], c: [253, 246, 227] };
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const ink = inks[ch];
      if (ink) image.data.set([ink[0], ink[1], ink[2], 255], (y * width + x) * 4);
    }),
  );
  texture.context.putImageData(image, 0, 0);
  texture.refresh();
  return key;
}
