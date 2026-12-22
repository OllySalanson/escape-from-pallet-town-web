import { describe, expect, it } from 'vitest';
import { FIRST_WORDS } from '../hub/firstWords';
import { GYM_HONOURS } from '../look/gymHonours';
import { ALL_SPECIES } from '../pokemon/species';
import type { RaidFoe, RaidLogEntry } from '../run/raidLog';
import { runInsertions } from '../run/runGeneration';
import { EVERY_HUNTER } from '../world/hunters';
import vale from '../world/maps/greystoneVale.json';
import { KOGA_BOSS_ID, MISTY_BOSS_ID } from '../world/valeQuarters';
import {
  BEFORE_ANY_RAID,
  gymGuideHonourNews,
  gymGuideLines,
  gymGuideWatches,
  HONOUR_NOTICED,
  QUICK_RAID_MS,
  raidToWelcome,
  welcomeHomeLine,
  type GymGuideProgress,
} from './gymGuide';

const AT = '2026-12-02T15:00:00.000Z';
const CHARMANDER = { id: 'charmander-1', species: 'charmander', level: 9 };

/** A raid that got out from the vale's front door, ordinary in every way: two and a half minutes, nothing caught. */
function raid(over: Partial<RaidLogEntry> = {}): RaidLogEntry {
  return {
    at: AT,
    mapId: 'greystone-vale',
    insertionId: 'greystone-vale',
    ending: 'out',
    elapsedMs: 150_000,
    leftMs: 150_000,
    took: { pokemon: [CHARMANDER], items: {} },
    home: { pokemon: [CHARMANDER], items: {} },
    lost: { pokemon: [], items: {} },
    ...over,
  };
}

/** A save home from these raids, the newest last, with `raids` gone on in all. */
function homeFrom(log: readonly RaidLogEntry[], raids = 5, over: Partial<GymGuideProgress> = {}): GymGuideProgress {
  return { raidLog: log, raidRecord: { 'greystone-vale': { deployed: raids } }, defeatedBosses: [], ...over };
}

/** What he says of one raid, the fifth. */
const line = (over: Partial<RaidLogEntry> = {}): string => welcomeHomeLine(homeFrom([raid(over)]));

/** A raid that came home with these kinds besides the team that went. */
const caught = (...species: readonly string[]): Partial<RaidLogEntry> => ({
  home: { pokemon: [CHARMANDER, ...species.map((each, index) => ({ id: `${each}-${index}`, species: each, level: 5 }))], items: {} },
});

/** A raid lost in a fight with this foe, or with none the log knew. */
const lost = (foe?: RaidFoe): Partial<RaidLogEntry> => ({
  ending: 'fainted',
  leftMs: undefined,
  ...(foe ? { beatenBy: foe } : {}),
  home: { pokemon: [], items: {} },
  lost: { pokemon: [CHARMANDER], items: {} },
});

/**
 * The Gym Guide at THE RAID ARENA's door has one line about the raid the
 * player has just come home from, read off the raid: the captain picked it
 * from three simple ways for him (2 Dec 2026, `docs/screens/door-man/`).
 */
