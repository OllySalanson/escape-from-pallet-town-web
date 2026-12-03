import type Phaser from 'phaser';
import { drawPixelWindow } from './pixelWindow';

/**
 * What shows while the game's art or script arrives: the title's own dusk, and
 * a bar filling in its mint, so the first thing on screen is the colour of the
 * title it is about to become rather than a black box. No words - the typeface
 * may be one of the things still on its way. Drawn by `BootScene` for the
 * boot's pictures and by `StandInScene` for the game's later script part.
 *
 * Returns the bar's setter, 0 to 1. The bar never goes back: what it is handed
 * can step back a little (a pack's pictures being unpacked, a dropped download
 * asked for again), so it holds the furthest it has been.
 */
export function drawLoadingBar(scene: Phaser.Scene): (progress: number) => void {
  const { width, height } = scene.scale;
  const dusk = scene.add.graphics();
  dusk.fillStyle(0x0a1428, 1);
  dusk.fillRect(0, 0, width, height);
  const barWidth = Math.min(120, width - 64);
  const bar = { x: Math.floor((width - barWidth) / 2), y: Math.floor(height * 0.62), width: barWidth, height: 7 };
  drawPixelWindow(dusk, bar, { fill: 0x221d1e });
  const fill = scene.add.graphics();
  let shown = 0;
  let drawn = -1;
  return (progress) => {
    shown = Math.max(shown, Math.min(1, progress));
    const pixels = Math.round((bar.width - 4) * shown);
    if (pixels === drawn) {
      return;
    }
    drawn = pixels;
    fill.clear();
    fill.fillStyle(0x8ed4c2, 1);
    fill.fillRect(bar.x + 2, bar.y + 2, pixels, bar.height - 4);
  };
}
