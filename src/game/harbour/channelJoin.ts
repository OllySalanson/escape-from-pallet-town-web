import type { RealtimeChannel } from '@supabase/supabase-js';

type Here = Parameters<RealtimeChannel['track']>[0];

/**
 * Joins one Realtime channel, and says where the player stands on every join of
 * it rather than only the first. A phone that sleeps or changes network drops
 * the line, the client joins again by itself, and the service has forgotten who
 * was there by then: said once, each friend saw the other stand still for the
 * rest of the raid. `here` is asked at each join, because they have walked on
 * since, and gives nothing for somebody who only listens or has stepped away.
 *
 * Gives back whether the first join took.
 */
export function joinAndStand(
  joining: Pick<RealtimeChannel, 'subscribe' | 'track'>,
  here: () => Here | null,
): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    joining.subscribe((status) => {
      // Read as words: the enum lives in the client, which is loaded only on first use.
      const said: string = status;
      if (said === 'SUBSCRIBED') {
        const place = here();
        const told = place ? joining.track(place) : Promise.resolve();
        void told.catch(() => undefined).then(() => resolve(true));
      } else if (said === 'CHANNEL_ERROR' || said === 'TIMED_OUT' || said === 'CLOSED') {
        resolve(false);
      }
    });
  });
}
