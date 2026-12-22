import { publicAssetUrl } from '../publicAssetUrl';
import { characterDesignAssetPath, getCharacterDesign } from '../world/characterDesigns';

/**
 * Oak's face for his key while he rings (`TouchShortcut.ringing`), on the
 * controls bar, the touch pad and the stage's frame alike. The key turned gold
 * and nothing said whose news it was: one new player of two shut the set and
 * never asked again, the other found it a minute late (the new-phone testers,
 * 22 Dec 2026). So the key that answers him wears the face that has just come
 * up over the raid (`ui/oakCall.ts`), and only while he has something to say.
 *
 * The sixteen pixels of his own figure's face, from the row above his hair. It
 * has no words in it, so a key still reads as OAK and nothing else; its size
 * is `--face-u` in the stylesheet, a whole pixel wherever it stands.
 */
export function ringerFaceMarkup(): string {
  const top = Math.max(0, getCharacterDesign('prof-oak').headPixelY - 1);
  return `<span class="ringer-face" aria-hidden="true" style="--face-top:${top};--face-sheet:url('${publicAssetUrl(characterDesignAssetPath('prof-oak'))}')"></span>`;
}

/**
 * Whether a lit key is somebody calling, and so wears their face: Oak's alone.
 * PACK is lit by a hurt partner that wants what is in it
 * (`WorldScene.medicineItWants`), and keeps its own picture.
 */
export function hasRinger(label: string): boolean {
  return label === 'OAK';
}

/** The face's own size, in its pixels. */
export const RINGER_FACE = 16;

/**
 * How large the face is drawn on a touch pad's key, in CSS pixels a pixel:
 * inside the key's height and no more than its left half, so the word OAK keeps
 * the size the keys beside it have, and always whole pixels of the phone's own.
 */
export function ringerFaceUnit(key: { readonly width: number; readonly height: number }, ratio: number): number {
  const room = Math.min((key.height - 10) / RINGER_FACE, (key.width * 0.45) / RINGER_FACE);
  return Math.max(1, Math.floor(room * ratio)) / ratio;
}
