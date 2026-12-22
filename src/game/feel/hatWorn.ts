import type { ItemId } from '../items/items';
import type { Doing, Place } from './handedOver';

/**
 * The last mission is for a little girl's sun hat, and the end of it was a hat
 * going into a pack: held up over your head in a gold light, as thirteen things
 * were before it, and gone.
 *
 * Now it comes down on to your head as a leaf comes down, you turn round in it,
 * and it stays there. You walk the woods in it, ride in it, are chased in it and
 * go home on the bird in it, and it is on you in the harbour until her father has
 * it back. It is the pack's own: worn for as long as it is carried, so a hat put
 * down or lost is not on anybody's head.
 *
 * It takes no time of its own. It comes down beside the words, and a box tapped
 * past has it straight on. With less motion asked for it is simply on, once the
 * box is read. Pure: `look/sunHat.ts` is how it looks on somebody and
 * `ui/HandedOver.ts` draws it coming down. `HAT_WORN` false is a hat in a pack.
 */
export const HAT_WORN: boolean = true;

export const SUN_HAT: ItemId = 'sun-hat';

/** Held up for a moment first, so it is seen for what it is. */
const WAITS_MS = 320;
const FALLS_MS = 900;
export const HAT_LANDS_MS = WAITS_MS + FALLS_MS;
const PUFF_MS = 420;
/** From the middle of its picture up to the top of its crown. */
export const HAT_CROWN = 5;

/** `fall` is how far it has to come, from where it is held to where it sits on their head. */
export function hatComesDown(fall: number) {
  const moves = (up: number): Place => {
    const share = fallen(up);
    return { x: Math.round(Math.sin(share * Math.PI * 3) * 6 * (1 - share)), y: Math.round(fall * share * share) };
  };
  return {
    moves,
    // Over their face the light would be all there was to see, so it goes as the hat comes.
    lit: (up) => 1 - fallen(up),
    landsAt: HAT_LANDS_MS,
    draws: (bit, at, up) => {
      const share = (up - HAT_LANDS_MS) / PUFF_MS;
      if (share < 0 || share >= 1) {
        return;
      }
      // On: a puff of straw out from under the brim, both ways.
      for (const side of [-1, 1]) {
        for (let index = 0; index < 3; index += 1) {
          const out = 8 + (1 - (1 - share) ** 2) * (5 + index * 4);
          bit(Math.round(at.x + side * out), Math.round(at.y + 2 - index * 2 + share * share * 7), 2, 1, index === 1 ? 0xfff0a8 : 0xe8c060, 1 - share);
        }
      }
    },
  } satisfies Doing;
}

const fallen = (up: number): number => Math.min(1, Math.max(0, (up - WAITS_MS) / FALLS_MS));
