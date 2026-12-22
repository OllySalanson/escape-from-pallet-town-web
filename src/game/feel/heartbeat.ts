import { HUNTER_WARNING_DISTANCE } from '../world/hunterWarning';

/**
 * A hunter on the player's tail, felt: a heart that beats faster and louder the
 * nearer it is, and the screen's edge going dark and closing in with every beat.
 *
 * There was a thin red rim that beat at one pace however close the hunter was,
 * and a sound once, as it came near. So a hunter eight steps off and a hunter
 * at the player's heel felt the same unless they looked round. Now the one
 * heart runs all three: the sound, the dark, and the red rim's own pulse
 * (`world/hunterWarning.ts`, which still says how red), so what is heard and
 * what is seen are one beat.
 *
 * It takes nothing from anybody: it is drawn under the chips and the box, the
 * middle of the screen stays clear, and it goes the moment the hunter loses the
 * player - a getaway is heard as the heart dying away. While somebody is talking
 * it holds its breath: the dark stays and nothing beats, because a reader takes
 * as long as they take and nobody is any nearer for it. Reduced motion holds the
 * dark at the hunter's distance and never beats it.
 *
 * Pure: `Heart` is handed the time and the distance. `DANGER_HEART` false is
 * the rim as it was.
 */
export const DANGER_HEART = true;

/** From one beat to the next with the hunter at the far edge of the warning, and at the player's heel. */
const SLOWEST_BEAT_MS = 1150;
const FASTEST_BEAT_MS = 430;
/** How loud a beat is there, as a share of the sound's own loudness. */
const FAINTEST_BEAT = 0.4;
/**
 * How dark the edge is there between beats, and how much darker a beat makes
 * it: a third of the whole, or it is a dim edge and not a heart.
 */
const FAINTEST_DARK = 0.4;
const DARKEST = 0.68;
const BEAT_DARK = 0.32;
/** How long the dark takes to come all the way in, and to go. */
const DARK_IN_MS = 500;
const DARK_OUT_MS = 500;
/** How long one beat's squeeze takes to let go: less than the quickest beat, so each is let go of before the next. */
const SQUEEZE_MS = 380;

/** 0 at the far edge of the warning, 1 beside the player. */
export function closeness(stepsAway: number): number {
  return Math.max(0, Math.min(1, 1 - (Math.max(1, stepsAway) - 1) / (HUNTER_WARNING_DISTANCE - 1)));
}

export function beatMs(stepsAway: number): number {
  return SLOWEST_BEAT_MS + (FASTEST_BEAT_MS - SLOWEST_BEAT_MS) * closeness(stepsAway);
}

export interface HeartNow {
  /** How loud a beat to sound this frame, or null when there is none. */
  readonly beat: number | null;
  /** How dark the edge is, 0 to 1, in the GBA's sixteenths. */
  readonly dark: number;
  /** How much of the last beat's squeeze is left, 0 to 1: the red rim's pulse. */
  readonly squeeze: number;
}

export class Heart {
  private phase = 0;
  private dark = 0;
  private squeezeMs = 0;

  /** `stepsAway` is null while nobody is after the player, or has lost them; `held` is a box up to be read. */
  public advance(deltaMs: number, stepsAway: number | null, still = false, held = false): HeartNow {
    const near = stepsAway !== null && stepsAway <= HUNTER_WARNING_DISTANCE ? stepsAway : null;
    this.squeezeMs = Math.max(0, this.squeezeMs - deltaMs);
    let beat: number | null = null;
    if (near === null) {
      // The next chase starts half a beat in, clear of the sting that says it has begun.
      this.phase = 0.5;
      this.dark = Math.max(0, this.dark - deltaMs / DARK_OUT_MS);
    } else {
      const wanted = FAINTEST_DARK + (DARKEST - FAINTEST_DARK) * closeness(near);
      this.dark = this.dark < wanted ? Math.min(wanted, this.dark + deltaMs / DARK_IN_MS) : Math.max(wanted, this.dark - deltaMs / DARK_OUT_MS);
      this.phase += held ? 0 : deltaMs / beatMs(near);
      if (this.phase >= 1) {
        this.phase %= 1;
        this.squeezeMs = SQUEEZE_MS;
        beat = FAINTEST_BEAT + (1 - FAINTEST_BEAT) * closeness(near);
      }
    }
    const squeeze = still ? 0 : (this.squeezeMs / SQUEEZE_MS) ** 2;
    return { beat, dark: Math.round(Math.min(1, this.dark + (this.dark > 0 ? BEAT_DARK * squeeze : 0)) * 16) / 16, squeeze };
  }
}

/** How far in from the screen's edge the dark reaches, as a share of the way to the middle. */
const DARK_REACH = 0.57;
/** The most of the picture it ever covers, at the very corner. */
const CORNER_ALPHA = 0.82;
/** The steps it is drawn in, dithered from one to the next as FireRed's darks are. */
const DARK_STEPS = 8;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const;

/**
 * How dark one pixel of a `width` by `height` screen is with the dark all the
 * way in, 0 to 255: nothing over the middle, where the player and the ground
 * they are running on are, and an oval of steps out to the corners.
 */
export function darkAt(x: number, y: number, width: number, height: number): number {
  const across = (x + 0.5 - width / 2) / (width / 2);
  const down = (y + 0.5 - height / 2) / (height / 2);
  const out = Math.min(1, Math.max(0, (Math.sqrt((across * across + down * down) / 2) * Math.SQRT2 - DARK_REACH) / (Math.SQRT2 - DARK_REACH)));
  const step = Math.min(DARK_STEPS, Math.floor(out * DARK_STEPS + (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16));
  return Math.round((step / DARK_STEPS) * CORNER_ALPHA * 255);
}
