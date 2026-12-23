import { describe, expect, it } from 'vitest';
import { ROOM_NOT_ANSWERING_LINE, friendChipLines, friendChipPing, type FriendChipFriend } from '../scenes/raidHud';
import { getWorldMap } from '../worldMap';
import { friendRoomView, friendStatusLine } from '../hub/friendRoomView';

describe('the friend chip', () => {
  const ash: FriendChipFriend = { name: 'ASH', atLab: false, heading: 'NE', distance: 14, elsewhere: null };
  const chip = (friends: readonly FriendChipFriend[], news: { name: string; came: boolean } | null = null) =>
    friendChipLines({ code: 'BHRK', news, friends });

  it('is the code to read out while nobody else is in', () => {
    expect(chip([])).toEqual(['ROOM BHRK: JUST YOU']);
    expect(chip([{ ...ash, atLab: true }])).toEqual(['ASH GETTING READY']);
    expect(chip([{ ...ash, atLab: true, home: true }])).toEqual(['ASH IS HOME']);
    // And not in the same breath as the news of it.
    expect(friendChipLines({ code: 'BHRK', news: { name: 'ASH', came: false, line: 'ASH GOT HOME!' }, friends: [{ ...ash, atLab: true, home: true }] })).toEqual(['ASH GOT HOME!']);
  });

  it('says the room has closed, once it has under this raid, rather than a code nobody can join', () => {
    expect(friendChipLines({ code: 'BHRK', standing: 'closed', news: null, friends: [] })).toEqual(['ROOM CLOSED']);
    expect(friendChipLines({ code: 'BHRK', standing: 'offline', news: null, friends: [] })).toEqual(['NO CONNECTION']);
    // A player whose page went is told who is being looked for, never a code nobody needs.
    expect(friendChipLines({ code: 'BHRK', looking: 'ASH', news: null, friends: [] })).toEqual(['FINDING ASH']);
  });

  it('says the room is not answering above everything else, for as long as a piece waits on it', () => {
    const ash: FriendChipFriend = { name: 'ASH', atLab: false, heading: 'NE', distance: 14, elsewhere: null };
    expect(friendChipLines({ code: 'BHRK', standing: 'not-answering', news: null, friends: [ash] })).toEqual([
      ROOM_NOT_ANSWERING_LINE,
      'ASH NE 14',
    ]);
    expect(friendChipLines({ code: 'BHRK', standing: 'not-answering', news: null, friends: [] })).toEqual([ROOM_NOT_ANSWERING_LINE]);
  });

  it('says who came and who went, before anything else', () => {
    expect(chip([ash], { name: 'ASH', came: true })).toEqual(['ASH IS IN THE ROOM']);
    expect(chip([], { name: 'ASH', came: false })).toEqual(['ASH LEFT THE RAID']);
    expect(chip([{ ...ash, name: 'BEA' }], { name: 'ASH', came: false })).toEqual(['ASH LEFT THE RAID', 'BEA NE 14']);
  });

  it('says who is asleep and which way they lie, once, and not beside the news of it', () => {
    expect(chip([{ ...ash, asleep: true }])).toEqual(['ASH ASLEEP NE 14']);
    expect(chip([{ ...ash, asleep: true, heading: null, distance: null }])).toEqual(['ASH ASLEEP']);
    expect(friendChipLines({ code: 'BHRK', news: { name: 'ASH', came: false, line: 'ASH FELL ASLEEP' }, friends: [{ ...ash, asleep: true }] })).toEqual(['ASH FELL ASLEEP']);
  });

  it('says where each friend is in the hunter chip’s own words, a line each', () => {
    expect(chip([ash])).toEqual(['ASH NE 14']);
    expect(chip([{ ...ash, distance: 1 }])).toEqual(['ASH BESIDE YOU']);
    expect(chip([{ ...ash, distance: null, elsewhere: 'indoors' }])).toEqual(['ASH INDOORS NE']);
    expect(chip([{ ...ash, heading: null, distance: null }])).toEqual(['ASH ON THE MAP']);
    expect(chip([{ ...ash, atLab: true }, { ...ash, name: 'BEA', heading: 'S', distance: 3 }])).toEqual(['ASH GETTING READY', 'BEA S 3']);
    expect(chip([{ ...ash, fighting: 'hunter' }, { ...ash, name: 'BEA', fighting: 'wild' }])).toEqual(['ASH FIGHTS THE HUNTER', 'BEA IN A FIGHT']);
    expect(chip([{ ...ash, ping: { heading: 'SE', distance: 9, elsewhere: null } }])).toEqual(['ASH PING SE 9']);
    expect(friendChipLines({ code: 'BHRK', news: { name: '', came: true, line: 'ASH: THANKS!' }, friends: [ash] })).toEqual(['ASH: THANKS!', 'ASH NE 14']);
  });
});

