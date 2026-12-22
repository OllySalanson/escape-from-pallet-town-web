import { describe, expect, it } from 'vitest';
import { battlePanelFrame, battleSpeech } from '../scenes/battlePresentation';
import { DIALOG_FONT_SIZE } from './screenType';
import { BIG_SPEECH, speechBox, speechGround, speechRow } from './speechBox';

/** The stages the game is given (`display/touchLayout.ts`): the window, and how many CSS pixels a game pixel is. */
const LAPTOP = { width: 416, height: 240, zoom: 3 };
const PHONES = {
  'a small phone': { width: 374, height: 282, zoom: 1 },
  'a small phone in a fight': { width: 374, height: 354, zoom: 1 },
  'a tall phone': { width: 360, height: 464, zoom: 1.143 },
  'the smallest phone': { width: 320, height: 262, zoom: 1 },
  'a phone on its side': { width: 332, height: 256, zoom: 1.524 },
};

describe('the box somebody speaks in', () => {
  it('is the authored one on a laptop, and where nobody has said how big a pixel is', () => {
    const box = { x: 56, y: 176, width: 304, height: 56, padding: 10, paddingHorizontal: 10, margin: 8, fontSize: DIALOG_FONT_SIZE };
    expect(speechBox(LAPTOP)).toEqual(box);
    expect(speechBox({ width: 416, height: 240 })).toEqual(box);
  });

  it.each(Object.entries(PHONES))('is set big on %s, from edge to edge, with two rows and a strip for the prompt', (_, stage) => {
    const box = speechBox(stage);
    expect(box.fontSize).toBe(BIG_SPEECH);
    expect(box.x).toBe(box.margin);
    expect(box.width).toBe(stage.width - box.margin * 2);
    expect(box.y + box.height).toBe(stage.height - box.margin);
    // Two rows, and the prompt's own letters (twelve and a line) under the second's.
    const words = box.padding + speechRow(BIG_SPEECH) * 2;
    expect(box.height - words).toBeGreaterThanOrEqual(12);
    // Never more than a third of the screen it is read over.
    expect(box.height + box.margin).toBeLessThanOrEqual(stage.height * 0.34);
  });

  it('covers the ground it is seated on, wherever that is', () => {
    const stage = PHONES['a small phone'];
    expect(speechGround(stage, { x: 4, y: 4 })).toEqual({ x: 4, y: 4, width: 366, height: 80 });
  });
});

describe('what is said in a fight', () => {
  it('stands on the panel as it was composed, on a laptop', () => {
    expect(battleSpeech(LAPTOP)).toMatchObject({ x: 8, y: 174, width: 304, height: 64, padding: 12, fontSize: DIALOG_FONT_SIZE });
  });

  it.each(Object.entries(PHONES))('is set big over the whole panel on %s, two rows at least, clear of the prompt', (_, stage) => {
    const said = battleSpeech(stage);
    expect(said).toMatchObject({ ...battlePanelFrame(stage), fontSize: BIG_SPEECH });
    const words = said.padding + speechRow(BIG_SPEECH) * 2;
    expect(said.height - said.padding * 2).toBeGreaterThanOrEqual(speechRow(BIG_SPEECH) * 2);
    // Under the words, or beside them where there is no room under.
    expect(said.height - words >= 12 || (said.promptRoom ?? 0) > 0).toBe(true);
  });
});
