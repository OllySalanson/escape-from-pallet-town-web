/**
 * How far down its top-right corner the page stands buttons over the game, in
 * game pixels: SETTINGS and HELP, in a window with no margin to hold them
 * (`stageFrame.ts`'s `controlsOver`; 1024x768, 1200x768, 1280x960). Zero
 * everywhere else.
 *
 * What the game draws in that corner - the raid's clock, the dialogue box
 * seated at the top - stands below it, so the buttons never sit over the time
 * or a line (the visual hunt, 6 Dec 2026). A screen of the page's own that
 * stands in that corner with no title bar of its own - the Raid Arena rim's
 * card, docked down the right - stands under them too, by `cornerInsetTop`.
 */
let reserved = 0;

/** Says how far down the corner the buttons reach, in game pixels; zero when there are none over it. */
export function reserveTopRightCorner(gamePixels: number): void {
  reserved = Math.max(0, Math.ceil(gamePixels));
}

/** How far down the game's top-right corner is taken, in game pixels. */
export function topRightCornerReserved(): number {
  return reserved;
}

/**
 * How far down the menu layer a screen in the top-right corner stands to be a
 * game pixel clear of the buttons over it, in the layer's own CSS pixels; zero
 * when no buttons stand over the game. Written on the layer as
 * `--corner-inset-top` (`stageScaler.ts`) for the Raid Arena rim's card.
 *
 * The menu layer has a box and a pixel of its own (`menuStage.ts`), so the
 * game's pixels are turned into CSS pixels at the game's zoom and measured
 * from the layer's top. Counted in the menus' own pixel, the card stood under
 * them only where the two pixels were one size (1024x768); at 1200x768 the
 * menus' is 2 to the game's 3, and the screen's top line ran through SETTINGS
 * and HELP (the first session's look, 9 Dec 2026).
 */
export function cornerInsetTop(gamePixels: number, canvasTop: number, zoom: number, layerTop: number): number {
  if (gamePixels <= 0) {
    return 0;
  }
  return Math.max(0, Math.round(canvasTop + (gamePixels + 1) * zoom - layerTop));
}
