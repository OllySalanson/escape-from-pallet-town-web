/**
 * What is put down to make room for a catch is seen to go. The list shut and the
 * ball flew, so a player who kept pressing OK threw away three Potions and
 * never knew (a twelve-year-old's first PIDGEY, 22 Dec 2026).
 *
 * Now each piece hops out of the pack and lands on the grass beside the
 * player's own Pokémon, and only then is the ball thrown. No words: they are
 * there to be looked at, and they lie there a moment under the throw. A press
 * reads on through it as it does through the throw. With less motion asked for
 * they are simply lying there.
 *
 * Pure: `BattleScene.showPutDown` draws it.
 */
/** No more than this many are drawn, however many are put down. */
export const MOST_PUT_DOWN = 3;
const HOP_MS = 260;
const NEXT_ONE_MS = 90;
const BOUNCE_MS = 90;
const LIES_MS = 1_100;
const FADES_MS = 160;
const HOP_PX = 34;
const BOUNCE_PX = 4;
const APART = 12;

export interface PieceNow {
  readonly x: number;
  readonly y: number;
  readonly alpha: number;
}

const drawnOf = (count: number): number => Math.max(1, Math.min(MOST_PUT_DOWN, count));

/** When the last of them is on the ground, which is when the ball may follow. */
export const allDownMs = (count: number): number => HOP_MS + (drawnOf(count) - 1) * NEXT_ONE_MS;

/** The whole of it, the lying there included. */
export const putDownMs = (count: number): number => allDownMs(count) + LIES_MS + FADES_MS;

/** Each piece `ms` in, out of the `pack` and on to the ground from `ground` rightwards; null for one still in the pack. */
export function putDownAt(
  ms: number,
  count: number,
  pack: { readonly x: number; readonly y: number },
  ground: { readonly x: number; readonly y: number },
): readonly (PieceNow | null)[] {
  const fading = ms - (putDownMs(count) - FADES_MS);
  // In quarters, as everything here goes: a smooth fade is no part of this look.
  const alpha = fading <= 0 ? 1 : Math.max(0, 1 - Math.ceil((fading / FADES_MS) * 4) / 4);
  return Array.from({ length: drawnOf(count) }, (_, index) => {
    const since = ms - index * NEXT_ONE_MS;
    if (since < 0) {
      return null;
    }
    const to = { x: ground.x + index * APART, y: ground.y };
    if (since < HOP_MS) {
      const share = since / HOP_MS;
      return {
        x: Math.round(pack.x + (to.x - pack.x) * share),
        y: Math.round(pack.y + (to.y - pack.y) * share - Math.sin(Math.PI * share) * HOP_PX),
        alpha,
      };
    }
    const up = since < HOP_MS + BOUNCE_MS ? Math.round(BOUNCE_PX * Math.sin((Math.PI * (since - HOP_MS)) / BOUNCE_MS)) : 0;
    return { x: to.x, y: to.y - up, alpha };
  });
}
