import type { BattleEvent } from '../pokemon/battle/battleEngine';
import type { MoveBit } from './moveMotion';

/**
 * Health coming back is seen on the Pokemon as well as on its bar: a few glints
 * climb it from its feet, green ones, as a POTION, a berry, a drain or held gear
 * does its work. The bar filled and the Pokemon it was filling stood there.
 *
 * Nothing waits for it, and with less motion asked for there is none. Pure.
 * `HEAL_GLOW` false is the bar alone.
 */
export const HEAL_GLOW: boolean = true;

const COUNT = 12;
const GAP_MS = 45;
const LIFE_MS = 380;
export const HEAL_GLOW_MS = (COUNT - 1) * GAP_MS + LIFE_MS;

/** Whether this line of a fight is somebody being cured: health back is seen as the bar moves, whatever gave it. */
export const isCure = (event: BattleEvent): event is Extract<BattleEvent, { readonly type: 'status-cured' | 'berry-cure' }> =>
  event.type === 'status-cured' || event.type === 'berry-cure';

/** The glints `ms` after it began, from the Pokemon's middle in its own pixels. */
export function healBits(ms: number): readonly MoveBit[] {
  const bits: MoveBit[] = [];
  for (let index = 0; index < COUNT; index += 1) {
    const share = (ms - index * GAP_MS) / LIFE_MS;
    if (share >= 0 && share < 1) {
      // Round it as they climb, one side and then the other.
      const x = Math.round((index % 2 ? 1 : -1) * (6 + ((index * 7) % 15)) + Math.sin(share * 5 + index) * 2);
      bits.push({ art: share < 0.15 || share > 0.8 ? 'mendSmall' : share < 0.3 || share > 0.6 || index % 3 === 2 ? 'mend' : 'mendBig', frame: 0, x, y: Math.round(20 - (index % 3) * 5 - share * 26) });
    }
  }
  return bits;
}
