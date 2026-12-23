import { takeWholePhone } from '../display/wholePhone';
import { touchPlay } from '../input/touchPlay';
import { screensMove } from './menuMotion';
import { prefersReducedMotion } from './reducedMotion';

/**
 * How long a mouse stays on a thing in one of these rooms before it is the one
 * looked at, in milliseconds: the big button acts on whoever that is, and one
 * only crossed on the way to it is not meant (`MenuOverlay.pointerRests`).
 */
export const LOOK_MS = 110;

/** Across, down, and when, in game pixels and milliseconds. */
type Step = readonly [number, number, number];

/** A board coming down on to its hooks. */
const HANGING: readonly Step[] = [
  [0, -20, 0],
  [0, -20, 1],
  [0, -13, 40],
  [0, -5, 80],
  [0, 3, 120],
  [0, 1, 190],
  [0, -1, 240],
  [0, 0, 290],
  [-1, 0, 350],
  [0, 0, 430],
  [1, 0, 510],
  [0, 0, 590],
  [0, 0, 700],
];
const HANG_MS = HANGING[HANGING.length - 1][2];
const HANG_LANDS_MS = 120;
/** Once the room itself has come up and been seen. */
const HANG_AFTER_MS = 450;
/** The little houses: up, and down again. */
const HOPS: readonly Step[] = [
  [0, 0, 0],
  [0, -2, 40],
  [0, -3, 100],
  [0, -2, 180],
  [0, 0, 230],
  [0, 0, 420],
];
/** The raid's bag swung down on to the ground: it lands, gives, and settles. */
const DOWN: readonly Step[] = [
  [0, -26, 0],
  [0, -17, 35],
  [0, -7, 70],
  [0, 0, 100],
  [0, -2, 130],
  [0, 0, 170],
  [0, 0, 200],
];
const DOWN_LANDS_MS = 100;
/** A thing out of a bag that is tipped up, from its mouth to where it lies; and how long they all have to set off in. */
const TUMBLE_MS = 240;
const TUMBLE_STEPS = 9;
const TIPPING_MS = 720;
const HOP_MS = HOPS[HOPS.length - 1][2];
const HOPPED_TIMES = 2;

/** What is painted: how big, at how many CSS pixels to a game pixel. */
export interface PaintedRoom {
  readonly unit: number;
  readonly width: number;
  readonly height: number;
  /** It is ground from edge to edge of the glass, which is seldom a whole number of its pixels across. */
  readonly whole?: boolean;
}

/** Four bytes a pixel, of a picture this big: the room, or a little over when its ground goes to the edges. */
type Paint = (into: Uint8ClampedArray, over: Pick<PaintedRoom, 'width' | 'height'>) => void;

function paintOn(canvas: HTMLCanvasElement, { width, height }: Pick<PaintedRoom, 'width' | 'height'>, paint: Paint): void {
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  const image = context?.createImageData(width, height);
  if (context && image) {
    paint(image.data, { width, height });
    context.putImageData(image, 0, 0);
  }
}

/**
 * The painted room BAG, TEAM, RESCUE and BROCK'S WORKSHOP each stand in (`ui/kitRoomView.ts`), on the
 * page: the picture on a canvas of its own behind what is laid over it, the air
 * things cross in front of it, and on a phone the whole of the glass for as
 * long as it is up. Both are kept from one drawing of the screen to the next.
 */
export class KitRoomStage {
  private backdrop: HTMLCanvasElement | undefined;
  private painted = '';
  /** What stands on the ground and is seen to be put there, in a picture of its own over it. */
  private laidDown: HTMLCanvasElement | undefined;
  private airValue: HTMLElement | undefined;
  private givePhoneBack: (() => void) | undefined;
  /** When a board first began to come down, for as long as this screen is up. */
  private hangingSince: number | undefined;

  /** What is in the air, over everything. */
  public get air(): HTMLElement | undefined {
    return this.airValue;
  }

  /**
   * Stands the room behind what `root` holds, painted again only when `picture`
   * is another one. `laid` is something put down in it that moves by itself
   * (`putDown`): the raid's bag.
   */
  public stand(root: HTMLElement, room: PaintedRoom, picture: string, paint: Paint, laid?: Paint): void {
    if (typeof document === 'undefined') {
      return;
    }
    this.backdrop ??= Object.assign(document.createElement('canvas'), { className: 'kit-painted' });
    this.airValue ??= Object.assign(document.createElement('div'), { className: 'kit-air' });
    if (laid) {
      this.laidDown ??= Object.assign(document.createElement('canvas'), { className: 'kit-painted kit-laid' });
    }
    // A black hair was left down the right of a phone, where its glass is not a whole number of these across.
    const over = room.whole ? { width: room.width + 2, height: room.height + 1 } : { width: room.width, height: room.height };
    if (picture !== this.painted) {
      this.painted = picture;
      paintOn(this.backdrop, over, paint);
      if (laid && this.laidDown) {
        paintOn(this.laidDown, over, laid);
      }
    }
    const sized = ({ width, height }: typeof over): string => `width:${width * room.unit}px;height:${height * room.unit}px`;
    this.backdrop.style.cssText = sized(over);
    this.airValue.style.cssText = sized(room);
    root.classList.add('is-kit');
    root.style.setProperty('--px', `${room.unit}px`);
    if (this.laidDown) {
      this.laidDown.style.cssText = sized(over);
      root.prepend(this.laidDown);
    }
    root.prepend(this.backdrop);
    root.append(this.airValue);
  }

