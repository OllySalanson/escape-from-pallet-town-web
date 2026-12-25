import { afterEach, describe, expect, it, vi } from 'vitest';

const signIn = vi.hoisted(() => ({
  currentPlayer: vi.fn<() => Promise<string | null>>(),
  signInAsPlayer: vi.fn(),
  rpc: vi.fn(),
}));
vi.mock('../maker/playerSignIn', () => ({
  currentPlayer: signIn.currentPlayer,
  signInAsPlayer: signIn.signInAsPlayer,
}));
vi.mock('../maker/supabaseClient', () => ({
  supabase: () => Promise.resolve({ rpc: signIn.rpc }),
}));
const gaveUp = vi.hoisted((): string[] => []);
vi.mock('../console/playerName', async (original) => ({
  ...(await original<typeof PlayerName>()),
  giveUpPlayerName: (name: string) => void gaveUp.push(name),
}));

import type * as PlayerName from '../console/playerName';
import { AWAY_TICK_MS, HarbourSession, LOCAL_TAKEN_KEY, liveIdentity, localIdentity, locallyTaken, placeFor, type HarbourIdentity } from './harbour';
import { AWAY_GRACE_MS, LEAVE_AFTER_MS, type HarbourWire } from './harbourLink';
import type { HarbourPlace } from './harbourProtocol';
import { harbourMode, membersOf } from './harbourWire';

const ME = '11111111-1111-4111-8111-111111111111';

class QuietWire implements HarbourWire {
  public joins: [string | null, HarbourPlace | null][] = [];
  public stood: (HarbourPlace | null)[] = [];
  public left = 0;
  public join(as: string | null, place: HarbourPlace | null): Promise<boolean> {
    this.joins.push([as, place]);
    return Promise.resolve(true);
  }
  public standIn(place: HarbourPlace | null): void {
    this.stood.push(place);
  }
  public send(): void {}
  public nudge(): void {}
  public names(): Promise<ReadonlyMap<string, string>> {
    return Promise.resolve(new Map());
  }
  public leave(): Promise<void> {
    this.left += 1;
    return Promise.resolve();
  }
}

const settle = async () => {
  for (let turn = 0; turn < 4; turn += 1) await new Promise((resolve) => setTimeout(resolve, 0));
};

describe('where the shared harbour has the player', () => {
  it('shares the yard and the keepers rooms, and keeps each house its owner', () => {
    expect(placeFor('yard', ME)).toBe('yard');
    expect(placeFor('pokemon-centre', null)).toBe('pokemon-centre');
    expect(placeFor('home', ME)).toBe(`house:${ME}`);
    expect(placeFor('home-upstairs', ME)).toBe(`house:${ME}:up`);
    // Nobody can be in the house of a player nobody can see.
    expect(placeFor('home', null)).toBeNull();
    // A visitor stands in the owner's house, which is where the owner sees them.
    const AMY = '22222222-2222-4222-8222-222222222222';
    expect(placeFor({ visiting: AMY, upstairs: false }, ME)).toBe(`house:${AMY}`);
    expect(placeFor({ visiting: AMY, upstairs: true }, null)).toBe(`house:${AMY}:up`);
  });

  it('watches until a name is given, then is seen as the player the name was written for', async () => {
    const asked: string[] = [];
    const identity: HarbourIdentity = {
      seenAs: (name) => {
        asked.push(name);
        return Promise.resolve(ME);
      },
    };
    const wire = new QuietWire();
    const session = new HarbourSession(wire, identity);
    session.stand('yard', { x: 16, y: 13 }, 'up', null);
    await settle();
    expect(wire.joins).toEqual([[null, null]]);
    session.stand('home', { x: 7, y: 8 }, 'up', 'OLLY');
    await settle();
    expect(asked).toEqual(['OLLY']);
    expect(session.seenAs).toBe(ME);
    expect(wire.joins.at(-1)).toEqual([ME, `house:${ME}`]);
    // The same name again is not written again.
    session.stand('yard', { x: 26, y: 11 }, 'down', 'OLLY');
    await settle();
    expect(asked).toEqual(['OLLY']);
  });

  it('joins the channel again under a new name, so everybody else asks for it', async () => {
    const wire = new QuietWire();
    const session = new HarbourSession(wire, { seenAs: () => Promise.resolve(ME) });
    session.stand('yard', { x: 16, y: 13 }, 'up', 'OLLY');
    await settle();
    const left = wire.left;
    const joins = wire.joins.length;
    // Out of the console's "Change name", back in the house.
    session.stand('home-upstairs', { x: 8, y: 5 }, 'left', 'OLLIE');
    await settle();
    expect(wire.left).toBe(left + 1);
    expect(wire.joins.slice(joins)).toEqual([[ME, `house:${ME}:up`]]);
    // The same name again joins nothing.
    session.stand('home-upstairs', { x: 8, y: 5 }, 'left', 'OLLIE');
    await settle();
    expect(wire.left).toBe(left + 1);
  });

  it('stays watching when the database will not take the name', async () => {
    const wire = new QuietWire();
    const session = new HarbourSession(wire, { seenAs: () => Promise.resolve(null) });
    session.stand('yard', { x: 16, y: 13 }, 'up', 'OLLY');
    await settle();
    expect(session.seenAs).toBeNull();
    expect(wire.joins).toEqual([[null, null]]);
  });

  it('asks again at the next door when nobody answered the first time', async () => {
    const wire = new QuietWire();
    const answers = [null, ME];
    const asked: string[] = [];
    const session = new HarbourSession(wire, {
      seenAs: (name) => {
        asked.push(name);
        return Promise.resolve(answers.shift() ?? null);
      },
    });
    session.stand('yard', { x: 16, y: 13 }, 'up', 'OLLY');
    await settle();
    expect(session.seenAs).toBeNull();
    session.stand('pokemon-centre', { x: 5, y: 8 }, 'up', 'OLLY');
    await settle();
    expect(session.seenAs).toBe(ME);
    // Answered, it is not asked again.
    session.stand('yard', { x: 16, y: 13 }, 'up', 'OLLY');
    await settle();
    expect(asked).toEqual(['OLLY', 'OLLY']);
  });
});

