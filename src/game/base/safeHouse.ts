import type Phaser from 'phaser';
import { iconTextureKey } from '../ui/icons';
import { drawPixelWindow } from '../ui/pixelWindow';

/**
 * The little house in a white bubble over whoever comes home whatever happens,
 * at the pit's edge as they jump (`overTheShoulderView.ts`). At RESCUE, where they
 * are chosen, and on TEAM the same house is a plaque by their feet
 * (`ui/kitRoomView.ts`).
 */

export const SAFE_HOUSE_ICON = iconTextureKey('home');
export const SAFE_HOUSE = { width: 20, height: 19 } as const;

/** Draws the bubble with its point just over `foot`, in the middle of `middle`; the icon goes where it says. */
export function drawSafeHouse(g: Phaser.GameObjects.Graphics, middle: number, foot: number): { readonly x: number; readonly y: number } {
  const x = Math.round(middle) - 10;
  const y = foot - 21;
  drawPixelWindow(g, { x, y, ...SAFE_HOUSE }, { fill: 0xffffff });
  g.fillStyle(0xffffff, 1).fillRect(x + 8, y + 18, 4, 1).fillRect(x + 9, y + 19, 2, 1);
  g.fillStyle(0x171717, 1)
    .fillRect(x + 7, y + 18, 1, 1)
    .fillRect(x + 12, y + 18, 1, 1)
    .fillRect(x + 8, y + 19, 1, 1)
    .fillRect(x + 11, y + 19, 1, 1)
    .fillRect(x + 9, y + 20, 2, 1);
  return { x: x + 2, y: y + 1 };
}
