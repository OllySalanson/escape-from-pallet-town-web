import { describe, expect, it } from 'vitest';
import { bracketKeysLine, keyedPieces } from '../ui/keycaps';
import { PICKING_HINTS } from './dojoCounterView';

describe("THE BATTLE ARENA's keys line while a side is picked", () => {
  // Newcomer bug hunt, 6 Dec 2026: "ENTER bring · FIND · ESC back" put a bare
  // FIND between two keycaps, which read as a key with its cap missing; the
  // find box names itself.
  it('names keys and what they do, and no word standing alone', () => {
    const words = PICKING_HINTS.split(' · ');
    expect(words).toEqual(['ARROWS move', 'ENTER bring', 'ESC back']);
    for (const pair of words) {
      expect(keyedPieces(bracketKeysLine(pair)).filter((piece) => 'key' in piece)).toHaveLength(1);
    }
  });
});