describe('a player whose scene has gone', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('is taken off everybody else\'s screens, then off the channel, with no scene left to tick the link', async () => {
    vi.useFakeTimers();
    const wire = new QuietWire();
    const session = new HarbourSession(wire, { seenAs: () => Promise.resolve(ME) });
    session.stand('yard', { x: 16, y: 13 }, 'up', 'OLLY');
    await vi.advanceTimersByTimeAsync(0);
    session.tick(5_000, 16);
    expect(wire.stood).not.toContain(null);
    // Joined to watch, then again as the player once the name was written.
    const left = wire.left;
    // Into the Raid Arena's loadout: the base scene has gone, and nothing ticks the link but the session.
    session.away();
    await vi.advanceTimersByTimeAsync(AWAY_GRACE_MS - AWAY_TICK_MS);
    expect(wire.stood).not.toContain(null);
    await vi.advanceTimersByTimeAsync(AWAY_TICK_MS);
    expect(wire.stood.at(-1)).toBeNull();
    expect(wire.left).toBe(left);
    await vi.advanceTimersByTimeAsync(LEAVE_AFTER_MS);
    expect(wire.left).toBe(left + 1);
    // Nothing more is ticked once it has left.
    expect(vi.getTimerCount()).toBe(0);
  });

  it('stops keeping the clock once a scene stands the player somewhere again', async () => {
    vi.useFakeTimers();
    const wire = new QuietWire();
    const session = new HarbourSession(wire, { seenAs: () => Promise.resolve(ME) });
    session.stand('yard', { x: 16, y: 13 }, 'up', 'OLLY');
    await vi.advanceTimersByTimeAsync(0);
    session.tick(5_000, 16);
    const left = wire.left;
    // Through a door: the old scene goes, the new one stands the player in the room.
    session.away();
    session.stand('oaks-lab', { x: 6, y: 11 }, 'up', 'OLLY');
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(AWAY_GRACE_MS + LEAVE_AFTER_MS);
    expect(wire.stood).not.toContain(null);
    expect(wire.left).toBe(left);
  });
});

describe('which wire a page uses', () => {
  it('is the live project for players, and never the live project for an automated check', () => {
    // The published game: live.
    expect(harbourMode('off', '', false)).toBe('live');
    expect(harbourMode('off', '?harbour=local', false)).toBe('live');
    // Test mode, from the URL or a `VITE_EPTW_TEST_MODE` build: never live.
    expect(harbourMode('logic', '?testmode=1', false)).toBe('off');
    expect(harbourMode('logic', '?testmode=1', true)).toBe('off');
    expect(harbourMode('pixels', '?testmode=pixels&harbour=local', true)).toBe('local');
    expect(harbourMode('logic', '?testmode=1&harbour=live', true)).toBe('off');
    expect(harbourMode('logic', '?harbour=live', false)).toBe('off');
  });

  it('keeps a development page out of the live harbour unless its URL asks for it by name', () => {
    // `npm run dev` at a plain URL is a tester's real-speed pass, not a player.
    expect(harbourMode('off', '', true)).toBe('off');
    expect(harbourMode('off', '?harbour=local', true)).toBe('off');
    expect(harbourMode('off', '?harbour=live', true)).toBe('live');
  });

  it("reads who is present off Realtime's presence state, keeping only players and places", () => {
    const members = membersOf({
      [ME]: [{ p: 'yard', presence_ref: 'a' }],
      'not-a-player': [{ p: 'yard' }],
      '22222222-2222-4222-8222-222222222222': [{ p: 'the moon' }],
    });
    expect([...members]).toEqual([[ME, 'yard']]);
  });
});

