import type { HonourId } from '../look/gymHonours';
import type { DojoClassId } from '../arena/dojoRecord';
import type { Direction, GridPosition } from '../movement/gridMovement';
import type { PartnerSpeciesId } from '../base/partner';
import type { PackItemId } from '../items/items';
import type { DressedLook } from '../look/look';
import { AWAY_GRACE_MS, HarbourLink, LEAVE_AFTER_MS, type HarbourWire, type NamedFigure } from './harbourLink';
import { housePlace, type HarbourPlace, type SHARED_HARBOUR_ROOMS } from './harbourProtocol';
import { giveUpPlayerName, loadPlayerName } from '../console/playerName';
import type { PlayerSignIn } from '../maker/playerSignIn';
import { requestedTestMode } from '../dev/testMode';
import { HouseDoor } from './houseDoor';
import type { HouseVisitWatch } from './houseVisit';
import type { HarbourPhraseId } from './harbourPhrases';
import { liveHouseService, localHouseService, type HouseService } from './houseService';
import { harbourMode, liveHarbourWire, localHarbourWire, type HarbourMode } from './harbourWire';

/**
 * THE HARBOUR shared: the one object a scene asks about everybody else, kept
 * for the page's life because the base scene is started again for every door
 * walked through.
 *
 * Who this browser is seen as is decided here. A player is seen once they have
 * a named house - the player's name, put up on the plate over THE BOLTHOLE's
 * door (`base/namePlate.ts`, `home/houseName.ts`),
 * written to the database by `name_my_house` as the signed-in player - and
 * until then only watches. The name is written once per name and per player,
 * and remembered on the device, so walking about never costs a call; a name
 * changed at the console is written the next time the harbour is walked into.
 */

/**
 * Where in the harbour a scene has the player: the yard, a keeper's room, their
 * own house, or somebody else's house they were let into (`home/knocking.ts`).
 */
export type HarbourWhere =
  | 'yard'
  | (typeof SHARED_HARBOUR_ROOMS)[number]
  | 'home'
  | 'home-upstairs'
  | { readonly visiting: string; readonly upstairs: boolean };

/** The place a scene's room is, for this player. */
export function placeFor(where: HarbourWhere, me: string | null): HarbourPlace | null {
  if (typeof where === 'object') {
    return housePlace(where.visiting, where.upstairs);
  }
  if (where === 'home' || where === 'home-upstairs') {
    return me ? housePlace(me, where === 'home-upstairs') : null;
  }
  return where;
}

/** What the session needs to know who this browser is, so it is tested without a network. */
export interface HarbourIdentity {
  /**
   * Makes sure this browser has a house under `name` and says who it is seen
   * as: a player id, or null to only watch (not signed in, or the database
   * would not take the name).
   */
  seenAs(name: string): Promise<string | null>;
}

/** How often the link is ticked while no scene ticks it (`HarbourSession.away`). */
export const AWAY_TICK_MS = 500;

export class HarbourSession {
  public readonly link: HarbourLink;
  private readonly identity: HarbourIdentity;
  private me: string | null = null;
  private named: string | null = null;
  /** The link's clock at the last frame a scene gave it, and the wall clock then. */
  private clock = { link: 0, wall: 0 };
  /** Keeps the link's clock going while no scene is (`away`). */
  private awayTimer: ReturnType<typeof setInterval> | null = null;
  private where: HarbourWhere = 'yard';
  private tile: GridPosition = { x: 0, y: 0 };
  private facing: Direction = 'down';

  public constructor(wire: HarbourWire, identity: HarbourIdentity) {
    this.link = new HarbourLink(wire);
    this.identity = identity;
  }

  /**
   * The player is standing here, under this name (or none yet), with this
   * kind of Pokemon at their heel (or none), in what they wear and the gym
   * honours they have on (`../look/gymHonours`), for everybody else to see.
   */
  public stand(
    where: HarbourWhere,
    tile: GridPosition,
    facing: Direction,
    name: string | null,
    partner: PartnerSpeciesId | null = null,
    look: DressedLook | null = null,
    pack: PackItemId | null = null,
    dojoClass: DojoClassId | null = null,
    honours: readonly HonourId[] = [],
  ): void {
    this.stopAwayClock();
    this.where = where;
    this.tile = { ...tile };
    this.facing = facing;
    this.link.enter(this.me, placeFor(where, this.me), tile, facing);
    this.link.carry(partner);
    this.link.wear(look, pack, honours);
    this.link.rank(dojoClass);
    if (name && name !== this.named) {
      const renamed = this.named !== null;
      this.named = name;
      void this.identity.seenAs(name).then((me) => {
        if (this.named !== name) {
          return;
        }
        if (me === null) {
          // Nobody answered, or they are not signed in yet: asked again at the
          // next door. Kept as asked, one dropped answer left them watching a
          // harbour nobody saw them in until the page was loaded again.
          this.named = null;
        }
        if (me !== this.me) {
          this.me = me;
          this.link.enter(me, placeFor(this.where, me), this.tile, this.facing);
        } else if (renamed && me) {
          // The same player under a new name (the console's "Change name"):
          // everybody else learns names by asking once per player, so the
          // channel is joined again, and they ask again as it comes back.
          this.link.renamed();
        }
      });
    }
  }

