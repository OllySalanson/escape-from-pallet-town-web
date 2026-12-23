import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { boardRows } from '../console/gamesMenu';
import { DeviceBoard, DEVICE_BOARD_STORAGE_PREFIX, WaitingScores, WAITING_SCORES_STORAGE_KEY } from '../console/leaderboard';
import {
  givenUpPlayerName,
  loadPlayerName,
  PLAYER_NAME_STORAGE_KEY,
  TAKEN_PLAYER_NAME_KEY,
} from '../console/playerName';
import { PLAYTEST_SAVE_KEY, TRY_IT_SAVE_KEY } from '../dev/playtestMode';
import { readHouseSnapshot } from '../home/houseSnapshot';
import { loadMakerStore, MAKER_STORAGE_KEY } from '../maker/drafts';
import { nameScreenMarkup } from '../names/nameScreen';
import { FRIEND_LINK_KEY, FriendLink } from '../raidRoom/friendLink';
import { RAID_RESUME_PLAN_SUFFIX, RAID_RESUME_SUFFIX, SAVE_KEY, SaveManager, serializeGame, type StorageLike } from '../save/SaveManager';
import { HOSTILE_TEXT, mutations, type Json, UNSAFE_CHARACTERS } from './hostileText.testkit';

/**
 * Nothing the browser keeps comes back into the game carrying markup.
 *
 * Every screen is built as a string of HTML, and they rely on what they draw
 * being clean at the source: a name is cleaned as it is typed, a map file as it
 * is read. Storage is the other source, and the game shares its storage with
 * every other page on ollysalanson.github.io (security review of 3 Dec 2026,
 * F1), so whatever one of those pages writes there is read as if a stranger
 * wrote it (`save/storedText.ts`). Two readers did not (F2: the name given up
 * and the console's own board) and a given-up name ran as script on the name
 * screen; nine fields of the save came back as they were written (F11).
 *
 * What this holds: whatever the game reads out of any stored value, no string
 * in it carries `< > & "` that the poison put there. A screen cannot draw
 * markup it was never handed, so this answers for every screen at once,
 * including the next one written. And the first test fails on a storage key
 * nobody has listed here, so a new place to keep something is asked the same
 * question before it ships.
 */

class PoisonedStorage implements StorageLike {
  private readonly values: Map<string, string>;

  public constructor(values: Map<string, string>) {
    this.values = values;
  }

  public getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  public setItem(key: string, value: string): void {
    this.values.set(key, value);
  }

  public removeItem(key: string): void {
    this.values.delete(key);
  }
}

/** Every string in a value the game read, keys included. */
function stringsIn(value: unknown, seen = new Set<unknown>(), out: string[] = []): string[] {
  if (typeof value === 'string') {
    out.push(value);
    return out;
  }
  if (value === null || typeof value !== 'object' || seen.has(value)) {
    return out;
  }
  seen.add(value);
  if (value instanceof Map) {
    for (const [key, item] of value) {
      stringsIn(key, seen, out);
      stringsIn(item, seen, out);
    }
  } else if (value instanceof Set || Array.isArray(value)) {
    for (const item of value) {
      stringsIn(item, seen, out);
    }
  } else {
    for (const [key, item] of Object.entries(value)) {
      out.push(key);
      stringsIn(item, seen, out);
    }
  }
  return out;
}

/** The strings in what was read that carry markup the clean value's reading did not. */
function markupLetThrough(clean: unknown, read: unknown): string[] {
  const already = new Set(stringsIn(clean).filter((text) => UNSAFE_CHARACTERS.test(text)));
  return [...new Set(stringsIn(read).filter((text) => UNSAFE_CHARACTERS.test(text) && !already.has(text)))];
}

interface StoredValue {
  /** The storage key; for a family of keys, the one tried. */
  readonly key: string;
  /** Good values the game itself writes there, as stored. JSON ones are poisoned a piece at a time. */
  readonly samples: readonly string[];
  readonly json: boolean;
  /** What the game reads out of storage holding exactly this. */
  read(storage: PoisonedStorage): unknown;
}

const here = (...path: string[]): string => join(__dirname, '..', ...path);
const SAVES = ['realSave.misty.fixture.json', 'realSave.newcomer.fixture.json'].map((name) => readFileSync(here('save', name), 'utf8'));
const SAMPLE_MAP = JSON.parse(readFileSync(here('..', 'maps', 'sample', 'sample-lane.json'), 'utf8')) as Json;

