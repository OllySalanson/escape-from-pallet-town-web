import { afterEach, describe, expect, it, vi } from 'vitest';
import type { HarbourHeard, HarbourWire } from '../harbour/harbourLink';
import { HARBOUR_SEND_EVERY_MS } from '../harbour/harbourProtocol';
import {
  FRIEND_NEWS_MS,
  FriendRoom,
  LOOK_FOR_MS,
  QUIET_FOR_MS,
  ASK_WHERE_MS,
  ROOM_ANSWER_MS,
  ROOM_CLOSED_LINE,
  ROOM_GIVE_UP_MS,
  ROOM_OFFLINE_LINE,
  ROOM_RETRY_MS,
} from './friendRoom';
import { encodeRaidMove, isRaidPlace, mapPlace, raidMembersOf, readRaidMove, readRaidPresence, type RaidMove, type RaidPlace } from './raidProtocol';
import { ALONE_FOR_MS, encodeNextRoom, readNextRoom } from './nextRoom';
import { keptByTheTab } from './roomKept';
import { isRoomCode, raidTopic, typedRoomCode } from './roomCode';
import { joinAnswer, ROOM_FULL, ROOM_NOT_FOUND, ROOM_UNREACHABLE, readHeldRoom, worded, type HeldRoom, type LootClaim, type RaidRoomService, type RoomAnswer } from './roomService';

const ME = '11111111-1111-4111-8111-111111111111';
const ASH = '22222222-2222-4222-8222-222222222222';

describe('a raid room code', () => {
  it('is typed as four capital consonants and nothing else', () => {
    expect(typedRoomCode('bh rk!')).toBe('BHRK');
    expect(typedRoomCode('aeiou')).toBe('');
    expect(typedRoomCode('bcdfg')).toBe('BCDF');
    // Pasted out of a chat: spaces round it, or a label in front.
    expect(typedRoomCode(' bhrk\n')).toBe('BHRK');
    expect(typedRoomCode('Room: BHRK')).toBe('BHRK');
    expect(typedRoomCode('Code is bhrk, see you there')).toBe('BHRK');
    expect(isRoomCode('BHRK')).toBe(true);
    expect(isRoomCode('BHR')).toBe(false);
    expect(isRoomCode('BARK')).toBe(false);
    expect(raidTopic('BHRK')).toBe('raid:BHRK');
  });
});

describe('what two players in a room tell each other', () => {
  const move: RaidMove = { from: ASH, place: mapPlace('route-1'), path: [{ x: 4, y: 5 }, { x: 4, y: 6 }], facing: 'down' };

  it('reads back exactly what the game sends', () => {
    expect(readRaidMove(encodeRaidMove(move))).toEqual(move);
  });

  it('takes a figure standing in a room laid east of a vast map', () => {
    expect(readRaidMove({ ...encodeRaidMove(move), s: [[300, 20]] })?.path).toEqual([{ x: 300, y: 20 }]);
  });

  it('drops anything else whole', () => {
    const wire = encodeRaidMove(move);
    for (const bad of [
      null,
      'move',
      { ...wire, u: 'ASH' },
      { ...wire, p: 'yard' },
      { ...wire, p: 'map:Route 1' },
      { ...wire, f: 'north' },
      { ...wire, s: [] },
      { ...wire, s: Array.from({ length: 9 }, () => [1, 1]) },
      { ...wire, s: [[1.5, 2]] },
      { ...wire, s: [[-1, 2]] },
      { ...wire, s: [[1, 99999]] },
    ]) {
      expect(readRaidMove(bad)).toBeNull();
    }
  });

  it('carries what a friend wears, believing only the boutique\'s own pieces', () => {
    const dressed: RaidMove = { ...move, look: { head: 'hiker-hat', top: 'plain-tee', legs: 'plain-trousers', body: 'hiker-gear' } };
    expect(readRaidMove(encodeRaidMove(dressed))).toEqual(dressed);
    expect('w' in encodeRaidMove(move)).toBe(false);
    // A look that is not one is the classic figure, and the steps are still believed.
    expect(readRaidMove({ ...encodeRaidMove(move), w: ['hiker-gear', 'plain-tee', 'hiker-hat'] })).toEqual(move);
    expect(readRaidMove({ ...encodeRaidMove(move), w: 'hiker-hat' })).toEqual(move);
  });

  it('carries who walks at a friend\'s heel, believing only a kind with walking art (Olly, 1 Dec 2026)', () => {
    // ZELNORM and TROLLOLOL in one room could not see each other's Pokemon
    // following them: the raid's wire never said who it was.
    const followed: RaidMove = { ...move, partner: 'pikachu' };
    expect(readRaidMove(encodeRaidMove(followed))).toEqual(followed);
    const shiny: RaidMove = { ...move, partner: 'gengar', partnerShiny: true };
    expect(readRaidMove(encodeRaidMove(shiny))).toEqual(shiny);
    expect(Object.keys(encodeRaidMove(move))).toEqual(['u', 'p', 's', 'f']);
    // Not a Kanto kind with walking art, or shiny with nobody to be: the steps are still believed.
    expect(readRaidMove({ ...encodeRaidMove(move), k: 'missingno' })).toEqual(move);
    expect(readRaidMove({ ...encodeRaidMove(move), k: '__proto__' })).toEqual(move);
    expect(readRaidMove({ ...encodeRaidMove(move), k: 7 })).toEqual(move);
    expect(readRaidMove({ ...encodeRaidMove(move), y: 1 })).toEqual(move);
    expect(readRaidMove({ ...encodeRaidMove(followed), y: true })).toEqual(followed);
  });

  it('carries the pack on a friend\'s back, believing only the catalogue\'s own', () => {
    const packed: RaidMove = { ...move, pack: 'raid-pack' };
    expect(readRaidMove(encodeRaidMove(packed))).toEqual(packed);
    expect(readRaidMove({ ...encodeRaidMove(move), b: 'potion' })).toEqual(move);
    expect(readRaidMove({ ...encodeRaidMove(move), b: ['raid-pack'] })).toEqual(move);
  });

  it('knows a player at the lab from a player on a map, and nothing else', () => {
    expect(isRaidPlace('lab')).toBe(true);
    expect(isRaidPlace('map:floodplain-relay')).toBe(true);
    expect(isRaidPlace('map:player-my-map')).toBe(true);
    expect(isRaidPlace('yard')).toBe(false);
    expect(readRaidPresence({ p: '<b>' })).toBeNull();
    expect(raidMembersOf({ [ASH]: [{ p: 'lab' }], nobody: [{ p: 'lab' }], [ME]: [{ p: 'nowhere' }] })).toEqual(
      new Map([[ASH, 'lab']]),
    );
  });
});

