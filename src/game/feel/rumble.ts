import type { SoundEffectName } from '../audio/soundEffects';
import { rumbleOn } from '../settings/rumbleSetting';

/**
 * What is in the player's hands buzzes with the game: a phone that lets a page
 * do it, and a controller with motors if one is plugged in.
 *
 * Each buzz is hung on the sound of the same moment (`RUMBLES`), and
 * `AudioManager.play` asks for it as it is asked for the sound - so the two are
 * always together, every place that plays the sound buzzes without knowing it,
 * and a phone on silent, which is most phones, still feels the hit it cannot
 * hear. Only what happens to the player's own body or hands has one: a landing,
 * a blow, a ball shaking, a hunter's step, the lid of a cache. A cursor, a page
 * and a footstep have none, because a hand that is always buzzing feels nothing.
 *
 * The player's own Pokemon being hit buzzes longer and harder than one they hit
 * (`taken`): being hit is the worse of the two.
 *
 * An iPhone lets no page do this, so there it is nothing at all, and SETTINGS
 * does not offer the switch (`rumbleOffered`): nothing is ever told by a buzz
 * alone. `RUMBLE` false is no buzz but the touch pad's own tick.
 */
export const RUMBLE = true;

/** One buzz, or a few: milliseconds on, off, on..., as `navigator.vibrate` takes them. */
export interface Rumble {
  readonly pattern: readonly number[];
  /** How hard a controller's heavy and light motors turn, 0 to 1. A phone has one strength. */
  readonly heavy: number;
  readonly light: number;
}

const buzz = (heavy: number, light: number, ...pattern: number[]): Rumble => ({ pattern, heavy, light });

// Under thirty milliseconds a phone's motor has barely got going, so none is shorter.
export const RUMBLES: Partial<Record<SoundEffectName, Rumble>> = {
  // Going down, and coming home.
  landThud: buzz(0.7, 0.3, 70),
  landClean: buzz(0.5, 0.7, 35, 45, 35),
  extract: buzz(0.3, 0.5, 30, 60, 90),
  // A thump, and a longer one going away.
  wipe: buzz(0.9, 0.3, 70, 60, 170),
  // A fight.
  hitPhysical: buzz(0.6, 0.4, 30),
  hitSpecial: buzz(0.3, 0.7, 30),
  criticalHit: buzz(1, 0.6, 60),
  // A knock as the picture stops for a big one (`hitStop.ts`), and nothing small near it.
  hitHeavy: buzz(1, 0.8, 90),
  faintCry: buzz(0.4, 0.1, 70),
  ballShake: buzz(0, 0.5, 30),
  // The third shake is over and back, slowly (`lastWobble.ts`), and then it is shut.
  ballLastShake: buzz(0.2, 0.6, 40),
  ballClick: buzz(0.6, 0.6, 35),
  ballBreak: buzz(0.5, 0.6, 30, 30, 45),
  catchSuccess: buzz(0.4, 0.8, 30, 50, 30, 50, 80),
  levelUp: buzz(0.1, 0.5, 30, 40, 45),
  // Its new shape coming through, quicker and quicker, and then it is there.
  evolvesOn: buzz(0.2, 0.4, 30),
  evolved: buzz(0.7, 0.8, 40, 50, 40, 50, 120),
  // Being hunted.
  hunterArrival: buzz(0.8, 0.2, 60, 70, 60, 70, 90),
  hunterNear: buzz(0.5, 0, 30, 110, 40),
  hunterContact: buzz(1, 0.7, 120),
  clockEnraged: buzz(0.8, 0.4, 70, 60, 70),
  // Finding things: two quick taps, up into the pack.
  lootPickup: buzz(0.1, 0.5, 30, 45, 30),
  cacheOpen: buzz(0.2, 0.5, 30),
  itemObtained: buzz(0.1, 0.6, 30, 50, 50),
};

/** How much longer a blow buzzes when it is the player's own Pokemon that takes it, and a motor turns as hard as it can. */
const TAKEN_LONGER = 1.6;

