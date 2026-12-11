import Phaser from 'phaser';
import { cloudSheet } from '../base/cloudSheet';
import type { WindowLight } from '../base/homeClock';
import { inkAtHour } from '../base/pitClock';

/**
 * From the title into the game through the portal's cloud.
 *
 * NEW GAME to THE RAID ARENA's first frame took 2.9 to 4.7 seconds on a
 * production build (median 3.3s, `tools/playtest/hallBuild.mjs`, 7 Dec 2026),
 * all of it one frame: composing the vale for the pit (0.8s), painting the
 * pit's floor (0.9s), its stands, steps and glow (0.7s), and the rest of the
 * hall. The title faded to black and the black stood still the whole time.
 *
 * Now the title goes under the cloud the whole game is about, the jump's own
 * sheet (`base/cloudSheet.ts`) in the hour's light the pit is painted in, and
 * the cloud keeps drifting while the hall is built: it is a layer of the page
 * moved by the browser's compositor, which goes on drawing while the game's
 * thread is busy, where the canvas cannot. When the hall has drawn its first
 * frame the cloud clears off it - the cloud is its fade in, so it does not
 * fade up from black under it as well - and the first look down the pit
 * (`base/hallOpening.ts`) waits for it to have cleared (`cloudPassUp`).
 * CONTINUE on a raid in flight goes on from the harbour, before it draws,
 * into the raid or the fight it was taken up at (`run/raidResume.ts`), so
 * `WorldScene` and `BattleScene` say they have landed too: neither did, and a
 * fight taken up on CONTINUE stood under the cloud, a plain blue screen, for
 * the whole of `LONGEST_MS` (playtest, 10 Dec 2026). Any other scene the pass
 * can end on must say so as well.
 *
 * Two layers of one sheet, the nearer flipped and see-through, each moved in
 * whole game pixels (`steps()`), so the pixels stay on the screen's own grid.
 * Under reduced motion it comes and goes and does not drift. Test mode never
 * plays it: a stepped game has no busy frame to cover, and a picture taken the
 * moment the hall is up would be of the cloud.
 */

/** The cloud coming over the title: most of the way in when the game is handed over (the title's own 180ms). */
export const CLOUD_PASS_IN_MS = 240;
/** The cloud clearing off the scene it went to, from the first frame that scene has drawn. */
export const CLOUD_PASS_OUT_MS = 440;
/** However long the game takes, the cloud is never left over it longer than this. */
const LONGEST_MS = 30_000;

/** The sheet repeats every this many game pixels, which is what a drift loops over. */
const SHEET = 256;
/** The far layer goes one game pixel west in this long; the near one a pixel south-east in this long. */
const FAR_STEP_MS = 80;
const NEAR_STEP_MS = 50;
/** How much of the near layer is seen through. */
const NEAR_ALPHA = 0.5;

/** The class the pass is found by, as `gameLifecycle.ts` sweeps it away on a remount. */
export const CLOUD_PASS_CLASS = 'cloud-pass';

interface Pass {
  readonly element: HTMLElement;
  landed: boolean;
  clearing: boolean;
}

let current: Pass | null = null;

/** Whether the cloud is over the screen: from the press until it has cleared. */
export function cloudPassUp(): boolean {
  return current !== null;
}

/** The scene the pass was going to has been built: the cloud clears once it has drawn. */
export function cloudPassLanded(): void {
  if (current) {
    current.landed = true;
  }
}

/** The sheet in the hour's light, as the pit's floor paints its cloud (`arenaPit.ts` `putCloud`). */
function paintedSheet(light: WindowLight): HTMLCanvasElement {
  const sheet = cloudSheet(SHEET);
  const data = sheet.data;
  for (let at = 0; at < data.length; at += 4) {
    const [red, green, blue] = inkAtHour([data[at], data[at + 1], data[at + 2]], 'sea', light);
    data[at] = red;
    data[at + 1] = green;
    data[at + 2] = blue;
  }
  const canvas = document.createElement('canvas');
  canvas.width = sheet.width;
  canvas.height = sheet.height;
  canvas.getContext('2d')?.putImageData(new ImageData(data, sheet.width, sheet.height), 0, 0);
  return canvas;
}

