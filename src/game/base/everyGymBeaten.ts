import { BADGES, type Badge } from './badgeCase';
import { FIRST_WORDS, hasHeard } from '../hub/firstWords';
import { chaseLine, type NextStepProgress, type NextStepVault } from '../hub/nextStep';
import { nextGym, valeGyms } from '../world/valeQuarters';

/**
 * THE VALE'S GYMS BEATEN: the game's ending, for now.
 *
 * The release plan for the first friends (28 Nov 2026) found that a player who
 * beats the second gym - KOGA, the last the vale has - is shown the badge on the
 * result card like any other, and then nothing: no moment says that was the end
 * of something. The captain asked for one, from Oak, and prefers a small
 * animation to a sign. So the first time the player steps out into THE HARBOUR's
 * yard with every gym in `valeQuarters.ts` beaten, the harbour celebrates:
 * the badges rise out of the player one after another and hang over their head,
 * and fireworks go up over the yard in the badges' own colours. Then Oak comes
 * on the radio with one line of his own and the next thing to chase - the very
 * line the result card already names (`hub/nextStep.ts`'s `chaseLine`), so the
 * ending points on rather than competing with it.
 *
 * Once per save, as every first word is: recorded heard (`firstWords.ts`,
 * `'gymsBeaten'`) the moment it starts, so a reload never plays it twice. A key
 * after the first moment cuts to Oak's words, and the badges come down when
 * his box is put away. It is "every gym" rather than "two", so a third gym
 * added to the vale moves the ending to after it - but a save that already
 * heard it is not told again.
 *
 * Phaser-free, so `everyGymBeaten.test.ts` holds the timing and the picture;
 * `everyGymBeatenView.ts` draws it and `BaseScene` runs it.
 */

/** Whether this save has beaten every gym in the vale and not yet been shown it. */
export function everyGymBeatenDue(progress: {
  readonly defeatedBosses: readonly string[];
  readonly firstWordsHeard?: readonly string[];
}): boolean {
  return valeGyms().length > 0 && nextGym(progress.defeatedBosses) === undefined && !hasHeard(progress.firstWordsHeard, 'gymsBeaten');
}

/** The badges the celebration raises: the vale's gyms', in the order they are won. */
export function valeBadges(): readonly Badge[] {
  return valeGyms().flatMap((gym) => BADGES.filter((badge) => badge.bossId === gym.bossId));
}

/** What Oak says once the fireworks are up: his own line, then the next thing to chase. */
export function everyGymBeatenLines(progress: NextStepProgress, vault: NextStepVault = {}): readonly string[] {
  const chase = chaseLine(progress, vault);
  return [...FIRST_WORDS.gymsBeaten.lines, ...(chase ? [chase] : [])];
}

/** How many screen pixels a badge pixel is: a badge is eight of its own pixels square. */
export const BADGE_SCALE = 2;
/** How long one badge takes to rise out of the player to its place over their head. */
export const BADGE_RISE_MS = 520;
/** How long after one badge the next one starts to rise. */
export const BADGE_STAGGER_MS = 260;
/** How high over the top of the player's head a badge comes to rest, in pixels. */
export const BADGE_REST_HEIGHT = 10;
/** The gap between two badges side by side, in pixels. */
export const BADGE_GAP = 4;
/** When Oak comes on the radio, if no key has cut to him first. */
export const CHEER_MS = 2_900;
/** How long the key that brought the player out of a door is ignored, so it is not a skip. */
export const CHEER_LISTENS_AFTER_MS = 600;

/** Where a badge is, relative to the top of the player's head (`x` its middle, `y` its bottom), and how much of it shows. */
export interface BadgePose {
  readonly x: number;
  readonly y: number;
  readonly alpha: number;
  /** 1 at rest; a badge overshoots a little as it arrives, and settles. */
  readonly scale: number;
  /** Whether its glint is on it this frame. */
  readonly glint: boolean;
}

/** The badges' row, laid out over the player's head and centred on them. */
export function badgeRestX(index: number, count: number): number {
  const size = 8 * BADGE_SCALE;
  const width = count * size + (count - 1) * BADGE_GAP;
  return -width / 2 + index * (size + BADGE_GAP) + size / 2;
}

/**
 * Badge `index` of `count`, `elapsedMs` into the celebration: it comes up out
 * of the player's chest, eased so it slows as it arrives, swells a little and
 * settles, then glints in turn every so often. `still` (reduced motion) is every
 * badge at rest from the first frame, and no glint.
 */
