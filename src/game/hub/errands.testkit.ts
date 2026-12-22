import { withErrandAsked, withErrandTold, type ErrandRecord } from './errands';

/** The records of a save out for these missions, each with whoever wants it having said so to the player's face (`hasAsked`). */
export const askedFor = (...ids: readonly string[]): readonly ErrandRecord[] =>
  ids.reduce<readonly ErrandRecord[]>((records, id) => withErrandTold(withErrandAsked(records, id), id), []);
