import { isPlayerId } from '../harbour/harbourProtocol';

/**
 * Where everybody in a raid room is going to come down.
 *
 * Friends who jump by the same way in come down side by side (`friendLanding.ts`),
 * but on the first raid two of them could share, one was sent to THE CROSSING
 * for a key and the other opened on MILL SQUARE: "Where are you?" "East.
 * Ninety-six." It was a minute's walk, out of a night two and a half minutes
 * long (two friends on their first night, 23 Dec 2026). So everybody says which
 * way in they are stood over, their name hangs by its light in the pit
 * (`base/overTheShoulderView.ts`), and whoever nothing sends anywhere opens on
 * the way in a friend cannot change.
 *
 * It is a place to start from, never an order: the arrows change it as they
 * always did, and it is not changed back until the friend's own way in is
 * another.
 *
 * Phaser-free; `FriendRoom` keeps it and `BaseScene` asks it.
 */

/**
 * What keeps somebody to their way in: `sent`, a mission lands them there or they
 * are down already; `host`, the room is theirs and the others come to them; or
 * nothing at all.
 */
export type AimHold = 'sent' | 'host' | 'free';

const HOLDS: readonly AimHold[] = ['sent', 'host', 'free'];

export interface RoomAim {
  /** The way in's id (`run/runGeneration.ts`): never trusted to be one until it is found among this player's own. */
  readonly landing: string;
  readonly hold: AimHold;
}

export interface AimSignal extends RoomAim {
  readonly from: string;
}

const LANDING_ID = /^[a-z0-9][a-z0-9/_-]{0,79}$/;

export function encodeAim({ from, landing, hold }: AimSignal): Record<string, unknown> {
  return { k: 'l', u: from, i: landing, h: hold };
}

/** A way in heard from another browser, or null if it is anything else. */
export function readAim(payload: unknown): AimSignal | null {
  if (typeof payload !== 'object' || payload === null) {
    return null;
  }
  const { k, u, i, h } = payload as Record<string, unknown>;
  return k === 'l' && isPlayerId(u) && typeof i === 'string' && LANDING_ID.test(i) && HOLDS.includes(h as AimHold)
    ? { from: u, landing: i, hold: h as AimHold }
    : null;
}

/**
 * The way in a player opens on because a friend does: that of whoever cannot
 * change theirs, and otherwise the host's - or null for somebody who is sent
 * somewhere of their own, or whom the others come to.
 */
export function aimToFollow(mine: AimHold, friends: readonly RoomAim[]): string | null {
  if (mine === 'sent') {
    return null;
  }
  const kept = friends.find(({ hold }) => hold === 'sent') ?? (mine === 'host' ? undefined : friends.find(({ hold }) => hold === 'host'));
  return kept?.landing ?? null;
}