describe('who the live harbour sees this browser as', () => {
  afterEach(() => {
    vi.resetAllMocks();
    gaveUp.length = 0;
  });

  // A named player with no session was stopped mid-walk by the bot check, which
  // held every key for up to two minutes (the harbour bug hunt of 10 Nov 2026,
  // finding 1): walking about signed them in. Signing in is for sending.
  it('only watches a browser that is not signed in, and never draws the bot check to sign it in', async () => {
    signIn.currentPlayer.mockResolvedValue(null);
    await expect(liveIdentity('watch').seenAs('ASH')).resolves.toBeNull();
    expect(signIn.signInAsPlayer).not.toHaveBeenCalled();
    expect(signIn.rpc).not.toHaveBeenCalled();
  });

  it('watches when the session cannot be read at all', async () => {
    signIn.currentPlayer.mockRejectedValue(new Error('offline'));
    await expect(liveIdentity('watch').seenAs('ASH')).resolves.toBeNull();
  });

  it('sees a browser that is signed in already, and writes its house', async () => {
    signIn.currentPlayer.mockResolvedValue(ME);
    signIn.rpc.mockResolvedValue({ data: 'claimed', error: null });
    await expect(liveIdentity('watch').seenAs('ASH')).resolves.toBe(ME);
    expect(signIn.signInAsPlayer).not.toHaveBeenCalled();
    expect(signIn.rpc).toHaveBeenCalledWith('name_my_house', { player_name: 'ASH' });
  });

  // The mate on nobody's knock list (28 Nov 2026): 'taken' is an answer, not an
  // error, and it was kept as a house written, so the player walked about as
  // seen in their own game with no house in the harbour.
  it("only watches under a name somebody else's house has, gives the name up, and asks the database again next time", async () => {
    signIn.currentPlayer.mockResolvedValue(ME);
    signIn.rpc.mockResolvedValue({ data: 'taken', error: null });
    await expect(liveIdentity('watch').seenAs('MATE')).resolves.toBeNull();
    expect(gaveUp).toEqual(['MATE']);
    signIn.rpc.mockResolvedValue({ data: 'named', error: null });
    await expect(liveIdentity('watch').seenAs('MATE')).resolves.toBe(ME);
    expect(signIn.rpc).toHaveBeenCalledTimes(2);
  });

  it('gives up a name the rules no longer allow, and only watches', async () => {
    signIn.currentPlayer.mockResolvedValue(ME);
    signIn.rpc.mockResolvedValue({ data: null, error: { code: '22023', message: 'Pick another name.' } });
    await expect(liveIdentity('watch').seenAs('OLDNAME')).resolves.toBeNull();
    expect(gaveUp).toEqual(['OLDNAME']);
  });

  it('keeps the name when the database only failed to answer', async () => {
    signIn.currentPlayer.mockResolvedValue(ME);
    signIn.rpc.mockResolvedValue({ data: null, error: { code: '57014', message: 'timeout' } });
    await expect(liveIdentity('watch').seenAs('ASH')).resolves.toBeNull();
    expect(gaveUp).toEqual([]);
  });

  it('signs in, bot check and all, when the player is sending something: a raid room', async () => {
    signIn.signInAsPlayer.mockResolvedValue({ ok: true, uid: ME });
    signIn.rpc.mockResolvedValue({ data: 'claimed', error: null });
    await expect(liveIdentity('sign-in').seenAs('ASH')).resolves.toBe(ME);
    expect(signIn.signInAsPlayer).toHaveBeenCalledOnce();
  });

  it('the harbour a page joins is the watching one', async () => {
    signIn.currentPlayer.mockResolvedValue(null);
    const session = new HarbourSession(new QuietWire(), liveIdentity('watch'));
    session.stand('yard', { x: 1, y: 1 }, 'down', 'ASH');
    await settle();
    expect(session.seenAs).toBeNull();
    expect(signIn.signInAsPlayer).not.toHaveBeenCalled();
  });
});

describe("the local stand-in's tabs", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    gaveUp.length = 0;
  });

  function tab(entries: [string, string][] = []) {
    const stored = new Map(entries);
    vi.stubGlobal('window', {
      sessionStorage: { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => void stored.set(key, value) },
    });
    vi.stubGlobal('crypto', { randomUUID: () => ME });
  }

  it('gives a raid room an id under no name, so two tabs are two players (the friend drivers, 2 Dec 2026)', async () => {
    // An empty taken list split on its commas is one empty name, and the room
    // asks under none: every tab was nobody, so the second tab to a room was
    // told it was its maker.
    tab();
    expect(locallyTaken('')).toBe(false);
    expect(await localIdentity().seenAs('')).toBe(ME);
    tab([[LOCAL_TAKEN_KEY, '']]);
    expect(await localIdentity().seenAs('')).toBe(ME);
    expect(gaveUp).toEqual([]);
  });

  it('still keeps nobody under a name the test says is taken', async () => {
    tab([[LOCAL_TAKEN_KEY, 'MATE, oak']]);
    expect(locallyTaken('Oak')).toBe(true);
    expect(await localIdentity().seenAs('OAK')).toBeNull();
    expect(await localIdentity().seenAs('AMY')).toBe(ME);
  });
});
