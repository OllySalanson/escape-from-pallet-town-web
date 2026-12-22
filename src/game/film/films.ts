import { BOSS } from './boss';
import { ENDING } from './ending';
import type { Film } from './film';
import { HOMECOMING } from './homecoming';
import { ROBBERY } from './robbery';
import { TURN } from './turn';

/** Every film there is, by its name. */
export const FILMS = {
  robbery: ROBBERY,
  boss: BOSS,
  homecoming: HOMECOMING,
  turn: TURN,
  ending: ENDING,
} as const;

export type FilmId = keyof typeof FILMS;
/** What a film has to be told about this save before it can be shown. */
export type FilmTold<Id extends FilmId> = (typeof FILMS)[Id] extends Film<infer Told> ? Told : never;