  /** Out of the room, into a screen in the menus' own look: its size, and a phone's pad, again. */
  public leave(root: HTMLElement | undefined): void {
    root?.classList?.remove('is-kit');
    root?.style?.removeProperty('--px');
    this.takePhone(false);
  }

  /** It opens: the room comes up out of the dark, and what `drops` names falls the last of the way in. */
  public arrive(root: HTMLElement | undefined, unit: number, drops: string): void {
    if (!root || typeof root.animate !== 'function' || !screensMove() || prefersReducedMotion()) {
      return;
    }
    root
      .querySelectorAll<HTMLElement>('.kit-painted, .kit-room')
      .forEach((part) => part.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'steps(4, end)' }));
    root.querySelectorAll<HTMLElement>(drops).forEach((part, index) =>
      part.animate([{ transform: `translateY(${-6 * unit}px)` }, { transform: 'none' }], {
        duration: 150,
        delay: 60 + index * 50,
        easing: 'steps(3, end)',
        fill: 'backwards',
      }),
    );
  }

  /**
   * The raid's bag is swung down where the player stands and their team come in
   * round it: over before a hand has moved to the next key, and everything can
   * be pressed from the start. `lands` is the bag meeting the ground.
   */
  public putDown(root: HTMLElement | undefined, unit: number, lands: () => void): void {
    if (!root || typeof root.animate !== 'function' || !screensMove() || prefersReducedMotion()) {
      return;
    }
    root.querySelector<HTMLElement>('.kit-painted')?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 90, easing: 'steps(3, end)' });
    const steps = DOWN.map(([x, y, ms]) => ({ translate: `${x * unit}px ${y * unit}px`, offset: ms / DOWN[DOWN.length - 1][2], easing: 'steps(1, end)' }));
    root.querySelectorAll<HTMLElement>('.kit-laid, .bag-pack').forEach((part) => part.animate(steps, { duration: DOWN[DOWN.length - 1][2] }));
    const middle = root.querySelector<HTMLElement>('.bag-pack')?.getBoundingClientRect();
    root.querySelectorAll<HTMLElement>('.team-one').forEach((one, index) => {
      const box = one.getBoundingClientRect();
      const away = middle && box.left + box.width / 2 < middle.left + middle.width / 2 ? -1 : 1;
      one.animate([{ translate: `${away * 12 * unit}px 0`, opacity: 0 }, { translate: `${away * 6 * unit}px ${-3 * unit}px`, opacity: 1 }, { translate: '0 0' }], {
        duration: 120,
        delay: 30 + index * 25,
        easing: 'steps(1, end)',
        fill: 'backwards',
      });
    });
    root.querySelectorAll<HTMLElement>('.pack-find').forEach((find) => find.animate([{ opacity: 0 }, { opacity: 0 }], { duration: DOWN_LANDS_MS }));
    setTimeout(() => root.isConnected && lands(), DOWN_LANDS_MS);
  }

  /**
   * A bag is tipped out: it comes down on its mouth, and what was in it goes
   * up out of it and down again a thing at a time, each to where it lies; then
   * whoever was caught hops out in front of it all. `mouth` is where they come
   * from, in the room's own pixels, and `sound` hears the bag land and each
   * thing after it. Everything can be pressed from the start.
   */
  public tipOut(root: HTMLElement | undefined, unit: number, mouth: { readonly x: number; readonly y: number }, sound: (what: 'bag' | 'thing') => void): void {
    if (!root || typeof root.animate !== 'function' || !screensMove() || prefersReducedMotion()) {
      return;
    }
    root.querySelectorAll<HTMLElement>('.kit-painted, .kit-foot').forEach((part) => !part.classList.contains('kit-laid') && part.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: 'steps(3, end)' }));
    const steps = DOWN.map(([x, y, ms]) => ({ translate: `${x * unit}px ${y * unit}px`, offset: ms / DOWN[DOWN.length - 1][2], easing: 'steps(1, end)' }));
    root.querySelector<HTMLElement>('.kit-laid')?.animate(steps, { duration: DOWN[DOWN.length - 1][2] });
    const after = (ms: number, what: 'bag' | 'thing'): void => void setTimeout(() => root.isConnected && sound(what), ms);
    after(DOWN_LANDS_MS, 'bag');
    const over = root.querySelector<HTMLElement>('.kit-room')?.getBoundingClientRect();
    const things = [...root.querySelectorAll<HTMLElement>('.tipped-thing')];
    // However many there are, it is all out in the time it takes to see that it was.
    const apart = Math.min(80, TIPPING_MS / Math.max(1, things.length));
    const outOfIt = (part: HTMLElement, rise: number, hops: number): Keyframe[] => {
      const box = part.getBoundingClientRect();
      const from = { x: (over?.left ?? 0) + mouth.x * unit - box.left - box.width / 2, y: (over?.top ?? 0) + mouth.y * unit - box.top - box.height / 2 };
      return Array.from({ length: TUMBLE_STEPS + 1 }, (_, step) => {
        const along = step / TUMBLE_STEPS;
        const up = Math.abs(Math.sin(Math.PI * along * hops)) * rise * (hops > 1 ? 1 : 1 - along * 0.2);
        const snap = (value: number): number => Math.round(value / unit) * unit;
        return { translate: `${snap(from.x * (1 - along))}px ${snap(from.y * (1 - along) - up * unit)}px`, opacity: 1, easing: 'steps(1, end)' };
      });
    };
    const out = DOWN_LANDS_MS + 60;
    things.forEach((thing, index) => {
      thing.animate(outOfIt(thing, 14, 1), { duration: TUMBLE_MS, delay: out + index * apart, fill: 'backwards' });
      thing.animate([{ opacity: 0 }, { opacity: 0 }], { duration: out + index * apart });
      after(out + index * apart + TUMBLE_MS, 'thing');
    });
    const last = out + things.length * apart + 80;
    root.querySelectorAll<HTMLElement>('.team-one.is-new').forEach((one, index) => {
      one.animate(outOfIt(one, 9, 2), { duration: TUMBLE_MS * 2, delay: last + index * 120, fill: 'backwards' });
      one.animate([{ opacity: 0 }, { opacity: 0 }], { duration: last + index * 120 });
      one.querySelector('.tipped-cry')?.animate([{ opacity: 0 }, { opacity: 0 }], { duration: last + index * 120 + TUMBLE_MS * 2 });
      after(last + index * 120 + TUMBLE_MS * 2, 'thing');
    });
    // And what somebody asked for is stamped, last of all.
    const struck = last + root.querySelectorAll('.team-one.is-new').length * 120 + TUMBLE_MS * 2 + 60;
    root.querySelectorAll<HTMLElement>('.tipped-stamp').forEach((stamp, index) => {
      stamp.animate([{ opacity: 0 }, { opacity: 0 }], { duration: struck + index * 160 });
      stamp.animate([{ transform: 'scale(2)', easing: 'steps(1, end)' }, { transform: `translateY(${unit}px)`, easing: 'steps(1, end)' }, { transform: 'none' }], { duration: 180, delay: struck + index * 160 });
      after(struck + index * 160 + 90, 'thing');
    });
  }

  /**
   * A board is hung from the rail for the first time (RESCUE's, `rescueBoard`):
   * down out of the dark, a bounce and a sway on its hooks, and then the little
   * house on it and the ones by whoever is safe already hop together, which is
   * all that is said of what it is for. `lands` is it meeting its hooks. It is
   * there to be pressed from the start.
   */
  public hangUp(root: HTMLElement | undefined, unit: number, board: string, lands: () => void): void {
    const hung = root?.querySelector<HTMLElement>(board);
    if (!root || !hung || typeof hung.animate !== 'function' || !screensMove() || prefersReducedMotion()) {
      return;
    }
    // A screen is redrawn by replacing it, so a press while it is coming down goes on from where it had got to.
    const now = performance.now();
    if (this.hangingSince === undefined) {
      setTimeout(() => root.isConnected && lands(), HANG_AFTER_MS + HANG_LANDS_MS);
    }
    this.hangingSince ??= now;
    const gone = now - this.hangingSince;
    const moves = (part: HTMLElement, steps: readonly Step[], timing: KeyframeAnimationOptions): void => {
      const duration = steps[steps.length - 1][2];
      part.animate(
        steps.map(([x, y, ms], index) => ({ translate: `${x * unit}px ${y * unit}px`, offset: ms / duration, opacity: steps === HANGING && index === 0 ? 0 : 1, easing: 'steps(1, end)' })),
        { ...timing, duration },
      ).currentTime = gone;
    };
    if (gone >= HANG_AFTER_MS + HANG_MS + HOP_MS * HOPPED_TIMES) {
      return;
    }
    moves(hung, HANGING, { delay: HANG_AFTER_MS, fill: 'backwards' });
    const hops = { delay: HANG_AFTER_MS + HANG_MS, iterations: HOPPED_TIMES };
    root.querySelectorAll<HTMLElement>(`${board} .item-icon, .team-one > .kit-house`).forEach((house) => moves(house, HOPS, hops));
    // On a thing in the bag it is drawn on the thing's own corner.
    root.querySelectorAll<HTMLElement>('.px-grid-block.is-safe').forEach((safe) => moves(safe, HOPS, { ...hops, pseudoElement: '::after' }));
  }

  /** It is worked with a finger on the things themselves, so on a phone it has all of it: all but OK and BACK, if it `keepsKeys`. */
  public takePhone(take: boolean, keepsKeys = false): void {
    if (take && !this.givePhoneBack && touchPlay()) {
      this.givePhoneBack = takeWholePhone({ keepsKeys });
    } else if (!take && this.givePhoneBack) {
      const giveBack = this.givePhoneBack;
      this.givePhoneBack = undefined;
      giveBack();
    }
  }
}
