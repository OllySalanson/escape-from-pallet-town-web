import { errandRecord } from '../hub/errands';
import type { GridPosition } from '../movement/gridMovement';
import type { RaidProgress } from '../save/SaveManager';
import { BANK_MISSIONS } from './bankMissions';
import { CLOUD_BANK_COUNT } from './harbourCloud';

/**
 * WANTED: TEAM PLANET's posters of the player, on the town's own walls.
 *
 * THE BOSS was seen once, enjoying himself, when the third thing came home, and
 * then for eleven missions nobody minded that his ring was coming to pieces
 * (22 Dec 2026). With half of it gone he minds: he has posters of whoever is
 * doing it dropped over the whole valley (`film/turn.ts`), and these are the
 * ones that landed here. They are the player's own face, off their own sheet,
 * in what they have on; and the town, which is on the player's side, has
 * written on them.
 *
 * Phaser-free; `wantedPostersView.ts` puts them up.
 */

/** With this many missions home, half of the ring is gone. */
export const TURN_AT = CLOUD_BANK_COUNT / 2;

export interface WantedPoster {
  readonly id: string;
  /** Its top left corner on the wall, in tiles. */
  readonly at: GridPosition;
  /** The tile of wall it is read off, faced from the ground below it. */
  readonly tile: GridPosition;
  /** What somebody has added. */
  readonly says: string;
  /** Somebody has been at it with a pen. */
  readonly moustache?: boolean;
}

export const WANTED_POSTERS: readonly WantedPoster[] = [
  // Either side of the way out of THE RAID ARENA, where every raid comes home.
  { id: 'arena-west', at: { x: 23.625, y: 15.4375 }, tile: { x: 24, y: 16 }, says: "It's a good likeness." },
  { id: 'arena-east', at: { x: 31.4375, y: 15.4375 }, tile: { x: 31, y: 16 }, says: 'Somebody has drawn a moustache on you.', moustache: true },
  { id: 'center', at: { x: 20.375, y: 34.625 }, tile: { x: 20, y: 35 }, says: 'In pen: "Our best customer!"' },
  { id: 'workshop', at: { x: 11.625, y: 34.5 }, tile: { x: 12, y: 35 }, says: 'In pen: "Wanted here too. Heavy lifting."' },
  { id: 'quay', at: { x: 4, y: 40 }, tile: { x: 4, y: 41 }, says: 'In pen: "Good luck catching this one!"' },
  // Beside its door, so it is the first thing seen on the way out from handing over the pattern book.
  { id: 'boutique', at: { x: 48.0625, y: 40.5 }, tile: { x: 48, y: 41 }, says: 'In pen: "The face is fine. Come in about the clothes."' },
  { id: 'battle-arena', at: { x: 67.0625, y: 32.5625 }, tile: { x: 67, y: 33 }, says: 'In pen: "Wanted: by anybody who fancies a rematch."' },
  { id: 'game-corner', at: { x: 82.6875, y: 31.5 }, tile: { x: 83, y: 32 }, says: 'In pen: "Not wanted in here. Wins too much."' },
];

/** How many of the harbour's missions have been brought home and handed over. */
export const missionsDone = (progress: Pick<RaidProgress, 'errands'>): number =>
  BANK_MISSIONS.filter(({ errand }) => errandRecord(progress.errands, errand.id)?.status === 'completed').length;

/**
 * The film of whoever sent TEAM PLANET that this save has come to and not been
 * shown to the end of: with OAK'S PARCEL home he is enjoying it
 * (`film/boss.ts`), and with half of the ring gone he is not (`film/turn.ts`).
 * With all of it gone there is neither.
 */
export function bossFilmOwed(progress: Pick<RaidProgress, 'errands' | 'filmsSeen'>): 'boss' | 'turn' | null {
  const pieces = missionsDone(progress);
  const film = pieces >= CLOUD_BANK_COUNT ? null : pieces >= TURN_AT ? 'turn' : errandRecord(progress.errands, 'oaks-parcel')?.status === 'completed' ? 'boss' : null;
  return film !== null && progress.filmsSeen?.includes(film) !== true ? film : null;
}

/** Whether they are up: from half of the ring gone. */
export const postersAreUp = (progress: Pick<RaidProgress, 'errands'>): boolean => missionsDone(progress) >= TURN_AT;

/** The poster read off this tile of wall. */
export const posterOn = (tile: GridPosition): WantedPoster | undefined => WANTED_POSTERS.find((poster) => poster.tile.x === tile.x && poster.tile.y === tile.y);

/** One slapped up on a wall while the player looks: down it comes, and is flat. */
export const POSTER_FALL_MS = 260;
const FALLS_FROM = 46;
/** How far over its place it is, in pixels, `ms` in. */
export const posterDrop = (ms: number): number => Math.round(FALLS_FROM * (1 - Math.min(1, Math.max(0, ms) / POSTER_FALL_MS)) ** 2);