/** The buzz of this sound, or none: `taken` for a blow on the player's own Pokemon. */
export function rumbleOf(name: SoundEffectName, taken = false): Rumble | undefined {
  const rumble = RUMBLES[name];
  return rumble && taken
    ? { pattern: rumble.pattern.map((ms, index) => (index % 2 === 0 ? Math.round(ms * TAKEN_LONGER) : ms)), heavy: 1, light: rumble.light }
    : rumble;
}

/** The parts of the browser a buzz goes through. */
export interface RumbleHands {
  readonly phone: ((pattern: number[]) => boolean) | null;
  /** Every controller plugged in that has motors. */
  readonly pads: () => readonly RumblePad[];
  readonly later: (run: () => void, ms: number) => void;
}

export interface RumblePad {
  playEffect(type: 'dual-rumble', params: { duration: number; strongMagnitude: number; weakMagnitude: number }): Promise<unknown>;
}

/** Whether the main pointer here is a finger, as a phone's and a tablet's is and a laptop's with a touch screen is not. */
function heldInTheHand(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches === true;
}

/**
 * A phone's own buzzer, where there is one and it is in a hand: a laptop's
 * Chrome says it can buzz and has nothing to do it with.
 */
export function phoneBuzzer(on: Partial<Pick<Navigator, 'vibrate'>> | undefined = globalThis.navigator, held: boolean = heldInTheHand()): RumbleHands['phone'] {
  if (!on || typeof on.vibrate !== 'function' || !held) {
    return null;
  }
  return (pattern) => on.vibrate!(pattern);
}

/** A browser shows a page no controller until a button on it is pressed, so one lying on the desk is left alone. */
function plugged(): readonly RumblePad[] {
  const all = typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
  return [...all].flatMap((pad) => {
    const motors = pad?.connected ? (pad as Gamepad & { vibrationActuator?: Partial<RumblePad> | null }).vibrationActuator : null;
    return motors && typeof motors.playEffect === 'function' ? [motors] : [];
  });
}

export function browserHands(): RumbleHands {
  return { phone: phoneBuzzer(), pads: plugged, later: (run, ms) => void setTimeout(run, ms) };
}

/** Whether there is anything here to buzz: a phone that lets a page, or a controller with motors. */
export function rumbleOffered(hands: RumbleHands = browserHands()): boolean {
  return RUMBLE && (hands.phone !== null || hands.pads().length > 0);
}

/** When the phone's buzz going now is over, on the page's own clock. */
let buzzingUntilMs = 0;

/** The buzz that goes with this sound, if it has one and the player has not turned it off. */
export function rumbleWith(name: SoundEffectName, taken = false, hands: RumbleHands = browserHands(), on: () => boolean = rumbleOn, nowMs: number = performance.now()): boolean {
  const rumble = RUMBLE ? rumbleOf(name, taken) : undefined;
  if (!rumble || !on()) {
    return false;
  }
  try {
    if (hands.phone?.([...rumble.pattern])) {
      buzzingUntilMs = nowMs + rumble.pattern.reduce((sum, ms) => sum + ms, 0);
    }
    if (hands.pads().length > 0) {
      let at = 0;
      rumble.pattern.forEach((ms, index) => {
        if (index % 2 === 0) {
          const pulse = (): void => hands.pads().forEach((pad) => void pad.playEffect('dual-rumble', { duration: ms, strongMagnitude: rumble.heavy, weakMagnitude: rumble.light }).catch(() => undefined));
          if (at === 0) pulse();
          else hands.later(pulse, at);
        }
        at += ms;
      });
    }
    return true;
  } catch {
    // Hands that will not buzz still play.
    return false;
  }
}

/** The touch pad's tick under a key a thumb presses. */
const KEY_TICK_MS = 8;

/**
 * Ticks for a pressed key, unless a moment is still being felt: a browser has
 * one buzz at a time, and the press that reads on past a blow would cut it off.
 */
export function tickKey(phone: RumbleHands['phone'] = phoneBuzzer(), on: () => boolean = rumbleOn, nowMs: number = performance.now()): boolean {
  if (nowMs < buzzingUntilMs || !on()) {
    return false;
  }
  try {
    return phone?.([KEY_TICK_MS]) ?? false;
  } catch {
    // A phone that will not buzz is still played.
    return false;
  }
}
