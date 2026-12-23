import { describe, expect, it } from 'vitest';
import { BLOCK, friendBlocks } from '../base/friendRoomArt';
import { ROOM_CODE_LETTERS, ROOM_SIZE } from '../raidRoom/roomCode';
import { roomRefused } from '../raidRoom/roomRefused';
import { BLOCK_NOTES, feetOf, friendFoot, friendPresses, friendRoomMarkup, onBlocksMarkup, spokenBlock, type FriendFootAsk, type OnABlock } from './friendBlocks';
import type { FigureSheet } from './roomFigures';

const SHEET: FigureSheet = { url: 'you.png', columns: 4, width: 16, height: 32, sheetHeight: 128, frame: (facing) => ['down', 'right', 'up', 'left'].indexOf(facing) * 4 };
const LAPTOP = friendBlocks({ width: 1280, height: 720, ratio: 1, world: 3, touch: false, blocks: ROOM_SIZE });
const FOOT: FriendFootAsk = { held: false, friends: 0, busy: false, map: undefined, said: undefined, link: false, touch: false };
const words = (markup: string): string => markup.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const deeds = (ask: Partial<FriendFootAsk>): readonly string[] => friendPresses({ ...FOOT, ...ask }).map(({ deed }) => deed);
const big = (ask: Partial<FriendFootAsk>): readonly string[] => friendPresses({ ...FOOT, ...ask }).filter(({ quiet }) => !quiet).map(({ word }) => word);
const sam: OnABlock = { id: 'sam', name: 'SAM', block: 0, you: true, gone: false, figure: SHEET, partner: SHEET };
const jo: OnABlock = { id: 'jo', name: 'JO', block: 1, you: false, gone: false, figure: SHEET, partner: SHEET };