describe('a friend’s ping on a map with insides', () => {
  // The Floodplain's rooms are laid east of the outdoors on the same grid, so
  // the steps across that grid from the landing to a room are no walk at all.
  const map = getWorldMap('floodplain-relay');
  const areas = map.areas!;
  const outdoors = areas[0].rect;
  const room = areas[1].rect;
  const standing = { x: outdoors.x + 5, y: outdoors.y + 5 };
  const inTheRoom = { x: room.x + 1, y: room.y + 1 };
  const chip = (ping: FriendChipFriend['ping']) =>
    friendChipLines({
      code: 'BHRK',
      news: null,
      friends: [{ name: 'ASH', atLab: false, heading: 'E', distance: 3, elsewhere: null, ping }],
    });

  it('says a ping in a room is indoors and which way the door is, never a count of grid tiles', () => {
    const ping = friendChipPing(areas, standing, inTheRoom, 'NE');
    expect(ping).toEqual({ heading: 'NE', distance: null, elsewhere: 'indoors' });
    expect(chip(ping)).toEqual(['ASH PING INDOORS NE']);
  });

  it('says a ping outdoors from inside a room is outdoors', () => {
    expect(chip(friendChipPing(areas, inTheRoom, standing, 'S'))).toEqual(['ASH PING OUTDOORS S']);
  });

  it('counts the steps to a ping on the player’s own place', () => {
    const near = { x: standing.x + 2, y: standing.y + 3 };
    expect(chip(friendChipPing(areas, standing, near, 'SE'))).toEqual(['ASH PING SE 5']);
    expect(chip(friendChipPing(undefined, standing, near, 'SE'))).toEqual(['ASH PING SE 5']);
  });
});

describe('the lab’s raid-with-a-friend screen', () => {
  const base = { friendLine: '', maps: [{ mapId: 'floodplain-relay', name: 'Floodplain Relay' }], name: 'ME', busy: false, typed: '' };

  it('offers a room on every map the save can drop into, and a code to type', () => {
    const html = friendRoomView({ ...base, room: null });
    expect(html).toContain('data-room-map="floodplain-relay"');
    expect(html).toContain('data-room-form');
    // The box takes a paste whole and the code is tidied out of it as it
    // lands (`typedRoomCode`): a four-letter limit cut ' BHRK' to ' BHR'
    // before anything could tidy it (break-it test, 23 Nov 2026).
    expect(html).not.toContain('maxlength');
  });

  // The captain, 25 Nov 2026: no advice lines slapped on a screen. How a
  // shared raid plays is learnt by playing one, not from a box of rules.
  it('carries no box of rules about how a shared raid plays', () => {
    const html = friendRoomView({ ...base, room: null });
    expect(html).not.toContain('Together, apart');
    expect(html).not.toContain('The loot goes to whoever steps on it first');
  });

  it('asks for a name before anything else', () => {
    const html = friendRoomView({ ...base, room: null, name: null });
    expect(html).not.toContain('data-room-map');
    expect(html).toContain('THE BOLTHOLE');
    // Walking in never asked (the phone hunt, 6 Dec 2026): the sign outside
    // it does (`BaseScene.readKnockSign`), and so does the board this is read on.
    expect(html).toContain('The sign outside THE BOLTHOLE asks for one');
    expect(html).not.toContain('Walk into THE BOLTHOLE');
  });

  it('shows a held room’s code and the friend’s line, with no directions slapped under them', () => {
    const html = friendRoomView({
      ...base,
      room: { code: 'BHRK', mapName: 'Floodplain Relay', hostName: 'ASH' },
      friendLine: friendStatusLine([{ name: 'ASH', place: 'lab' }], 'Floodplain Relay'),
    });
    expect(html).toContain('BHRK');
    expect(html).toContain('ASH’s room');
    expect(html).toContain('ASH is getting ready.');
    expect(html).not.toContain('RAID ARENA');
    expect(html).not.toContain('data-room-prepare');
    expect(html).toContain('data-room-leave');
  });

  it('never has OK waiting on the way out of a room somebody has only just got into', () => {
    for (const hostName of [null, 'ASH']) {
      const html = friendRoomView({ ...base, room: { code: 'BHRK', mapName: 'Route 1', hostName } });
      const waiting = /<button[^>]*data-cursor-start[^>]*>/.exec(html)?.[0] ?? '';
      expect(waiting).toContain('data-back');
      expect(html).not.toMatch(/data-room-leave[^>]*data-cursor-start/);
    }
  });

  it('says who else is in the room held', () => {
    expect(friendStatusLine([], 'Route 1')).toBe('Nobody else is in yet.');
    expect(friendStatusLine([{ name: 'ASH', place: 'map:route-1' }], 'Route 1')).toBe('ASH is already on Route 1.');
    const three = ['ASH', 'BEA', 'CY'].map((name) => ({ name, place: 'lab' as const }));
    expect(friendStatusLine(three, 'Route 1')).toBe('ASH is getting ready. BEA is getting ready. CY is getting ready. The room is full.');
  });
});