describe("what the database's answers mean", () => {
  it('reads a join as a room, held as host or guest', () => {
    expect(joinAnswer({ outcome: 'joined', map_id: 'route-1', host_uid: ASH, host_name: 'ASH' }, 'BHRK', ME, 7)).toEqual({
      ok: true,
      room: { code: 'BHRK', mapId: 'route-1', role: 'guest', me: ME, hostName: 'ASH', seed: 7 },
    });
    expect(joinAnswer({ outcome: 'joined', map_id: 'route-1', host_uid: ME, host_name: 'ME' }, 'BHRK', ME, 7)).toMatchObject({
      ok: true,
      room: { role: 'host', hostName: null },
    });
  });

  it('says a wrong code, a full room and anything strange in words', () => {
    expect(joinAnswer(undefined, 'BHRK', ME, 7)).toEqual({ ok: false, reason: ROOM_NOT_FOUND });
    expect(joinAnswer({ outcome: 'no-room', map_id: null, host_uid: null, host_name: null }, 'BHRK', ME, 7)).toEqual({ ok: false, reason: ROOM_NOT_FOUND });
    expect(joinAnswer({ outcome: 'full', map_id: null, host_uid: null, host_name: null }, 'BHRK', ME, 7)).toEqual({ ok: false, reason: ROOM_FULL });
    expect(joinAnswer({ outcome: 'joined', map_id: 'route-1', host_uid: 'x', host_name: 'ASH' }, 'BHRK', ME, 7)).toEqual({ ok: false, reason: ROOM_UNREACHABLE });
  });

  it("says the project's own refusals as they are worded, and nothing else it says", () => {
    expect(worded('One room at a time.')).toBe('One room at a time.');
    expect(worded('Thirty codes a day. Try again tomorrow.')).toBe('Thirty codes a day. Try again tomorrow.');
    expect(worded('permission denied for function open_raid_room')).toBe(ROOM_UNREACHABLE);
    expect(worded(undefined)).toBe(ROOM_UNREACHABLE);
  });
});

/** A wire that keeps what it is asked to do, and lets a test speak for the friend. */
class FakeWire implements HarbourWire<RaidPlace> {
  public stood: (RaidPlace | null)[] = [];
  public sent: RaidMove[] = [];
  public left = 0;
  /** No line yet: a phone just woken is refused the channel. */
  public refuses = false;
  private heard: HarbourHeard<RaidPlace> | null = null;
  private heardBefore: HarbourHeard<RaidPlace> | null = null;
  public join(_as: string | null, place: RaidPlace | null, heard: HarbourHeard<RaidPlace>): Promise<boolean> {
    this.stood.push(place);
    this.heardBefore = this.heard;
    this.heard = heard;
    return Promise.resolve(!this.refuses);
  }
  public standIn(place: RaidPlace | null): void {
    this.stood.push(place);
  }
  public send(move: RaidMove): void {
    this.sent.push(move);
  }
  public signals: Record<string, unknown>[] = [];
  public signal(payload: Record<string, unknown>): void {
    this.signals.push(payload);
  }
  public signalFromFriend(payload: unknown): void {
    this.heard?.signal?.(payload);
  }
  /** The same, on the channel this player was on before this one. */
  public signalLate(payload: unknown): void {
    this.heardBefore?.signal?.(payload);
  }
  public nudge(): void {}
  /** The name on each player's door. */
  public readonly doors = new Map([[ASH, 'ASH']]);
  public names(ids: readonly string[]): Promise<ReadonlyMap<string, string>> {
    return Promise.resolve(new Map([...this.doors].filter(([id]) => ids.includes(id))));
  }
  public leave(): Promise<void> {
    this.left += 1;
    return Promise.resolve();
  }
  public present(members: [string, RaidPlace][]): void {
    this.heard?.present(new Map(members));
  }
  public move(move: RaidMove): void {
    this.heard?.move(move);
  }
}

