import type Phaser from 'phaser';
import type { Point } from '../base/partnerSendOut';

/** Letters and notes that hang in the air over somebody: a white pixel with ink all round it, so they read on any ground. */
const INK = 0x303848;
const PAPER = 0xf8f8f8;

export const glyph = (rows: readonly string[]): readonly Point[] => rows.flatMap((row, y) => [...row].flatMap((letter, x) => (letter === '#' ? [{ x, y }] : [])));

/** The Zs of anybody asleep, smallest first. */
export const Z = [
  glyph(['###', '.#.', '###']),
  glyph(['#####', '...#.', '..#..', '.#...', '#####']),
  glyph(['#######', '#######', '....##.', '..###..', '.##....', '#######', '#######']),
] as const;

export const glyphHeight = (points: readonly Point[]): number => points[points.length - 1].y;

export function drawGlyph(on: Phaser.GameObjects.Graphics, points: readonly Point[], left: number, top: number, alpha: number): void {
  const [x, y] = [Math.round(left), Math.round(top)];
  on.fillStyle(INK, alpha);
  points.forEach((point) => on.fillRect(x + point.x - 1, y + point.y - 1, 3, 3));
  on.fillStyle(PAPER, alpha);
  points.forEach((point) => on.fillRect(x + point.x, y + point.y, 1, 1));
}
