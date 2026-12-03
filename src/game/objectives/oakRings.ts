import type { WirelessThing } from './oakWireless';

/**
 * Oak rings: when he has news, the OAK key beside the game lights and rings
 * once, and that is all. No box comes up and nothing stops; the player
 * answers when they want to, and the set then opens on what the news was
 * about (the captain's pick of 3 Dec 2026: "The O key lights up and rings
 * once. No box pops up.").
 *
 * It is the other half of calling Oak. A player who never thinks to ask is
 * told there is something worth asking, by the key they would ask with - and
 * a player who is busy can leave it lit. The hunters' own arrival is still
 * the red at the screen's edge (`world/hunterWarning.ts`): the ring says
 * nothing about them that the edge has not, only where to look for more.
 *
 * Each piece of news rings once a raid, so there are three rings at the most.
 */

/** What Oak rings about: the hunters have come out, the job is done and wants taking home, the clock is short. */
export type OakNews = 'hunter' | 'job' | 'clock';

/** The clock rings at a minute left: half a minute before the compass turns for home on its own (`COMPASS_TURNS_OUT_MS`). */
export const OAK_RINGS_CLOCK_MS = 60_000;

/** How long the key shakes for when it rings; lit, it stays lit until it is answered. */
export const OAK_RING_SHAKE_MS = 1_200;

/**
 * How long the ring waits when the hunters come out: their own sting
 * (`hunterArrival`, about 0.6s) sounds first, and the ring is heard after it
 * rather than under it.
 */
export const OAK_RING_AFTER_STING_MS = 800;

/** How the raid stands, as far as Oak's news goes. */
export interface OakNewsState {
  /** A hunter is out on this map. */
  readonly hunterOut: boolean;
  /** The raid carries a job and every place of it is done. */
  readonly jobDone: boolean;
  readonly remainingMs: number;
  readonly enraged: boolean;
}

/** The raid's record of its rings: every piece of news that has rung, and the one still lit. */
export interface OakRings {
  readonly rang?: readonly OakNews[];
  readonly ringing?: OakNews;
}

/**
 * The news to ring about now: the first piece that is true and has not rung
 * this raid. The clock is asked first, because with a minute left it is the
 * only thing worth saying.
 */
export function oakNewsDue(state: OakNewsState, rang: readonly OakNews[] = []): OakNews | undefined {
  const due: readonly (readonly [OakNews, boolean])[] = [
    ['clock', !state.enraged && state.remainingMs <= OAK_RINGS_CLOCK_MS],
    ['job', state.jobDone],
    ['hunter', state.hunterOut],
  ];
  return due.find(([news, isTrue]) => isTrue && !rang.includes(news))?.[0];
}

/** The record with `news` rung and lit. */
export function withRing<Record extends OakRings>(record: Record, news: OakNews): Record {
  return { ...record, rang: [...(record.rang ?? []).filter((each) => each !== news), news], ringing: news };
}

/** The record with the ring answered: nothing lit, and what rang still remembered. */
export function withRingAnswered<Record extends OakRings>(record: Record): Record {
  return Object.fromEntries(Object.entries(record).filter(([field]) => field !== 'ringing')) as Record;
}

/**
 * The key the set opens on when a ring is answered: whoever is hunting, the
 * way home for a job that is done, and YOU for the clock. Undefined when that
 * thing is no longer out here, and the set opens as it would have.
 */
export function ringOpensOn(news: OakNews, things: readonly WirelessThing[]): string | undefined {
  const ids = news === 'hunter' ? ['hunter', 'hard-hunter'] : news === 'job' ? ['home'] : ['you'];
  return ids.find((id) => things.some((thing) => thing.id === id));
}