describe("the Gym Guide's word on the raid just had", () => {
  it('greets a save that has not raided yet, and does not watch it', () => {
    expect(gymGuideLines(homeFrom([], 0))).toEqual([BEFORE_ANY_RAID]);
    expect(gymGuideWatches(homeFrom([], 0))).toBe(false);
  });

  it('says how close a raid that got out cut it, as its clock read', () => {
    expect(line({ leftMs: 4_000 })).toBe('Out with FOUR seconds on the clock?! Ice in your veins, champ!');
    // A part second counts as a whole one, as on the raid's clock (`formatRaidClock`).
    expect(line({ leftMs: 3_200 })).toBe(line({ leftMs: 4_000 }));
    expect(line({ leftMs: 900 })).toBe('Out with ONE second on the clock?! Ice in your veins, champ!');
    expect(line({ leftMs: 25_000 })).toBe('Out with half a minute to spare? You like it close, champ!');
    // At 0:00 and after it, in the hunters' grace.
    expect(line({ leftMs: 0 })).toBe("Out with the hunters ENRAGED?! I couldn't look, champ!");
    expect(line({ leftMs: -6_000 })).toBe(line({ leftMs: 0 }));
  });

  it('names the hunter on their heels, then the catch, before anything ordinary', () => {
    expect(line({ onTail: 'BLUE' })).toBe('BLUE right on your heels, and you still got out? Ha!');
    expect(line(caught('pikachu'))).toBe("Is that a PIKACHU?! Where'd you find that?");
    expect(line(caught('eevee'))).toBe("Is that an EEVEE?! Where'd you find that?");
    expect(line(caught('pikachu', 'zubat'))).toBe("Is that a PIKACHU and a ZUBAT?! Where'd you find them?");
    expect(line(caught('pikachu', 'zubat', 'oddish'))).toBe("A PIKACHU and TWO more?! Where'd you find them all?");
    // The closest call is what he tells: four seconds says more than a catch.
    expect(line({ leftMs: 4_000, onTail: 'BLUE', ...caught('pikachu') })).toContain('FOUR seconds');
    expect(line({ onTail: 'BLUE', ...caught('pikachu') })).toContain('BLUE');
  });

  it('says a quick raid was quick, and otherwise where it went in', () => {
    expect(line({ elapsedMs: 72_000 })).toBe('In and out in 1:12? Quick work, champ!');
    expect(line({ elapsedMs: QUICK_RAID_MS + 1_000 })).toBe('Home from MILL SQUARE in one piece? Good going, champ.');
    expect(line({ insertionId: 'greystone-vale-old-quay' })).toBe('Home from OLD QUAY in one piece? Good going, champ.');
  });

  it('says who won a raid that was lost, and that a hunter has had them before', () => {
    expect(line(lost({ kind: 'wild', species: 'weedle' }))).toBe("A WEEDLE got the lot? I won't tell a soul, champ.");
    expect(line(lost({ kind: 'wild', species: 'onix' }))).toBe("An ONIX got the lot? I won't tell a soul, champ.");
    expect(line(lost({ kind: 'trainer', name: 'Hiker Pell' }))).toBe('HIKER PELL beat you? Shake it off, champ.');
    expect(line(lost({ kind: 'hunter', name: 'BLUE' }))).toBe('BLUE caught you? Shake it off, champ.');
    const blue = raid({ ...lost({ kind: 'hunter', name: 'BLUE' }), at: '2026-12-01T10:00:00.000Z' });
    expect(welcomeHomeLine(homeFrom([blue, raid(caught('rattata')), raid(lost({ kind: 'hunter', name: 'BLUE' }))]))).toBe(
      'BLUE again?! Got your number, that one.',
    );
    expect(welcomeHomeLine(homeFrom([blue, raid(lost({ kind: 'hunter', name: 'LORELEI' }))]))).toBe('LORELEI caught you? Shake it off, champ.');
    // A faint the log has no foe for: where it went in.
    expect(line(lost())).toBe('Went in at MILL SQUARE and lost the lot? Shake it off, champ.');
  });

  it('says the clock and a raid walked away from as they were', () => {
    expect(line({ ending: 'clock', leftMs: undefined })).toBe('Still down there at 0:00? Rough one, champ.');
    expect(line({ ending: 'walked-away', leftMs: undefined })).toBe("Never saw you come out last time, champ. Where'd you get to?");
  });

  it('makes something of the first raid and the hundredth', () => {
    expect(welcomeHomeLine(homeFrom([raid()], 1))).toBe("First raid, and you got out? You're a natural, champ!");
    expect(welcomeHomeLine(homeFrom([raid(lost())], 1))).toBe("First raid, and the vale won? Next one's yours, champ!");
    expect(welcomeHomeLine(homeFrom([raid({ leftMs: 4_000 })], 100))).toBe("A hundred raids, champ. They'll put you on a statue.");
  });

  it('says one box a talk, and every box he can say fits one, whoever and wherever it was', () => {
    const species = ALL_SPECIES.map(({ id }) => id);
    const longest = [...species].sort((a, b) => b.length - a.length).slice(0, 2);
    const every = [
      BEFORE_ANY_RAID,
      ...Array.from({ length: 32 }, (_, second) => line({ leftMs: (second - 1) * 1_000 })),
      ...EVERY_HUNTER.flatMap(({ name }) => [
        line({ onTail: name }),
        line(lost({ kind: 'hunter', name })),
        welcomeHomeLine(homeFrom([raid(lost({ kind: 'hunter', name })), raid(lost({ kind: 'hunter', name }))])),
      ]),
      ...vale.trainers.map(({ name }) => line(lost({ kind: 'trainer', name }))),
      ...species.flatMap((each) => [line(caught(each)), line(lost({ kind: 'wild', species: each }))]),
      line(caught(...longest)),
      line(caught(...longest, ...species.slice(0, 20))),
      ...runInsertions().flatMap(({ id }) => [line({ insertionId: id }), line({ ...lost(), insertionId: id })]),
      line({ elapsedMs: QUICK_RAID_MS }),
      line({ ending: 'clock' }),
      line({ ending: 'walked-away' }),
      welcomeHomeLine(homeFrom([raid()], 1)),
      welcomeHomeLine(homeFrom([raid(lost())], 1)),
      welcomeHomeLine(homeFrom([raid()], 100)),
    ];
    for (const said of every) {
      expect(said.length, said).toBeLessThanOrEqual(68);
      // Nothing about the day's work or a gym: the board is Oak's, and a gym's level is on its door.
      expect(said, said).not.toMatch(/\bjob|board|pays|reward|\bgym\b|Lv /i);
    }
    expect(gymGuideLines(homeFrom([raid(caught('pikachu'))]))).toHaveLength(1);
  });
});

