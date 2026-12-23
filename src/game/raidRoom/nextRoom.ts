import { isPlayerId } from '../harbour/harbourProtocol';
import { isRoomCode } from './roomCode';

/**
 * Going again together.
 *
 * A room ended with every raid, for each of them the moment they got home or
 * lost: "Again?" "What's the code?" "It's a new one." It was a small stop, at
 * the very moment they said one more go (two friends on their first night, 23
 * Dec 2026). So friends who raided together stay together. Whoever is home
 * keeps their place in the room, and can jump back in to a friend still down
 * there; and once the last of them is home the room is a new one, with ground
 * nobody has picked over and its own hour, made by one of them and walked into
 * by the rest without a code being read out or typed. LEAVE THE ROOM is still
 * how it ends, and so is everybody else going away.
 *
 * It asks the room service for nothing it was not asked before: a room is
 * opened and joined, by the same two calls the friend board makes. The code of
 * the new one is said on the old one's channel, which only the people in it can
 * hear.
 *
 * Phaser-free; `FriendRoom` plays it.
 */
export interface NextRoomSignal {
  readonly from: string;
  readonly code: string;
}

export function encodeNextRoom({ from, code }: NextRoomSignal): Record<string, unknown> {
  return { k: 'n', u: from, c: code };
}

/** A new room's code heard from another browser, or null if it is anything else. */
export function readNextRoom(payload: unknown): NextRoomSignal | null {
  if (typeof payload !== 'object' || payload === null) {
    return null;
  }
  const { k, u, c } = payload as Record<string, unknown>;
  return k === 'n' && isPlayerId(u) && isRoomCode(c) ? { from: u, code: c } : null;
}

/**
 * Whose new room it is when two of them, home in the same breath, each made
 * one: everybody goes to the one made by the lower id, so they all choose alike
 * with nothing more said.
 */
export const goesWithTheirs = (me: string, them: string): boolean => them < me;

/** How long the old channel is kept after the new code was said on it, for a slow line to carry it. */
export const SAID_FOR_MS = 1_500;

/** How often a room that would not open, or be walked into, is asked for again, and how many times in all. */
export const GO_AGAIN_EVERY_MS = 5_000;
export const GO_AGAIN_TRIES = 3;

/**
 * How long a room kept for friends is kept with nobody else in it: long enough
 * for one still on the ride home to walk in, and for a phone to be looked at
 * again. After it the pit is this player's own.
 */
export const ALONE_FOR_MS = 30_000;
