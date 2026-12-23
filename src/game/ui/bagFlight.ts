import { screensMove } from './menuMotion';
import { prefersReducedMotion } from './reducedMotion';

/**
 * A thing on its way between the chest and the bag (BAG, Olly 22 Dec 2026): it
 * hops across in an arc, a whole game pixel at a time, and lands. That it went
 * from there to there is what says it is packed; nothing else does.
 */

/** How long it is in the air. Short enough that pressing again never waits for it. */
export const FLIGHT_MS = 240;

/** How somebody or something goes through the air. */
export interface Flight {
  readonly ms: number;
  readonly steps: number;
  /** How high it goes over the straight way there, in game pixels. */
  readonly rise: number;
}

const HOP: Flight = { ms: FLIGHT_MS, steps: 9, rise: 16 };

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** Where it is at each step, in whole game pixels of `unit`: over the straight line by most in the middle. */
export function flightPath(from: Point, to: Point, unit: number, { rise, steps }: Pick<Flight, 'rise' | 'steps'> = HOP): readonly Point[] {
  const snap = (value: number): number => Math.round(value / unit) * unit;
  return Array.from({ length: steps + 1 }, (_, step) => {
    const along = step / steps;
    return {
      x: snap(from.x + (to.x - from.x) * along),
      y: snap(from.y + (to.y - from.y) * along - Math.sin(Math.PI * along) * rise * unit),
    };
  });
}

/**
 * Flies `picture` across `air` from the middle of one box to the middle of
 * another, both on the glass, and calls `landed` when it is there - at once
 * where nothing moves.
 */
export function flyAcross(air: HTMLElement, picture: string, from: DOMRect, to: DOMRect, unit: number, landed: () => void, how: Flight = HOP): void {
  if (typeof air.animate !== 'function' || !screensMove() || prefersReducedMotion() || from.width === 0 || to.width === 0) {
    landed();
    return;
  }
  const over = air.getBoundingClientRect();
  const middle = (box: DOMRect): Point => ({ x: box.left + box.width / 2 - over.left, y: box.top + box.height / 2 - over.top });
  const thing = air.ownerDocument.createElement('span');
  thing.className = 'kit-flying';
  thing.innerHTML = picture;
  air.append(thing);
  const flight = thing.animate(
    flightPath(middle(from), middle(to), unit, how).map(({ x, y }) => ({ transform: `translate(${x}px, ${y}px)`, easing: 'steps(1, end)' })),
    { duration: how.ms, fill: 'both' },
  );
  let down = false;
  const land = (): void => {
    if (!down) {
      down = true;
      thing.remove();
      landed();
    }
  };
  flight.onfinish = land;
  flight.oncancel = land;
}
