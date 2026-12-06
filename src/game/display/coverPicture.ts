/** A size in pixels. */
export interface Size {
  readonly width: number;
  readonly height: number;
}

/** Where a picture is drawn: its centre, and the one scale it is drawn at both ways. */
export interface Cover {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
}

/**
 * A picture laid over a stage so it covers every pixel of it, kept in its own
 * shape and centred, so what overflows goes evenly off both sides. A picture
 * the stage's own shape fills it exactly, where it was drawn.
 *
 * The result screen stands in the world's last frame this way
 * (`ExtractionScene.standInThePlace`), and lays it again whenever the stage is
 * resized: sized once, a phone's address bar sliding away left the bottom of
 * the stage and a strip down its right side bare (the phone hunt, 6 Dec 2026).
 */
export function coverPicture(picture: Size, stage: Size): Cover {
  const scale = picture.width > 0 && picture.height > 0 ? Math.max(stage.width / picture.width, stage.height / picture.height) : 1;
  return { x: stage.width / 2, y: stage.height / 2, scale };
}