/** A save as the game holds it once read: written back as the game would write it. */
function loadedSave(storage: PoisonedStorage, slot: 'playtest' | 'try-it' | null): unknown {
  const game = new SaveManager(storage, slot).load();
  return game ? serializeGame(game) : null;
}

/** Every stored value the game reads, and how it reads it. */
const READ: readonly StoredValue[] = [
  { key: SAVE_KEY, samples: SAVES, json: true, read: (storage) => loadedSave(storage, null) },
  { key: PLAYTEST_SAVE_KEY, samples: SAVES.slice(0, 1), json: true, read: (storage) => loadedSave(storage, 'playtest') },
  { key: TRY_IT_SAVE_KEY, samples: SAVES.slice(1), json: true, read: (storage) => loadedSave(storage, 'try-it') },
  { key: PLAYER_NAME_STORAGE_KEY, samples: ['ASH'], json: false, read: (storage) => loadPlayerName(storage) },
  { key: TAKEN_PLAYER_NAME_KEY, samples: ['ASH'], json: false, read: (storage) => givenUpPlayerName(storage) },
  {
    key: `${DEVICE_BOARD_STORAGE_PREFIX}pallet-blocks`,
    samples: [JSON.stringify([{ name: 'ASH', score: 1200, at: 1 }, { name: "MISTY-2!", score: 900, at: 2 }])],
    json: true,
    read: (storage) => new DeviceBoard(storage).entries('pallet-blocks', 'ASH'),
  },
  {
    key: WAITING_SCORES_STORAGE_KEY,
    samples: [
      JSON.stringify([
        { game: 'pallet-blocks', name: 'ASH', score: { score: 1200, lines: 10, level: 2, durationMs: 60_000 }, at: 1 },
      ]),
    ],
    json: true,
    read: (storage) => new WaitingScores(storage).all(),
  },
  {
    key: MAKER_STORAGE_KEY,
    samples: [JSON.stringify({ drafts: [{ key: 'draft-1', file: SAMPLE_MAP, updatedAt: 1, walkedOut: 'v1-abc', sentAs: 'MAP-ABCD' }], current: 'draft-1' })],
    json: true,
    // What the editor opens. A draft that does not read as a map is kept as it
    // was stored, so nobody's work is ever thrown away, and only counted.
    read: (storage) => {
      const store = loadMakerStore(storage);
      return { drafts: store.drafts, current: store.current, unreadable: store.unreadable?.length ?? 0 };
    },
  },
  {
    key: FRIEND_LINK_KEY,
    samples: [JSON.stringify({ side: 'opened', secret: 'abcdefghijklmnopqrstuv', from: 'SAM', at: 1 })],
    json: true,
    // Whose link it was is all of it that is ever on screen (`WAITING FOR SAM`).
    read: (storage) =>
      new FriendLink({
        store: storage,
        wireFor: () => ({ join: () => undefined, say: () => undefined, leave: () => undefined }),
        mission: () => null,
        room: () => null,
        now: () => 2,
        secret: () => '',
      }).from,
  },
];

/**
 * Stored values the game keeps but never reads text out of, or keys that are
 * not stored values at all, each with why. A key moves from here to `READ` the
 * day it starts handing text to anything.
 */