class FakeService implements RaidRoomService {
  public left: string[] = [];
  /** The codes of the rooms opened next, and every room there is to join. */
  public codes: string[] = [];
  public rooms = new Set(['BHRK']);
  public open(mapId: string): Promise<RoomAnswer> {
    return Promise.resolve({ ok: true, room: { code: this.codes.shift() ?? 'BHRK', mapId, role: 'host', me: ME, hostName: null, seed: 7 } satisfies HeldRoom });
  }
  public join(code: string): Promise<RoomAnswer> {
    return Promise.resolve(this.rooms.has(code) ? { ok: true, room: { code, mapId: 'route-1', role: 'guest', me: ME, hostName: 'ASH', seed: 7 } } : { ok: false, reason: ROOM_NOT_FOUND });
  }
  public leave(code: string): Promise<void> {
    this.left.push(code);
    return Promise.resolve();
  }
  public taken = new Map<string, string>();
  /** The room has closed under this player: run out its hour, or left from another tab. */
  public closed = false;
  /** The connection is gone: every claim fails at once (`down`), or is never answered (`hang`). */
  public offline: 'down' | 'hang' | null = null;
  public asked: string[] = [];
  public takeLoot(_code: string, lootId: string): Promise<LootClaim> {
    this.asked.push(lootId);
    if (this.offline === 'hang') {
      return new Promise(() => undefined);
    }
    if (this.offline === 'down') {
      return Promise.resolve({ outcome: 'unreachable' });
    }
    if (this.closed) {
      return Promise.resolve({ outcome: 'closed' });
    }
    const holder = this.taken.get(lootId);
    if (holder !== undefined) {
      return Promise.resolve(holder === ME ? { outcome: 'yours' } : { outcome: 'taken', by: holder });
    }
    this.taken.set(lootId, ME);
    return Promise.resolve({ outcome: 'yours' });
  }
  public listsAsked = 0;
  public lootTaken(): Promise<ReadonlyMap<string, string> | 'closed' | null> {
    this.listsAsked += 1;
    if (this.offline === 'hang') {
      return new Promise(() => undefined);
    }
    if (this.offline === 'down') {
      return Promise.resolve(null);
    }
    return Promise.resolve(this.closed ? 'closed' : new Map(this.taken));
  }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

async function inRoom(): Promise<{ room: FriendRoom; wire: FakeWire; service: FakeService }> {
  const wire = new FakeWire();
  const service = new FakeService();
  const room = new FriendRoom(service, () => wire);
  await room.open('route-1', 'ME');
  await settle();
  return { room, wire, service };
}

describe('raiding with a friend', () => {
  it('holds the room it made, at the lab, until the raid on its map', async () => {
    const { room, wire } = await inRoom();
    expect(room.room?.code).toBe('BHRK');
    expect(wire.stood).toEqual(['lab']);
    room.inRaid('viridian-forest', { x: 1, y: 1 }, 'down');
    expect(wire.stood).toEqual(['lab']);
    room.inRaid('route-1', { x: 1, y: 1 }, 'down');
    expect(wire.stood).toEqual(['lab', 'map:route-1']);
  });

  it('holds nothing for a code no room has', async () => {
    const room = new FriendRoom(new FakeService(), () => new FakeWire());
    expect(await room.join('ZZZZ', 'ME')).toEqual({ ok: false, reason: ROOM_NOT_FOUND });
    expect(room.room).toBeNull();
  });

  it('sees the friend arrive, walk and leave, and says so', async () => {
    const { room, wire } = await inRoom();
    room.inRaid('route-1', { x: 1, y: 1 }, 'down');
    wire.present([[ME, mapPlace('route-1')], [ASH, 'lab']]);
    await settle();
    room.tick(1_000, 16);
    expect(room.friends()).toEqual([{ id: ASH, name: 'ASH', place: 'lab' }]);
    expect(room.news()).toEqual({ name: 'ASH', came: true, at: 1_000 });

    wire.present([[ME, mapPlace('route-1')], [ASH, mapPlace('route-1')]]);
    wire.move({ from: ASH, place: mapPlace('route-1'), path: [{ x: 9, y: 9 }], facing: 'left' });
    room.tick(1_000 + FRIEND_NEWS_MS, 16);
    expect(room.news()).toBeNull();
    expect(room.figuresOn('route-1').map((figure) => [figure.name, figure.tile])).toEqual([['ASH', { x: 9, y: 9 }]]);
    expect(room.figuresOn('viridian-forest')).toEqual([]);

    // Gone quiet: they stand as they stood, and nothing is said of a line that only dropped for a moment.
    const quietAt = 2_000 + FRIEND_NEWS_MS;
    wire.present([[ME, mapPlace('route-1')]]);
    room.tick(quietAt, 16);
    expect(room.friends()).toEqual([]);
    expect(room.figuresOn('route-1')).toEqual([]);
    expect(room.news()).toBeNull();
    expect(room.nodding()).toEqual([{ id: ASH, name: 'ASH', asleep: false }]);
    expect(room.goingOn('route-1', quietAt)).toMatchObject([{ how: 'quiet', figure: { tile: { x: 9, y: 9 } }, pose: { sleeping: false, fade: 1 } }]);
    room.tick(quietAt + QUIET_FOR_MS, 16);
    expect(room.news()).toMatchObject({ name: 'ASH', came: false, line: 'ASH FELL ASLEEP' });
    expect(room.nodding()).toEqual([{ id: ASH, name: 'ASH', asleep: true }]);
    // For as long as it takes.
    expect(room.goingOn('route-1', quietAt + 600_000)).toMatchObject([{ how: 'asleep', figure: { tile: { x: 9, y: 9 } }, pose: { sleeping: true } }]);
  });

  describe('which way in everybody is going by (two friends on their first night, 23 Dec 2026)', () => {
    it('is said when it changes, and again to whoever comes', async () => {
      const { room, wire } = await inRoom();
      // With nobody there to hear it, it is said when somebody comes.
      room.aimFor('mill-square', false);
      expect(wire.signals).toEqual([]);
      wire.present([[ME, 'lab'], [ASH, 'lab']]);
      await settle();
      room.tick(1_000, 16);
      expect(wire.signals).toEqual([{ k: 'l', u: ME, i: 'mill-square', h: 'host' }]);
      room.aimFor('mill-square', false);
      expect(wire.signals).toHaveLength(1);
      room.aimFor('the-crossing', true);
      expect(wire.signals.at(-1)).toEqual({ k: 'l', u: ME, i: 'the-crossing', h: 'sent' });
    });

    it('opens this player on the way in a friend is sent by, and names them there until they have gone', async () => {
      const { room, wire } = await inRoom();
      room.aimFor('mill-square', false);
      // Heard before anybody has been seen to come: kept, and named once they are here.
      wire.signalFromFriend({ k: 'l', u: ASH, i: 'the-crossing', h: 'sent' });
      expect(room.landingToFollow).toBeNull();
      wire.present([[ME, 'lab'], [ASH, 'lab']]);
      await settle();
      room.tick(1_000, 16);
      expect(room.landingToFollow).toBe('the-crossing');
      expect(room.friendAims()).toEqual([{ name: 'ASH', landing: 'the-crossing', hold: 'sent' }]);
      wire.present([[ME, 'lab']]);
      room.tick(2_000, 16);
      expect(room.friendAims()).toEqual([]);
      expect(room.landingToFollow).toBeNull();
    });
  });

  describe('how a friend goes (two friends on their first night, 23 Dec 2026)', () => {
    const together = async (): Promise<{ room: FriendRoom; wire: FakeWire }> => {
      const { room, wire } = await inRoom();
      room.inRaid('route-1', { x: 1, y: 1 }, 'down');
      wire.present([[ME, mapPlace('route-1')], [ASH, mapPlace('route-1')]]);
      wire.move({ from: ASH, place: mapPlace('route-1'), path: [{ x: 2, y: 1 }], facing: 'left' });
      await settle();
      room.tick(1_000, 16);
      return { room, wire };
    };

    it('says how its own raid ended, as it ends', async () => {
      const { room, wire } = await together();
      room.over('home');
      expect(wire.signals).toEqual([{ k: 'o', u: ME, h: 'home' }]);
    });

    it.each([
      ['home', 'ASH GOT HOME!'],
      ['lost', 'ASH BLACKED OUT'],
    ] as const)('%s: is told so at once, once, and sees them go', async (how, line) => {
      const { room, wire } = await together();
      wire.signalFromFriend({ k: 'o', u: ASH, h: how });
      // Not alone until it has been said: the corner said JUST YOU for a frame first.
      expect(room.friends()).toHaveLength(1);
      expect(room.figuresOn('route-1')).toHaveLength(1);
      room.tick(2_000, 16);
      expect(room.news()?.line).toBe(line);
      expect(room.takeWent()).toEqual([how]);
      expect(room.goingOn('route-1', 2_000)).toMatchObject([{ how, figure: { tile: { x: 2, y: 1 } } }]);
      // Their page is on the channel for the ride home, and nothing more is made of it, or of its going.
      expect(room.friends()).toEqual([]);
      expect(room.figuresOn('route-1')).toEqual([]);
      room.tick(6_100, 16);
      wire.present([[ME, mapPlace('route-1')]]);
      room.tick(7_000, 16);
      room.tick(7_000 + QUIET_FOR_MS, 16);
      expect(room.news()).toBeNull();
      expect(room.takeWent()).toEqual([]);
      expect(room.nodding()).toEqual([]);
      expect(room.goingOn('route-1', 7_000)).toEqual([]);
    });

    it('makes nothing of an ending that is not one', async () => {
      const { room, wire } = await together();
      for (const bad of [{ k: 'o', u: ASH, h: 'eaten' }, { k: 'o', u: 'ASH', h: 'home' }, { k: 'o', u: ME, h: 'home' }]) {
        wire.signalFromFriend(bad);
      }
      room.tick(2_000, 16);
      expect(room.friends()).toHaveLength(1);
    });

    it('who left from the lab only left: there was no raid to sleep through', async () => {
      const { room, wire } = await inRoom();
      wire.present([[ME, 'lab'], [ASH, 'lab']]);
      await settle();
      room.tick(1_000, 16);
      wire.present([[ME, 'lab']]);
      room.tick(2_000, 16);
      expect(room.news()?.line).toBe('ASH LEFT THE RAID');
    });

    it('asks somebody who has not said where they are, and answers when asked', async () => {
      const { room, wire } = await inRoom();
      room.inRaid('route-1', { x: 1, y: 1 }, 'down');
      wire.present([[ME, mapPlace('route-1')], [ASH, mapPlace('route-1')]]);
      await settle();
      room.tick(10_000, 16);
      expect(wire.signals).toEqual([]);
      room.tick(10_000 + ASK_WHERE_MS, 16);
      expect(wire.signals).toEqual([{ k: 'q', u: ME, t: ASH }]);
      wire.move({ from: ASH, place: mapPlace('route-1'), path: [{ x: 2, y: 1 }], facing: 'left' });
      room.tick(10_000 + 3 * ASK_WHERE_MS, 16);
      expect(wire.signals).toHaveLength(1);
      const said = wire.sent.length;
      wire.signalFromFriend({ k: 'q', u: ASH, t: ASH });
      room.tick(20_000, 16);
      expect(wire.sent).toHaveLength(said);
      wire.signalFromFriend({ k: 'q', u: ASH, t: ME });
      room.tick(22_000, 16);
      expect(wire.sent.at(-1)?.path).toEqual([{ x: 1, y: 1 }]);
      expect(wire.sent).toHaveLength(said + 1);
    });
  });

  it('tells the friend where it walks, only while there is a friend to tell', async () => {
    const { room, wire } = await inRoom();
    room.inRaid('route-1', { x: 1, y: 1 }, 'down');
    room.moved({ x: 1, y: 2 }, 'down');
    room.tick(1_000, 16);
    expect(wire.sent).toEqual([]);
    wire.present([[ME, mapPlace('route-1')], [ASH, mapPlace('route-1')]]);
    await settle();
    room.tick(2_000, 16);
    room.moved({ x: 1, y: 3 }, 'down');
    room.moved({ x: 1, y: 3 }, 'down');
    room.tick(2_000 + HARBOUR_SEND_EVERY_MS, 16);
    expect(wire.sent.at(-1)?.path).toEqual([{ x: 1, y: 3 }]);
    expect(wire.sent.at(-1)?.place).toBe('map:route-1');
  });

  it('sees a friend hop from block to block at the lab, dressed as they are and with whoever is with them', async () => {
    const { room, wire } = await inRoom();
    room.atLab({ look: null, pack: null, honours: [], partner: { species: 'gengar', shiny: true } });
    // Alone, there is nobody to say it to.
    room.hop(0);
    expect(wire.signals).toEqual([]);
    wire.present([[ME, 'lab'], [ASH, 'lab']]);
    await settle();
    room.tick(1_000, 16);
    // Somebody new is told which block this player is on, without a hop.
    expect(wire.signals.at(-1)).toEqual({ k: 'h', u: ME, b: 0, q: 1 });
    room.hop(1);
    expect(wire.signals.at(-1)).toEqual({ k: 'h', u: ME, b: 1 });
    expect(wire.sent.at(-1)).toMatchObject({ place: 'lab', partner: 'gengar', partnerShiny: true });
    wire.move({ from: ASH, place: 'lab', path: [{ x: 0, y: 0 }], facing: 'down', partner: 'pikachu' });
    wire.signalFromFriend({ k: 'h', u: ASH, b: 2 });
    room.tick(1_100, 16);
    expect(room.ready().get(ASH)).toMatchObject({ name: 'ASH', partner: 'pikachu' });
    expect([room.blocks.of(ASH), room.blocks.hops(ASH)]).toEqual([2, 1]);
    // Nobody hops for anybody else, and an echo of your own is nothing.
    wire.signalFromFriend({ k: 'h', u: ME, b: 3 });
    expect(room.blocks.of(ME)).toBe(1);
    // Gone, and so is their block.
    wire.present([[ME, 'lab']]);
    room.tick(1_200, 16);
    expect(room.blocks.of(ASH)).toBeUndefined();
    room.leave();
    expect(room.blocks.of(ME)).toBeUndefined();
  });

  it('tells the friend who walks at its heel, at once when that changes, and nobody at the lab', async () => {
    const { room, wire } = await inRoom();
    room.carry({ species: 'pidgeotto', shiny: false });
    room.inRaid('route-1', { x: 1, y: 1 }, 'down');
    wire.present([[ME, mapPlace('route-1')], [ASH, mapPlace('route-1')]]);
    await settle();
    room.tick(2_000, 16);
    expect(wire.sent.at(-1)).toMatchObject({ partner: 'pidgeotto' });
    expect(wire.sent.at(-1)).not.toHaveProperty('partnerShiny');
    // The lead fainted and a shiny took the front: said now, not at the next step.
    const before = wire.sent.length;
    room.carry({ species: 'gengar', shiny: true });
    expect(wire.sent).toHaveLength(before + 1);
    expect(wire.sent.at(-1)).toMatchObject({ partner: 'gengar', partnerShiny: true });
    // Asked again every frame, it says nothing new.
    room.carry({ species: 'gengar', shiny: true });
    expect(wire.sent).toHaveLength(before + 1);
    // The last of the party fainted: walking alone.
    room.carry(null);
    expect(wire.sent.at(-1)).not.toHaveProperty('partner');
    room.carry({ species: 'gengar', shiny: false });
    room.atLab();
    room.tick(3_000, 16);
    expect(wire.sent.at(-1)).toMatchObject({ place: 'lab' });
    expect(wire.sent.at(-1)).not.toHaveProperty('partner');
  });

  it("draws the friend's follower behind them, and none once they say there is none", async () => {
    const { room, wire } = await inRoom();
    room.inRaid('route-1', { x: 1, y: 1 }, 'down');
    wire.present([[ME, mapPlace('route-1')], [ASH, mapPlace('route-1')]]);
    await settle();
    wire.move({ from: ASH, place: mapPlace('route-1'), path: [{ x: 9, y: 9 }], facing: 'left', partner: 'gengar', partnerShiny: true });
    room.tick(1_000, 16);
    expect(room.figuresOn('route-1')[0]).toMatchObject({ partner: 'gengar', partnerShiny: true });
    wire.move({ from: ASH, place: mapPlace('route-1'), path: [{ x: 8, y: 9 }], facing: 'left' });
    room.tick(1_100, 16);
    expect(room.figuresOn('route-1')[0]).not.toHaveProperty('partner');
    expect(room.figuresOn('route-1')[0]).not.toHaveProperty('partnerShiny');
  });

  it('keeps what the player steps on once the room has closed under them, and says so once', async () => {
    // The bug hunt of 9 Nov: a room's hour ran out mid-raid, every claim was
    // refused, and not one piece on the map could be picked up, silently.
    const { room, service } = await inRoom();
    room.tick(1_000, 16);
    service.taken.set('potion', ASH);
    room.loot.heard('potion', ASH);
    room.askWhatWasTaken();
    await settle();
    service.closed = true;
    room.claimLoot('poke-ball');
    await settle();
    expect(room.standing).toBe('closed');
    expect(room.loot.holder('poke-ball')).toBe(ME);
    expect(room.news()?.line).toBe(ROOM_CLOSED_LINE);
    // After that it asks nobody: there is nobody left in the room to be first.
    room.claimLoot('great-ball');
    expect(room.loot.holder('great-ball')).toBe(ME);
    expect(service.asked).toEqual(['poke-ball']);
    // A piece already heard taken stays taken.
    room.claimLoot('potion');
    expect(room.loot.holder('potion')).toBe(ASH);
    // And a room left at the lab is a fresh start for the next.
    room.leave();
    expect(room.standing).toBe('answering');
  });

  describe('going again together (two friends on their first night, 23 Dec 2026)', () => {
    const DOWN = mapPlace('route-1');
    /** This player and ASH, down in the same raid. */
    const down = async (): Promise<{ room: FriendRoom; wire: FakeWire; service: FakeService }> => {
      const { room, wire, service } = await inRoom();
      service.codes = ['CDFG'];
      service.rooms.add('XZWV');
      room.inRaid('route-1', { x: 1, y: 1 }, 'down');
      wire.present([[ME, DOWN], [ASH, DOWN]]);
      await settle();
      room.tick(1_000, 16);
      return { room, wire, service };
    };

    it('reads a new room only from a player, with a code that is one', () => {
      expect(readNextRoom(encodeNextRoom({ from: ASH, code: 'XZWV' }))).toEqual({ from: ASH, code: 'XZWV' });
      for (const bad of [null, 'n', { k: 'n', u: 'ASH', c: 'XZWV' }, { k: 'n', u: ASH, c: 'BARK' }, { k: 'o', u: ASH, c: 'XZWV' }]) {
        expect(readNextRoom(bad)).toBeNull();
      }
    });

    it('is out of a room nobody else is in, as it always was', async () => {
      const { room, service } = await inRoom();
      room.inRaid('route-1', { x: 1, y: 1 }, 'down');
      room.raidDone();
      expect(room.room).toBeNull();
      expect(service.left).toEqual(['BHRK']);
    });

    it('home first, keeps the room while the friend is down, and makes the next one as the friend gets home', async () => {
      const { room, wire, service } = await down();
      room.over('lost');
      room.raidDone();
      room.tick(2_000, 16);
      await settle();
      expect(room.room?.code).toBe('BHRK');
      expect(wire.stood.at(-1)).toBe('lab');
      expect(service.left).toEqual([]);

      wire.signalFromFriend({ k: 'o', u: ASH, h: 'home' });
      room.tick(9_000, 16);
      await settle();
      expect(wire.signals).toContainEqual({ k: 'n', u: ME, c: 'CDFG' });
      expect(room.room?.code).toBe('CDFG');
      // Once: the room they are in now is one nobody has raided in.
      service.codes = ['DFGH'];
      wire.present([[ME, 'lab'], [ASH, 'lab']]);
      await settle();
      room.tick(20_000, 16);
      await settle();
      expect(room.room?.code).toBe('CDFG');
      // And with nobody left to go again with, the pit is this player's own.
      wire.present([[ME, 'lab']]);
      room.tick(21_000, 16);
      expect(room.room).not.toBeNull();
      room.tick(21_000 + ALONE_FOR_MS, 16);
      expect(room.room).toBeNull();
    });

    it('goes to the room a friend has made, at once from home and after the raid from down there', async () => {
      const home = await down();
      home.room.raidDone();
      home.wire.signalFromFriend({ k: 'n', u: ASH, c: 'XZWV' });
      await settle();
      expect(home.room.room).toMatchObject({ code: 'XZWV', role: 'guest' });

      const still = await down();
      still.wire.signalFromFriend({ k: 'n', u: ASH, c: 'XZWV' });
      await settle();
      expect(still.room.room?.code).toBe('BHRK');
      still.wire.present([[ME, DOWN]]);
      still.room.raidDone();
      await settle();
      expect(still.room.room?.code).toBe('XZWV');
    });

    it('stands on the same starting block in the next room, and says so to whoever comes after', async () => {
      const { room, wire } = await down();
      room.hop(2);
      room.raidDone();
      wire.signalFromFriend({ k: 'n', u: ASH, c: 'XZWV' });
      await settle();
      expect(room.room?.code).toBe('XZWV');
      expect(room.blocks.of(ME)).toBe(2);
      // Nobody else's is guessed at: ASH says where ASH is.
      expect(room.blocks.of(ASH)).toBeUndefined();
      wire.signals.length = 0;
      wire.present([[ME, 'lab'], [ASH, 'lab']]);
      await settle();
      room.tick(9_000, 16);
      expect(wire.signals).toContainEqual({ k: 'h', u: ME, b: 2, q: 1 });
    });

    it('home in the same breath as the friend, they choose the same one of the two rooms made', async () => {
      const mine = await down();
      mine.wire.signalFromFriend({ k: 'o', u: ASH, h: 'home' });
      mine.room.raidDone();
      // ASH's id is the higher: ASH comes to this one.
      mine.wire.signalFromFriend({ k: 'n', u: ASH, c: 'XZWV' });
      await settle();
      expect(mine.room.room?.code).toBe('CDFG');
      // Nor is it gone from when ASH's word comes a moment after.
      mine.wire.signalLate({ k: 'n', u: ASH, c: 'XZWV' });
      await settle();
      expect(mine.room.room?.code).toBe('CDFG');

      const theirs = await down();
      const BEA = '00000000-0000-4000-8000-000000000000';
      theirs.wire.signalFromFriend({ k: 'o', u: ASH, h: 'home' });
      theirs.room.raidDone();
      theirs.wire.signalFromFriend({ k: 'n', u: BEA, c: 'XZWV' });
      await settle();
      expect(theirs.room.room?.code).toBe('XZWV');
    });

    it('throws the new room away if a friend has jumped back into this one', async () => {
      const { room, wire, service } = await down();
      wire.present([[ME, DOWN], [ASH, 'lab']]);
      room.raidDone();
      wire.present([[ME, 'lab'], [ASH, DOWN]]);
      await settle();
      expect(room.room?.code).toBe('BHRK');
      expect(service.left).toEqual(['CDFG']);
    });

    it('waits a while for a friend asleep down there, and then goes on without them', async () => {
      const { room, wire } = await down();
      room.raidDone();
      wire.present([[ME, 'lab']]);
      room.tick(2_000, 16);
      const asleepAt = 2_000 + QUIET_FOR_MS;
      room.tick(asleepAt, 16);
      room.tick(asleepAt + ALONE_FOR_MS - 1, 16);
      expect(room.room?.code).toBe('BHRK');
      room.tick(asleepAt + ALONE_FOR_MS, 16);
      expect(room.room).toBeNull();
    });

    it('goes again with whoever is home once a third has slept as long as a room is kept', async () => {
      const BEA = '33333333-3333-4333-8333-333333333333';
      const { room, wire } = await down();
      wire.doors.set(BEA, 'BEA');
      wire.present([[ME, DOWN], [ASH, DOWN], [BEA, DOWN]]);
      await settle();
      room.tick(1_500, 16);
      // BEA's phone goes into a pocket down there, and the other two get home.
      wire.present([[ME, DOWN], [ASH, DOWN]]);
      room.tick(2_000, 16);
      const asleepAt = 2_000 + QUIET_FOR_MS;
      room.tick(asleepAt, 16);
      room.raidDone();
      wire.present([[ME, 'lab'], [ASH, 'lab']]);
      room.tick(asleepAt + ALONE_FOR_MS - 1, 16);
      await settle();
      expect(room.room?.code).toBe('BHRK');
      room.tick(asleepAt + ALONE_FOR_MS, 16);
      await settle();
      expect(room.room?.code).toBe('CDFG');
    });

    it('says a friend who got home is home, and never that they are back', async () => {
      const { room, wire } = await down();
      wire.signalFromFriend({ k: 'o', u: ASH, h: 'home' });
      room.tick(2_000, 16);
      wire.present([[ME, DOWN], [ASH, 'lab']]);
      room.tick(2_100, 16);
      room.tick(2_200, 16);
      expect(room.news()?.line).toBe('ASH GOT HOME!');
      expect(room.friends()).toEqual([{ id: ASH, name: 'ASH', place: 'lab' }]);
      expect(room.isHome(ASH)).toBe(true);
      // And down again, they are not.
      wire.present([[ME, DOWN], [ASH, DOWN]]);
      room.tick(9_000, 16);
      expect(room.isHome(ASH)).toBe(false);
    });
  });

  describe('a room that stops answering', () => {
    // The bug hunt of 10 Nov: with the connection gone a step onto the room's
    // ground claimed it, the claim failed, and nothing was said; stepping on it
    // again only asked again, and a request that hung kept the piece for good.
    afterEach(() => {
      vi.useRealTimers();
    });

    it('says so, asks again, and gives the piece the moment the room answers, wherever the player is', async () => {
      const { room, service } = await inRoom();
      room.tick(1_000, 16);
      room.askWhatWasTaken();
      await settle();
      service.offline = 'down';
      room.claimLoot('poke-ball');
      await settle();
      expect(room.standing).toBe('not-answering');
      expect(room.loot.holder('poke-ball')).toBeUndefined();
      // Asked again on the room's own pace, not on every frame.
      room.tick(1_000 + ROOM_RETRY_MS - 1, 16);
      await settle();
      expect(service.asked).toEqual(['poke-ball']);
      room.tick(1_000 + ROOM_RETRY_MS, 16);
      await settle();
      expect(service.asked).toEqual(['poke-ball', 'poke-ball']);
      expect(room.standing).toBe('not-answering');
      // The connection comes back: the next asking wins it, with no step.
      service.offline = null;
      room.tick(1_000 + 2 * ROOM_RETRY_MS, 16);
      await settle();
      expect(room.loot.holder('poke-ball')).toBe(ME);
      expect(room.standing).toBe('answering');
      // Nothing waits, so nothing is asked again.
      room.tick(1_000 + 4 * ROOM_RETRY_MS, 16);
      await settle();
      expect(service.asked).toHaveLength(3);
    });

    it('gives up on a room silent for long enough: what the player finds is theirs, said once', async () => {
      const { room, service } = await inRoom();
      room.tick(1_000, 16);
      service.taken.set('potion', ASH);
      room.loot.heard('potion', ASH);
      room.askWhatWasTaken();
      await settle();
      service.offline = 'down';
      room.claimLoot('poke-ball');
      await settle();
      room.tick(1_000 + ROOM_GIVE_UP_MS - 1, 16);
      await settle();
      expect(room.standing).toBe('not-answering');
      room.tick(1_000 + ROOM_GIVE_UP_MS, 16);
      await settle();
      expect(room.standing).toBe('offline');
      expect(room.loot.holder('poke-ball')).toBe(ME);
      expect(room.news()?.line).toBe(ROOM_OFFLINE_LINE);
      // From then on nobody is asked, and a piece heard taken stays taken.
      const asked = service.asked.length;
      room.claimLoot('great-ball');
      expect(room.loot.holder('great-ball')).toBe(ME);
      room.claimLoot('potion');
      expect(room.loot.holder('potion')).toBe(ASH);
      expect(service.asked).toHaveLength(asked);
      room.leave();
      expect(room.standing).toBe('answering');
    });

    it('counts a request that never comes back as no answer', async () => {
      const { room, service } = await inRoom();
      // After joining: the room is joined on real time.
      room.askWhatWasTaken();
      await settle();
      vi.useFakeTimers();
      room.tick(1_000, 16);
      service.offline = 'hang';
      room.claimLoot('poke-ball');
      expect(room.loot.isClaiming('poke-ball')).toBe(true);
      await vi.advanceTimersByTimeAsync(ROOM_ANSWER_MS);
      expect(room.loot.isClaiming('poke-ball')).toBe(false);
      expect(room.standing).toBe('not-answering');
    });

    it('starts the clock on giving up again whenever the room answers anything', async () => {
      const { room, service } = await inRoom();
      const answered = service.takeLoot.bind(service);
      // One piece the room never answers for; everything else it does.
      service.takeLoot = (code, lootId) => (lootId === 'poke-ball' ? Promise.resolve({ outcome: 'unreachable' }) : answered(code, lootId));
      room.askWhatWasTaken();
      await settle();
      room.tick(1_000, 16);
      room.claimLoot('poke-ball');
      await settle();
      room.tick(1_000 + ROOM_GIVE_UP_MS - 1_000, 16);
      room.claimLoot('great-ball');
      await settle();
      expect(room.loot.holder('great-ball')).toBe(ME);
      // Still waiting on the one piece, and not given up on: it answered a second ago.
      room.tick(1_000 + ROOM_GIVE_UP_MS, 16);
      await settle();
      expect(room.standing).toBe('not-answering');
      expect(room.loot.holder('poke-ball')).toBeUndefined();
    });
  });

  it('claims, says and hears a vale piece by a key the database takes, and keeps the game’s id', async () => {
    // The bug hunt of 9 Nov: `greystone-vale/spot-31` was refused by the
    // database and thrown away off the channel, so nothing in a friend raid
    // on the vale could be picked up, or seen to go.
    const { room, wire, service } = await inRoom();
    // What was taken before this player dropped in, by the same key.
    service.taken.set('greystone-vale:sspot-9', ASH);
    room.inRaid('route-1', { x: 1, y: 1 }, 'down');
    wire.present([[ME, mapPlace('route-1')], [ASH, mapPlace('route-1')]]);
    room.askWhatWasTaken();
    await settle();
    expect(room.loot.holder('greystone-vale/spot-9')).toBe(ASH);
    room.claimLoot('greystone-vale/spot-31');
    await settle();
    expect(service.asked).toEqual(['greystone-vale:sspot-31']);
    expect(room.loot.holder('greystone-vale/spot-31')).toBe(ME);
    expect(wire.signals).toContainEqual({ k: 't', u: ME, l: 'greystone-vale:sspot-31' });
    wire.signalFromFriend({ k: 't', u: ASH, l: 'greystone-vale:sprize-2' });
    expect(room.loot.holder('greystone-vale/prize-2')).toBe(ASH);
  });

  describe('a room joined again for another raid (the multiplayer bug hunt of 12 Nov 2026)', () => {
    it('counts nothing this player took in an earlier raid in it as theirs to collect', async () => {
      const { room, service } = await inRoom();
      service.taken.set('cable-coil', ME);
      service.taken.set('potion', ASH);
      room.askWhatWasTaken();
      await settle();
      expect(room.loot.collects('cable-coil', ME)).toBe(false);
      expect(room.loot.holder('potion')).toBe(ASH);
      // Stepped on again, it is asked about nowhere: it is gone.
      room.claimLoot('cable-coil');
      await settle();
      expect(service.asked).toEqual([]);
      expect(room.loot.collects('cable-coil', ME)).toBe(false);
      // And a piece nobody took is still this player's for the stepping.
      room.claimLoot('poke-ball');
      await settle();
      expect(room.loot.collects('poke-ball', ME)).toBe(true);
    });

    it('claims nothing until the room has said what was taken, then claims what was stepped on', async () => {
      const { room, service } = await inRoom();
      service.taken.set('cable-coil', ME);
      room.claimLoot('cable-coil');
      room.claimLoot('poke-ball');
      expect(service.asked).toEqual([]);
      await settle();
      expect(service.asked).toEqual(['poke-ball']);
      expect(room.loot.collects('cable-coil', ME)).toBe(false);
      expect(room.loot.collects('poke-ball', ME)).toBe(true);
      expect(service.listsAsked).toBe(1);
    });

    it('asks again while the room does not say, and gives up on it as on a claim', async () => {
      const { room, service } = await inRoom();
      room.tick(1_000, 16);
      service.offline = 'down';
      room.claimLoot('poke-ball');
      await settle();
      expect(room.standing).toBe('not-answering');
      expect(service.asked).toEqual([]);
      service.offline = null;
      room.tick(1_000 + ROOM_RETRY_MS, 16);
      await settle();
      expect(service.listsAsked).toBe(2);
      expect(room.loot.collects('poke-ball', ME)).toBe(true);
      expect(room.standing).toBe('answering');
    });

    it('takes a room that has closed as closed, from the list as from a claim', async () => {
      const { room, service } = await inRoom();
      room.tick(1_000, 16);
      service.closed = true;
      room.claimLoot('poke-ball');
      await settle();
      expect(room.standing).toBe('closed');
      expect(room.loot.holder('poke-ball')).toBe(ME);
    });

    it('lets no answer asked in one raid reach the next, though the code is the same', async () => {
      const { room, service } = await inRoom();
      room.askWhatWasTaken();
      await settle();
      let answer: ((claim: LootClaim) => void) | null = null;
      service.takeLoot = () => new Promise((resolve) => (answer = resolve));
      room.claimLoot('poke-ball');
      room.leave();
      await room.open('route-1', 'ME');
      answer!({ outcome: 'yours' });
      await settle();
      expect(room.loot.holder('poke-ball')).toBeUndefined();
    });
  });

  describe('a page that went while its player was getting ready', () => {
    /** A tab's own storage, which a reload leaves as it was. */
    const tab = () => {
      const items = new Map<string, string>();
      let now = 0;
      const storage = {
        getItem: (key: string) => items.get(key) ?? null,
        setItem: (key: string, value: string) => void items.set(key, value),
        removeItem: (key: string) => void items.delete(key),
      } as unknown as Storage;
      const page = () => {
        const wire = new FakeWire();
        const service = new FakeService();
        return { room: new FriendRoom(service, () => wire, keptByTheTab(() => storage, () => now)), wire, service };
      };
      return { page, later: (ms: number) => void (now += ms) };
    };

    it('is in the same room when it comes back, at the lab, and the friend who typed the code in is not alone', async () => {
      const { page } = tab();
      const before = page();
      await before.room.open('route-1', 'ME');
      await settle();
      expect(before.room.room?.code).toBe('BHRK');

      const after = page();
      expect(after.room.room).toBeNull();
      after.room.fromBefore();
      await settle();
      expect(after.room.room).toEqual(before.room.room);
      expect(after.wire.stood).toEqual(['lab']);
      expect(after.service.left).toEqual([]);
      after.wire.present([[ME, 'lab'], [ASH, 'lab']]);
      await settle();
      after.room.tick(1_000, 100);
      expect(after.room.friends().map(({ id }) => id)).toEqual([ASH]);
    });

    it('is in none it left, none a raid was going on in, and none past its hour', async () => {
      const left = tab();
      const one = left.page();
      await one.room.open('route-1', 'ME');
      one.room.leave();
      const afterLeaving = left.page();
      afterLeaving.room.fromBefore();
      expect(afterLeaving.room.room).toBeNull();

      const raiding = tab();
      const two = raiding.page();
      await two.room.open('route-1', 'ME');
      two.room.inRaid('route-1', { x: 1, y: 1 }, 'down');
      const afterTheRaid = raiding.page();
      afterTheRaid.room.fromBefore();
      expect(afterTheRaid.room.room).toBeNull();

      const old = tab();
      await old.page().room.open('route-1', 'ME');
      old.later(60 * 60 * 1_000);
      const tooLate = old.page();
      tooLate.room.fromBefore();
      expect(tooLate.room.room).toBeNull();
    });
  });

  describe('a page that went in the middle of the raid (two friends on their first night, 23 Dec 2026)', () => {
    const HELD: HeldRoom = { code: 'BHRK', mapId: 'route-1', role: 'guest', me: ME, hostName: 'ASH', seed: 7 };
    const backIn = (room: HeldRoom = HELD): { room: FriendRoom; wire: FakeWire; service: FakeService } => {
      const wire = new FakeWire();
      const service = new FakeService();
      const friends = new FriendRoom(service, () => wire);
      friends.backIn(room);
      return { room: friends, wire, service };
    };

    it('is back beside the friend, on the map and never at the lab, and asks the service for nothing new', async () => {
      const { room, wire, service } = backIn();
      expect(wire.stood).toEqual([]);
      expect(room.lookingFor).toBe('ASH');
      room.inRaid('route-1', { x: 4, y: 4 }, 'down');
      wire.present([[ME, mapPlace('route-1')], [ASH, mapPlace('route-1')]]);
      wire.move({ from: ASH, place: mapPlace('route-1'), path: [{ x: 5, y: 4 }], facing: 'down' });
      await settle();
      room.tick(1_000, 16);
      expect(wire.stood).toEqual(['map:route-1']);
      expect(room.news()?.line).toBe('BACK WITH ASH');
      expect(room.lookingFor).toBeNull();
      expect(room.figuresOn('route-1').map(({ name, tile }) => [name, tile])).toEqual([['ASH', { x: 5, y: 4 }]]);
      // Where they stand is said at once, to a friend who last heard it before the page went.
      room.tick(3_000, 16);
      expect(wire.sent.at(-1)?.path).toEqual([{ x: 4, y: 4 }]);
      expect(service.left).toEqual([]);
    });

    it('says somebody who went and came again is back', async () => {
      const { room, wire } = await inRoom();
      room.inRaid('route-1', { x: 1, y: 1 }, 'down');
      const ash = async (here: boolean, at: number): Promise<string | undefined> => {
        wire.present([[ME, mapPlace('route-1')], ...(here ? [[ASH, mapPlace('route-1')] as [string, RaidPlace]] : [])]);
        await settle();
        room.tick(at, 16);
        return room.news()?.line;
      };
      expect(await ash(true, 1_000)).toBeUndefined();
      // A line that drops for a moment is nobody's news.
      expect(await ash(false, 2_000)).toBeUndefined();
      expect(await ash(true, 3_000)).toBeUndefined();
      expect(await ash(false, 10_000)).toBeUndefined();
      expect(await ash(false, 10_000 + QUIET_FOR_MS)).toBe('ASH FELL ASLEEP');
      expect(await ash(true, 14_000)).toBe('ASH IS BACK');
      expect(room.nodding()).toEqual([]);
    });

    it('says so when nobody is there any more', async () => {
      const { room, wire } = backIn();
      room.inRaid('route-1', { x: 4, y: 4 }, 'down');
      wire.present([[ME, mapPlace('route-1')]]);
      await settle();
      room.tick(1_000, 16);
      expect(room.news()).toBeNull();
      room.tick(1_000 + LOOK_FOR_MS, 16);
      expect(room.news()?.line).toBe('ASH HAS GONE');
      expect(room.lookingFor).toBeNull();
      expect(backIn({ ...HELD, role: 'host', hostName: null }).room.lookingFor).toBe('YOUR FRIEND');
    });

    it('asks for the channel until it has it: a phone just woken has no line', async () => {
      const { room, wire } = backIn();
      wire.refuses = true;
      room.inRaid('route-1', { x: 4, y: 4 }, 'down');
      await settle();
      wire.refuses = false;
      room.tick(ROOM_RETRY_MS, 16);
      await settle();
      room.tick(ROOM_RETRY_MS * 3, 16);
      expect(wire.stood).toHaveLength(2);
      wire.present([[ME, mapPlace('route-1')], [ASH, mapPlace('route-1')]]);
      await settle();
      room.tick(ROOM_RETRY_MS * 3 + 16, 16);
      expect(room.news()?.line).toBe('BACK WITH ASH');
    });

    it('back in a fight, tells whoever is there where it stands and that it fights', async () => {
      const { room, wire } = backIn();
      room.fighting = 'wild';
      room.inRaid('route-1', { x: 4, y: 4 }, 'down');
      wire.present([[ME, mapPlace('route-1')], [ASH, mapPlace('route-1')]]);
      await settle();
      room.tickInFight(2_000, 16);
      room.tickInFight(4_000, 16);
      expect(wire.sent.at(-1)?.path).toEqual([{ x: 4, y: 4 }]);
      expect(wire.signals).toEqual([{ k: 'b', u: ME, b: 1, h: 0 }]);
      // Read once the fight is over: a fight has nowhere to say it.
      expect(room.news()).toBeNull();
      room.fighting = null;
      room.tick(5_000, 16);
      expect(room.news()?.line).toBe('BACK WITH ASH');
    });

    it('tells a friend who slept through the end of a fight that it is over', async () => {
      const { room, wire } = await inRoom();
      room.inRaid('route-1', { x: 1, y: 1 }, 'down');
      const ash = async (here: boolean, at: number): Promise<void> => {
        wire.present([[ME, mapPlace('route-1')], ...(here ? [[ASH, mapPlace('route-1')] as [string, RaidPlace]] : [])]);
        await settle();
        room.tick(at, 16);
      };
      const over = { k: 'b', u: ME, b: 0, h: 0 };
      await ash(true, 1_000);
      await ash(false, 2_000);
      wire.signals.length = 0;
      await ash(true, 3_000);
      expect(wire.signals).toContainEqual(over);
      // Asleep long enough to be said so, and back.
      await ash(false, 10_000);
      await ash(false, 10_000 + QUIET_FOR_MS);
      wire.signals.length = 0;
      await ash(true, 10_000 + QUIET_FOR_MS + 1_000);
      expect(wire.signals).toContainEqual(over);
      // Once, and not with every frame after.
      wire.signals.length = 0;
      await ash(true, 10_000 + QUIET_FOR_MS + 1_016);
      expect(wire.signals).not.toContainEqual(over);
    });

    it('reads a room back only if it is one', () => {
      expect(readHeldRoom(JSON.parse(JSON.stringify(HELD)))).toEqual(HELD);
      for (const bad of [undefined, null, 'BHRK', { ...HELD, code: 'BARK' }, { ...HELD, me: 'ME' }, { ...HELD, seed: '7' }, { ...HELD, role: 'king' }, { ...HELD, mapId: 4 }]) {
        expect(readHeldRoom(bad)).toBeNull();
      }
    });

    it('played on in another window, only its channel is left: they are still in the room', async () => {
      const { room, wire, service } = await inRoom();
      room.leave(true);
      expect(room.room).toBeNull();
      expect(wire.left).toBe(1);
      expect(service.left).toEqual([]);
    });
  });

  it('leaves the channel and the room at once when its raid ends', async () => {
    const { room, wire, service } = await inRoom();
    room.leave();
    expect(room.room).toBeNull();
    expect(wire.left).toBe(1);
    expect(service.left).toEqual(['BHRK']);
    room.leave();
    expect(service.left).toEqual(['BHRK']);
  });
});
