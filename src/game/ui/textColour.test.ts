import { describe, expect, it } from 'vitest';
import { installUnchangedColourSkip } from './textColour';

/** Phaser's `TextStyle.setColor`, as it is: the colour kept, and the whole text painted again. */
function phaserLikeStyle() {
  const painted: string[] = [];
  const text = { name: 'the text' };
  class TextStyle {
    color = '#000000';
    parent = text;
    setColor(color: string): unknown {
      this.color = color;
      painted.push(color);
      return this.parent;
    }
  }
  return { TextStyle, painted, text };
}

describe('a text given a colour', () => {
  it('is painted only when the colour changes', () => {
    const { TextStyle, painted, text } = phaserLikeStyle();
    installUnchangedColourSkip(TextStyle);
    const style = new TextStyle();

    expect(style.setColor('#ff0000')).toBe(text);
    // The raid's clock, every frame, the same ink.
    for (let frame = 0; frame < 60; frame += 1) {
      expect(style.setColor('#ff0000')).toBe(text);
    }
    style.setColor('#00ff00');

    expect(painted).toEqual(['#ff0000', '#00ff00']);
    expect(style.color).toBe('#00ff00');
  });

  it('is installed once however often it is asked', () => {
    const { TextStyle, painted } = phaserLikeStyle();
    installUnchangedColourSkip(TextStyle);
    installUnchangedColourSkip(TextStyle);
    new TextStyle().setColor('#123456');

    expect(painted).toEqual(['#123456']);
  });
});
