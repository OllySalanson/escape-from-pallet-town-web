import { isPlayerId } from '../harbour/harbourProtocol';
import { ROOM_SIZE } from './roomCode';

/**
 * Who is on which of the four starting blocks while a room gets ready
 * (`ui/FriendRoomPage.ts`), and everybody hearing everybody else hop. A block
 * is a number and nothing more, so a message that is not one of the four is
 * not a message, and what is heard only moves a figure.
 *
 * A browser that says nothing of blocks - an older one, or one whose player has
 * shut the room and is walking about the hall - is stood on the first one free.
 * Phaser-free.
 */

export interface BlockHop {
  readonly from: string;
  readonly block: number;
  /** They are only saying where they are to somebody new, and have not hopped. */
  readonly still: boolean;
}

/** The least time between two hops heard from one player: quicker than a hand, slower than a flood. */
export const HOP_EVERY_MS = 90;

export const encodeHop = ({ from, block, still }: BlockHop): Record<string, unknown> => ({ k: 'h', u: from, b: block, ...(still ? { q: 1 } : {}) });

/** A hop heard from another browser, or null if it is anything else. */
export function readHop(payload: unknown): BlockHop | null {
  if (typeof payload !== 'object' || payload === null) {
    return null;
  }
  const { k, u, b, q } = payload as Record<string, unknown>;
  return k === 'h' && isPlayerId(u) && typeof b === 'number' && Number.isInteger(b) && b >= 0 && b < ROOM_SIZE ? { from: u, block: b, still: q === 1 } : null;
}

/** Everybody's block, this player's included. */
export class BlockBoard {
  private readonly on = new Map<string, number>();
  private readonly at = new Map<string, number>();
  private readonly hopped = new Map<string, number>();

  /** Takes a hop heard from somebody else, unless it comes faster than anybody hops. Returns whether it was taken. */
  public hear(hop: BlockHop, nowMs: number): boolean {
    const last = this.at.get(hop.from);
    if (!hop.still) {
      if (last !== undefined && nowMs - last < HOP_EVERY_MS) {
        return false;
      }
      this.at.set(hop.from, nowMs);
    }
    this.put(hop);
    return true;
  }

  /** This player's own, or one that has been taken. */
  public put({ from, block, still }: BlockHop): void {
    this.on.set(from, block);
    if (!still) {
      this.hopped.set(from, (this.hopped.get(from) ?? 0) + 1);
    }
  }

  /** The block they said they are on, if they have said. */
  public of(id: string): number | undefined {
    return this.on.get(id);
  }

  /** How many times they have been heard to hop: another is a hop to be drawn. */
  public hops(id: string): number {
    return this.hopped.get(id) ?? 0;
  }

  /**
   * Which block each of these is on, no two on one: whoever is named first has
   * the block they say, and anybody who has not said, or says one that is
   * taken, has the first that is free. There are as many as a room holds.
   */
  public seated(ids: readonly string[]): ReadonlyMap<string, number> {
    const seats = new Map<string, number>();
    const taken = (block: number): boolean => [...seats.values()].includes(block);
    for (const id of ids) {
      const said = this.on.get(id);
      if (said !== undefined && !taken(said)) {
        seats.set(id, said);
      }
    }
    for (const id of ids) {
      const free = Array.from({ length: ROOM_SIZE }, (_, block) => block).find((block) => !taken(block));
      if (!seats.has(id) && free !== undefined) {
        seats.set(id, free);
      }
    }
    return seats;
  }

  public forget(id: string): void {
    this.on.delete(id);
    this.at.delete(id);
    this.hopped.delete(id);
  }

  public clear(): void {
    this.on.clear();
    this.at.clear();
    this.hopped.clear();
  }
}
