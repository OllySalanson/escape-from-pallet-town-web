import type Phaser from 'phaser';
import type { GridPosition } from '../movement/gridMovement';

/**
 * Joy's counter, where the first mission ends (the captain, 6 Dec 2026: "you
 * give the bag to her, she puts it on the table, then she heals your Squirtle
 * for you, and then she gives you the leftovers"). `BaseScene.joyTakesHerBag`
 * plays it; this is where things stand while it does, in room pixels of the
 * POKéMON CENTER (`rooms.ts`), read off the Center's own back piece
 * (`pc.back` on `frlg-base.png`).
 */

/** Where the player stands to hand the bag over: across the counter from Joy, two rows below her. */
export const BEFORE_JOY: GridPosition = { x: 7, y: 4 };

/**
 * Her bag, set down on the counter at her right hand, standing on its top
 * clear of the PC box behind and the flowers at the end. It stays there for
 * good (`ERRAND_DISPLAY`), so the room shows the favour done.
 */
export const BAG_ON_THE_COUNTER = { x: 144, y: 40 } as const;
/** The counter's cell the bag stands on, which the Poké Balls waiting to be treated leave to it. */
export const BAG_SEAT = 9;

/**
 * The six lights on Joy's machine, the top left of a ball set on each, filled
 * as FireRed fills them: left and right, top row first. The lights are the
 * piece's 2x2 green squares at x 92 and 98, y 27, 31 and 35.
 */
export const MACHINE_SLOTS: readonly { readonly x: number; readonly y: number }[] = [
  { x: 91, y: 26 },
  { x: 97, y: 26 },
  { x: 91, y: 30 },
  { x: 97, y: 30 },
  { x: 91, y: 34 },
  { x: 97, y: 34 },
];

/** The middle of the first of them, which is the partner's own ball. */
export const ON_ITS_LIGHT = { x: MACHINE_SLOTS[0].x + 2, y: MACHINE_SLOTS[0].y + 2 } as const;

/** How many balls go on the machine: one for each Pokémon at base, as many as it holds. */
export function ballsOnTheMachine(atBase: number): number {
  return Math.min(MACHINE_SLOTS.length, Math.max(1, atBase));
}

/** A ball set on the machine every this long, as FireRed's nurse sets them down one by one. */
export const BALL_SET_DOWN_MS = 230;
/** The jingle's chimes, which the balls flash with: `joyHeals` has four, this far apart. */
export const MACHINE_CHIMES = 4;
export const MACHINE_CHIME_MS = 220;
/** Each flash outlasts a 100ms frame, which test mode hands the world, so no frame can step over one. */
export const MACHINE_FLASH_MS = 120;
/** After the last chime, the balls stay this long before she takes them off. */
export const MACHINE_DONE_MS = 380;
/** From the balls leaving her until she speaks: the partner back over the counter, out, and a moment with it. */
export const TOGETHER_AGAIN_MS = 950;
/** The bag's flight: from the player's hands up to Joy, and from her hands down on to the counter. */
export const BAG_TO_JOY_MS = 260;
export const BAG_DOWN_MS = 220;

/**
 * The little ball a machine holds, five pixels across, in the inks of the
 * counter's own resting balls (`scripts/cut-frlg-base.mjs`'s `BALL`): a red top
 * with its shine, the black band, a white bottom.
 */
const MACHINE_BALL = ['.kkk.', 'krrwk', 'kkkkk', 'kwwwk', '.kkk.'];
const MACHINE_BALL_INK: Readonly<Record<string, readonly [number, number, number]>> = {
  k: [36, 31, 46],
  r: [230, 70, 60],
  w: [239, 244, 250],
};

/** The machine's ball, drawn once into a texture of its own. */
export function machineBallTexture(scene: Phaser.Scene): string {
  const key = 'joy-machine-ball';
  if (scene.textures.exists(key)) {
    return key;
  }
  const width = MACHINE_BALL[0].length;
  const texture = scene.textures.createCanvas(key, width, MACHINE_BALL.length);
  if (!texture) {
    return key;
  }
  const image = texture.context.createImageData(width, MACHINE_BALL.length);
  MACHINE_BALL.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const ink = MACHINE_BALL_INK[ch];
      if (ink) image.data.set([ink[0], ink[1], ink[2], 255], (y * width + x) * 4);
    }),
  );
  texture.context.putImageData(image, 0, 0);
  texture.refresh();
  return key;
}
