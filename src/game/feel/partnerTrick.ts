import type { SoundEffectName } from '../audio/soundEffects';
import type { Direction } from '../movement/gridMovement';
import type { PokemonBase } from '../pokemon/PokemonBase';
import { PokemonType } from '../pokemon/PokemonType';
import type { MoveBit, Spot } from './moveMotion';

/**
 * Press OK at nothing and your partner answers. It jumps right round and does
 * its trick for you: fire goes up in a flare, water comes down as a fountain,
 * leaves go round it, sparks fly off it, and one with wings goes once round your
 * head while you turn to watch it. Then a heart.
 *
 * It was the one press in a raid with no answer at all, and the one friend there
 * never had anything to say. Nothing waits for it: a step, a search, anything,
 * and it is over. Not with a hunter coming nor in the last ten seconds, when
 * nobody is playing; one that is worn out only looks up; and with less motion
 * asked for there is the look and the heart. Pure: `base/partnerFigure.ts` draws
 * it. `PARTNER_TRICKS` false is the silence.
 */
export const PARTNER_TRICKS: boolean = true;

export type Trick = 'fire' | 'water' | 'leaves' | 'sparks' | 'wings' | 'somersault';

const BY_TYPE: Partial<Record<PokemonType, Trick>> = {
  [PokemonType.Fire]: 'fire',
  [PokemonType.Water]: 'water',
  [PokemonType.Grass]: 'leaves',
  [PokemonType.Electric]: 'sparks',
  [PokemonType.Flying]: 'wings',
};

/** What is heard of it, as it comes down: all of them things heard already in the places they belong. A somersault is heard on its feet. */
export const TRICK_HEARD: Readonly<Record<Exclude<Trick, 'somersault'>, SoundEffectName>> = {
  fire: 'torchCrackle',
  water: 'waveLap',
  leaves: 'grassRustle',
  sparks: 'statusMove',
  wings: 'flockUp',
};

/** The first of its types with a trick to it; everybody can turn a somersault. */
export function trickOf({ primaryType, secondaryType }: Pick<PokemonBase, 'primaryType' | 'secondaryType'>): Trick {
  return BY_TYPE[primaryType] ?? (secondaryType && BY_TYPE[secondaryType]) ?? 'somersault';
}

const JUMP_MS = 300;
const JUMP_HIGH = 11;
/** The second jump of one with nothing but its feet to show. */
const AGAIN_MS = 340;
const TURNS: readonly Direction[] = ['down', 'left', 'up', 'right'];
/** When what it does is heard: as it comes down. */
export const TRICK_LANDS_MS = JUMP_MS;
export const TRICK_MS = 940;
/** Once round the player. */
const ROUND = { x: 24, y: 15, high: 13 };
const FLAP_MS = 75;

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));
const whole = (value: number): number => Math.round(value) + 0;

export interface TrickPose extends Spot {
  /** The way it is turned, or null for the way it was. */
  readonly facing: Direction | null;
  /** Which of its two pictures, where it is beating its wings. */
  readonly pose: 0 | 1 | null;
  /** Nearer whoever is looking than the player is; null where it is not going round them. */
  readonly isInFront: boolean | null;
}

const jumpAt = (ms: number, from: number): number => {
  const share = (ms - from) / JUMP_MS;
  return share > 0 && share < 1 ? JUMP_HIGH * 4 * share * (1 - share) : 0;
};

function jumpingRound(ms: number, from: number, facing: Direction): Direction | null {
  const quarter = Math.floor(((ms - from) / JUMP_MS) * 4);
  return quarter >= 0 && quarter < 4 ? TURNS[(TURNS.indexOf(facing) + quarter) % 4] : null;
}

/** Where it has got to from its place, `ms` in: `out` is its place from the player's, both in pixels, and `facing` the way it stands. */
export function trickPose(trick: Trick, ms: number, out: Spot, facing: Direction): TrickPose {
  if (trick !== 'wings') {
    const again = trick === 'somersault' && ms >= AGAIN_MS;
    const from = again ? AGAIN_MS : 0;
    return { x: 0, y: whole(-jumpAt(ms, from)), facing: jumpingRound(ms, from, facing), pose: null, isInFront: null };
  }
  const share = clamp01(ms / TRICK_MS);
  if (share >= 1) {
    return { x: 0, y: 0, facing: null, pose: null, isInFront: null };
  }
  // Off its own tile, once round, and down on it again.
  const angle = Math.atan2(out.y, out.x) + share * Math.PI * 2;
  const flying = clamp01(Math.min(share, 1 - share) * 6);
  const at = { x: Math.cos(angle) * ROUND.x, y: Math.sin(angle) * ROUND.y };
  const [alongX, alongY] = [-Math.sin(angle) * ROUND.x, Math.cos(angle) * ROUND.y];
  return {
    x: whole((at.x - out.x) * flying),
    y: whole((at.y - out.y) * flying - ROUND.high * flying),
    facing: Math.abs(alongX) >= Math.abs(alongY) ? (alongX < 0 ? 'left' : 'right') : alongY < 0 ? 'up' : 'down',
    pose: Math.floor(ms / FLAP_MS) % 2 === 0 ? 0 : 1,
    isInFront: at.y >= 0,
  };
}

