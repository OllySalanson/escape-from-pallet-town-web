import { withoutMarkup } from '../save/storedText';
import { readHeldRoom, type HeldRoom } from './roomService';

/**
 * The room this tab holds, kept by the tab itself. A phone reloads a game it
 * has had behind another one, and whoever makes a room leaves the game to send
 * the code: back from the message, the page had started again, the room was
 * forgotten, and the friend who typed the code in stood alone in it. A raid
 * keeps its room in what is written down of it (`backInRoom.ts`); this is for
 * getting ready at the lab, before the first and between two of them.
 *
 * The tab's own storage, so it goes with the tab and no other one takes it up.
 */
export interface RoomKept {
  keep(room: HeldRoom | null): void;
  read(): HeldRoom | null;
}

export const KEPT_KEY = 'escape-from-pallet-town.raid-room.v1';

/** How long a room lives with the service (`20261013003747_raid_rooms.sql`): one older than this is nobody's. */
const ROOM_LIVES_MS = 60 * 60 * 1_000;

/** Kept nowhere: a room made by a test, or a page whose storage is shut. */
export const KEPT_NOWHERE: RoomKept = { keep: () => undefined, read: () => null };

export function keptByTheTab(storage: () => Storage = () => window.sessionStorage, now: () => number = Date.now): RoomKept {
  const written = (): { readonly room: HeldRoom; readonly since: number } | null => {
    // The maker's name is drawn on the page, and other pages of the site write here too.
    const { room, since } = (withoutMarkup(JSON.parse(storage().getItem(KEPT_KEY) ?? 'null')) ?? {}) as { room?: unknown; since?: unknown };
    const held = readHeldRoom(room);
    return held && typeof since === 'number' ? { room: held, since } : null;
  };
  return {
    keep(room) {
      try {
        if (!room) {
          storage().removeItem(KEPT_KEY);
          return;
        }
        const before = written();
        // The same room taken up again is as old as it was.
        const since = before?.room.code === room.code ? before.since : now();
        storage().setItem(KEPT_KEY, JSON.stringify({ room, since }));
      } catch {
        // No storage is a room that lasts as long as the page does, as they all did.
      }
    },
    read() {
      try {
        const kept = written();
        return kept && now() - kept.since < ROOM_LIVES_MS ? kept.room : null;
      } catch {
        return null;
      }
    },
  };
}