  public stepped(tile: GridPosition, facing: Direction): void {
    this.tile = { ...tile };
    this.facing = facing;
    this.link.stepped(tile, facing);
  }

  /**
   * The player's scene has gone: a menu, a raid. The link takes them off
   * everybody else's screens after a grace, and leaves the channel a minute
   * after that - but only on a tick, and the scene that ticked it is the one
   * that has gone. So the session keeps the link's clock going itself until a
   * scene stands the player somewhere again: without it a player choosing a
   * loadout, or out on a raid, stood on the Raid Arena's doorstep for
   * everybody else until they came back (playtest 49).
   */
  public away(): void {
    this.link.away();
    this.stopAwayClock();
    const from = this.clock;
    const until = from.link + AWAY_GRACE_MS + LEAVE_AFTER_MS;
    this.awayTimer = setInterval(() => {
      const now = from.link + (Date.now() - from.wall);
      this.link.tick(now, AWAY_TICK_MS);
      if (now >= until) {
        this.stopAwayClock();
      }
    }, AWAY_TICK_MS);
  }

  public tick(nowMs: number, deltaMs: number): void {
    this.clock = { link: nowMs, wall: Date.now() };
    this.link.tick(nowMs, deltaMs);
  }

  private stopAwayClock(): void {
    if (this.awayTimer !== null) {
      clearInterval(this.awayTimer);
      this.awayTimer = null;
    }
  }

  /** Puts the player's hand up, at the player they are facing if any; whether it went. */
  public wave(to?: string): boolean {
    return this.link.wave(to);
  }

  /** Says a quick phrase to everybody where the player stands; whether it went. */
  public say(phrase: HarbourPhraseId): boolean {
    return this.link.say(phrase);
  }

  /** Everybody else where the player is standing. */
  public figuresHere(): readonly NamedFigure[] {
    return this.link.figuresIn(placeFor(this.where, this.me));
  }

  /** Whether another player is standing anywhere in the harbour, or null if this page cannot tell (`HarbourLink.standing`). */
  public standing(id: string): boolean | null {
    return this.link.standing(id);
  }

  /** Who this browser is seen as, once it is. */
  public get seenAs(): string | null {
    return this.me;
  }
}

/**
 * Where the device remembers which name it last wrote, for which player. A new
 * key whenever what was kept under the old one cannot be believed: v2 when
 * names started again (`names/`), and v3 because v2 was also kept when the
 * database answered 'taken' - somebody else has that name - so a player whose
 * name was taken believed they had a house, walked about as seen in their own
 * game, and were on nobody's knock list (28 Nov 2026).
 */
export const HOUSE_WRITTEN_KEY = 'escape-from-pallet-town.harbour.house.v3';

/** Remembers that this player's house is written under this name, so walking about never writes it again. */
export function rememberHouseWritten(playerId: string, name: string): void {
  keepWritten(`${playerId}:${name}`);
}

/** Whether this device has written this player's house under this name. */
export function houseWritten(playerId: string, name: string): boolean {
  return readWritten() === `${playerId}:${name}`;
}

/**
 * How a live identity gets a player id: `watch` uses only a session the
 * browser already has, so walking about never signs anybody in or draws the
 * bot check; `sign-in` is for the player sending something - a raid room
 * opened or joined - and signs in, bot check and all, if it has to.
 */
export type LiveSignIn = 'watch' | 'sign-in';

/**
 * The live identity: a player id (see `LiveSignIn`) from the game's one
 * anonymous sign-in (`maker/playerSignIn.ts`), and `name_my_house` written only
 * when the name or the player is new to this device.
 *
 * The harbour only ever watches until the browser is signed in: "signing in is
 * done only to *send*, never to look". It did sign in once, the first time a
 * named player stood anywhere, and a named player with no session - their site
 * data cleared but the name kept - was stopped mid-walk by a check that held
 * every key for up to two minutes (the harbour bug hunt of 10 Nov 2026). A new
 * player signs in when their name is claimed (`names/nameService.ts`), which is
 * a send, so they are seen from the next time they stand anywhere.
 */
