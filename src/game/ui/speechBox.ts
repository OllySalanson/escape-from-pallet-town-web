import { BASE_STAGE_WIDTH } from '../display/stage';
import { BIG_FONT_SIZE, DIALOG_FONT_SIZE } from './screenType';

/**
 * The box somebody speaks in, fitted to the stage it is on: the harbour's, the
 * raid's and every question's, and by the same rule a fight's
 * (`battleSpeech`).
 *
 * On a laptop a game pixel is two or three CSS pixels and speech is
 * `DIALOG_FONT_SIZE`, in a box the authored 304 wide. On a phone a game pixel is
 * about one, so the same words came out with capitals nine CSS pixels tall,
 * half the size of the raid clock beside them and as small as the smallest
 * writing an iPhone draws: the story was the hardest thing on the screen to read
 * (Olly, 22 Dec 2026). There speech is `BIG_SPEECH`, in a box from edge to edge
 * - thirty-odd letters a row and two rows, which is FireRed's own box.
 */
export interface SpeechBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  /** Clear paper over the words, and either side of them. */
  readonly padding: number;
  readonly paddingHorizontal: number;
  /** How far the box stands from the screen's edges. */
  readonly margin: number;
  readonly fontSize: string;
  /** How far the prompt to read on stands from the box's right and foot, where it has a place of its own under the words. */
  readonly promptInset?: number;
}

/** Speech on a phone: the lettering rule's Big, capitals fifteen dots tall. */
export const BIG_SPEECH = BIG_FONT_SIZE;
/** Rows of speech stand this far apart, in each of its two sizes. */
export const speechRow = (fontSize: string): number => (fontSize === BIG_SPEECH ? 29 : 16);

/**
 * How many CSS pixels a game pixel is before speech and the corner's
 * instrument (`RaidHud.ts`) read at their own size: under two, they are drawn big.
 */
export const READABLE_ZOOM = 2;

/** Whether speech is set big on a stage drawn `zoom` CSS pixels a game pixel. */
export function speaksBig(zoom: number | undefined): boolean {
  return zoom !== undefined && zoom > 0 && zoom < READABLE_ZOOM;
}

/** The authored box: two rows, as FireRed's, and never stretched into a billboard on a wide window. */
const BOX = { width: BASE_STAGE_WIDTH - 16, height: 56, padding: 10, paddingHorizontal: 10, margin: 8 } as const;
/** The phone's: two rows of Big, and a strip under them for the prompt. */
const BIG_BOX = { width: 400, height: 80, padding: 8, paddingHorizontal: 10, margin: 4, promptInset: 4 } as const;

/** The box on this stage, seated along its foot. */
export function speechBox(stage: { readonly width: number; readonly height: number; readonly zoom?: number }): SpeechBox {
  const big = speaksBig(stage.zoom);
  const box = big ? BIG_BOX : BOX;
  const width = big ? Math.min(BIG_BOX.width, stage.width - BIG_BOX.margin * 2) : BOX.width;
  return {
    ...box,
    width,
    x: Math.round((stage.width - width) / 2),
    y: stage.height - box.height - box.margin,
    fontSize: big ? BIG_SPEECH : DIALOG_FONT_SIZE,
  };
}

/** The ground a box of this stage covers where it is seated now, along the foot or at the top. */
export function speechGround(
  stage: Parameters<typeof speechBox>[0],
  seat: { readonly x: number; readonly y: number },
): { readonly x: number; readonly y: number; readonly width: number; readonly height: number } {
  const { width, height } = speechBox(stage);
  return { x: seat.x, y: seat.y, width, height };
}