/** One layer: the sheet laid over the screen and a repeat more, at the game's zoom, in whole pixels. */
function layer(sheet: HTMLCanvasElement, width: number, height: number, zoom: number, flipped: boolean): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width + SHEET;
  canvas.height = height + SHEET;
  const context = canvas.getContext('2d');
  if (context) {
    if (flipped) {
      context.translate(canvas.width, canvas.height);
      context.scale(-1, -1);
    }
    const pattern = context.createPattern(sheet, 'repeat');
    if (pattern) {
      context.fillStyle = pattern;
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
  }
  Object.assign(canvas.style, {
    position: 'absolute',
    left: flipped ? `${-SHEET * zoom}px` : '0px',
    top: flipped ? `${-SHEET * zoom}px` : '0px',
    width: `${canvas.width * zoom}px`,
    height: `${canvas.height * zoom}px`,
    imageRendering: 'pixelated',
    willChange: 'transform',
    opacity: flipped ? String(NEAR_ALPHA) : '1',
  });
  return canvas;
}

/**
 * Puts the cloud over the game, coming in over `CLOUD_PASS_IN_MS`, until the
 * scene it is going to says it has landed (`cloudPassLanded`) and has drawn.
 * Whether it did: nothing at all where there is no page or it cannot animate a
 * layer, and the caller goes into the game as it did before.
 */
export function passThroughCloud(game: Phaser.Game, light: WindowLight, still: boolean): boolean {
  if (current || typeof document === 'undefined' || typeof HTMLElement === 'undefined' || typeof HTMLElement.prototype.animate !== 'function') {
    return false;
  }
  const parent = game.canvas?.parentElement;
  if (!parent) {
    return false;
  }
  const zoom = game.scale.zoom;
  const width = Math.ceil(game.scale.width);
  const height = Math.ceil(game.scale.height);
  const element = document.createElement('div');
  element.className = CLOUD_PASS_CLASS;
  element.setAttribute('aria-hidden', 'true');
  Object.assign(element.style, {
    position: 'absolute',
    left: '0px',
    top: '0px',
    width: '100%',
    height: '100%',
    overflow: 'hidden',
    pointerEvents: 'none',
    zIndex: '1',
    opacity: '0',
    willChange: 'opacity',
  });
  const sheet = paintedSheet(light);
  const far = layer(sheet, width, height, zoom, false);
  const near = layer(sheet, width, height, zoom, true);
  element.append(far, near);
  parent.append(element);
  const pass: Pass = { element, landed: false, clearing: false };
  current = pass;

  element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: CLOUD_PASS_IN_MS, easing: 'ease-out', fill: 'forwards' });
  if (!still) {
    const drift = (canvas: HTMLCanvasElement, dx: number, dy: number, stepMs: number): void => {
      canvas.animate(
        [{ transform: 'translate(0px, 0px)' }, { transform: `translate(${dx * SHEET * zoom}px, ${dy * SHEET * zoom}px)` }],
        { duration: SHEET * stepMs, easing: `steps(${SHEET})`, iterations: Infinity },
      );
    };
    drift(far, -1, 0, FAR_STEP_MS);
    drift(near, 1, 1, NEAR_STEP_MS);
  }

  const gone = (): void => {
    game.events.off(Phaser.Core.Events.POST_RENDER, drawn);
    element.remove();
    if (current === pass) {
      current = null;
    }
  };
  const clear = (): void => {
    if (pass.clearing) {
      return;
    }
    pass.clearing = true;
    const out = element.animate([{ opacity: 1 }, { opacity: 0 }], { duration: CLOUD_PASS_OUT_MS, easing: 'ease-in-out', fill: 'forwards' });
    out.finished.then(gone, gone);
  };
  // The scene has landed and the frame it was built in has been drawn under the cloud.
  const drawn = (): void => {
    if (pass.landed) {
      clear();
    }
  };
  game.events.on(Phaser.Core.Events.POST_RENDER, drawn);
  setTimeout(clear, LONGEST_MS);
  return true;
}