export function badgePose(index: number, count: number, elapsedMs: number, still = false): BadgePose {
  const restX = badgeRestX(index, count);
  if (still) {
    return { x: restX, y: -BADGE_REST_HEIGHT, alpha: 1, scale: 1, glint: false };
  }
  const local = elapsedMs - index * BADGE_STAGGER_MS;
  if (local <= 0) {
    return { x: 0, y: 12, alpha: 0, scale: 0.5, glint: false };
  }
  const t = Math.min(1, local / BADGE_RISE_MS);
  const eased = 1 - (1 - t) ** 3;
  // From the chest (12 pixels under the top of the head) to its rest.
  const y = 12 + (-BADGE_REST_HEIGHT - 12) * eased;
  const x = restX * eased;
  const settle = Math.max(0, local - BADGE_RISE_MS);
  const scale = t < 1 ? 0.5 + 0.7 * eased : 1 + 0.2 * Math.max(0, 1 - settle / 180);
  // A glint runs over each badge in turn, a beat apart, once a second and a bit.
  const glint = t >= 1 && (local - BADGE_RISE_MS + index * 300) % 1_200 < 120;
  return { x: Math.round(x), y: Math.round(y), alpha: Math.min(1, t * 2), scale, glint };
}

/** One firework: when it goes up, where it bursts (screen pixels from the top middle), and in what colours. */
export interface Firework {
  readonly atMs: number;
  readonly x: number;
  readonly y: number;
  readonly colours: readonly string[];
}

/** How long a rocket climbs before it bursts. */
export const ROCKET_MS = 420;
/** How long a burst's sparks fly and fall before they are gone. */
export const BURST_MS = 1_100;
/** How many sparks one burst throws. */
export const SPARKS = 14;

/** The fireworks, one in each badge's colours and a gold one over them both. */
export function fireworks(badges: readonly Badge[]): readonly Firework[] {
  const colour = (badge: Badge | undefined, fallback: string): readonly string[] =>
    badge ? [badge.ink.a, badge.ink.b, badge.ink.g] : [fallback];
  const gold = ['#f8d030', '#fff2a8', '#ffffff'];
  return [
    { atMs: 500, x: -96, y: 70, colours: colour(badges[0], '#58a8f8') },
    { atMs: 900, x: 92, y: 58, colours: colour(badges[1] ?? badges[0], '#f878b8') },
    { atMs: 1_300, x: -4, y: 44, colours: gold },
  ];
}

/** A rocket on its way up: where it is relative to its burst, or null once it has burst or before it goes. */
export function rocketAt(firework: Firework, elapsedMs: number, screenHeight: number): { readonly x: number; readonly y: number } | null {
  const local = elapsedMs - firework.atMs;
  if (local < 0 || local >= ROCKET_MS) {
    return null;
  }
  const t = local / ROCKET_MS;
  const eased = 1 - (1 - t) ** 2;
  // From the bottom of the screen, wobbling a pixel as a rocket does.
  return { x: firework.x + (Math.floor(local / 60) % 2), y: Math.round(screenHeight + (firework.y - screenHeight) * eased) };
}

/** One spark of a burst: where it is and its colour, or nothing once it has burnt out. */
export interface Spark {
  readonly x: number;
  readonly y: number;
  readonly colour: string;
  readonly size: number;
}

/**
 * The sparks of a burst `elapsedMs` into the celebration: a ring flying out from
 * where the rocket burst, slowing, falling under gravity and flickering out.
 */
export function sparksAt(firework: Firework, elapsedMs: number): readonly Spark[] {
  const local = elapsedMs - firework.atMs - ROCKET_MS;
  if (local < 0 || local >= BURST_MS) {
    return [];
  }
  const t = local / BURST_MS;
  const reach = 42 * (1 - (1 - t) ** 3);
  const fall = 22 * t * t;
  const sparks: Spark[] = [];
  // Two rings, the inner one a little behind and turned half a spark, so a
  // burst reads as a flower rather than a circle of dots.
  for (const [ring, share, turn] of [
    [0, 1, 0],
    [1, 0.55, 0.5],
  ] as const) {
    for (let index = 0; index < SPARKS; index += 1) {
      // Toward the end a spark flickers: every other one is out on alternate frames.
      if (t > 0.65 && (index + ring + Math.floor(local / 70)) % 2 === 0) {
        continue;
      }
      const angle = ((index + turn) / SPARKS) * Math.PI * 2;
      sparks.push({
        x: Math.round(firework.x + Math.cos(angle) * reach * share),
        y: Math.round(firework.y + Math.sin(angle) * reach * share + fall),
        colour: firework.colours[(index + ring) % firework.colours.length],
        size: t < 0.35 ? 4 : t < 0.7 ? 3 : 2,
      });
    }
  }
  return sparks;
}

/** How long the white flash at the heart of a burst lasts. */
export const FLASH_MS = 120;

/** The flash where a rocket bursts: its radius in pixels, or 0 once it is out. */
export function flashAt(firework: Firework, elapsedMs: number): number {
  const local = elapsedMs - firework.atMs - ROCKET_MS;
  return local < 0 || local >= FLASH_MS ? 0 : Math.max(1, Math.round(7 * (1 - local / FLASH_MS)));
}

/** Whether every firework has gone up and burnt out. */
export function fireworksOver(shown: readonly Firework[], elapsedMs: number): boolean {
  return shown.every((each) => elapsedMs >= each.atMs + ROCKET_MS + BURST_MS);
}
