import { IVYS_SCARECROW_FRAME, PLANET_SCARECROWS_CELL, PLANET_SCARECROWS_ROW } from '../world/planetScarecrows';
import { TILE_SIZE } from '../worldMap';
import type { CloudBankId } from './harbourCloud';

/**
 * GARDENER IVY's scarecrow: a pole TEAM PLANET ran off and left standing by her beans
 * (`world/planetCreep.ts`), hat, gloves and all. It is by her beds from when her watering
 * can brings THE GREEN home, with a flour sack on it and a face, and its place in that
 * film too. The birds came as well. `ivysScarecrowView.ts` draws it.
 */
export const IVYS_SCARECROW_BANK: CloudBankId = 'green';
/** The left of the two tiles it and its arms take up, in the hedge at her side, where nobody walks. */
export const IVYS_SCARECROW = { x: 61, y: 30 } as const;
/** The foot of its pole, in pixels of the harbour. */
export const IVYS_SCARECROW_FOOT = { x: (IVYS_SCARECROW.x + 1) * TILE_SIZE, y: (IVYS_SCARECROW.y + 1) * TILE_SIZE - 1 } as const;
/** And where it is on its sheet. */
export const IVYS_SCARECROW_CUT = {
  x: (IVYS_SCARECROW_FRAME % PLANET_SCARECROWS_ROW) * PLANET_SCARECROWS_CELL.frameWidth,
  y: Math.floor(IVYS_SCARECROW_FRAME / PLANET_SCARECROWS_ROW) * PLANET_SCARECROWS_CELL.frameHeight,
  width: PLANET_SCARECROWS_CELL.frameWidth,
  height: PLANET_SCARECROWS_CELL.frameHeight,
} as const;
