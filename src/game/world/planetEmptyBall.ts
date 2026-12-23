import { SEND_OUT_OPEN_MS } from '../base/partnerSendOut';
import type { GridPosition } from '../movement/gridMovement';

/**
 * TEAM PLANET reach for MEOWTH, and it is not in there.
 *
 * The MEOWTH sat on THE BOLTHOLE KEY is theirs, and a ball thrown at it holds
 * more often than not: two new players in two took it home. Two missions later
 * VENUS and PLUTO stood in front of BROCK'S CRATE and sent out that same MEOWTH,
 * and lost it again in front of a player who had it with them (a playtest,
 * 23 Dec 2026).
 *
 * So for a player who has it there is no fight. VENUS throws the ball, it opens,
 * and there is nothing in it. The player's own MEOWTH comes out beside them and
 * looks at the pair of them, and they leg it. With it at home instead, PLUTO
 * says where it went. What they shout as they go is why there is a MEOWTH with
 * them again on every mission after.
 *
 * Nothing waits for it and nothing is pressed: the player may walk off through
 * the middle of it.
 */
export const EMPTY_BALL_SAYS = {
  go: 'Go, MEOWTH!',
  where: '...MEOWTH?',
  /** PLUTO's, with it at the player's home and not beside them. */
  movedOut: 'Sorry! It moved out!',
  leaving: "We'll get a NEW MEOWTH!",
} as const;

/** Whether a Pokémon is what became of theirs. */
export const isTheirMeowth = (pokemon: { readonly base: { readonly id: string } }): boolean => pokemon.base.id === 'meowth' || pokemon.base.id === 'persian';

/** Her words are up before the ball leaves her hand. */
export const THROWN_AT_MS = 350;
export const OPENS_AT_MS = THROWN_AT_MS + SEND_OUT_OPEN_MS;
/** What she shouted is read by then. */
export const GO_FOR_MS = OPENS_AT_MS + 300;
/** Nothing comes out for this long, with the two of them looking at it. */
export const ASKS_AT_MS = OPENS_AT_MS + 900;
/** The player's MEOWTH is out, or PLUTO owns up. */
export const ANSWER_AT_MS = ASKS_AT_MS + 600;
/** They look round at it. */
export const TURN_AT_MS = ANSWER_AT_MS + 350;
/** The "!" over the two of them. What comes after it is as they run from anybody (`planetSightings.ts`). */
export const FRIGHT_AT_MS = ANSWER_AT_MS + 900;
/** PLUTO's words are read first. */
export const OWNED_UP_FRIGHT_AT_MS = ANSWER_AT_MS + 1400;
/** The ball shuts and is back in her hand before they run. */
export const BACK_IN_HAND_MS = 260;
/** MEOWTH turns to the player once they are off. */
export const GLAD_AT_MS = FRIGHT_AT_MS + 1500;
/** And is back in its own ball. */
export const HOME_AT_MS = GLAD_AT_MS + 1100;

export const frightAt = (answered: boolean): number => (answered ? FRIGHT_AT_MS : OWNED_UP_FRIGHT_AT_MS);

const BACK_ARC = 12;
/** The ball on its way back to her hand, `ms` after they jumped, or undefined once she has it. */
export function ballBack(ms: number, lies: { readonly x: number; readonly y: number }, hand: { readonly x: number; readonly y: number }): { readonly x: number; readonly y: number } | undefined {
  const share = ms / BACK_IN_HAND_MS;
  if (share >= 1) {
    return undefined;
  }
  return { x: Math.round(lies.x + (hand.x - lies.x) * share), y: Math.round(lies.y + (hand.y - lies.y) * share - BACK_ARC * 4 * share * (1 - share)) };
}

/** An open ball with nothing in it, sixteen pixels square: the lid stood up behind, and the dark inside. */
export const OPEN_BALL: readonly string[] = [
  '................',
  '.....kkkkkk.....',
  '...kkhhhhrrkk...',
  '..khhddddddrrk..',
  '..khddddddddrk..',
  '..kmddddddddmk..',
  '...kmddddddmk...',
  '..kkkkkkkkkkkk..',
  '.kggddddddddggk.',
  '.kwwggggggggwsk.',
  '.kwwwwkkkkwwwsk.',
  '.kwwwwkwwkwwssk.',
  '..kwwwwkkwwwsk..',
  '...ksswwwwssk...',
  '....kksssskk....',
  '......kkkk......',
];
export const OPEN_BALL_INKS: Readonly<Record<string, number>> = {
  k: 0x241f2e,
  h: 0xff917b,
  r: 0xe25345,
  m: 0xa82f2c,
  d: 0x4a3540,
  g: 0xc4d2de,
  w: 0xeff4fa,
  s: 0x9db0c4,
};

const same = (a: GridPosition, b: GridPosition): boolean => a.x === b.x && a.y === b.y;
const around = ({ x, y }: GridPosition): readonly GridPosition[] => [
  { x: x - 1, y },
  { x: x + 1, y },
  { x, y: y + 1 },
  { x, y: y - 1 },
];
const steps = (a: GridPosition, b: GridPosition): number => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export interface EmptyBallSpots {
  /** Where the ball opens. */
  readonly ball: GridPosition;
  /** Where the player's own MEOWTH comes out: beside them. */
  readonly beside: GridPosition | undefined;
}

/**
 * Where it happens, on `open` ground nobody is stood on: `heel` is whoever is
 * behind the player. Never right behind somebody's head if there is anywhere
 * else, and with the ball between the pair of them and the player.
 */
export function emptyBallSpots(
  stands: readonly GridPosition[],
  player: GridPosition,
  heel: GridPosition | undefined,
  open: (tile: GridPosition) => boolean,
): EmptyBallSpots | undefined {
  const people = [...stands, player, ...(heel ? [heel] : [])];
  const free = (tile: GridPosition): boolean => open(tile) && !people.some((each) => same(each, tile));
  const hidden = (tile: GridPosition): number => Number(people.some((each) => each.x === tile.x && each.y === tile.y + 1));
  const from = (tile: GridPosition): number => steps(tile, player) + stands.reduce((sum, stand) => sum + steps(tile, stand), 0);
  const best = (tiles: readonly GridPosition[], near: 1 | -1): GridPosition | undefined => tiles.filter(free).sort((a, b) => hidden(a) - hidden(b) || near * (from(a) - from(b)))[0];
  // MEOWTH on the side of the player they are not, which leaves the ground between them for the ball.
  // Boxed in, it is a step further out.
  const beside = best(around(player), -1) ?? best(around(player).flatMap(around), -1);
  const ball = best([...stands.flatMap(around), ...around(player)].filter((tile) => !beside || !same(tile, beside)), 1);
  return ball ? { ball, beside } : beside && { ball: beside, beside: undefined };
}
