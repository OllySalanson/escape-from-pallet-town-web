import { itemIcon } from './icons';
import { fromMouse } from './gridArranging';

/** How far over a fingertip it is held, in game pixels: under it, the finger hid it. */
const OVER_A_FINGERTIP = 18;

/** A thing on its way somewhere under a pointer: which, how it lies, and how big it is drawn. */
export interface Carried {
  readonly itemId: string;
  readonly rotated: boolean;
  readonly big: boolean;
}

/** The picture of what is being dragged, under the pointer, a game pixel at a time: the bag's at home and on a raid. */
export class CarriedThing {
  private picture: HTMLElement | undefined;

  /** Answers whether it has only now been picked up. Nothing carried, or nowhere to draw it, takes it down. */
  public follow(event: PointerEvent | null, thing: Carried | undefined, air: HTMLElement | undefined, unit: number): boolean {
    if (!event || !thing || !air || typeof document === 'undefined') {
      this.picture?.remove();
      this.picture = undefined;
      return false;
    }
    const taken = this.picture === undefined;
    if (!this.picture) {
      this.picture = Object.assign(document.createElement('span'), {
        className: `kit-flying is-carried${thing.big ? ' is-big' : ''}`,
        innerHTML: itemIcon(thing.itemId),
      });
      air.append(this.picture);
    }
    const over = air.getBoundingClientRect();
    const snap = (value: number): number => Math.round(value / unit) * unit;
    const lift = fromMouse(event) ? 0 : OVER_A_FINGERTIP * unit;
    this.picture.style.transform = `translate(${snap(event.clientX - over.left)}px, ${snap(event.clientY - over.top - lift)}px)`;
    this.picture.classList.toggle('is-turned', thing.rotated);
    return taken;
  }
}
