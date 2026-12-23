import type { GridPosition } from '../movement/gridMovement';

/**
 * RUFUS's own MANKEY, on the map again after the fight. It has had enough of him, and it
 * has the CHAMPION BELT: it is beside him with it over its head as the raid comes back,
 * jumping, and throws it to whoever won it. It was a box in which he said take it.
 *
 * He stamps off and throws himself on the ground (`tantrum.ts`), and once he is well down
 * his MANKEY goes over after him, and sits on him. It is there for as long as he is.
 *
 * Nothing waits for it but the belt, for as long as `GIVES_AT_MS`. Pure:
 * `ui/HisMankey.ts` draws it. `HIS_MANKEY` false is the belt out of his own hands, as it was.
 */
export const HIS_MANKEY: boolean = true;

/** From the raid coming back to the belt leaving its hands: time to be seen with it. */
export const GIVES_AT_MS = 620;
const JUMP_MS = 210;
const JUMP = 6;
/** He has been face down this long before it goes over to him. */
export const LEAVES_HIM_MS = 700;
const A_TILE_MS = 240;
const OVER = 7;
/** The last hop is up on to him. */
const UP_ON_HIM = 12;

/** Up and down with the belt, `ms` after the raid is back. */
export const jumpsForJoy = (ms: number): number => Math.round(JUMP * Math.sin(Math.PI * ((ms % JUMP_MS) / JUMP_MS)));

/** Over to him, `tiles` away, a hop to a tile: how much of the way, and how high; null once it is on him. */
export function goesOver(ms: number, tiles: number): { readonly along: number; readonly up: number } | null {
  const hops = Math.max(1, Math.ceil(tiles));
  if (ms >= hops * A_TILE_MS) {
    return null;
  }
  const last = Math.floor(ms / A_TILE_MS) === hops - 1;
  return { along: ms / (hops * A_TILE_MS), up: Math.round((last ? UP_ON_HIM : OVER) * Math.sin(Math.PI * ((ms % A_TILE_MS) / A_TILE_MS))) };
}

/**
 * Where it stands with the belt: beside him, across from whoever won it, and on the far
 * side from where he is about to stamp off to; then anywhere round him it can.
 */
export function standsBeside(him: GridPosition, player: GridPosition, goes: GridPosition, isOpen: (tile: GridPosition) => boolean): GridPosition | undefined {
  const off = { x: Math.sign(goes.x - him.x), y: Math.sign(goes.y - him.y) };
  const beside = player.x === him.x ? [{ x: 1, y: 0 }, { x: -1, y: 0 }] : [{ x: 0, y: 1 }, { x: 0, y: -1 }];
  const round = [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((x) => ({ x, y }))).filter(({ x, y }) => x !== 0 || y !== 0);
  return [...beside, ...round]
    .map((step) => ({ step, tile: { x: him.x + step.x, y: him.y + step.y } }))
    .filter(({ step, tile }) => !(step.x === off.x && step.y === off.y) && !(tile.x === player.x && tile.y === player.y) && isOpen(tile))
    .map(({ tile }) => tile)[0];
}
