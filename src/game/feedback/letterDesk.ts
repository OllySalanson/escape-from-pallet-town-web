import { publicAssetUrl } from '../publicAssetUrl';
import { screensMove } from '../ui/menuMotion';
import { prefersReducedMotion } from '../ui/reducedMotion';
import { pictureOf } from '../ui/roomFigures';
import { LETTER_THINGS, type LetterThing } from './letterArt';

/**
 * What the letter's desk needs of the page (`feedback/feedbackPanel.ts` is its
 * markup, `scenes/FeedbackScene.ts` what happens): the pictures of its things,
 * handed to the stylesheet once, and the PIDGEY that flies off with it.
 */

/** Stood there, breathing in, and its wings up, folded and down: `scripts/draw-letter-pidgey.mjs`. */
const PIDGEY = 'assets/letter-pidgey.png';
/** How much of the picture is over it for its wings to go up in, in game pixels. */
const OVER_IT = 10;

/** Every picture the stylesheet draws the desk with, as `--letter-<name>`. */
export function dressTheDesk(root: HTMLElement): void {
  for (const [name, { wide, tall, paint }] of Object.entries(LETTER_THINGS) as [LetterThing, (typeof LETTER_THINGS)[LetterThing]][]) {
    root.style.setProperty(`--letter-${name}`, `url('${pictureOf(`letter-${name}`, wide, tall, paint)}')`);
  }
  root.style.setProperty('--letter-pidgey', `url('${new URL(publicAssetUrl(PIDGEY), document.baseURI).href}')`);
}

/** A picture of the flight every so often, and how far it goes in one, in game pixels. */
const BEAT_MS = 40;
const ACROSS = 7;
/** It drops off the edge of the desk, finds its wings, and climbs. */
const CLIMB: readonly number[] = [1, 2, 2, 1, 0, -1, -2, -3, -4, -4];

/** How far up or down it is after so many beats. */
export function flownTo(beat: number): { readonly x: number; readonly y: number } {
  let y = 0;
  for (let at = 0; at < beat; at += 1) {
    y += CLIMB[Math.min(at, CLIMB.length - 1)];
  }
  return { x: -ACROSS * beat, y };
}

/**
 * The PIDGEY that was on the desk, off across the game with the letter. It is
 * the page's and not the panel's, so somebody who has shut the panel already
 * still sees it go.
 */
export function flyAway(from: Element | null, unit: number): void {
  if (!from || !screensMove() || prefersReducedMotion()) {
    return;
  }
  const start = from.getBoundingClientRect();
  const wears = getComputedStyle(from);
  const flier = document.createElement('i');
  flier.className = 'letter-flier';
  flier.setAttribute('aria-hidden', 'true');
  flier.style.cssText = `--u:${unit}px;--letter-pidgey:${wears.getPropertyValue('--letter-pidgey')};--letter-envelope:${wears.getPropertyValue('--letter-envelope')};left:${start.left}px;top:${start.top - OVER_IT * unit}px`;
  document.body.append(flier);
  let beat = 0;
  const flying = setInterval(() => {
    beat += 1;
    const { x, y } = flownTo(beat);
    flier.style.translate = `${x * unit}px ${y * unit}px`;
    const here = flier.getBoundingClientRect();
    if (!flier.isConnected || here.right < 0 || here.bottom < 0) {
      clearInterval(flying);
      flier.remove();
    }
  }, BEAT_MS);
}
