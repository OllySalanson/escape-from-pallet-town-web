import { describe, expect, it } from 'vitest';
import { ROOM_NOT_ANSWERING_LINE, friendChipLines, friendChipPing, type FriendChipFriend } from '../scenes/raidHud';
import { friendFoot } from '../ui/friendBlocks';
import { getWorldMap } from '../worldMap';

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

describe('RAID WITH A FRIEND’s room', () => {
  it('never has OK waiting on the way out of a room somebody has only just got into', () => {
    // Whoever made it is alone in it, and whoever joined it has heard of nobody yet, or of one.
    for (const friends of [0, 1]) {
      for (const touch of [false, true]) {
        const html = friendFoot({ held: true, friends, busy: false, map: undefined, said: undefined, link: false, touch });
        const buttons = html.match(/<button[^>]*>/g) ?? [];
        // The green one is the first of them, and what OK and ENTER do (`FriendRoomPage.hops`).
        expect(buttons[0]).toContain('data-hand="go"');
        expect(buttons[0]).not.toContain('is-quiet');
        expect(buttons.find((button) => button.includes('data-hand="leave"'))).toContain('is-quiet');
      }
    }
  });
});
