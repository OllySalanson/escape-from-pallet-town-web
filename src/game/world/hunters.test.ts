import { describe, expect, it } from 'vitest';
import { getCharacterDesign } from './characterDesigns';
import {
  caughtLines,
  EVERY_HUNTER,
  FIRST_HUNTER_RIVAL,
  GIOVANNI,
  HARD_HUNTER_FROM_RAID,
  hardHunterForRaid,
  HUNTER_RIVALS,
  hunterCalled,
  hunterRival,
  isHardHunter,
  rivalForRaid,
  storedRivalId,
  warnsOfAce,
} from './hunters';
import { valeGyms } from './valeQuarters';

describe('the five hunters', () => {
  it('opens with Blue, as the captain asked', () => {
    expect(FIRST_HUNTER_RIVAL).toBe('blue');
    expect(HUNTER_RIVALS[0].id).toBe('blue');
    expect(rivalForRaid(0)).toBe('blue');
    // The first raid is for a PIDGEY and nobody hunts it, so his turn is the second's.
    expect(rivalForRaid(1)).toBe('blue');
  });

  it('takes turns, one raid each, and comes back round to Blue', () => {
    const turns = Array.from({ length: 11 }, (_, raid) => rivalForRaid(raid + 1));
    expect(turns.slice(0, 5)).toEqual(HUNTER_RIVALS.map((rival) => rival.id));
    expect(turns[5]).toBe('blue');
    expect(turns[10]).toBe('blue');
    expect(new Set(turns.slice(0, 5)).size).toBe(5);
  });

  it('is five different people, each drawn as themselves', () => {
    expect(HUNTER_RIVALS).toHaveLength(5);
    expect(new Set(HUNTER_RIVALS.map((rival) => rival.name)).size).toBe(5);
    for (const rival of HUNTER_RIVALS) {
      // A named design: the person the game draws under that name, never a
      // class of trainer dressed as one.
      expect(getCharacterDesign(rival.design).kind).toBe('named');
      expect(hunterRival(rival.id)).toBe(rival);
      expect(hunterCalled(rival.name)).toBe(rival.id);
    }
  });

  /**
   * "Keep all mechanics of how they fight the same for now." Nothing on a rival
   * can reach a fight but its temperament, and every shipped one is ordinary -
   * the harder hunter is a later, deliberate addition.
   */
  it('fights the same whoever it is: every shipped rival is ordinary', () => {
    for (const rival of HUNTER_RIVALS) {
      expect(rival.temperament).toBe('ordinary');
    }
  });

  it('gives every rival their own words for every beat', () => {
    for (const beat of ['getaway', 'defeat', 'personality'] as const) {
      const lines = HUNTER_RIVALS.map((rival) => rival[beat]);
      expect(new Set(lines).size).toBe(HUNTER_RIVALS.length);
      lines.forEach((line) => expect(line.trim()).not.toBe(''));
    }
    for (const rival of HUNTER_RIVALS) {
      expect(rival.caught).toHaveLength(2);
      // Both lines are theirs, said in their own name.
      rival.caught.forEach((line) => expect(line.startsWith(`${rival.name}: "`)).toBe(true));
    }
    expect(new Set(HUNTER_RIVALS.map((rival) => rival.caught[0])).size).toBe(HUNTER_RIVALS.length);
  });

  /**
   * The captain, 2026-10-29: "when he catches you it should say whatever you
   * found loser it's mine". The catch is the only time a rival speaks before
   * the fight now that the arrival is a glow, so its first line gloats about
   * the pack - in each rival's own voice, never one sentence five times.
   */
  it('gloats about your loot as they catch you', () => {
    for (const rival of EVERY_HUNTER) {
      expect(rival.caught[0]).toMatch(/found|pack|loot|hoard/i);
    }
  });

  /**
   * Until 8 Dec 2026 every one of them said BLUE's sentence again with the
   * words moved round - "Whatever you found out here is mine now", "That
   * loot you found? It's mine now!", "What you found belongs to a dragon
   * tamer now" - so a newcomer heard one line in six mouths. No two words
   * running in one hunter's first line run in another's.
   */
  it('says it in a sentence of their own, sharing no two words running with another hunter', () => {
    const pairsIn = (line: string): Set<string> => {
      const words = line
        .slice(line.indexOf('"'))
        .toLowerCase()
        .split(/[^a-z']+/)
        .filter((word) => word !== '');
      return new Set(words.slice(1).map((word, index) => `${words[index]} ${word}`));
    };
    const seen = new Map<string, string>();
    for (const rival of EVERY_HUNTER) {
      for (const pair of pairsIn(rival.caught[0])) {
        expect(seen.get(pair), `"${pair}" in ${rival.name}'s and ${seen.get(pair)}'s`).toBeUndefined();
        seen.set(pair, rival.name);
      }
    }
  });

  /**
   * Past 0:00 every hunter comes stronger. Said in the caught lines, a hunter
   * beaten earlier in the raid came back with twice the level and the same
   * words, and nothing said why (the overnight retest, 23 Nov 2026).
   */
  it('says the clock ran out when they catch you after 0:00, in their own voice', () => {
    for (const rival of HUNTER_RIVALS) {
      expect(rival.lateCaught).toHaveLength(2);
      rival.lateCaught.forEach((line) => expect(line.startsWith(`${rival.name}: "`)).toBe(true));
      expect(rival.lateCaught.join(' ')).toMatch(/time|clock|too long|lingered|frost set in/i);
      expect(rival.lateCaught.filter((line) => rival.caught.includes(line))).toEqual([]);
      expect(caughtLines(rival, false)).toBe(rival.caught);
      expect(caughtLines(rival, true)).toBe(rival.lateCaught);
    }
    expect(new Set(HUNTER_RIVALS.map((rival) => rival.lateCaught[0])).size).toBe(HUNTER_RIVALS.length);
  });

  /**
   * GIOVANNI said "I am not the others" twice in two minutes (a veteran, 22 Dec
   * 2026): caught again after getting away, one line of their own, whatever the
   * clock says by then.
   */
  it('says another line the second time they catch you, in their own voice', () => {
    for (const rival of EVERY_HUNTER) {
      const [line] = rival.caughtAgain;
      expect(line.startsWith(`${rival.name}: "`)).toBe(true);
      expect([...rival.caught, ...rival.lateCaught, rival.getaway]).not.toContain(line);
      expect(caughtLines(rival, false, undefined, true)).toBe(rival.caughtAgain);
      expect(caughtLines(rival, true, 'charmander', true)).toBe(rival.caughtAgain);
    }
    expect(new Set(EVERY_HUNTER.map((rival) => rival.caughtAgain[0])).size).toBe(EVERY_HUNTER.length);
  });

  /**
   * BLUE said "CHARMANDER beats that" as he took it off the rail and then
   * fought with an Eevee (first-hour critic, 3 Dec 2026): his catch says which
   * he brings now and when the other comes.
   */
  it('has BLUE say when it is too late to stay, and that the starter he took is what comes then', () => {
    const blue = HUNTER_RIVALS.find((rival) => rival.id === 'blue')!;
    const [first, second] = caughtLines(blue, false, 'charmander');
    expect(first).toBe(blue.caught[0]);
    expect(second).toBe(`BLUE: "Stay past 0:00 and meet CHARMANDER!"`);
    expect(caughtLines(blue, true, 'charmander')).toBe(blue.lateCaught);
    // On a new save's first raid the starter comes alone, so no best team is promised.
    expect(caughtLines(blue, true, 'charmander', false, false)).toEqual([blue.lateCaught[1]]);
    expect(caughtLines(blue, false)).toBe(blue.caught);
    const other = HUNTER_RIVALS.find((rival) => rival.id !== 'blue')!;
    expect(caughtLines(other, false, 'charmander')).toBe(other.caught);
  });

  /**
   * All five players of the first-hour usability test misread that line (12
   * Dec 2026), so the raid shows it too: from the catch that says it, the
   * starter's face stands by the clock. Only that catch raises it.
   */
  it('raises the starter by the clock on exactly the catch that names it', () => {
    const blue = HUNTER_RIVALS.find((rival) => rival.id === 'blue')!;
    const other = HUNTER_RIVALS.find((rival) => rival.id !== 'blue')!;
    expect(warnsOfAce(blue, false, 'charmander')).toBe(true);
    expect(caughtLines(blue, false, 'charmander')[1]).toContain('CHARMANDER');
    expect(warnsOfAce(blue, true, 'charmander')).toBe(false);
    expect(warnsOfAce(blue, false)).toBe(false);
    expect(warnsOfAce(other, false, 'charmander')).toBe(false);
  });
});

describe('a hunter is never a gym leader', () => {
  /**
   * 13 of 19 first-time players in the 22 Nov 2026 playtest beat a Lv 2
   * "MISTY" on their first raid and took the real one at Cerulean Gym for
   * somebody already beaten. No hunter shares a name with anybody who leads a
   * gym, in the vale or in Kanto, so the next gym is never one of them.
   */
  it('shares a name with no gym leader', () => {
    const leaders = [
      ...valeGyms().map((gym) => gym.leader.toUpperCase()),
      ...['BROCK', 'MISTY', 'LT. SURGE', 'ERIKA', 'KOGA', 'SABRINA', 'BLAINE', 'GIOVANNI'],
    ];
    for (const rival of HUNTER_RIVALS) {
      expect(leaders).not.toContain(rival.name);
      for (const line of [...rival.caught, ...rival.lateCaught, ...rival.caughtAgain, rival.getaway, rival.defeat, ...Object.values(rival.hall)]) {
        expect(leaders.filter((leader) => line.includes(leader)), line).toEqual([]);
      }
    }
  });

  it('reads a save that names a hunter by the name they had before', () => {
    expect(storedRivalId('misty')).toBe('lorelei');
    expect(storedRivalId('lt-surge')).toBe('bruno');
    expect(storedRivalId('koga')).toBe('agatha');
    expect(storedRivalId('sabrina')).toBe('lance');
    for (const rival of HUNTER_RIVALS) {
      expect(storedRivalId(rival.id)).toBe(rival.id);
    }
    expect(storedRivalId('giovanni')).toBeUndefined();
    expect(storedRivalId(7)).toBeUndefined();
  });
});

/**
 * GIOVANNI, the one hard hunter (the captain, 28 Nov 2026: yes to a hunter
 * worth fearing from raid five, with the five kept easy). He is not one of
 * the five: not in the rotation, not in the hall, and the only `hard` one.
 */
describe('GIOVANNI, the one hard hunter', () => {
  it('hunts from the sixth raid on, counted as the rotation counts, and never before', () => {
    expect(HARD_HUNTER_FROM_RAID).toBe(6);
    for (let deployed = 0; deployed < HARD_HUNTER_FROM_RAID - 1; deployed += 1) {
      expect(hardHunterForRaid(deployed)).toBeUndefined();
    }
    for (let deployed = HARD_HUNTER_FROM_RAID - 1; deployed < 20; deployed += 1) {
      expect(hardHunterForRaid(deployed)).toBe('giovanni');
    }
  });

  it('is the only hard hunter, and none of the five who take turns', () => {
    expect(GIOVANNI.temperament).toBe('hard');
    expect(isHardHunter('giovanni')).toBe(true);
    for (const rival of HUNTER_RIVALS) {
      expect(rival.temperament).toBe('ordinary');
      expect(isHardHunter(rival.id)).toBe(false);
    }
    expect(HUNTER_RIVALS.map((rival) => rival.id)).not.toContain('giovanni');
    for (let deployed = 0; deployed < 30; deployed += 1) {
      expect(rivalForRaid(deployed)).not.toBe('giovanni');
    }
    expect(hunterRival('giovanni')).toBe(GIOVANNI);
    expect(hunterCalled('GIOVANNI')).toBe('giovanni');
    expect(hunterCalled('BROCK')).toBeUndefined();
    expect(getCharacterDesign(GIOVANNI.design).kind).toBe('named');
  });

  it('speaks as the others do: two caught lines about the loot, and late ones about the clock', () => {
    const quoted = (line: string) => expect(line.startsWith(`${GIOVANNI.name}: "`), line).toBe(true);
    [...GIOVANNI.caught, ...GIOVANNI.lateCaught, GIOVANNI.getaway].forEach(quoted);
    expect(GIOVANNI.caught[0]).toMatch(/found|pack|loot|hoard/i);
    expect(GIOVANNI.lateCaught.join(' ')).toMatch(/time|clock|too long/i);
    expect(caughtLines(GIOVANNI, true)).toBe(GIOVANNI.lateCaught);
  });

  /**
   * He is Kanto's Viridian leader as well as TEAM ROCKET's boss, which the
   * gym-leader rule above exists to stop for the five. He is the exception
   * only while no gym in the vale is his.
   */
  it('leads no gym in the vale', () => {
    expect(valeGyms().map((gym) => gym.leader.toUpperCase())).not.toContain(GIOVANNI.name);
  });
});
