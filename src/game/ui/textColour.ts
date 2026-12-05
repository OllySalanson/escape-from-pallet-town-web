/**
 * A `Text` given the colour it already has is not painted again.
 *
 * Phaser paints a text's whole canvas and uploads it as a fresh texture on
 * every `setColor`, changed or not, and the raid's corner chips (`RaidHud`)
 * set theirs every frame: two whole repaints and uploads a frame for a clock
 * whose ink changes a handful of times a raid (`tools/playtest/frameSurvey.mjs`).
 * A colour that differs is painted exactly as before.
 */

interface StyleLike {
  color: unknown;
  parent: unknown;
}

interface TextStyleClassLike {
  prototype: { setColor(this: StyleLike, color: unknown): unknown };
}

/** The classes already given the rule: a hot reload runs the entry module again against the same Phaser class. */
const installed = new WeakSet<object>();

/** Installed once on Phaser's `TextStyle`, before any scene draws a word. */
export function installUnchangedColourSkip(TextStyleClass: TextStyleClassLike): void {
  if (installed.has(TextStyleClass.prototype)) {
    return;
  }
  installed.add(TextStyleClass.prototype);
  // Taken off the prototype on purpose: it is only ever called back on a TextStyle, below.
  // eslint-disable-next-line @typescript-eslint/unbound-method
  const setColor = TextStyleClass.prototype.setColor;
  TextStyleClass.prototype.setColor = function unchangedColourSkip(this: StyleLike, color: unknown): unknown {
    // What Phaser's own returns: the text the style belongs to.
    return color === this.color ? this.parent : setColor.call(this, color);
  };
}
