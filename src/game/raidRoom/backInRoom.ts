import type { RaidCarriage } from '../run/raidCarriage';
import type { TakenUpRaid } from '../run/raidResume';
import { isPackId } from '../items/packs';
import { readLook } from '../look/look';
import { friendRoom, friendRoomsOffered } from './friendRoom';
import { readHeldRoom } from './roomService';

/**
 * A raid taken up after its page went (`run/raidResume.ts`) is taken up in the
 * room it was played in, so the friend who was there still is.
 *
 * On the map, the world says where the player stands as it is built
 * (`WorldScene.joinFriendRoom`). Taken up in a fight there is no world yet, so
 * it is said here: where they were standing as it began, and which kind it is.
 */
export function backInTheRoom(taken: Pick<TakenUpRaid, 'scene' | 'data'>): void {
  const rooms = friendRoomsOffered() ? friendRoom() : null;
  const session = taken.data.runSession;
  const room = readHeldRoom(session.room);
  if (!rooms || !room) {
    return;
  }
  rooms.backIn(room);
  const { returnLocation: at, hunterBattle } = taken.data as Partial<RaidCarriage> & { readonly hunterBattle?: boolean };
  if (taken.scene === 'battle' && at) {
    rooms.fighting = hunterBattle ? 'hunter' : 'wild';
    rooms.inRaid(at.mapId, at.position, at.facing, readLook(session.look), isPackId(session.packItemId) ? session.packItemId : null, session.honours ?? []);
  }
}

/** At base with no raid to take up: still in the room this tab was getting ready in as its page went (`roomKept.ts`). */
export function backAtTheLab(): void {
  if (friendRoomsOffered()) {
    friendRoom()?.fromBefore();
  }
}
