import type { BattleEvent } from '../pokemon/battle/battleEngine';
import type { StatusName } from '../pokemon/battle/status';
import { scatter, type MoveBit } from './moveMotion';

/**
 * What is wrong with a Pokemon, seen on it: bubbles rise off one that is
 * poisoned, flames lick at one that is burnt, sparks jump over one that cannot
 * move, frost glints, Zs drift off one asleep and little birds go round the
 * head of one that is confused.
 *
 * There were three letters on its plate and a line in the box, and a Pokemon
 * fast asleep stood there exactly like one that was fine. Now it shows on the
 * line that says so, and one small sign of it comes and goes while the player
 * is choosing, so a glance at the field says who is in trouble.
 *
 * Nothing waits for it: a press reads on through it as it always could. With
 * less motion asked for there is none of it, and the letters are still there.
 * Pure: handed how long it has been. `AILMENTS_SHOW` false is the letters alone.
 */
export const AILMENTS_SHOW: boolean = true;

/** From one small sign to the next while nothing is being said. */
export const SIGN_EVERY_MS = 2400;

/** How many pictures each is, how far apart they begin, and how long each lasts. */
const RUNS: Readonly<Record<StatusName, { readonly count: number; readonly gap: number; readonly life: number }>> = {
  poison: { count: 7, gap: 70, life: 420 },
  burn: { count: 7, gap: 60, life: 340 },
  sleep: { count: 3, gap: 240, life: 720 },
  paralysis: { count: 7, gap: 80, life: 55 },
  freeze: { count: 7, gap: 70, life: 380 },
  confusion: { count: 3, gap: 0, life: 1000 },
};

/** How long it takes to say in full. */
export const ailmentMs = (ailment: StatusName): number => {
  const { count, gap, life } = RUNS[ailment];
  return (count - 1) * gap + life;
};

/** What a line of a fight says is wrong, and with whom; null for every other line. */
export function ailmentOn(event: BattleEvent): StatusName | null {
  if (event.type === 'confusion-self-hit') {
    return 'confusion';
  }
  return event.type === 'status-applied' || event.type === 'status-prevented' || event.type === 'status-damage' ? event.status : null;
}

/** The pictures of it this long after it began, from the Pokemon's middle in its own pixels. A `sign` is one of them where the whole is several. */
export function ailmentBits(ailment: StatusName, ms: number, sign = false): readonly MoveBit[] {
  const { count, gap, life } = RUNS[ailment];
  const bits: MoveBit[] = [];
  for (let index = 0; index < (sign && ailment !== 'confusion' ? 1 : count); index += 1) {
    const share = (ms - index * gap) / life;
    if (share >= 0 && share < 1) {
      bits.push(picture(ailment, index, share, ms));
    }
  }
  return bits;
}

function picture(ailment: StatusName, index: number, share: number, ms: number): MoveBit {
  const beat = Math.floor(ms / 70) + index;
  switch (ailment) {
    case 'poison':
      return { art: share < 0.2 || share > 0.85 ? 'venomSmall' : 'venom', frame: 0, x: scatter(index, 18) + Math.sin(share * 7 + index) * 2, y: 14 - (index % 3) * 6 - share * 22 };
    case 'burn':
      return { art: share < 0.2 || share > 0.75 ? 'ember' : 'flame', frame: share < 0.2 || share > 0.75 ? 0 : beat % 2, x: scatter(index, 18), y: 16 - (index % 3) * 9 - share * 7 };
    case 'sleep':
      return { art: share < 0.25 ? 'zedSmall' : share < 0.6 ? 'zed' : 'zedBig', frame: 0, x: 12 + share * 13 + Math.sin(share * 6) * 2, y: -12 - share * 18 };
    case 'paralysis':
      return { art: 'fork', frame: 0, x: (index % 2 ? 1 : -1) * (15 + (index % 3) * 4), y: scatter(index + 2, 15), flipX: index % 2 === 0, flipY: index % 4 > 1 };
    case 'freeze':
      return { art: share < 0.25 || share > 0.7 ? 'frostSmall' : 'frost', frame: 0, x: scatter(index, 19), y: scatter(index + 4, 17) };
    case 'confusion': {
      const round = (share + index / 3) * Math.PI * 2;
      return { art: 'bird', frame: 0, x: Math.cos(round) * 16, y: -21 + Math.sin(round) * 4, flipX: Math.sin(round) < 0 };
    }
  }
}
