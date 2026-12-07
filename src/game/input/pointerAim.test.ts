import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { aimedThere } from './pointerAim';

const titleSource = await readFile(new URL('../scenes/TitleScene.ts', import.meta.url), 'utf8');

describe('a pointer aimed at a thing', () => {
  it('is one moved onto it, never one that pressed or let go there', () => {
    expect(aimedThere({ event: { type: 'mousemove' } })).toBe(true);
    expect(aimedThere({ event: { type: 'touchmove' } })).toBe(true);
    expect(aimedThere({ event: { type: 'pointermove' } })).toBe(true);
    // A finger's press comes to Phaser before its over: that over is no aim.
    expect(aimedThere({ event: { type: 'touchstart' } })).toBe(false);
    expect(aimedThere({ event: { type: 'mousedown' } })).toBe(false);
    expect(aimedThere({ event: { type: 'touchend' } })).toBe(false);
    expect(aimedThere({ event: null })).toBe(false);
    // Asked with no pointer at all, as a test or a driver lights a row.
    expect(aimedThere()).toBe(true);
  });

  /**
   * The phone hunt, 7 Dec 2026: EXPLORE tapped on the title asked A SANDBOX,
   * NOT THE GAME with no cursor on either answer, because the tap's over came
   * after its press and pointed the cursor back at EXPLORE.
   */
  it("keeps the title's cursor where a finger's press put it", () => {
    const over = titleSource.slice(titleSource.indexOf('hit.on(Phaser.Input.Events.POINTER_OVER'));
    expect(over.slice(0, over.indexOf('});'))).toMatch(/if \(aimedThere\(pointer\)\) \{\s*this\.pointTo\(row\.id\);/);
  });
});
