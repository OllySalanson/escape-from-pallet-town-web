import { describe, expect, it } from 'vitest';
import { YARD_WAY_MARK_DEPTH } from '../base/wayMark';
import { PLAYER_MARKER_DEPTH } from '../world/characterPresentation';
import { AREA_DARK_DEPTH, CANOPY_BAND, HARBOUR_CLOUD_DEPTH, ROOF_BAND } from '../world/depths';
import { PHRASE_PICKER_DEPTH } from './PhrasePicker';

describe("SAY's phrase window", () => {
  it("stands over the world, the player's head mark and every marker", () => {
    // At the canopy's band the teal mark over the player stood on its words
    // (the fresh-phone hunt, 2 Dec 2026, finding 9). Markers sort at 3 plus a
    // thousandth a row, so the window clears any map a thousand rows tall.
    // And over the yard's chevron: under it, the chevron over the RAID ARENA's
    // door stood on NICE OUTFIT! (the non-gamer pass, 6 Dec 2026).
    for (const below of [CANOPY_BAND, ROOF_BAND, HARBOUR_CLOUD_DEPTH, AREA_DARK_DEPTH, PLAYER_MARKER_DEPTH, 3 + 999 / 1000, YARD_WAY_MARK_DEPTH]) {
      expect(PHRASE_PICKER_DEPTH).toBeGreaterThan(below);
    }
    // And under a line of dialogue (`DialogBox`).
    expect(PHRASE_PICKER_DEPTH).toBeLessThan(1000);
  });
});