/** The way somebody turns to look `towards` pixels away, or null where it is on top of them. */
export function looksTowards({ x, y }: Spot): Direction | null {
  if (x === 0 && y === 0) {
    return null;
  }
  return Math.abs(x) >= Math.abs(y) ? (x < 0 ? 'left' : 'right') : y < 0 ? 'up' : 'down';
}

/** One after another, each so far through its own short life. */
function each(ms: number, from: number, count: number, gap: number, life: number, draw: (share: number, index: number) => MoveBit): MoveBit[] {
  return Array.from({ length: count }, (_one, index) => ({ index, share: (ms - from - index * gap) / life }))
    .filter(({ share }) => share >= 0 && share < 1)
    .map(({ share, index }) => draw(share, index));
}

const LET_GO_MS = JUMP_MS - 30;

/** What flies off it, in pixels from the middle of it; `tall` is from there to the top of its head. */
export function trickBits(trick: Trick, ms: number, tall: number): readonly MoveBit[] {
  switch (trick) {
    case 'fire':
      return [
        // Straight up out of it, wider and wider, and out in embers.
        ...each(ms, LET_GO_MS, 9, 38, 310, (share, index) => ({
          art: share < 0.16 || share > 0.84 ? 'ember' : share > 0.36 && share < 0.7 ? 'blaze' : 'flame',
          frame: share < 0.16 || share > 0.84 ? 0 : Math.floor(ms / 70 + index) % 2,
          x: whole(((index % 3) - 1) * 9 * share),
          y: whole(-tall + 1 - 36 * share ** 0.85),
        })),
        ...each(ms, LET_GO_MS + 150, 6, 40, 300, (share, index) => ({
          art: 'ember', frame: 0, x: whole((index % 2 ? 1 : -1) * (6 + (5 + index * 2) * share)), y: whole(-tall - 30 + 26 * share * share),
        })),
      ];
    case 'water':
      return each(ms, LET_GO_MS, 18, 17, 350, (share, index) => ({
        art: share > 0.88 ? 'bubbleSmall' : index % 4 === 0 ? 'bubble' : 'drop',
        frame: 0,
        x: whole((index % 2 ? 1 : -1) * (5 + ((index * 5) % 4) * 6) * share),
        y: whole(-tall - 4 - (24 + (index % 3) * 6) * 4 * share * (1 - share) + (tall + 12) * share * share),
      }));
    case 'leaves': {
      const share = (ms - LET_GO_MS + 120) / (TRICK_MS - LET_GO_MS + 60);
      if (share < 0 || share >= 1) return [];
      return Array.from({ length: 8 }, (_leaf, index) => {
        const angle = (index / 8) * Math.PI * 2 + ms / 110;
        const far = 21 * clamp01(share * 4) * (1 + clamp01(share * 4 - 3) * 0.7);
        return {
          art: Math.floor(ms / 90 + index) % 2 ? 'leafFlat' : 'leaf', frame: 0,
          x: whole(Math.cos(angle) * far), y: whole(Math.sin(angle) * far * 0.45 + 8 - (tall + 20) * share),
          flipX: Math.cos(angle) < 0, flipY: Math.sin(angle) > 0,
        };
      });
    }
    case 'sparks':
      return [
        // Struck by its own lightning, top to toe, three times over.
        ...[0, 1, 2].flatMap((link) =>
          each(ms, LET_GO_MS, 3, 170, 95, (_share, strike) => ({ art: 'bolt', frame: (link + strike) % 2, x: (link + strike) % 2 ? -3 : 3, y: -tall - 3 - link * 11 })),
        ),
        ...each(ms, LET_GO_MS + 20, 15, 32, 130, (share, index) => {
          const angle = index * 2.4;
          const far = 13 + 11 * share;
          return { art: index % 3 === 0 ? 'fork' : 'spark', frame: index % 3 === 0 ? 0 : index % 2, x: whole(Math.cos(angle) * far), y: whole(Math.sin(angle) * far * 0.8 - 1), flipX: Math.cos(angle) < 0 };
        }),
      ];
    case 'wings':
      return each(ms, 60, 9, 85, 200, (share, index) => ({ art: 'thread', frame: 0, x: whole(((index % 3) - 1) * 4), y: whole(6 + 9 * share) }));
    case 'somersault':
      return [JUMP_MS, AGAIN_MS + JUMP_MS].flatMap((lands, second) =>
        each(ms, lands - 20, 8, 0, second ? 300 : 190, (share, index) => {
          const angle = (index / 8) * Math.PI * 2 + 0.4;
          const far = 8 + (second ? 20 : 10) * (1 - (1 - share) ** 2);
          return { art: 'chip', frame: 0, x: whole(Math.cos(angle) * far), y: whole(Math.sin(angle) * far * 0.7) };
        }),
      );
  }
}
