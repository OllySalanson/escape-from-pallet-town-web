import { describe, expect, it } from 'vitest';
import { FriendLink, LINK_KEPT_MS, linkHash, linkSecret, readLinkHash, readLinkWord, type LinkWire, type LinkWord } from './friendLink';
import { friendLinksOn } from './friendLinkPage';

const SECRET = 'abcdefghijklmnopqrstuv';

/** Two games on one line: what one says the other hears, at once and whenever they join. */
function line() {
  const ends: { word: LinkWord | null; heard: ((word: unknown) => void) | null }[] = [];
  const wireFor = (secret: string): LinkWire => {
    expect(secret).toBe(SECRET);
    const end: (typeof ends)[number] = { word: null, heard: null };
    ends.push(end);
    const others = () => ends.filter((each) => each !== end);
    return {
      join(heard) {
        end.heard = heard;
        others().forEach(({ word }) => word && heard(word));
      },
      say(word) {
        end.word = word;
        others().forEach(({ heard }) => heard?.(JSON.parse(JSON.stringify(word))));
      },
      leave() {
        ends.splice(ends.indexOf(end), 1);
        ends.forEach(({ heard }) => heard?.(null));
      },
    };
  };
  return { ends, wireFor };
}

function store(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  const kept = new Map<string, string>();
  return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => void kept.set(key, value), removeItem: (key) => void kept.delete(key) };
}

function two() {
  const { ends, wireFor } = line();
  const at = { now: 1_000, mission: 1 as number | null, room: 'BCDF' as string | null };
  const host = (kept = store()) => ({ store: kept, wireFor, mission: () => at.mission, room: () => at.room, now: () => at.now, secret: () => SECRET });
  const sam = new FriendLink(host());
  const jos = store();
  const jo = new FriendLink(host(jos));
  return { ends, at, sam, jo, again: () => new FriendLink(host(jos)) };
}

describe('a link sent to a friend', () => {
  it('shows whoever sent it how far the friend has got, and the friend who is waiting and where', () => {
    const { at, sam, jo } = two();
    const hash = sam.send('SAM');
    expect(sam.sent).toBe(true);
    expect(sam.friendsMission).toBeNull();
    expect(jo.open(hash)).toBe(true);
    expect(sam.friendsMission).toBe(1);
    expect(jo.from).toBe('SAM');
    expect(jo.waiting).toEqual({ name: 'SAM', room: 'BCDF' });
    at.mission = 2;
    jo.beat();
    expect(sam.friendsMission).toBe(2);
  });

  it('says nobody is waiting once they have left their room, and has nobody coming once the friend has gone', () => {
    const { at, sam, jo } = two();
    jo.open(sam.send('SAM'));
    at.room = null;
    sam.beat();
    expect(jo.waiting).toBeNull();
    expect(jo.from).toBe('SAM');
    jo.done();
    expect(sam.friendsMission).toBeNull();
    expect(jo.from).toBeNull();
  });

  it('is still held after the page is loaded again, for a day', () => {
    const { at, sam, jo, again } = two();
    jo.open(sam.send('SAM'));
    expect(again().from).toBe('SAM');
    at.now += LINK_KEPT_MS + 1;
    expect(again().from).toBeNull();
    jo.beat();
    expect(jo.from).toBeNull();
  });

  it('puts two things on the line and no more: a mission, and a room', () => {
    const { ends, sam, jo } = two();
    jo.open(sam.send('SAM'));
    expect(ends.map(({ word }) => word)).toEqual([{ room: 'BCDF' }, { mission: 1 }]);
  });

  it('is not somebody opening their own', () => {
    const { sam } = two();
    expect(sam.open(sam.send('SAM'))).toBe(false);
    expect(sam.sent).toBe(true);
  });
});

describe('what comes in from outside', () => {
  it('is a link whole, or nothing', () => {
    expect(readLinkHash(linkHash(SECRET, 'SAM L.'))).toEqual({ secret: SECRET, from: 'SAM L.' });
    for (const bad of ['', '#friend=', `#friend=${SECRET}`, `#friend=${SECRET}.`, `#friend=short.SAM`, `#friend=${SECRET}.%E0%A4%A`, `#friend=${SECRET}.${'%20'.repeat(3)}`]) {
      expect(readLinkHash(bad), bad).toBeNull();
    }
  });

  it('never puts more in a name than a name holds', () => {
    const from = readLinkHash(linkHash(SECRET, '<b>SAM</b> & a lot more'))?.from ?? '';
    expect(from).not.toMatch(/[<>&]/);
    expect(from.length).toBeLessThanOrEqual(10);
  });

  it('is a word whole, or nothing', () => {
    expect(readLinkWord({ mission: 3, name: 'JO' })).toEqual({ mission: 3 });
    expect(readLinkWord({ room: null })).toEqual({ room: null });
    for (const bad of [null, 'BCDF', {}, { mission: 0 }, { mission: 1.5 }, { mission: 1e9 }, { mission: '2' }, { room: 'AEIO' }, { room: '<b>' }]) {
      expect(readLinkWord(bad)).toBeNull();
    }
  });

  it('is a secret nobody could guess, and never the same one twice', () => {
    const some = new Set(Array.from({ length: 50 }, linkSecret));
    expect(some.size).toBe(50);
    for (const secret of some) {
      expect(secret).toMatch(/^[A-Za-z0-9_-]{22}$/);
    }
  });
});

describe('links, switched off', () => {
  it('are off for everybody who plays, whatever the address says, and on only where a test asks by name', () => {
    expect(friendLinksOn('off', '?link=on')).toBe(false);
    expect(friendLinksOn('off', '?harbour=local&link=on')).toBe(false);
    expect(friendLinksOn('off', '?harbour=live&link=on')).toBe(false);
    expect(friendLinksOn('pixels', '?testmode=pixels&harbour=local')).toBe(false);
    expect(friendLinksOn('pixels', '?testmode=pixels&link=on')).toBe(false);
    expect(friendLinksOn('pixels', '?testmode=pixels&harbour=local&link=on')).toBe(true);
  });
});
