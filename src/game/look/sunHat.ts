import type { WornArt } from './wornPack';

/**
 * The little girl's sun hat, on the player's head. The fourteenth mission's thing
 * was found, held up and put away in the pack like the thirteen before it. Now it
 * is worn: from the picnic it lay at to whoever it is handed to, through every
 * fight, chase and boat between (`feel/hatWorn.ts`).
 *
 * It is drawn into the figure's own sheet as a pack and a gym's honour are
 * (`wornPack.ts`'s `dressIn`), at the brow, so it sits on a crop, a cap or the
 * Bicycle's rider alike, and turns, bobs and runs with them for nothing. Side on
 * its brim is two pixels narrower, because a figure steps a pixel across and the
 * end of it was cut off by the edge of the frame. Its colours are its icon's.
 */
export const SUN_HAT_ART: WornArt = {
  colours: { A: 0xf0d890, B: 0xd8b060, E: 0xa8803c, C: 0xd94848, D: 0xa83030 },
  parts: {
    down: [
      {
        layer: 'over',
        y: 6,
        fixed: true,
        brow: true,
        covers: 8,
        rows: [
          '.....oooooo.....',
          '....oAAAABBo....',
          '...oAAABBBBBo...',
          '...oAABBBBBBo...',
          '...oCCCCCCCDo...',
          '.ooAAAAAAAAAAoo.',
          'oAAABBBBBBBBBBEo',
          'oEEEEEEEEEEEEEEo',
          '.oooooooooooooo.',
        ],
      },
    ],
    side: [
      {
        layer: 'over',
        y: 6,
        fixed: true,
        brow: true,
        covers: 8,
        rows: [
          '....oooooo......',
          '...oAAAABBo.....',
          '..oAAABBBBBo....',
          '..oAABBBBBBo....',
          '..oDCCCCCCCo....',
          '..oAAAAAAAAoo...',
          '.oAABBBBBBBBBEo.',
          '.oEEEEEEEEEEEEo.',
          '..oooooooooooo..',
        ],
      },
      // The ends of its ribbon, behind.
      { layer: 'over', y: 14, brow: true, sway: [[-1, 0], [0, 1]], rows: ['.CD.............', '.C.D............', '.D..............'] },
    ],
    up: [
      {
        layer: 'over',
        y: 6,
        fixed: true,
        brow: true,
        covers: 8,
        rows: [
          '.....oooooo.....',
          '....oAAAABBo....',
          '...oAAABBBBBo...',
          '...oAABBBBBBo...',
          '...oCCCDDCCDo...',
          '.ooAAAACDAAAAoo.',
          'oAAABBCBDBBBBBEo',
          'oEEEEECEDEEEEEEo',
          '.oooooDooCooooo.',
        ],
      },
      { layer: 'over', y: 14, brow: true, sway: [[1, 0], [-1, 0]], rows: ['................', '......D..C......', '......D.........'] },
    ],
  },
};