export function liveIdentity(how: LiveSignIn): HarbourIdentity {
  return {
    async seenAs(name) {
      try {
        const [{ currentPlayer, signInAsPlayer }, { supabase }] = await Promise.all([
          import('../maker/playerSignIn'),
          import('../maker/supabaseClient'),
        ]);
        const me = how === 'watch' ? await currentPlayer() : await signedInPlayer(signInAsPlayer);
        if (!me) {
          return null;
        }
        if (houseWritten(me, name)) {
          return me;
        }
        const { data, error } = await (
          await supabase()
        ).rpc('name_my_house', { player_name: name });
        if (error?.code === '22023' || (!error && data === 'taken')) {
          // Not this player's name: somebody else's house has it, or the rules
          // no longer allow it. Seen under it, they would stand in their own
          // game with no house on anybody's knock list, so they only watch,
          // and the name is given up to be asked again at a calm moment -
          // never here, mid-walk (`giveUpPlayerName`).
          giveUpPlayerName(name);
          return null;
        }
        if (error) {
          return null;
        }
        rememberHouseWritten(me, name);
        return me;
      } catch {
        // No answer: the harbour watches, as it does for anybody not signed in.
        return null;
      }
    },
  };
}

async function signedInPlayer(signIn: () => Promise<PlayerSignIn>): Promise<string | null> {
  const signedIn = await signIn();
  return signedIn.ok ? signedIn.uid : null;
}

function readWritten(): string | null {
  try {
    return window.localStorage.getItem(HOUSE_WRITTEN_KEY);
  } catch {
    return null;
  }
}

function keepWritten(value: string): void {
  try {
    window.localStorage.setItem(HOUSE_WRITTEN_KEY, value);
  } catch {
    // Written again next time: the database answers 'unchanged'.
  }
}

/** The name a tab of the local stand-in plays under: the test's, else this device's. */
export const LOCAL_NAME_KEY = 'eptw-harbour-local-name';

/**
 * The names a test lists as somebody else's, comma-separated, for the local
 * stand-in (`names/nameService.ts` reads it too).
 */
export const LOCAL_TAKEN_KEY = 'eptw-names-local-taken';

/**
 * Whether the local stand-in's test says somebody else has this name. No name
 * is nobody's: a raid room asks for the tab's id under none (`friendRoom.ts`),
 * and an empty list split on its commas is one empty name, which once answered
 * that every tab was nobody - one player, id and all, in every tab.
 */
export function locallyTaken(name: string): boolean {
  const wanted = name.trim().toUpperCase();
  if (!wanted) {
    return false;
  }
  try {
    return (window.sessionStorage.getItem(LOCAL_TAKEN_KEY) ?? '')
      .split(',')
      .some((each) => each.trim().toUpperCase() === wanted);
  } catch {
    return false;
  }
}

/**
 * The local stand-in's identity: one id per tab, never a sign-in - and, as the
 * database does, nobody under a name the test says is somebody else's.
 */
export function localIdentity(): HarbourIdentity {
  return {
    seenAs(name) {
      if (locallyTaken(name)) {
        giveUpPlayerName(name);
        return Promise.resolve(null);
      }
      const key = 'eptw-harbour-local-id';
      let id = window.sessionStorage.getItem(key);
      if (!id) {
        id = crypto.randomUUID();
        window.sessionStorage.setItem(key, id);
      }
      return Promise.resolve(id);
    },
  };
}

let session: HarbourSession | null | undefined;

/**
 * This page's harbour, or null when there is none to join: an automated check
 * that did not ask for the local stand-in, or a page with no window.
 */
export function harbour(): HarbourSession | null {
  if (session !== undefined) {
    return session;
  }
  const mode = pageHarbourMode();
  session =
    mode === 'live'
      ? new HarbourSession(liveHarbourWire(), liveIdentity('watch'))
      : mode === 'local'
        ? new HarbourSession(localHarbourWire(localName), localIdentity())
        : null;
  return session;
}

/** Which service this page talks to: the live project, the tab-to-tab stand-in of a test, or none. */
export function pageHarbourMode(): HarbourMode {
  // A page with no address - a scene test's stand-in window - has no harbour either.
  return typeof window === 'undefined' || !window.location
    ? 'off'
    : harbourMode(requestedTestMode(), window.location.search);
}

/** Knocking: the service that asks the database, and the player's own front door. */
export interface HarbourHouses {
  readonly service: HouseService;
  readonly door: HouseDoor;
  /**
   * The visit to somebody else's house this player is on, if any
   * (`houseVisit.ts`): it outlives the scene, which starts again up and down
   * the stairs, and is kept in step by `BaseScene`.
   */
  visit: HouseVisitWatch | null;
}

let houses: HarbourHouses | null | undefined;

/**
 * This page's knocking (`harbour/houseService.ts`, `harbour/houseDoor.ts`), or
 * null wherever there is no harbour to knock in. The local stand-in knows who
 * this tab is from the harbour's own session.
 */
export function harbourHouses(): HarbourHouses | null {
  if (houses !== undefined) {
    return houses;
  }
  const mode = pageHarbourMode();
  const service =
    mode === 'live'
      ? liveHouseService()
      : mode === 'local'
        ? localHouseService(() => harbour()?.seenAs ?? null, localName)
        : null;
  houses = service ? { service, door: new HouseDoor(service), visit: null } : null;
  return houses;
}

function localName(): string | null {
  try {
    return window.sessionStorage.getItem(LOCAL_NAME_KEY) ?? loadPlayerName();
  } catch {
    return loadPlayerName();
  }
}
