import { missionInHand } from '../base/firstChapter';
import { requestedTestMode } from '../dev/testMode';
import { harbourMode } from '../harbour/harbourWire';
import { touchPlay } from '../input/touchPlay';
import { SaveManager } from '../save/SaveManager';
import { FriendLink, LINK_BEAT_MS, linkSecret, type LinkWire, type LinkWord } from './friendLink';
import { friendRoom } from './friendRoom';

/**
 * This page's end of a friend's link (`friendLink.ts`), and where the whole of it is
 * switched off: `friendLink()` is null, so there is no button, no address is read and
 * nothing is said, anywhere but on a test page that asks for it by name.
 */
export function friendLinksOn(
  testMode: 'off' | 'logic' | 'pixels' = requestedTestMode(),
  search: string = window.location.search,
): boolean {
  return testMode !== 'off' && harbourMode(testMode, search) === 'local' && new URLSearchParams(search).get('link') === 'on';
}

/** How long one tab goes on being there after it was last heard. */
const GONE_AFTER_MS = 4_000;

/**
 * The stand-in: two tabs of one browser, each saying its word again every second and
 * gone when it stops, as a channel's own list of who is in it would have it.
 */
export function localLinkWire(secret: string): LinkWire {
  const wire = new BroadcastChannel(`eptw-link-local-${secret}`);
  let word: LinkWord | null = null;
  let hear: ((word: unknown) => void) | null = null;
  let heardAt: number | null = null;
  const say = (): void => {
    if (word) {
      wire.postMessage(word);
    }
    if (heardAt !== null && Date.now() - heardAt > GONE_AFTER_MS) {
      heardAt = null;
      hear?.(null);
    }
  };
  const beat = window.setInterval(say, LINK_BEAT_MS);
  wire.onmessage = (event: MessageEvent) => {
    heardAt = Date.now();
    hear?.(event.data);
  };
  return {
    join(heard) {
      hear = heard;
    },
    say(next) {
      word = next;
      say();
    },
    leave() {
      window.clearInterval(beat);
      hear = null;
      wire.close();
    },
  };
}

/** The mission this device's save is on, read again only when the save has been written. */
function savedMission(): () => number | null {
  const saves = new SaveManager();
  let stamp: string | null | undefined;
  let mission: number | null = null;
  return () => {
    const now = saves.stamp();
    if (now !== stamp) {
      stamp = now;
      const saved = saves.load();
      mission = saved ? missionInHand(saved.raidProgress) : 1;
    }
    return mission;
  };
}

let link: FriendLink | null | undefined;

export function friendLink(): FriendLink | null {
  if (link !== undefined) {
    return link;
  }
  if (typeof window === 'undefined' || !window.location || !friendLinksOn()) {
    link = null;
    return link;
  }
  const mine = new FriendLink({
    store: window.localStorage,
    wireFor: localLinkWire,
    mission: savedMission(),
    room: () => friendRoom()?.room?.code ?? null,
    now: Date.now,
    secret: linkSecret,
  });
  link = mine;
  if (mine.open(window.location.hash)) {
    // Read, and out of the address bar: sent on from there it would be SAM's link in JO's name.
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }
  window.setInterval(() => mine.beat(), LINK_BEAT_MS);
  return link;
}

/** Out to a friend: the phone's own share sheet where there is one, else the clipboard. Null when neither took it. */
export async function shareLink(address: string): Promise<'shared' | 'copied' | null> {
  try {
    if (touchPlay() && typeof navigator.share === 'function') {
      await navigator.share({ title: 'Escape from Pallet Town', url: address });
      return 'shared';
    }
    await navigator.clipboard.writeText(address);
    return 'copied';
  } catch {
    return null;
  }
}

/** The whole address of a link, for a chat. */
export function linkAddress(hash: string): string {
  return window.location.origin + window.location.pathname + window.location.search + hash;
}