describe('what there is to press', () => {
  it('is one thing before there is a room', () => {
    expect(big({})).toEqual(['MAKE A ROOM']);
    expect(deeds({})).toEqual(['make']);
  });

  it('is to go, in every room there is: whoever made it, and before anybody else is heard of', () => {
    // JO typed the code, it worked, and the big OK threw JO out again: the only button there was LEAVE (23 Dec 2026).
    for (const friends of [0, 1, 3]) {
      for (const link of [true, false]) {
        const [first] = friendPresses({ ...FOOT, held: true, friends, link });
        expect([first.word, first.key]).toEqual(["LET'S GO", 'ENTER']);
        expect(big({ held: true, friends, link })).toEqual(["LET'S GO"]);
      }
    }
  });

  it('never has LEAVE as the big one, or on the key of the big one', () => {
    for (const friends of [0, 1, 3]) {
      for (const link of [true, false]) {
        const leave = friendPresses({ ...FOOT, held: true, friends, link }).find(({ deed }) => deed === 'leave')!;
        expect(leave.quiet).toBe(true);
        expect(leave.key).toBe('DEL');
      }
    }
  });

  it('has a place for SEND A LINK, and nothing in it until there is a link to send', () => {
    expect(deeds({ held: true, link: true })).toEqual(['go', 'link', 'leave']);
    expect(deeds({ held: true, friends: 1, link: true })).toEqual(['go', 'link', 'leave']);
    expect(deeds({ held: true, friends: ROOM_SIZE - 1, link: true }), 'a full room').toEqual(['go', 'leave']);
    expect(deeds({ held: true })).toEqual(['go', 'leave']);
  });

  it('gives no two of them one key', () => {
    for (const friends of [0, 1, 3]) {
      const keys = friendPresses({ ...FOOT, held: true, friends, link: true }).map(({ key }) => key);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });
});

describe('what the foot says', () => {
  it('is only its buttons, unless there is something to say', () => {
    expect(words(friendFoot({ ...FOOT, touch: true }))).toBe('MAKE A ROOM');
    expect(words(friendFoot({ ...FOOT, held: true, friends: 1, touch: true }))).toBe("LET'S GO LEAVE");
  });

  it('never says that nobody is in', () => {
    for (const friends of [0, 1]) {
      expect(words(friendFoot({ ...FOOT, held: true, friends, link: true }))).not.toMatch(/nobody|waiting|yet/i);
    }
  });

  it('says no in a line, and names the map only where there is more than one', () => {
    expect(friendFoot({ ...FOOT, said: 'No room has that code.' })).toContain('role="status"');
    expect(friendFoot({ ...FOOT, map: 'GREYSTONE VALE' }).match(/data-map=/g)).toHaveLength(2);
    expect(friendFoot({ ...FOOT, held: true, map: 'GREYSTONE VALE' })).not.toContain('data-map=');
  });

  it('shows a key to a keyboard and none to a finger', () => {
    expect(friendFoot({ ...FOOT, held: true })).toContain('<kbd');
    expect(friendFoot({ ...FOOT, held: true, touch: true })).not.toContain('<kbd');
  });
});

describe('everybody on a block', () => {
  it('is somebody, whoever is with them, and their name', () => {
    const markup = onBlocksMarkup(LAPTOP, [sam, jo]);
    for (const part of ['one', 'other', 'name']) {
      expect(markup.match(new RegExp(`data-part="${part}"`, 'g')), part).toHaveLength(2);
    }
    expect(words(markup)).toBe('SAM JO');
    expect(markup.match(/is-you/g)).toHaveLength(1);
  });

  it('leaves only the name of somebody who has jumped, down at the hole they went by', () => {
    const [here, gone] = [onBlocksMarkup(LAPTOP, [jo]), onBlocksMarkup(LAPTOP, [{ ...jo, gone: true }])];
    expect(gone).not.toContain('data-part="one"');
    expect(words(gone)).toBe('JO');
    const up = (markup: string): number => Number(/class="friend-name[^>]*--y:(-?\d+)/.exec(markup)![1]);
    expect(up(gone)).toBeGreaterThan(up(here));
  });

  it('puts two long names side by side at different heights, so both are read, and short ones level over their heads', () => {
    const heights = (...names: readonly string[]): readonly number[] =>
      [...onBlocksMarkup(LAPTOP, names.map((name, block) => ({ ...jo, id: name, name, block }))).matchAll(/class="friend-name[^>]*--y:(-?\d+)/g)].map(([, y]) => Number(y));
    expect(new Set(heights('SAM', 'JO', 'MEG', 'AL')).size).toBe(1);
    const long = heights('PROFESSOR', 'WILHELMINA', 'BARTHOLOMW', 'JACQUELINE');
    expect(long.slice(1).every((height, at) => Math.abs(height - long[at]) >= 11)).toBe(true);
    // Never higher than there is room for over a block.
    expect(Math.max(...long) - Math.min(...long)).toBe(12);
  });

  it('has your partner off on a block of its own while it plays, and you in the middle of yours', () => {
    const { one, other } = feetOf(LAPTOP, { ...sam, partnerBlock: 2 });
    expect(one.x).toBe(LAPTOP.blocks[0].x + BLOCK.wide / 2);
    expect(other.x).toBe(LAPTOP.blocks[2].x + BLOCK.wide / 2);
    expect(feetOf(LAPTOP, { ...sam, partnerBlock: 0 })).toEqual(feetOf(LAPTOP, sam));
  });

  it('escapes a name', () => {
    expect(onBlocksMarkup(LAPTOP, [{ ...jo, name: '<b>' }])).not.toContain('<b><');
  });

  it('is said to somebody who cannot see it', () => {
    expect(spokenBlock('B', jo)).toBe('B: JO');
    expect(spokenBlock('B', { ...jo, gone: true })).toBe('B: JO, on the raid');
    expect(spokenBlock(undefined, undefined)).toBe('No letter yet');
  });
});

describe('the whole of it', () => {
  const page = (foot: Partial<FriendFootAsk>): string => friendRoomMarkup(LAPTOP, { you: SHEET, partner: SHEET }, { ...FOOT, ...foot });

  it('has a block and a note to every place in a room', () => {
    expect(page({}).match(/data-block=/g)).toHaveLength(ROOM_SIZE);
    expect(BLOCK_NOTES).toHaveLength(ROOM_SIZE);
    expect(new Set(BLOCK_NOTES).size).toBe(ROOM_SIZE);
  });

  it('has a line to type in on a phone, which has no keyboard without one, and only while there is a code to type', () => {
    expect(page({ touch: true })).toContain('data-room-line');
    expect(page({ touch: true, held: true })).not.toContain('data-room-line');
    expect(page({})).not.toContain('data-room-line');
  });

  it('has keys no code can hold for what is not a letter', () => {
    const keys = [0, 1].flatMap((friends) => friendPresses({ ...FOOT, held: true, friends, link: true }).map(({ key }) => key));
    expect(keys.filter((key) => ROOM_CODE_LETTERS.includes(key))).toEqual([]);
  });
});

describe('a friend’s room this save cannot be in', () => {
  it('is on a map it has not opened, or one the game has not got; and says which', () => {
    expect(roomRefused('greystone-vale', ['greystone-vale'])).toBeUndefined();
    expect(roomRefused('route-1', ['greystone-vale'])).toBe('That room is on ROUTE 1, which you cannot jump into yet.');
    expect(roomRefused('the-moon', ['greystone-vale'])).toBe('That room is on a map this game does not have.');
  });
});
