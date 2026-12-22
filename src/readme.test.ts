import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RAID_KEY_LETTERS, RAID_KEY_WORDS } from './game/input/keyBindings';
import { ALL_SPECIES } from './game/pokemon/species';
import { ROOM_SIZE } from './game/raidRoom/roomCode';
import { OPENING_RAID_DURATION_MS, RAID_DURATION_MS } from './game/run/raidClock';

/**
 * The front page is held to the game by the rule that a change making one of
 * its claims untrue updates it in the same change. Some drifted anyway, so the
 * claims that are numbers, names or keys are read back against the tables. It
 * is short on purpose: a stranger reads the whole of it in a minute.
 */
const README = readFileSync(new URL('../README.md', import.meta.url), 'utf8');

const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const numberIn = (claim: RegExp): number => NUMBER_WORDS.indexOf(claim.exec(README)?.[1] ?? '');

describe('README', () => {
  it('puts the raid clock on the front page at the length the game has', () => {
    expect(numberIn(/with (\w+) minutes on the clock/) * 60 * 1000).toBe(RAID_DURATION_MS);
    expect(README).toMatch(/Half that, your first two goes/);
    expect(OPENING_RAID_DURATION_MS).toBe(RAID_DURATION_MS / 2);
  });

  it('counts the friends a raid holds, and Kanto', () => {
    expect(numberIn(/up to (\w+) of you/)).toBe(ROOM_SIZE);
    expect(README).toContain(`**All ${ALL_SPECIES.length}**`);
  });

  it('gives each raid key it names its own letter', () => {
    const says: Partial<Record<keyof typeof RAID_KEY_LETTERS, RegExp>> = {
      bag: /<kbd>(\w)<\/kbd> opens your pack/,
      map: /<kbd>(\w)<\/kbd> the map/,
      objectives: /<kbd>(\w)<\/kbd> rings Professor Oak/,
    };
    for (const [id, claim] of Object.entries(says)) {
      expect(RAID_KEY_WORDS.map(([key]) => key)).toContain(id);
      expect(claim.exec(README)?.[1], id).toBe(RAID_KEY_LETTERS[id as keyof typeof RAID_KEY_LETTERS]);
    }
  });

  it('shows only pictures that are there, and every one says what it is', () => {
    const pictures = [...README.matchAll(/<img ([^>]*)>/g)].map(([, tag]) => tag);
    expect(pictures.length).toBeGreaterThan(0);
    for (const tag of pictures) {
      expect(tag).toMatch(/alt="[^"]{10,}"/);
      const src = /src="([^"]+)"/.exec(tag)![1];
      if (!src.startsWith('https://')) {
        expect(readFileSync(new URL(`../${src}`, import.meta.url)).length, src).toBeGreaterThan(0);
      }
    }
  });
});
