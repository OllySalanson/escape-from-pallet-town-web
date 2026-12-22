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

/** What is painted: how big, at how many CSS pixels to a game pixel. */
export interface PaintedRoom {
  readonly unit: number;
  readonly width: number;
  readonly height: number;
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
  private airValue: HTMLElement | undefined;
  private givePhoneBack: (() => void) | undefined;

  /** What is in the air, over everything. */
  public get air(): HTMLElement | undefined {
    return this.airValue;
  }

  /** Stands the room behind what `root` holds, painted again only when `picture` is another one. */
  public stand(root: HTMLElement, room: PaintedRoom, picture: string, paint: (into: Uint8ClampedArray) => void): void {
    if (typeof document === 'undefined') {
      return;
    }
    this.backdrop ??= Object.assign(document.createElement('canvas'), { className: 'kit-painted' });
    this.airValue ??= Object.assign(document.createElement('div'), { className: 'kit-air' });
    if (picture !== this.painted) {
      this.painted = picture;
      this.backdrop.width = room.width;
      this.backdrop.height = room.height;
      const context = this.backdrop.getContext('2d');
      const image = context?.createImageData(room.width, room.height);
      if (context && image) {
        paint(image.data);
        context.putImageData(image, 0, 0);
      }
    }
    const place = `width:${room.width * room.unit}px;height:${room.height * room.unit}px`;
    this.backdrop.style.cssText = place;
    this.airValue.style.cssText = place;
    root.classList.add('is-kit');
    root.style.setProperty('--px', `${room.unit}px`);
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

  /** It is worked with a finger on the things themselves, so on a phone it has all of it. */
  public takePhone(take: boolean): void {
    if (take && !this.givePhoneBack && touchPlay()) {
      this.givePhoneBack = takeWholePhone();
    } else if (!take && this.givePhoneBack) {
      const giveBack = this.givePhoneBack;
      this.givePhoneBack = undefined;
      giveBack();
    }
  }
}
