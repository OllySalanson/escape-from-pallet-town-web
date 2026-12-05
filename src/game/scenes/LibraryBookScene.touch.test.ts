import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Scenes: { Events: { SHUTDOWN: 'shutdown' } },
  },
}));

import { shortcutsFrom } from '../ui/touchPad';
import { LibraryBookScene } from './LibraryBookScene';

describe('THE GREAT LIBRARY\'s book on the touch pad', () => {
  /**
   * The phone hunt, 5 Dec 2026: with the book open the pad showed the
   * harbour's LOOK, THINGS and TEAM, lit, and the harbour under the book is
   * paused, so not one of them did anything.
   */
  it('puts the harbour\'s keys away while it is open', () => {
    const look = { code: 'KeyL', label: 'LOOK' };
    const harbour = { touchShortcuts: () => [look] };
    expect(shortcutsFrom([harbour, new LibraryBookScene()], [look])).toEqual([{ ...look, inert: true, away: true }]);
  });
});
