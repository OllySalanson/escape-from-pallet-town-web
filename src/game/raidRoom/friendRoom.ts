import type { HonourId } from '../look/gymHonours';
import { activeSaveSlot, isPlaytestRun } from '../dev/playtestMode';
import type { PackItemId } from '../items/items';
import type { FollowerSpeciesId } from '../base/partner';
import type { DressedLook } from '../look/look';
import type { Direction, GridPosition } from '../movement/gridMovement';
import { HarbourLink, type HarbourWire, type NamedFigure } from '../harbour/harbourLink';
import { LOCAL_NAME_KEY, localIdentity, pageHarbourMode } from '../harbour/harbour';
import { loadPlayerName } from '../console/playerName';
import { aimToFollow, encodeAim, readAim, type RoomAim } from './friendAims';
import { FriendGoings, encodeOver, encodeWhere, goneLine, readOver, readWhere, type GoingFigure, type GoneHow, type OverSignal } from './friendGoing';
import { FriendLandings } from './friendLanding';
import { HunterBoard, encodeHunterSignal, readHunterSignal, type HunterSignal } from './groupHunter';
import { mapPlace, type RaidPlace } from './raidProtocol';
import { LootLedger, encodeTook, gameLootId, readTook, roomLootKey } from './roomLoot';
import { ROOM_PHRASES, TalkBoard, encodeTalk, readTalk } from './roomTalk';
import { encodeWon, readWon } from './roomBosses';
import { BlockBoard, encodeHop, readHop } from './blockHops';
import { ALONE_FOR_MS, GO_AGAIN_EVERY_MS, GO_AGAIN_TRIES, SAID_FOR_MS, encodeNextRoom, goesWithTheirs, readNextRoom, type NextRoomSignal } from './nextRoom';
import { liveRaidWire, localRaidWire } from './raidWire';
import { KEPT_NOWHERE, keptByTheTab, type RoomKept } from './roomKept';
import {
  liveRoomService,
  localRoomService,
  type HeldRoom,
  type LootClaim,
  type RaidRoomService,
  type RoomAnswer,
} from './roomService';

/**
 * Raiding with a friend: the one object the game asks about the room this
 * browser is in, kept for the page's life because every scene a raid passes
 * through - the lab, the world, every fight, the result - is started afresh.
 *
 * A room holds up to four players (`ROOM_SIZE`). It is held from the moment it is made or joined until the raid it was
 * for ends (the result screen leaves it, `ExtractionScene`) or the player leaves it at the lab. While it is
 * held the browser is on the room's channel - the harbour's own link over the
 * room's own wire (`raidWire.ts`) - saying where it is: `lab` while getting
 * ready, the map while raiding it. That is all that is shared. Each player
 * keeps their own team, fights, clock and loot, exactly as a raid alone does,
 * and the other player is only ever drawn.
 *
 * Who came and went is noticed here too (`news`), and how: a friend whose raid
 * ends says whether they got home (`over`), and one whose page only goes quiet
 * has fallen asleep where they stand (`friendGoing.ts`). Either way the raid
 * carries on.
 */

/** How long a "came" or "went" line is news. */
export const FRIEND_NEWS_MS = 4_000;

/** Said on the friend chip once the room has closed under this raid (`FriendRoom.claimLoot`). */
export const ROOM_CLOSED_LINE = 'ROOM CLOSED: WHAT YOU FIND IS YOURS';

/** Said on the friend chip once the room has not answered for `ROOM_GIVE_UP_MS`: it is given up on for this raid. */
export const ROOM_OFFLINE_LINE = 'NO CONNECTION: WHAT YOU FIND IS YOURS';

/** How long a claim waits for the room before it counts as not answered: a request that hangs is no answer. */
export const ROOM_ANSWER_MS = 8_000;

/** How often a piece the room did not answer for is asked about again. */
export const ROOM_RETRY_MS = 3_000;

/** How long a player whose page went looks for whoever they were raiding with before they are told nobody is there. */
export const LOOK_FOR_MS = 10_000;

/** How long somebody is off the channel before they have fallen asleep: a line that drops for a moment is nobody's news. */
export const QUIET_FOR_MS = 2_500;

/** How long somebody on this map goes without saying where before they are asked, and how often. */
export const ASK_WHERE_MS = 1_500;

/** How long the room may go without answering before what this player finds is their own. */
export const ROOM_GIVE_UP_MS = 15_000;

/**
 * How the room is answering this raid's claims on its ground:
 * `answering` as it should; `not-answering`, a piece stepped on is waiting and
 * asked about again; `closed`, the database said this player is out of the room;
 * `offline`, it did not answer for `ROOM_GIVE_UP_MS`. In the last two what this
 * player steps on is theirs.
 */
export type RoomStanding = 'answering' | 'not-answering' | 'closed' | 'offline';

export interface FriendNews {
  readonly name: string;
  readonly came: boolean;
  /** Said instead of came-or-went: news about something the friend did (`GOT THERE FIRST`). */
  readonly line?: string;
  /** The page time it happened at. */
  readonly at: number;
}

/** The Pokemon walking at a player's heel on a raid: its kind, and whether it is shiny. */
export interface RoomPartner {
  readonly species: FollowerSpeciesId;
  readonly shiny: boolean;
}

/** What a player has on and who is with them while they get ready, for the room to see them in. */
export interface ReadyLook {
  readonly look: DressedLook | null;
  readonly pack: PackItemId | null;
  readonly honours: readonly HonourId[];
  readonly partner: RoomPartner | null;
}

/** Another player in the room as the raid sees them: their name and where they are. */
export interface FriendHere {
  readonly id: string;
  readonly name: string;
  readonly place: RaidPlace;
}