const NOT_READ_AS_TEXT: Readonly<Record<string, string>> = {
  'escape-from-pallet-town.': "the prefix of every key, which the flight recorder copies (`GAME_STORAGE_PREFIX`), not a key",
  'escape-from-pallet-town.console.': 'a prefix the flight recorder leaves out, not a key',
  'escape-from-pallet-town.maker.': 'a prefix the flight recorder leaves out, not a key',
  'escape-from-pallet-town.review.': 'a prefix the flight recorder leaves out, not a key',
  'escape-from-pallet-town.play-counter.': 'a prefix the flight recorder leaves out, not a key',
  'escape-from-pallet-town.raid.': "a Web Lock's name for a raid (`raidInFlight.ts`), not stored",
  'escape-from-pallet-town.feedback':
    'the feedback outbox is an IndexedDB database of the messages this player wrote, sent and never drawn from storage',
  'escape-from-pallet-town.feedback.today': 'a day and a count; read as numbers (`outbox.ts`)',
  'escape-from-pallet-town.boot-reload': 'a time the boot guard in `index.html` compares, as a number',
  'escape-from-pallet-town.full-screen': "compared with the choice's own words (`fullScreen.ts`)",
  'escape-from-pallet-town.muted': "compared with 'true' (`AudioManager.ts`)",
  'escape-from-pallet-town.music-volume': 'kept only when it is a single step, read as a number (`musicVolume.ts`)',
  'escape-from-pallet-town.map-tooltips': "compared with 'on' (`mapTooltips.ts`)",
  'escape-from-pallet-town.rumble': "compared with 'off' (`rumbleSetting.ts`)",
  'escape-from-pallet-town.play-counter.visitor': 'kept only when it is a UUID (`storedVisitorId`)',
  'escape-from-pallet-town.play-counter.tester': "compared with 'yes' and 'no' (`playCounter.ts`)",
  'escape-from-pallet-town.review.after': "compared with 'stats' (`takeSignInDestination`)",
  'escape-from-pallet-town.maker.session': "supabase-js's own sign-in record, read only by supabase-js",
  'escape-from-pallet-town.review.session': "supabase-js's own sign-in record, read only by supabase-js, in the tab's session storage",
  'escape-from-pallet-town.reset.guided-missions': 'a time written once, only asked whether it is there (`betaReset.ts`)',
  'escape-from-pallet-town.reset.guided-missions.notice': 'a flag only asked whether it is there; the words shown are the game\'s own (`betaReset.ts`)',
  'escape-from-pallet-town.reset.guided-missions.explorer': 'a time written once, only asked whether it is there (`betaReset.ts`)',
  'escape-from-pallet-town.harbour.house.v3': 'a fingerprint of the last house written, only compared with the next (`harbour.ts`)',
  'escape-from-pallet-town.raid-pulse': "a raid id and a tab id compared with this page's own, never shown (`raidInFlight.ts`)",
  'escape-from-pallet-town.bout-pulse': "a bout id and a tab id compared with this page's own, never shown (`raidInFlight.ts`)",
  'escape-from-pallet-town.console.pallet-blocks.scores':
    "the vendored console game's own table: it cleans every name to its own letters as it reads them and draws on its canvas",
  'escape-from-pallet-town.test-lab.v1':
    "the development build's test lab: notes the tester types, free text by design, drawn through its escapeHtml",
  [`${SAVE_KEY}${RAID_RESUME_SUFFIX}`]:
    "the raid in flight, written down every second and read back only for the same save's raid; it carries the game's own sentences, quotes and all, so markup in it cannot be told from the game's own - a design question the security review leaves open",
  [`${SAVE_KEY}${RAID_RESUME_SUFFIX}${RAID_RESUME_PLAN_SUFFIX}`]: 'the raid plan beside the raid record, as above',
  'eptw-harbour-local-name': "the local stand-in's test name for a tab, development builds' test mode only",
  'eptw-names-local-taken': "the local stand-in's list of taken names, development builds' test mode only",
  'eptw-harbour-local-id': "the local stand-in's id for a tab, development builds' test mode only",
  'eptw-raid-rooms-local': "the local stand-in's raid rooms, development builds' test mode only",
  'eptw-raid-rooms-local-offline': "the local stand-in's switch for an offline room, development builds' test mode only",
  'eptw-harbour-local': "a BroadcastChannel's name for the local stand-in, not stored",
  'eptw-houses-local': "a BroadcastChannel's name for the local stand-in, not stored",
  'eptw-gyms-loadouts-plan': "the name of a plan the comments cite, not stored",
};

