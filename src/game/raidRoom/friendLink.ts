import { checkPlayerName } from '../console/playerName';
import { isRoomCode } from './roomCode';

/**
 * A link one player sends a friend, and what the two games say down it while the
 * friend is still on their way: how far they have got, and which room to walk into.
 *
 * Two friends on their first night, 23 Dec 2026: SAM was in the room, JO had two
 * missions to play before the board opened to them, and for minutes SAM was told
 * "Nobody else is in yet." The missions stay strict (Olly: "it should be quite
 * strict until you're at the free roam stage"), so what is shown is JO coming.
 *
 * A link is a secret nobody could guess and the sender's name, both after the `#`,
 * which a browser keeps to itself and never sends to the site. Down the wire go two
 * things and nothing else: the number of the mission the friend is on, and the four
 * letters of the room. No name, no place, nothing about anybody.
 *
 * SWITCHED OFF. There is no live wire, on purpose: only a test page that asks for
 * the stand-in by name (`?testmode=...&harbour=local&link=on`) has links at all.
 */

/** 22 letters off sixteen random bytes. */
const SECRET = /^[A-Za-z0-9_-]{22}$/;

const HASH = /^#friend=([A-Za-z0-9_-]{22})\.([^&]{1,60})$/;

/** The most missions a word can be about: past any the game has, and short of nonsense. */
const MOST_MISSIONS = 99;

/** How long a link is kept: an evening, and the morning after. */
export const LINK_KEPT_MS = 24 * 60 * 60 * 1_000;

/** How often each side looks at what it has to say. */
export const LINK_BEAT_MS = 1_000;

export const FRIEND_LINK_KEY = 'escape-from-pallet-town.friend-link';

/** What the friend says: the mission they are on. */
export interface FriendsWord {
  readonly mission: number;
}

/** What whoever sent the link says: the room to walk into, if they are standing in one. */
export interface SendersWord {
  readonly room: string | null;
}

export type LinkWord = FriendsWord | SendersWord;

/** A word off the wire, or null for anything that is not one, whole. */
export function readLinkWord(data: unknown): LinkWord | null {
  if (typeof data !== 'object' || data === null) {
    return null;
  }
  const { mission, room } = data as { mission?: unknown; room?: unknown };
  if (typeof mission === 'number') {
    return Number.isInteger(mission) && mission >= 1 && mission <= MOST_MISSIONS ? { mission } : null;
  }
  return room === null || isRoomCode(room) ? { room } : null;
}

export function linkHash(secret: string, from: string): string {
  return `#friend=${secret}.${encodeURIComponent(from)}`;
}

/**
 * The link in an address, or null. The name in it is only ever what somebody typed
 * into an address bar, so it is held to the rule every name in the game is.
 */
export function readLinkHash(hash: string): { readonly secret: string; readonly from: string } | null {
  const found = HASH.exec(hash);
  if (!found) {
    return null;
  }
  try {
    const from = checkPlayerName(decodeURIComponent(found[2]));
    return from.ok ? { secret: found[1], from: from.name } : null;
  } catch {
    return null;
  }
}

/** One link's line between two games. It goes on saying this side's word until it is told another, or left. */
export interface LinkWire {
  /** `heard` with null once the other side has gone. */
  join(heard: (word: unknown) => void): void;
  say(word: LinkWord): void;
  leave(): void;
}

/** What a device keeps of a link: which end of it this is, so it is still held after a reload. */
interface HeldLink {
  readonly side: 'sent' | 'opened';
  readonly secret: string;
  readonly from: string;
  readonly at: number;
}

export interface LinkHost {
  readonly store: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
  readonly wireFor: (secret: string) => LinkWire;
  /** The mission this player is on, or null with none left. */
  readonly mission: () => number | null;
  /** The room this player is standing in. */
  readonly room: () => string | null;
  readonly now: () => number;
  readonly secret: () => string;
}

export class FriendLink {
  private held: HeldLink | null;
  private wire: LinkWire | null = null;
  private heard: LinkWord | null = null;
  private said = '';
  private readonly host: LinkHost;

