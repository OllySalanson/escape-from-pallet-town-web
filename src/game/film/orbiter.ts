import { STAMP_PAD } from './letters';
import type { Picture } from './pixels';
import { drawShip } from './planetShip';
import { layLetters, type Letter } from './titleShot';

/**
 * TEAM PLANET going round and round, once the player has seen the last of them
 * (`film/ending.ts`): their ship no bigger than a thumbnail, and the N they
 * knocked off PLANET TOWN tumbling along behind it. The title draws it
 * (`ui/titleOrbit.ts`), and THE POINT's telescope at three sizes
 * (`base/seaTelescopeView.ts`).
 */
const PICTURE = { width: 76, height: 44 } as const;
const SHIP = { x: 58, y: 20, radius: 9 } as const;
const N = { x: 20, y: 24, scale: 0.5, reach: 9 } as const;

/** The picture it is drawn on, `size` times the title's. */
export const orbiterPicture = (size: number): { readonly width: number; readonly height: number } => ({ width: PICTURE.width * size, height: PICTURE.height * size });

/** How far the two of them reach from the picture's middle: the letter's tail to the ship's nose. */
export const orbiterReach = (size: number): { readonly left: number; readonly right: number; readonly top: number; readonly bottom: number } => ({
  left: (N.x - N.reach - PICTURE.width / 2) * size,
  right: (SHIP.x + SHIP.radius - PICTURE.width / 2) * size,
  top: (SHIP.y - SHIP.radius - PICTURE.height / 2) * size,
  bottom: (N.y + N.reach - PICTURE.height / 2) * size,
});

export function drawOrbiter(to: Picture, n: Letter, size: number, ms: number): void {
  to.data.fill(0);
  const { width, height } = n.coats[0];
  layLetters(to, [{ letter: n, x: N.x * size - width / 2 + STAMP_PAD, y: N.y * size - height / 2 + STAMP_PAD, turn: ms / 420, scale: N.scale * size }]);
  drawShip(to, SHIP.x * size, SHIP.y * size, SHIP.radius * size, { ms: ms * 2, lit: 0.8, ringed: false, evening: 0.5 });
}