export class FriendRoom {
  private held: HeldRoom | null = null;
  private link: HarbourLink<RaidPlace> | null = null;
  private tile: GridPosition = { x: 0, y: 0 };
  private place: RaidPlace | null = null;
  /** What this player wears into the raid, for the room to see them in. */
  private look: DressedLook | null = null;
  private pack: PackItemId | null = null;
  private honours: readonly HonourId[] = [];
  /** Who walks at this player's heel on the raid (`world/raidFollower.ts`), for the room to see it follow them. */
  private partner: RoomPartner | null = null;
  private known = new Map<string, string>();
  /** Who has gone from this room since this player came into it: seen again, they are back. */
  private readonly gone = new Set<string>();
  /** Back in the room after their page went, and nobody seen there yet: the page time they began to look. */
  private lookingSince: number | null = null;
  private looking = false;
  /** Who has been seen on the map: only a raid can be slept through. */
  private readonly raiding = new Set<string>();
  /** Who has gone quiet, and since when, by page time: asleep once it has been `QUIET_FOR_MS`. */
  private readonly quiet = new Map<string, number>();
  /** Whose raid is over, by their own word, until they are off the channel or back at the lab. */
  private readonly ended = new Map<string, OverSignal['how']>();
  /** Everybody who has gone and is still to be seen (`friendGoing.ts`). */
  private readonly goings = new FriendGoings();
  /** How whoever has gone since the world last asked went (`takeWent`). */
  private wentLately: GoneHow[] = [];
  /** Who is asleep, by name, and since when, by page time. */
  private readonly asleep = new Map<string, { readonly name: string; readonly since: number }>();
  /** Who has been down and is home again. */
  private readonly home = new Set<string>();
  /** The name this player opened or joined the room under. */
  private name: string | null = null;
  /** Whether this room is held for whoever they raided with, rather than made or joined by hand (`nextRoom.ts`). */
  private together = false;
  /** Whether this player has raided in this room and is home from it: the next raid is in a new one. */
  private raided = false;
  /** A new room is being asked for, or walked into. */
  private renewing = false;
  /** Whose new room this player is going to, or has just gone to: their own, by their own id. */
  private goingWith: string | null = null;
  /** A friend's new room, heard while this player could not go to it: still down, or making their own. */
  private next: NextRoomSignal | null = null;
  /** The page time a new room is next asked for, how many times it has been, and since when nobody else is here. */
  private renewAt = 0;
  private renewTries = 0;
  private aloneSince: number | null = null;
  /** The page time somebody on this map who has not said where is next asked. */
  private askWhereAt: number | null = null;
  /** Which way in this player is going by, and everybody else in the room (`friendAims.ts`). */
  private myAim: RoomAim | null = null;
  private readonly aims = new Map<string, RoomAim>();
  /** Who in the room has been told of the fight this player is in (`tickInFight`). */
  private toldOfFight = new Set<string>();
  /** The page time the channel is next asked for, while it will not have this player. */
  private joinAgainAt = 0;
  private lastNews: FriendNews | null = null;
  private now = 0;
  /** What this browser has heard of the room's one hunter (`groupHunter.ts`). */
  public readonly hunters = new HunterBoard();
  /**
   * The fight this player is in, said to the room when it began, so the world
   * rebuilt after it knows to say it is over - and, after the hunter's own
   * fight, what it left of the hunter. Kept here because the world is not.
   */
  public fighting: 'wild' | 'hunter' | null = null;
  /** Who has come down into this raid, and when (`friendLanding.ts`). */
  public readonly landings = new FriendLandings();
  /** Who holds which piece of the room's loot (`roomLoot.ts`). */
  public readonly loot = new LootLedger();
  /**
   * Whether this raid has heard from the room what was taken before it dropped
   * in. Until it has, nothing is claimed (`claimLoot`): the database answers a
   * piece's taker `yours` for the room's whole hour, so a claim on a piece this
   * player took in an earlier raid would be won again.
   */
  private takenHeard = false;
  /** Whether the question of what was taken is on its way. */
  private askingTaken = false;
  /** How the room is answering claims on its loot (`RoomStanding`). */
  private standingNow: RoomStanding = 'answering';
  /** Pieces stepped on that the room did not answer for, asked about again every `ROOM_RETRY_MS`. */
  private readonly waiting = new Set<string>();
  /** The page time the room stopped answering, while it has not answered since. */
  private silentSince: number | null = null;
  /** The page time the waiting pieces are next asked about. */
  private retryAt = 0;
  /** What everybody in the room has said and pinged, this player included (`roomTalk.ts`). */
  public readonly talk = new TalkBoard();
  /** The bosses beaten in this room's raid, by whoever beat them (`roomBosses.ts`). */
  private readonly wins = new Map<string, string>();
  /** The bosses this player beat in this room's raid, said to everybody who arrives. */
  private readonly myWins = new Set<string>();

  /** Who is on which of the starting blocks while the room gets ready (`blockHops.ts`). */
  public readonly blocks = new BlockBoard();

  private readonly service: RaidRoomService;
  private readonly wireFor: (code: string) => HarbourWire<RaidPlace>;
  private readonly kept: RoomKept;

  public constructor(service: RaidRoomService, wireFor: (code: string) => HarbourWire<RaidPlace>, kept: RoomKept = KEPT_NOWHERE) {
    this.service = service;
    this.wireFor = wireFor;
    this.kept = kept;
  }

  /** The room held, if any. */
  public get room(): HeldRoom | null {
    return this.held;
  }

  /** Makes a room on this map, leaving any room held. */
  public async open(mapId: string, name: string): Promise<RoomAnswer> {
    const answer = await this.service.open(mapId, name);
    if (answer.ok) {
      this.hold(answer.room);
      this.name = name;
    }
    return answer;
  }

  /** Joins the room with this code, leaving any other room held. */
  public async join(code: string, name: string): Promise<RoomAnswer> {
    const answer = await this.service.join(code, name);
    if (answer.ok) {
      this.hold(answer.room);
      this.name = name;
    }
    return answer;
  }