/** Every storage key the shipped code names, by the literal it is written as. */
function keysTheCodeNames(): string[] {
  const root = here('..', '..');
  const files: string[] = [join(root, 'index.html')];
  const walk = (folder: string): void => {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const path = join(folder, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== 'vendor') {
          walk(path);
        }
      } else if (/\.(ts|mts|js|mjs)$/.test(entry.name) && !/\.(test|testkit)\.[a-z]+$/.test(entry.name)) {
        files.push(path);
      }
    }
  };
  walk(join(root, 'src'));
  const keys = new Set<string>();
  for (const file of files) {
    const source = readFileSync(file, 'utf8');
    for (const match of source.matchAll(/['"`](escape-from-pallet-town\.[a-z0-9.-]*|eptw-[a-z0-9-]*[a-z0-9])['"`]/g)) {
      keys.add(match[1]);
    }
  }
  return [...keys].sort();
}

describe('stored text', () => {
  it('every key the game keeps something under is listed here, read or with why it is not', () => {
    const listed = new Set([...READ.map((entry) => entry.key), DEVICE_BOARD_STORAGE_PREFIX, ...Object.keys(NOT_READ_AS_TEXT)]);
    const unlisted = keysTheCodeNames().filter((key) => !listed.has(key));
    expect(unlisted, 'a storage key nobody has asked whether it can carry markup into a screen').toEqual([]);
  });

  it.each(READ.map((entry) => [entry.key, entry] as const))('%s is read back with no markup in it', (key, entry) => {
    const tries = [
      ...(entry.json
        ? entry.samples.flatMap((sample) =>
            mutations(JSON.parse(sample) as Json).map((poisoned) => ({
              sample,
              stored: JSON.stringify(poisoned.value),
              where: poisoned.where,
            })),
          )
        : []),
      ...HOSTILE_TEXT.map((text) => ({ sample: null, stored: text, where: `the whole value = ${text}` })),
    ];
    expect(tries.length).toBeGreaterThan(entry.json ? 10 : 0);
    const faults: string[] = [];
    for (const { sample, stored, where } of tries) {
      const clean = sample === null ? null : entry.read(new PoisonedStorage(new Map([[key, sample]])));
      let read: unknown;
      try {
        read = entry.read(new PoisonedStorage(new Map([[key, stored]])));
      } catch (error) {
        faults.push(`${where}: threw ${(error as Error).message}`);
        continue;
      }
      const through = markupLetThrough(clean, read);
      if (through.length > 0) {
        faults.push(`${where}: came back as ${through.map((text) => JSON.stringify(text.slice(0, 60))).join(', ')}`);
      }
    }
    expect(faults).toEqual([]);
  });

  it('every sample is read back as the game wrote it, so the poison is what is being tested', () => {
    for (const entry of READ) {
      for (const sample of entry.samples) {
        const read = entry.read(new PoisonedStorage(new Map([[entry.key, sample]])));
        expect(read, entry.key).not.toBeNull();
        expect(stringsIn(read).length, entry.key).toBeGreaterThan(0);
      }
    }
  });

  it("a house another player sends is held to the save's rule", () => {
    for (const sample of SAVES) {
      const save = JSON.parse(sample) as Json;
      for (const poisoned of mutations(save)) {
        const read = readHouseSnapshot(poisoned.value);
        const clean = readHouseSnapshot(save);
        expect(markupLetThrough(clean && serializeGame(clean), read && serializeGame(read)), poisoned.where).toEqual([]);
      }
    }
  });
});

describe('the two places the security review ran script from storage (F2)', () => {
  const PAYLOAD = '<img src=x onerror="alert(document.domain)">';

  it('a given-up name that is markup is no name at all, and the name screen asks for one as normal', () => {
    // The review's reproduction: no name of this device's own, and markup kept as the name it gave up.
    const storage = new PoisonedStorage(new Map([[TAKEN_PLAYER_NAME_KEY, PAYLOAD]]));
    expect(givenUpPlayerName(storage)).toBeNull();
    expect(givenUpPlayerName(new PoisonedStorage(new Map([[TAKEN_PLAYER_NAME_KEY, 'MISTY']])))).toBe('MISTY');
  });

  it('the name screen says a given-up name as words, whatever it holds', () => {
    const markup = nameScreenMarkup({ where: 'continue', value: '', takenName: PAYLOAD });
    expect(markup).not.toContain('<img');
    expect(markup).toContain('&lt;img src=x onerror=&quot;alert(document.domain)&quot;>');
  });

  it("the console's own board drops a name that is markup, and draws every name as words", () => {
    const storage = new PoisonedStorage(
      new Map([
        [
          `${DEVICE_BOARD_STORAGE_PREFIX}pallet-blocks`,
          JSON.stringify([
            { name: PAYLOAD, score: 5, at: 1 },
            { name: 'ASH', score: 4, at: 2 },
          ]),
        ],
      ]),
    );
    const entries = new DeviceBoard(storage).entries('pallet-blocks', null);
    expect(entries.map((entry) => entry.name)).toEqual(['ASH']);
    const rows = boardRows(
      { id: 'pallet-blocks', name: 'PALLET BLOCKS', blurb: '', help: '', touchKeys: [], mount: () => Promise.reject(new Error('not here')) },
      { where: 'device', entries: [{ name: PAYLOAD, score: 5, mine: false }] },
    );
    expect(rows).not.toContain('<img');
  });
});
