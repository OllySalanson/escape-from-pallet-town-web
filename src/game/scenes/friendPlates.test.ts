import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

const room = vi.hoisted(() => ({
  saying: null as string | null,
  carried: [] as unknown[],
  landings: null as object | null,
  amy: { x: 10, y: 10 },
  /** AMY has gone, like this, and is still to be seen. */
  going: null as { lift: number; fade: number; waving: boolean; sleeping: boolean } | null,
  went: [] as string[],
}));

vi.mock('../raidRoom/friendRoom', () => ({
  friendRoom: () => ({
    landings: room.landings,
    room: { code: 'BCDF', mapId: 'floodplain-relay' },
    carry: (partner: unknown) => void room.carried.push(partner),
    moved: () => undefined,
    tick: () => undefined,
    talk: { saying: () => room.saying },
    figuresOn: () => (room.going ? [] : [AMY()]),
    goingOn: () => (room.going ? [{ figure: AMY(), pose: room.going, how: 'home' }] : []),
    takeWent: () => room.went.splice(0),
  }),
}));

const AMY = () => ({ id: 'amy', place: 'floodplain-relay', tile: room.amy, toward: null, progress: 0, facing: 'down', name: 'AMY' });

import { FriendLandings } from '../raidRoom/friendLanding';
import { WorldScene } from './WorldScene';

interface Drawn {
  readonly name: string;
  readonly speaking?: boolean;
  readonly saying?: string;
  readonly facing: string;
  readonly waving?: boolean;
  readonly lift?: number;
  readonly heelLift?: number;
  readonly fade?: number;
}

/**
 * A friend walked on to this player's own tile in a raid room: the friend's
 * name plate over the head they share read as this player's own
 * (the raid half of playtest 48 finding 6, which the harbour already fixed).
 */
function friendsOnOneTile(party: unknown[] = [], landings = new FriendLandings()) {
  room.landings = landings;
  const calls: { figures: Drawn[]; self: unknown }[] = [];
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  const player = { x: 160, y: 156 };
  Object.assign(scene as object, {
    friendFigures: {
      update: (figures: Drawn[], self: unknown) => calls.push({ figures, self }),
    },
    currentMap: { id: 'floodplain-relay' },
    currentTile: { x: 10, y: 10 },
    facing: 'down',
    time: { now: 1000 },
    player,
    party: { pokemon: party },
    settleRoomLoot: () => undefined,
    talkInTheRoom: () => undefined,
    drawPings: () => undefined,
    openRoomDoors: () => undefined,
    surveyWithFriends: () => undefined,
  });
  const updateFriend = (scene as unknown as { updateFriend(delta: number): void }).updateFriend.bind(scene);
  return { updateFriend, calls, player, scene };
}

describe('a friend who goes (two friends on their first night, 23 Dec 2026)', () => {
  it('is drawn going, their partner with them, and this player\'s own partner is glad of whoever got home', () => {
    room.saying = null;
    const { updateFriend, calls, scene } = friendsOnOneTile();
    const hops: string[] = [];
    Object.assign(scene as object, { partner: { hop: () => hops.push('hop') } });
    room.going = { lift: 40, fade: 1, waving: false, sleeping: false };
    room.went = ['home'];
    updateFriend(16);
    updateFriend(16);
    room.going = null;
    expect(calls[0].figures).toEqual([expect.objectContaining({ name: 'AMY', lift: 40, heelLift: 40, fade: 1 })]);
    expect(hops).toEqual(['hop']);
  });
});

describe('a friend on this player\'s tile in a raid room', () => {
  it('draws the friends knowing where this player stands, so a shared head is not named', () => {
    room.saying = null;
    const { updateFriend, calls, player } = friendsOnOneTile();
    updateFriend(16);
    expect(calls[0].self).toBe(player);
    expect(calls[0].figures[0]).toMatchObject({ name: 'AMY' });
    expect(calls[0].figures[0].speaking).toBeUndefined();
  });

  it('says a quick phrase in a bubble over their head, as the harbour does, and never on their name', () => {
    room.saying = 'OVER HERE!';
    const { updateFriend, calls } = friendsOnOneTile();
    updateFriend(16);
    expect(calls[0].figures[0]).toMatchObject({ name: 'AMY', saying: 'OVER HERE!' });
  });

  it("tells the room who walks at this player's heel, and nobody once the party has fainted (the captain, 1 Dec 2026)", () => {
    room.carried = [];
    const lead = { isFainted: false, shiny: true, base: { id: 'pikachu' } };
    friendsOnOneTile([lead]).updateFriend(16);
    expect(room.carried).toEqual([{ species: 'pikachu', shiny: true }]);
    lead.isFainted = true;
    friendsOnOneTile([lead]).updateFriend(16);
    expect(room.carried.at(-1)).toBeNull();
  });
});

describe('a friend who has just come down beside this player (23 Dec 2026)', () => {
  it('is stood there with a hand up, turned to this player, when they were there first', () => {
    room.saying = null;
    room.amy = { x: 11, y: 10 };
    const { updateFriend, calls } = friendsOnOneTile();
    updateFriend(16);
    expect(calls[0].figures[0]).toMatchObject({ name: 'AMY', facing: 'left', waving: true, lift: 0 });
  });

  it('is only where they walk once they have said hello', () => {
    room.saying = null;
    room.amy = { x: 11, y: 10 };
    const landings = new FriendLandings();
    landings.see(['amy'], 1000 - 60_000, () => false);
    const { updateFriend, calls } = friendsOnOneTile([], landings);
    updateFriend(16);
    expect(calls[0].figures[0].facing).toBe('down');
    expect(calls[0].figures[0].waving).toBeUndefined();
  });
});