  /**
   * Back in the room a raid was being played in when its page went: a phone
   * reloads a game it has had behind another one, and the player came back to
   * the very tile they left with nobody there, no way to say anything, and not
   * a word of it on either screen (two friends on their first night, 23 Dec
   * 2026). Nothing is asked of the service that it was not asked before: the
   * page going never left the room, so they are still in it, and the raid says
   * where they stand (`inRaid`).
   */
  public backIn(room: HeldRoom): void {
    if (this.held?.code === room.code) {
      return;
    }
    this.leave();
    this.held = room;
    this.name = raidName();
    this.looking = true;
    this.lookingSince = null;
  }

  /**
   * Back at the lab in the room this tab was holding when its page went
   * (`roomKept.ts`), said to whoever is in it as the room was made or joined.
   */
  public fromBefore(): void {
    const room = this.held ? null : this.kept.read();
    if (room) {
      this.hold(room);
      this.name = raidName();
    }
  }

  /** Who this player is looking for, back in the room with nobody seen there yet: a name, if they were let in by one. */
  public get lookingFor(): string | null {
    return this.looking ? (this.held?.hostName ?? 'YOUR FRIEND') : null;
  }

  /**
   * This player's raid is over and they are on their way home. Whoever raided
   * with them is still with them (`nextRoom.ts`); with nobody there the room
   * has done what it was for, and is left.
   */
  public raidDone(): void {
    if (!this.held || this.place === 'lab') {
      return;
    }
    if (!this.company && this.asleep.size === 0 && !this.next) {
      this.leave();
      return;
    }
    this.forgetTheRaid();
    // The same room held afresh: an answer still on its way was for the raid that is over.
    this.held = { ...this.held };
    this.raided = true;
    this.together = true;
    this.renewAt = 0;
    this.renewTries = 0;
    this.atLab();
    const { next } = this;
    this.next = null;
    if (next) {
      void this.goTo(next);
    } else if (this.everybodyHome) {
      void this.openTheNext();
    }
  }

  /** Whether anybody else is in this with them: on the channel, or off it for a moment. */
  private get company(): boolean {
    return (this.link?.othersPresent().size ?? 0) > 0 || this.quiet.size > 0;
  }

  /**
   * Whether everybody else is home too: nobody down there, and nobody asleep
   * there. Somebody asleep is waited for as long as a room is kept for them
   * (`ALONE_FOR_MS`) and no longer: with three in a room, one phone put away in
   * a pocket kept the other two from ever going again together.
   */
  private get everybodyHome(): boolean {
    const others = [...(this.link?.othersPresent() ?? [])];
    const waitingOnASleeper = [...this.asleep.values()].some(({ since }) => this.now - since < ALONE_FOR_MS);
    return (
      others.length > 0 && !waitingOnASleeper && this.quiet.size === 0 && others.every(([id, { place }]) => place === 'lab' || this.ended.has(id))
    );
  }

  /** Home from a shared raid and waiting: the next room is asked for as soon as the last of them is home, and this one let go if they all went. */
  private waitToGoAgain(nowMs: number): void {
    if (!this.together || this.renewing || this.place !== 'lab') {
      return;
    }
    if (!this.company) {
      this.aloneSince ??= nowMs;
      if (nowMs - this.aloneSince >= ALONE_FOR_MS) {
        this.leave();
      }
      return;
    }
    this.aloneSince = null;
    if (this.raided && this.everybodyHome && nowMs >= this.renewAt && this.renewTries < GO_AGAIN_TRIES) {
      this.renewAt = nowMs + GO_AGAIN_EVERY_MS;
      void this.openTheNext();
    }
  }

  /** Makes the room they all go again in, says its code to the others, and goes there. */
  private async openTheNext(): Promise<void> {
    const { held, name } = this;
    if (!held || name === null || this.renewing) {
      return;
    }
    this.renewing = true;
    this.goingWith = held.me;
    this.renewTries += 1;
    const answer = await answerWithin(this.service.open(held.mapId, name), ROOM_ANSWER_MS, null);
    if (this.held !== held) {
      // Left, or in another by hand: the one just made is nobody's.
      if (answer?.ok) {
        void this.service.leave(answer.room.code);
      }
      return;
    }
    this.renewing = false;
    const theirs = this.next;
    this.next = null;
    if (theirs) {
      await this.goTo(theirs);
      return;
    }
    if (!answer?.ok) {
      return;
    }
    const { code } = answer.room;
    if (this.place !== 'lab' || !this.everybodyHome || !this.link?.signal(encodeNextRoom({ from: held.me, code }))) {
      // Somebody jumped while it was being made, into the room they are all in, or nobody could be told of it: not yet.
      void this.service.leave(code);
      await this.service.join(held.code, name);
      return;
    }
    this.moveTo(answer.room);
  }