/**
 * He wears no "!" (the captain: "with the guys that reveal the map, they
 * shouldn't have the exclamation mark or any indication"): while he has
 * something to say he turns to watch the player go by, and stops once said.
 */
describe('the Gym Guide watching the player go by', () => {
  it('watches from a raid home until he has had his word on it, and again after the next', () => {
    const first = raid({ at: '2026-12-02T15:00:00.000Z' });
    const home = homeFrom([first]);
    expect(gymGuideWatches(home)).toBe(true);
    expect(raidToWelcome(home)).toBe(first);
    const welcomed = { ...home, welcomedHomeFrom: first.at };
    expect(gymGuideWatches(welcomed)).toBe(false);
    expect(raidToWelcome(welcomed)).toBeUndefined();
    // Asked again, he says the same: one line a raid, as a FireRed townsperson.
    expect(gymGuideLines(welcomed)).toEqual(gymGuideLines(home));
    const next = { ...welcomed, raidLog: [first, raid({ at: '2026-12-02T15:10:00.000Z', ...caught('pikachu') })] };
    expect(gymGuideWatches(next)).toBe(true);
  });

  it('watches somebody wearing an honour he has not yet seen on them', () => {
    const wearing = homeFrom([raid()], 5, { defeatedBosses: [MISTY_BOSS_ID], welcomedHomeFrom: AT });
    expect(gymGuideWatches(wearing)).toBe(true);
    expect(gymGuideWatches({ ...wearing, firstWordsHeard: ['cascadeWorn'] })).toBe(false);
  });
});

describe('the Gym Guide noticing a gym honour', () => {
  const both = homeFrom([raid()], 5, { defeatedBosses: [MISTY_BOSS_ID, KOGA_BOSS_ID] });

  it('has words for every honour, his own', () => {
    for (const honour of GYM_HONOURS) {
      const words = FIRST_WORDS[HONOUR_NOTICED[honour.id]];
      expect(words.speaker).toBe('gym-guide');
      expect(words.lines.join(' ')).toContain(honour.name);
    }
  });

  it('says it in place of his word on the raid, once for each honour, in the order they were won', () => {
    expect(gymGuideHonourNews(homeFrom([raid()]))).toBeUndefined();
    expect(gymGuideHonourNews(both)).toBe('cascadeWorn');
    expect(gymGuideLines(both)).toEqual(FIRST_WORDS.cascadeWorn.lines);
    const seen = { ...both, firstWordsHeard: ['cascadeWorn'] };
    expect(gymGuideHonourNews(seen)).toBe('soulWorn');
    const allSeen = { ...seen, firstWordsHeard: ['cascadeWorn', 'soulWorn'] };
    expect(gymGuideHonourNews(allSeen)).toBeUndefined();
    expect(gymGuideLines(allSeen)).toEqual([welcomeHomeLine(both)]);
  });

  it('does not see an honour taken off', () => {
    expect(gymGuideHonourNews({ ...both, honoursHidden: ['cascade'] })).toBe('soulWorn');
    expect(gymGuideHonourNews({ ...both, honoursHidden: ['cascade', 'soul'] })).toBeUndefined();
  });
});