  public constructor(host: LinkHost) {
    this.host = host;
    this.held = this.kept();
    this.join();
  }

  /** Whether a link has been sent from this game, and is still good. */
  public get sent(): boolean {
    return this.held?.side === 'sent';
  }

  /** The mission the friend is on, as they last said, or null while they have not opened the link. */
  public get friendsMission(): number | null {
    return this.sent && this.heard && 'mission' in this.heard ? this.heard.mission : null;
  }

  /** Who sent the link this game was opened from, whether or not they are still there. */
  public get from(): string | null {
    return this.held?.side === 'opened' ? this.held.from : null;
  }

  /** Whoever is waiting for this player in a room this moment, and its four letters. */
  public get waiting(): { readonly name: string; readonly room: string } | null {
    const room = this.heard && 'room' in this.heard ? this.heard.room : null;
    return this.from !== null && room !== null ? { name: this.from, room } : null;
  }

  /** Sends one: what goes after the address. Pressed again it is the same link, for whoever lost it. */
  public send(name: string): string {
    if (this.held?.side !== 'sent' || this.held.from !== name) {
      this.hold({ side: 'sent', secret: this.host.secret(), from: name, at: this.host.now() });
    }
    return linkHash(this.held!.secret, name);
  }

  /** The game was opened from one. */
  public open(hash: string): boolean {
    const link = readLinkHash(hash);
    // Whoever tries their own link is not their own friend.
    if (!link || (this.sent && this.held?.secret === link.secret)) {
      return false;
    }
    this.hold({ side: 'opened', ...link, at: this.host.now() });
    return true;
  }

  /** The two are in one room, or this player has left it: there is nobody on their way any more. */
  public done(): void {
    this.wire?.leave();
    this.wire = null;
    this.heard = null;
    this.held = null;
    this.host.store?.removeItem(FRIEND_LINK_KEY);
  }

  /** Once a second, whatever is on screen: this side's word, when it has changed. */
  public beat(): void {
    if (!this.held || !this.wire) {
      return;
    }
    if (this.host.now() - this.held.at > LINK_KEPT_MS) {
      this.done();
      return;
    }
    const mission = this.sent ? null : this.host.mission();
    const word: LinkWord | null = this.sent ? { room: this.host.room() } : mission === null ? null : { mission };
    const said = JSON.stringify(word);
    if (word && said !== this.said) {
      this.said = said;
      this.wire.say(word);
    }
  }

  private hold(link: HeldLink): void {
    this.done();
    this.held = link;
    this.host.store?.setItem(FRIEND_LINK_KEY, JSON.stringify(link));
    this.join();
  }

  private join(): void {
    if (!this.held) {
      return;
    }
    this.said = '';
    this.wire = this.host.wireFor(this.held.secret);
    const listens = this.held.side === 'sent' ? 'mission' : 'room';
    this.wire.join((data) => {
      const word = readLinkWord(data);
      // A word this side would say itself is somebody else with the same link: two
      // friends sent the one link are two who are coming, and neither is the sender.
      if (data === null || (word && listens in word)) {
        this.heard = word;
      }
    });
    this.beat();
  }

  private kept(): HeldLink | null {
    try {
      const link = JSON.parse(this.host.store?.getItem(FRIEND_LINK_KEY) ?? 'null') as Partial<HeldLink> | null;
      if (
        link === null ||
        (link.side !== 'sent' && link.side !== 'opened') ||
        typeof link.secret !== 'string' ||
        !SECRET.test(link.secret) ||
        typeof link.from !== 'string' ||
        typeof link.at !== 'number' ||
        !(this.host.now() - link.at <= LINK_KEPT_MS)
      ) {
        return null;
      }
      // Storage is shared with every other page on the site, so the name is held to the rule a typed one is.
      const from = checkPlayerName(link.from);
      return from.ok ? { side: link.side, secret: link.secret, from: from.name, at: link.at } : null;
    } catch {
      return null;
    }
  }
}

/** Sixteen bytes nobody can guess, in letters an address can carry. */
export function linkSecret(): string {
  return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}