  /** Into the new room a friend made, by the code they would have read out. */
  private async goTo(next: NextRoomSignal): Promise<void> {
    const { held, name } = this;
    if (!held || name === null) {
      return;
    }
    this.renewing = true;
    this.goingWith = next.from;
    for (let tries = 0; tries < GO_AGAIN_TRIES; tries += 1) {
      const answer = await answerWithin(this.service.join(next.code, name), ROOM_ANSWER_MS, null);
      if (this.held !== held) {
        return;
      }
      if (answer?.ok && this.place === 'lab') {
        const better = this.next;
        this.next = null;
        if (better) {
          await this.goTo(better);
        } else {
          this.moveTo(answer.room);
        }
        return;
      }
      if (this.place !== 'lab') {
        // Jumped as the word came: they go to it once they are home.
        this.next = next;
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, SAID_FOR_MS));
      if (this.held !== held) {
        return;
      }
    }
    this.renewing = false;
  }

  /**
   * A friend has made the room they all go again in. `late`: heard on the
   * channel of the room this player has just gone from. With another already
   * chosen, only one made by a lower id is gone to instead.
   */
  private heardNextRoom(next: NextRoomSignal, late: boolean): void {
    if (!this.held || next.from === this.held.me) {
      return;
    }
    if ((this.renewing || late) && this.goingWith !== null && !goesWithTheirs(this.goingWith, next.from)) {
      return;
    }
    if (this.renewing || this.place !== 'lab') {
      this.next = next;
    } else {
      void this.goTo(next);
    }
  }

  /** From this room to the next, with the name kept and the old channel left once what was said on it is through. */
  private moveTo(room: HeldRoom): void {
    const { link, name, goingWith } = this;
    const block = this.held && this.blocks.of(this.held.me);
    this.link = null;
    setTimeout(() => link?.leave(), SAID_FOR_MS);
    this.leave(true);
    this.hold(room);
    this.name = name;
    this.together = true;
    this.goingWith = goingWith;
    if (typeof block === 'number') {
      // On the block they were on, and whoever comes after them is told so.
      this.blocks.put({ from: room.me, block, still: true });
    }
  }

  /**
   * Out of the room, at the lab or as a raid ends: the friend sees this player go.
   * `playedOn`: another window has taken this raid up and is in the room as
   * this same player, so only the channel is left.
   */
  public leave(playedOn = false): void {
    const held = this.held;
    if (!held) {
      return;
    }
    this.held = null;
    this.kept.keep(null);
    this.place = null;
    this.link?.leave();
    this.link = null;
    this.known.clear();
    this.gone.clear();
    this.home.clear();
    this.raiding.clear();
    this.quiet.clear();
    this.ended.clear();
    this.asleep.clear();
    this.aims.clear();
    this.wins.clear();
    this.myWins.clear();
    this.blocks.clear();
    this.name = null;
    this.together = false;
    this.raided = false;
    this.renewing = false;
    this.goingWith = null;
    this.next = null;
    this.renewAt = 0;
    this.renewTries = 0;
    this.aloneSince = null;
    this.forgetTheRaid();
    if (!playedOn) {
      void this.service.leave(held.code);
    }
  }

  /** Everything that was this raid's and not the room's: the next one begins with none of it. */
  private forgetTheRaid(): void {
    this.goings.clear();
    this.wentLately = [];
    this.askWhereAt = null;
    this.myAim = null;
    this.looking = false;
    this.toldOfFight.clear();
    this.lastNews = null;
    this.hunters.clear();
    this.fighting = null;
    this.landings.clear();
    this.loot.clear();
    this.takenHeard = false;
    this.askingTaken = false;
    this.standingNow = 'answering';
    this.waiting.clear();
    this.silentSince = null;
    this.retryAt = 0;
    this.talk.clear();
  }

  /**
   * This player's raid is over, and how, said as it happens: the friend is
   * waved to or seen lifted away there and then, and not once the ride home is
   * done and the result is up (`leave`).
   */
  public over(how: OverSignal['how']): void {
    if (this.held) {
      this.link?.signal(encodeOver({ from: this.held.me, how }));
    }
  }

  /**
   * Which way in this player is going by, and whether that is theirs to change:
   * said to the room whenever it is another, and to anybody who comes.
   */
  public aimFor(landing: string, sent: boolean): void {
    if (!this.held) {
      return;
    }
    const hold = sent ? 'sent' : this.held.role === 'host' ? 'host' : 'free';
    if (this.myAim?.landing !== landing || this.myAim.hold !== hold) {
      this.myAim = { landing, hold };
      this.tellAim();
    }
  }

  private tellAim(): void {
    if (this.held && this.myAim) {
      this.link?.signal(encodeAim({ from: this.held.me, ...this.myAim }));
    }
  }

  /** Everybody else still in this room's raid, and the way in each is going by, or went. */
  public friendAims(): readonly (RoomAim & { readonly name: string })[] {
    return [...this.aims].flatMap(([id, aim]) => {
      const name = this.ended.has(id) ? undefined : this.known.get(id);
      return name === undefined ? [] : [{ ...aim, name }];
    });
  }

  /** The way in this player opens on because a friend is going by it, if they are free to (`aimToFollow`). */
  public get landingToFollow(): string | null {
    return this.myAim && aimToFollow(this.myAim.hold, this.friendAims());
  }

  /**
   * The player is getting ready at base, as they are there. A screen that does
   * not know how they are leaves them as they were seen; but whoever was at
   * their heel on a raid did not come home with them until somebody says so.
   */
  public atLab(as?: ReadyLook): void {
    if (as) {
      ({ look: this.look, pack: this.pack, honours: this.honours, partner: this.partner } = as);
    } else if (this.place !== 'lab') {
      this.partner = null;
    }
    this.stand('lab', { x: 0, y: 0 }, 'down');
  }

  /** What the player has on and who is with them now: the room sees it at once when it changes. */
  public looks(as: ReadyLook): void {
    ({ look: this.look, pack: this.pack, honours: this.honours } = as);
    this.carry(as.partner);
    this.link?.wear(this.look, this.pack, this.honours);
  }

  /** This player hops on to a starting block, or says which one they are `still` on. Everybody in the room sees it. */
  public hop(block: number, still = false): void {
    if (this.held) {
      const hop = { from: this.held.me, block, still };
      this.blocks.put(hop);
      this.link?.signal(encodeHop(hop));
    }
  }

  /** Everybody else getting ready, as they are dressed, by id. */
  public ready(): ReadonlyMap<string, NamedFigure<RaidPlace>> {
    return new Map((this.link?.figuresIn('lab') ?? []).map((figure) => [figure.id, figure]));
  }

  /**
   * Who walks at this player's heel now - the raid's follower, shiny or not -
   * or nobody, once the last of the party has fainted. Said with every step
   * from now on, and at once to the room when it changes, so a friend sees a
   * lead that faints gone from behind its player and the next one come out.
   */
  public carry(partner: RoomPartner | null): void {
    this.partner = partner;
    this.link?.carry(partner?.species ?? null, partner?.shiny ?? false);
  }

  /**
   * The player is standing on this tile of the room's map, in a raid, in what
   * they wear (`look/look.ts`, null for the classic figure) and the gym honours
   * they have on (`look/gymHonours.ts`), which the room sees them in as the
   * harbour does.
   */
  public inRaid(
    mapId: string,
    tile: GridPosition,
    facing: Direction,
    look: DressedLook | null = null,
    pack: PackItemId | null = null,
    honours: readonly HonourId[] = [],
  ): void {
    if (this.held?.mapId === mapId) {
      this.look = look;
      this.pack = pack;
      this.honours = honours;
      this.stand(mapPlace(mapId), tile, facing);
    }
  }

  /** The player is on a new tile: a step, a door, a warp. */
  public moved(tile: GridPosition, facing: Direction): void {
    if (this.tile.x === tile.x && this.tile.y === tile.y) {
      return;
    }
    this.tile = { ...tile };
    this.link?.stepped(tile, facing);
  }

  /** One frame: the friend walked on, anything owed sent, who came or went noticed, and the room asked again. */
  public tick(nowMs: number, deltaMs: number): void {
    this.now = nowMs;
    this.toldOfFight.clear();
    this.tickLink(nowMs, deltaMs);
    this.notice(nowMs);
    this.askAgain(nowMs);
    this.waitToGoAgain(nowMs);
  }

  /**
   * One frame of a fight, which has no friends to draw and nowhere to say who
   * came or went. Whoever comes into the room meanwhile is still told where
   * this player stands and that they are in a fight: until now they were told
   * neither until it was over, and saw nobody at all.
   */
  public tickInFight(nowMs: number, deltaMs: number): void {
    this.tickLink(nowMs, deltaMs);
    const held = this.held;
    if (!held || !this.fighting) {
      return;
    }
    const here = this.friends().map(({ id }) => id);
    if (
      here.some((id) => !this.toldOfFight.has(id)) &&
      this.sayHunter({ kind: 'busy', from: held.me, busy: true, withHunter: this.fighting === 'hunter' })
    ) {
      this.toldOfFight = new Set(here);
    }
  }

  private tickLink(nowMs: number, deltaMs: number): void {
    this.link?.tick(nowMs, deltaMs);
    if (this.held) {
      this.goings.see(this.figuresOn(this.held.mapId));
    }
    if (this.standingNow !== 'closed' && nowMs >= this.joinAgainAt) {
      this.joinAgainAt = nowMs + ROOM_RETRY_MS;
      this.link?.tryAgain();
    }
  }

  /** Whether somebody's raid is over and it has been said: until it has, they are still where they were. */
  private isOver(id: string): boolean {
    return this.ended.has(id) && !this.known.has(id);
  }

  /** Whether somebody in the room has been down and is home again, rather than getting ready to go. */
  public isHome(id: string): boolean {
    return this.home.has(id);
  }

  /** Everybody else on the room's channel whose raid is not over, or whose going has yet to be said, by name. */
  public friends(): readonly FriendHere[] {
    return [...(this.link?.othersPresent() ?? [])]
      .filter(([id]) => !this.isOver(id))
      .map(([id, { name, place }]) => ({ id, name, place }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  /** Everybody else as drawn on this map: where each walks, under their name. */
  public figuresOn(mapId: string): readonly NamedFigure<RaidPlace>[] {
    return this.held?.mapId === mapId ? (this.link?.figuresIn(mapPlace(mapId)) ?? []).filter(({ id }) => !this.isOver(id)) : [];
  }

  /** Whoever has gone and is still to be seen on this map: waving, lifted away, or asleep on their feet. */
  public goingOn(mapId: string, nowMs: number, still = false): readonly GoingFigure[] {
    return this.held?.mapId === mapId ? this.goings.on(mapPlace(mapId), nowMs, still) : [];
  }

  /** Who is on this map with nobody behind them: gone quiet for a moment, or asleep. */
  public nodding(): readonly { readonly id: string; readonly name: string; readonly asleep: boolean }[] {
    return [
      ...[...this.quiet.keys()].map((id) => ({ id, name: this.known.get(id) ?? '', asleep: false })),
      ...[...this.asleep].map(([id, { name }]) => ({ id, name, asleep: true })),
    ].filter(({ name }) => name !== '');
  }

  /** How whoever has just gone went, told once: for the world to be glad of it, or hear it. */
  public takeWent(): readonly GoneHow[] {
    const went = this.wentLately;
    this.wentLately = [];
    return went;
  }

  /** Everybody else on the room's map right now, by id. */
  public othersOn(mapId: string): readonly FriendHere[] {
    return this.friends().filter((friend) => friend.place === mapPlace(mapId));
  }

  /** Tells everybody else about the hunter. Returns whether anybody was there to tell. */
  public sayHunter(signal: HunterSignal): boolean {
    // Said as this browser believes it: a fight fled after somebody else beat
    // the hunter says it beaten (`HunterBoard.asBeaten`).
    const told: HunterSignal =
      signal.kind === 'busy' || signal.kind === 'away' ? signal : { ...signal, hunter: this.hunters.asBeaten(signal.hunter) };
    if (told.kind === 'hunter' || told.kind === 'after') {
      this.hunters.said(told.hunter, told.from);
    }
    return this.link?.signal(encodeHunterSignal(told)) ?? false;
  }

  /**
   * Claims a piece of the room's loot for this player. The answer lands in the
   * ledger; a win is said to everybody else, so they see it go at once.
   *
   * A room can close under a raid: it is open an hour from when it was made,
   * and a browser is in one room at a time, so making or joining another in
   * another tab takes this one out of it. The database then refuses every claim,
   * and the whole map's loot - all of it the room's - could not be picked up,
   * silently (the bug hunt of 9 Nov). So once it says the room has closed, what
   * this player steps on is theirs, as in a raid alone: nobody is left in the
   * room to be first for them, and a piece already heard taken stays taken.
   *
   * A room can also stop answering: the connection drops, or a request hangs.
   * That was silent too - the piece stayed where it lay and stepping on it again
   * only asked again (the bug hunt of 10 Nov). Now the chip says the room is not
   * answering, the piece is asked about again every `ROOM_RETRY_MS` and is this
   * player's the moment the room says so, wherever they have walked to; and a
   * room that goes `ROOM_GIVE_UP_MS` without answering is given up on as a
   * closed one is, so what they find from then on is their own. A claim answered
   * twice is harmless within a raid: the database gives a piece to its first
   * claimant and answers them `yours` again. Across raids it is not - that
   * `yours` is for the room's whole hour - so nothing is claimed until the room
   * has said what was taken before this raid dropped in (`askWhatWasTaken`),
   * and a piece stepped on before then waits for it.
   */
  public claimLoot(lootId: string): void {
    const held = this.held;
    if (!held) {
      return;
    }
    if (this.loot.holder(lootId) !== undefined) {
      this.waiting.delete(lootId);
      return;
    }
    if (!this.takenHeard && !this.findsAreMine) {
      this.waiting.add(lootId);
      this.askWhatWasTaken();
      return;
    }
    if (!this.loot.claim(lootId)) {
      return;
    }
    this.waiting.delete(lootId);
    if (this.findsAreMine) {
      this.loot.answered(lootId, held.me, held.me);
      return;
    }
    void answerWithin(this.service.takeLoot(held.code, roomLootKey(lootId)), ROOM_ANSWER_MS, NO_ANSWER).then((claim) => {
      // Asked of this hold: a room left and joined again under the same code
      // is another raid, which an old answer must not reach.
      if (this.held !== held) {
        return;
      }
      if (claim.outcome === 'unreachable') {
        this.notAnswered(lootId, held.me);
        return;
      }
      this.answeredAgain();
      if (claim.outcome === 'yours') {
        this.loot.answered(lootId, held.me, held.me);
        this.link?.signal(encodeTook({ from: held.me, lootId: roomLootKey(lootId) }));
      } else if (claim.outcome === 'taken') {
        this.loot.answered(lootId, claim.by ?? 'somebody', held.me);
      } else {
        this.findOnMyOwn('closed', ROOM_CLOSED_LINE);
        this.loot.answered(lootId, held.me, held.me);
      }
    });
  }

  /** How the room is answering this raid's claims on its loot. */
  public get standing(): RoomStanding {
    return this.standingNow;
  }

  /** Whether what this player steps on is theirs without asking: the room closed under them, or was given up on. */
  private get findsAreMine(): boolean {
    return this.standingNow === 'closed' || this.standingNow === 'offline';
  }

  /** The room did not answer a claim: the piece waits, to be asked about again, unless the room is given up on. */
  private notAnswered(lootId: string, me: string): void {
    if (this.findsAreMine) {
      this.loot.answered(lootId, me, me);
      return;
    }
    this.loot.answered(lootId, null, me);
    this.waiting.add(lootId);
    this.roomSilent();
  }

  /** The room did not answer: it is not answering, asked again on `ROOM_RETRY_MS` and given up on after `ROOM_GIVE_UP_MS`. */
  private roomSilent(): void {
    if (this.findsAreMine) {
      return;
    }
    if (this.standingNow !== 'not-answering') {
      this.standingNow = 'not-answering';
      this.retryAt = this.now + ROOM_RETRY_MS;
    }
    this.silentSince ??= this.now;
  }

  /** The room answered: the clock on giving up starts again, and with nothing waiting it is answering. */
  private answeredAgain(): void {
    this.silentSince = null;
    if (this.standingNow === 'not-answering' && this.waiting.size === 0) {
      this.standingNow = 'answering';
    }
  }

  /** From now on what this player steps on is theirs, said once; every piece waiting is theirs too. */
  private findOnMyOwn(standing: 'closed' | 'offline', line: string): void {
    if (this.findsAreMine) {
      return;
    }
    this.standingNow = standing;
    this.silentSince = null;
    this.looking = false;
    this.tell(line);
    const me = this.held?.me;
    if (me) {
      for (const lootId of this.waiting) {
        if (this.loot.holder(lootId) === undefined && !this.loot.isClaiming(lootId)) {
          this.loot.answered(lootId, me, me);
        }
      }
    }
    this.waiting.clear();
  }

  /** While the room is not answering: gives up on it once it has been silent long enough, or asks about what waits again. */
  private askAgain(nowMs: number): void {
    if (this.standingNow !== 'not-answering') {
      return;
    }
    if (this.silentSince !== null && nowMs - this.silentSince >= ROOM_GIVE_UP_MS) {
      this.findOnMyOwn('offline', ROOM_OFFLINE_LINE);
      return;
    }
    if (nowMs < this.retryAt) {
      return;
    }
    this.retryAt = nowMs + ROOM_RETRY_MS;
    if (!this.takenHeard) {
      this.askWhatWasTaken();
      return;
    }
    for (const lootId of [...this.waiting]) {
      this.claimLoot(lootId);
    }
  }

  /**
   * Once a raid: what was taken before this player dropped in, by anybody -
   * this player included, in an earlier raid in the room - is gone
   * (`LootLedger.takenBefore`). Asked again while the room does not answer, and
   * only once it has are the pieces stepped on meanwhile claimed.
   */
  public askWhatWasTaken(): void {
    const held = this.held;
    if (!held || this.takenHeard || this.askingTaken) {
      return;
    }
    this.askingTaken = true;
    void answerWithin(this.service.lootTaken(held.code), ROOM_ANSWER_MS, null).then((taken) => {
      if (this.held !== held) {
        return;
      }
      this.askingTaken = false;
      if (taken === null) {
        this.roomSilent();
        return;
      }
      if (taken === 'closed') {
        this.findOnMyOwn('closed', ROOM_CLOSED_LINE);
        return;
      }
      this.takenHeard = true;
      for (const [key, holder] of taken) {
        this.loot.takenBefore(gameLootId(key), holder);
      }
      for (const lootId of [...this.waiting]) {
        this.claimLoot(lootId);
      }
      this.answeredAgain();
    });
  }

  /**
   * Says one of the room's phrases. Paced as everybody else is heard: a phrase
   * said too soon after the last is not said. Returns whether it was.
   */
  public say(phrase: number): boolean {
    const held = this.held;
    if (!held || !ROOM_PHRASES[phrase] || !this.talk.hear({ kind: 'say', from: held.me, phrase }, this.now)) {
      return false;
    }
    this.link?.signal(encodeTalk({ kind: 'say', from: held.me, phrase }));
    this.tell(`YOU: ${ROOM_PHRASES[phrase]}`);
    return true;
  }

  /** Marks this tile for everybody in the room, at the room's pace. Returns whether it was marked. */
  public ping(tile: GridPosition): boolean {
    const held = this.held;
    if (!held || !this.talk.hear({ kind: 'ping', from: held.me, tile }, this.now)) {
      return false;
    }
    this.link?.signal(encodeTalk({ kind: 'ping', from: held.me, tile }));
    this.tell('YOU PINGED HERE');
    return true;
  }

  /**
   * This player beat these bosses in this raid: said to the room, so their
   * doors open for everybody (`roomBosses.ts`). Saying one twice is harmless.
   */
  public won(bossIds: readonly string[]): void {
    const held = this.held;
    if (!held) {
      return;
    }
    for (const bossId of bossIds) {
      if (!this.myWins.has(bossId)) {
        this.myWins.add(bossId);
        this.wins.set(bossId, held.me);
        this.link?.signal(encodeWon({ from: held.me, bossId }));
      }
    }
  }

  /** Every boss beaten in this room's raid, and by whom - this player included. */
  public get bossesWon(): ReadonlyMap<string, string> {
    return this.wins;
  }

  /** This player's id in the room, if one is held. */
  public get me(): string | null {
    return this.held?.me ?? null;
  }

  /** The name a player in the room goes by, if this browser knows it. */
  public nameOf(id: string): string | null {
    return this.friends().find((friend) => friend.id === id)?.name ?? this.known.get(id) ?? null;
  }

  /** Puts a line of news up where came-and-went is said. */
  public tell(line: string): void {
    this.lastNews = { name: '', came: true, line, at: this.now };
  }

  /** Who came or went in the last `FRIEND_NEWS_MS`, if anybody. */
  public news(): FriendNews | null {
    return this.lastNews && this.now - this.lastNews.at < FRIEND_NEWS_MS ? this.lastNews : null;
  }

  private stand(place: RaidPlace, tile: GridPosition, facing: Direction): void {
    const held = this.held;
    if (!held) {
      return;
    }
    this.tile = { ...tile };
    this.place = place;
    // A raid keeps its own room, so one given up has none to come back to (`BaseScene.create`).
    this.kept.keep(place === 'lab' ? held : null);
    if (!this.link) {
      const link = new HarbourLink<RaidPlace>(this.wireFor(held.code));
      this.link = link;
      link.whenSignalled((payload) => {
        const next = readNextRoom(payload);
        if (next) {
          this.heardNextRoom(next, link !== this.link);
        }
        if (link !== this.link) {
          return;
        }
        const signal = readHunterSignal(payload);
        if (signal && signal.from !== this.held?.me) {
          this.hunters.hear(signal);
        }
        const took = readTook(payload);
        if (took && took.from !== this.held?.me) {
          this.loot.heard(gameLootId(took.lootId), took.from);
        }
        const won = readWon(payload);
        if (won && won.from !== this.held?.me && !this.wins.has(won.bossId)) {
          this.wins.set(won.bossId, won.from);
        }
        const hop = readHop(payload);
        if (hop && hop.from !== this.held?.me) {
          this.blocks.hear(hop, Date.now());
        }
        const aim = readAim(payload);
        if (aim && aim.from !== this.held?.me) {
          this.aims.set(aim.from, { landing: aim.landing, hold: aim.hold });
        }
        const over = readOver(payload);
        if (over && over.from !== this.held?.me) {
          this.ended.set(over.from, over.how);
        }
        if (readWhere(payload)?.to === this.held?.me) {
          this.link?.sayWhere();
        }
        const talk = readTalk(payload);
        if (talk && talk.from !== this.held?.me && this.talk.hear(talk, this.now)) {
          const name = this.nameOf(talk.from) ?? 'A FRIEND';
          // A ping says itself on the friend's own chip line (`PING NE 12`), for as long as it shows.
          if (talk.kind === 'say') {
            this.tell(`${name}: ${ROOM_PHRASES[talk.phrase]}`);
          }
        }
      });
    }
    // Who follows is settled before the move into the new place is said, so
    // that move never carries a Pokemon left behind in the last one.
    this.link.carry(this.partner?.species ?? null, this.partner?.shiny ?? false);
    this.link.enter(held.me, place, tile, facing);
    this.link.wear(this.look, this.pack, this.honours);
  }

  private hold(room: HeldRoom): void {
    if (this.held && this.held.code !== room.code) {
      this.leave();
    }
    this.held = room;
    // A room is made or joined at the lab, so that is where the player is.
    this.stand('lab', { x: 0, y: 0 }, 'down');
  }

  private notice(nowMs: number): void {
    const onChannel = this.link?.othersPresent() ?? new Map<string, { readonly name: string; readonly place: RaidPlace }>();
    for (const id of this.ended.keys()) {
      this.wentAs(id, this.ended.get(id)!, nowMs);
      if (onChannel.get(id)?.place !== mapPlace(this.held?.mapId ?? '')) {
        // Off the channel, or back at the lab for another go: what they do next is a raid of its own.
        this.ended.delete(id);
      }
    }
    const present = new Map([...onChannel].filter(([id]) => !this.ended.has(id)));
    for (const [id, { name, place }] of present) {
      const back = this.quiet.delete(id);
      this.asleep.delete(id);
      if (place !== 'lab') {
        this.raiding.add(id);
        this.home.delete(id);
      }
      if (back) {
        this.tellAgain();
      }
      if (back || (this.gone.has(id) && !this.known.has(id))) {
        this.tellFightIsOver();
      }
      if (!this.known.has(id)) {
        this.known.set(id, name);
        // Somebody home from the raid has not come back to it: that they got home was the news.
        if (!this.home.has(id)) {
          this.lastNews = {
            name,
            came: true,
            at: nowMs,
            ...(this.looking ? { line: `BACK WITH ${name}` } : this.gone.has(id) ? { line: `${name} IS BACK` } : {}),
          };
        }
        this.looking = false;
        this.tellAgain();
        // And somebody new is told which block this player is on.
        const block = this.blocks.of(this.held!.me);
        if (block !== undefined) {
          this.hop(block, true);
        }
      }
    }
    for (const id of this.known.keys()) {
      if (!present.has(id)) {
        const since = this.quiet.get(id);
        if (!this.raiding.has(id)) {
          this.wentAs(id, 'left', nowMs);
        } else if (since === undefined) {
          this.quiet.set(id, nowMs);
          this.goings.went(id, 'quiet', nowMs);
        } else if (nowMs - since >= QUIET_FOR_MS) {
          this.wentAs(id, 'asleep', nowMs);
        }
      }
    }
    this.askWhere(nowMs);
    if (this.looking) {
      this.lookingSince ??= nowMs;
      if (nowMs - this.lookingSince >= LOOK_FOR_MS) {
        const who = this.lookingFor;
        this.looking = false;
        this.tell(`${who} HAS GONE`);
      }
    }
  }

  /**
   * To somebody new, or whose page went and came back and has forgotten it: which
   * way in this player is going by, and every boss they beat this raid.
   */
  private tellAgain(): void {
    this.tellAim();
    for (const bossId of this.myWins) {
      this.link?.signal(encodeWon({ from: this.held!.me, bossId }));
    }
  }

  /**
   * To somebody back from a moment off the channel, that this player is in no
   * fight. It is said once as a fight ends, so a phone that slept through it had
   * them fighting for good, and the hunter frozen there by a fight long over.
   */
  private tellFightIsOver(): void {
    if (this.held && !this.fighting) {
      this.sayHunter({ kind: 'busy', from: this.held.me, busy: false, withHunter: false });
    }
  }

  /** Somebody this player knew of has gone, and how: said, and drawn (`friendGoing.ts`). */
  private wentAs(id: string, how: GoneHow, nowMs: number): void {
    const name = this.known.get(id) ?? this.asleep.get(id)?.name;
    if (name === undefined) {
      return;
    }
    this.known.delete(id);
    this.quiet.delete(id);
    this.asleep.delete(id);
    this.raiding.delete(id);
    this.gone.add(id);
    this.hunters.forget(id);
    this.talk.forget(id);
    this.blocks.forget(id);
    this.goings.went(id, how, nowMs);
    if (how === 'asleep') {
      this.asleep.set(id, { name, since: nowMs });
    } else {
      this.aims.delete(id);
    }
    if (how === 'home' || how === 'lost') {
      this.home.add(id);
    }
    this.wentLately.push(how);
    // Gone ahead to the room they all go again in is not gone.
    if (how !== 'left' || !this.next) {
      this.lastNews = { name, came: false, line: goneLine(name, how), at: nowMs };
    }
  }

  /**
   * Somebody is on this map and has not said where: they are asked. A phone
   * that wakes is seen by the others as somebody new, while to it nobody ever
   * went away, so it had nobody to say hello to - and "JO ON THE MAP" was
   * nowhere to be seen until JO took a step (two friends on their first night,
   * 23 Dec 2026).
   */
  private askWhere(nowMs: number): void {
    const held = this.held;
    if (!held) {
      return;
    }
    const seen = new Set(this.figuresOn(held.mapId).map(({ id }) => id));
    const unseen = this.othersOn(held.mapId).filter(({ id }) => !seen.has(id));
    if (unseen.length === 0) {
      this.askWhereAt = null;
      return;
    }
    // They have a moment to say it for themselves: everybody who comes does.
    this.askWhereAt ??= nowMs + ASK_WHERE_MS;
    if (nowMs >= this.askWhereAt) {
      this.askWhereAt = nowMs + ASK_WHERE_MS;
      for (const { id } of unseen) {
        this.link?.signal(encodeWhere({ from: held.me, to: id }));
      }
    }
  }
}

let session: FriendRoom | null | undefined;

/**
 * This page's raid room, or null where there is none to be had: an automated
 * check that did not ask for the local stand-in, or a page with no window. It
 * follows the harbour's own switch (`harbour/harbourWire.ts`), so a test never
 * reaches the live project.
 */
export function friendRoom(): FriendRoom | null {
  if (session !== undefined) {
    return session;
  }
  const mode = pageHarbourMode();
  if (mode === 'live') {
    session = new FriendRoom(liveRoomService(), (code) => liveRaidWire(code), keptByTheTab());
  } else if (mode === 'local') {
    const identity = localIdentity();
    session = new FriendRoom(
      localRoomService(async () => (await identity.seenAs('')) ?? ''),
      (code) => localRaidWire(code, localName),
      keptByTheTab(),
    );
  } else {
    session = null;
  }
  return session;
}

/**
 * Whether raiding with a friend is offered here at all: only in the ordinary
 * game, never the explorer run or a map maker's TRY IT, and only where there is
 * a room service to ask - the live project, or a test's tab-to-tab stand-in.
 */
export function friendRoomsOffered(): boolean {
  return friendRoom() !== null && activeSaveSlot() === 'normal' && !isPlaytestRun();
}

/** The name a player raids under: the device's, or a test tab's own. */
export function raidName(): string | null {
  if (pageHarbourMode() === 'local') {
    return localName();
  }
  return loadPlayerName();
}

function localName(): string | null {
  try {
    return window.sessionStorage.getItem(LOCAL_NAME_KEY) ?? loadPlayerName();
  } catch {
    return loadPlayerName();
  }
}

/** A claim the room did not answer. */
const NO_ANSWER: LootClaim = { outcome: 'unreachable' };

/** The room's answer, or `none` if it does not come within `withinMs` or fails: a request that hangs is no answer. */
function answerWithin<T, N>(asked: Promise<T>, withinMs: number, none: N): Promise<T | N> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(none), withinMs);
    asked.then(
      (answer) => {
        clearTimeout(timer);
        resolve(answer);
      },
      () => {
        clearTimeout(timer);
        resolve(none);
      },
    );
  });
}
