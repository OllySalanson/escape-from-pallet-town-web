import { describe, expect, it } from 'vitest';
import { RUN_INSERTIONS } from '../run/runGeneration';
import { getWorldMap } from '../worldMap';
import { CATCH_LESSON_LINE, CATCH_LESSON_SHARE, catchLessonMessage, catchLessonOpening } from '../pokemon/battle/battleFlow';
import { getCatchChance } from '../pokemon/battle/battleEngine';
import { getSpeciesById } from '../pokemon/species';
import {
  afterAMissedCatch,
  FIRST_CATCH_AGAIN_LINE,
  FIRST_CATCH_STILL_OWED_LINE,
  firstCatchAgainLine,
  FIRST_CATCH_LEVEL,
  FIRST_CATCH_SPECIES,
  FIRST_CATCH_NO_BALL_LINE,
  firstCatchCaughtForMissionLines,
  firstCatchCaughtLines,
  firstCatchCallsTheKeeperLines,
  firstCatchFigures,
  FIRST_CATCH_LANDING_LINES,
  missedCatchCallsTheKeeperLines,
  offersTheFirstCatch,
  owesTheFirstCatch,
  rideHeldLine,
} from './firstCatch';
import { TEACHING_ENCOUNTER } from './teachingEncounter';
import { stepDistances } from './mapStructure';

const JOY = { name: 'JOY', design: 'nurse-joy', thing: 'MEDICINE BAG', place: 'MILLBROOK' } as const;

/** A new save's first raid begins with a catch: the overnight critic's problems 4 and 6. */
describe("the first raid's catch", () => {
  const vale = getWorldMap('greystone-vale');
  const landing = RUN_INSERTIONS['greystone-vale'].position;

  it("finds two of Mill Square's Pidgey by the landing: one to catch and one to try again on", () => {
    const figures = firstCatchFigures(vale.entities, landing);
    expect(figures).toHaveLength(2);
    for (const figure of figures) {
      expect(figure.pokemon).toBe('pidgey');
      // Scenery on every other raid: it fights only on the first.
      expect(figure.wildLevel).toBeUndefined();
    }
  });

  it('stands them where the landing can walk up to them', () => {
    const steps = stepDistances(vale.collision, landing);
    for (const figure of firstCatchFigures(vale.entities, landing)) {
      const beside = [
        { x: figure.position.x + 1, y: figure.position.y },
        { x: figure.position.x - 1, y: figure.position.y },
        { x: figure.position.x, y: figure.position.y + 1 },
        { x: figure.position.x, y: figure.position.y - 1 },
      ];
      expect(beside.some((tile) => (steps[tile.y]?.[tile.x] ?? -1) >= 0), figure.id).toBe(true);
    }
  });

  it("fights at the teaching fight's measured level, which every starter wins", () => {
    expect(FIRST_CATCH_LEVEL).toBe(TEACHING_ENCOUNTER.level);
  });

  it('says one thing on landing, and the pack, the risk and the choice once it is caught', () => {
    expect(FIRST_CATCH_LANDING_LINES).toHaveLength(1);
    expect(FIRST_CATCH_LANDING_LINES[0]).toContain('PIDGEY');
    // Why, before who: they came for TEAM PLANET, not a bird (22 Dec 2026).
    expect(FIRST_CATCH_LANDING_LINES[0]).toMatch(/^OAK: You'll need help!/);
    // Where SPACE is pressed, not a SPACE that reads as closing the box.
    expect(FIRST_CATCH_LANDING_LINES[0]).toMatch(/Face PIDGEY, press SPACE/);
    expect(FIRST_CATCH_LANDING_LINES[0]).not.toMatch(/ENRAGED|pack|hunter/);
    const lines = firstCatchCaughtLines('Pidgey', 'Westward Road');
    // No squares: a newcomer has never opened the pack (1 Dec 2026).
    // One box, read with the clock running (the menus hunt, 2 Dec 2026).
    expect(lines).toEqual(['OAK: Got PIDGEY! Out by WESTWARD ROAD!']);
    expect(lines.join(' ')).not.toMatch(/square/i);
    // Hurt, the Potion comes straight after: the hunter is next.
    expect(firstCatchCaughtLines('Pidgey', 'Westward Road', { heal: 'POTION LINE' })[1]).toBe('POTION LINE');
  });

  // The tutorial rule-keeper pass, 6 Dec 2026: after the catch, two boxes
  // brought the way, the hunter and the Potion at once, with the clock running.
  // The hunter comes six steps later and announces itself, so the catch says
  // only the way, and the Potion is the one new thing after it.
  it('says the way after the catch and leaves the hunter to announce itself', () => {
    for (const lines of [
      firstCatchCaughtLines('Pidgey', 'Westward Road', { heal: 'POTION LINE' }),
      firstCatchCaughtForMissionLines("JOY's MEDICINE BAG", { heal: 'POTION LINE' }),
    ]) {
      expect(lines.join(' ')).not.toMatch(/hunter/i);
    }
    expect(firstCatchCaughtForMissionLines("JOY's MEDICINE BAG", { heal: 'POTION LINE' })).toEqual([
      "OAK: Caught it! Now find JOY's MEDICINE BAG!",
      'POTION LINE',
    ]);
    expect(firstCatchCaughtForMissionLines("JOY's MEDICINE BAG")).toEqual(["OAK: Caught it! Now find JOY's MEDICINE BAG!"]);
  });
});

// The missions first-hour playtest, 6 Dec 2026: a new save lost its first raid
// without a catch (BLUE first, three balls missed, CHARMANDER down), and went on
// to missions 1 and 2 with CHARMANDER alone - the square's PIDGEY never fought again.
describe('a save that has still caught nothing', () => {
  const charmander = { pokemon: { kindsBeen: [4] } };
  const charmeleon = { pokemon: { kindsBeen: [4, 5] } };

  it('is owed the catch while it owns its partner alone and never owned another kind', () => {
    expect(owesTheFirstCatch([charmander], [4])).toBe(true);
    expect(owesTheFirstCatch([charmeleon], [4, 5])).toBe(true);
    // Owned is what the dex has registered: a fresh save may have none yet.
    expect(owesTheFirstCatch([charmander], [])).toBe(true);
  });

  it('is not owed it once a catch is made, kept or since lost', () => {
    expect(owesTheFirstCatch([charmander, { pokemon: { kindsBeen: [16] } }], [4, 16])).toBe(false);
    expect(owesTheFirstCatch([charmander], [4, 16])).toBe(false);
    expect(owesTheFirstCatch([], [])).toBe(false);
  });

  it('is taught the catch on any raid', () => {
    expect(offersTheFirstCatch({ catchLesson: true })).toBe(true);
    expect(offersTheFirstCatch({ stagedChase: true })).toBe(true);
    expect(offersTheFirstCatch({})).toBe(false);
    expect(offersTheFirstCatch(undefined)).toBe(false);
  });
});

// The missions first-hour playtest, 6 Dec 2026: walked past the PIDGEY to
// WESTWARD ROAD, a newcomer was refused for a bag nobody had mentioned, with
// the compass still on the PIDGEY.
describe('a ride held for the mission, before the catch', () => {
  it('says the catch comes first, and that the compass shows the thing after it', () => {
    const line = rideHeldLine("JOY's MEDICINE BAG", true);
    expect(line).toBe('OAK: Not yet! Catch the PIDGEY first!');
  });

  it('says what it always said once the catch is made or done with', () => {
    expect(rideHeldLine("JOY's MEDICINE BAG", false)).toBe("OAK: No ride without JOY's MEDICINE BAG!");
  });
});

/** A word is what a reader reads: a dash standing alone is not one, and the speaker's name is. */
const wordsIn = (box: string): number => box.split(/\s+/).filter((word) => /[A-Za-z0-9]/.test(word)).length;

// George Fan's eight words on the screen at once (GDC 2012), held to the
// catch's boxes off the straight path too: a missed catch, no ball left, a
// ride held, and the catch itself (the tutorial rule-keeper pass, 6 Dec 2026).
describe('the catch, eight words a box', () => {
  it.each([
    ...firstCatchCaughtLines('Pidgey', 'Westward Road'),
    ...firstCatchCaughtLines('Pidgey', undefined),
    ...firstCatchCaughtForMissionLines("JOY's MEDICINE BAG"),
    ...firstCatchCaughtForMissionLines('the BOLTHOLE KEY'),
    ...firstCatchCallsTheKeeperLines('Pidgey', JOY).map((line) => line.text),
    rideHeldLine("JOY's MEDICINE BAG", true),
    rideHeldLine("JOY's MEDICINE BAG", false),
    FIRST_CATCH_AGAIN_LINE,
    FIRST_CATCH_NO_BALL_LINE,
    ...missedCatchCallsTheKeeperLines(JOY, true).map((line) => line.text),
    ...missedCatchCallsTheKeeperLines(JOY, false).map((line) => line.text),
  ])('%s', (box) => {
    expect(wordsIn(box)).toBeLessThanOrEqual(8);
  });
});

describe('after a first fight that caught nothing', () => {
  it('sends the player to the other PIDGEY only while there is a ball to throw at it', () => {
    expect(afterAMissedCatch({ anotherStands: true, ballInPack: true })).toBe('again');
    // All three thrown and missed: the other one could only be knocked out again.
    expect(afterAMissedCatch({ anotherStands: true, ballInPack: false })).toBe('no-ball');
    expect(afterAMissedCatch({ anotherStands: false, ballInPack: true })).toBe('done');
    expect(afterAMissedCatch({ anotherStands: false, ballInPack: false })).toBe('done');
  });

  it('says the first one fainted only when it did', () => {
    expect(firstCatchAgainLine(true)).toBe(FIRST_CATCH_AGAIN_LINE);
    // Run from, the bird is still at full HP: the catch is still owed, in the words a held ride says it in.
    expect(firstCatchAgainLine(false)).toBe(rideHeldLine("JOY's MEDICINE BAG", true));
    expect(firstCatchAgainLine(false)).toBe(FIRST_CATCH_STILL_OWED_LINE);
    expect(firstCatchAgainLine(false)).not.toMatch(/faint/i);
  });

  it('says so in one line that fits the box', () => {
    expect(FIRST_CATCH_NO_BALL_LINE.length).toBeLessThanOrEqual(FIRST_CATCH_AGAIN_LINE.length);
    expect(FIRST_CATCH_NO_BALL_LINE).toMatch(/^OAK: /);
  });
});

describe("the catch lesson's words", () => {
  it('say how a catch is made on the way in', () => {
    expect(catchLessonOpening('Pidgey')).toEqual(['Wild PIDGEY appeared!', 'OAK: Weaken it with FIGHT, then BALL it!']);
  });

  it('say "throw a BALL now" once one blow has landed, while it is still up', () => {
    expect(catchLessonMessage({ enemyHp: 13, enemyMaxHp: 13, fightGoesOn: true, ballInPack: true })).toBeNull();
    expect(catchLessonMessage({ enemyHp: 9, enemyMaxHp: 13, fightGoesOn: true, ballInPack: true })).toBeNull();
    // One Scratch from full, 5 to 7 HP: 13 to 8 at the least.
    expect(catchLessonMessage({ enemyHp: 8, enemyMaxHp: 13, fightGoesOn: true, ballInPack: true })).toBe(CATCH_LESSON_LINE);
    expect(catchLessonMessage({ enemyHp: 0, enemyMaxHp: 13, fightGoesOn: false, ballInPack: true })).toBeNull();
    expect(catchLessonMessage({ enemyHp: 3, enemyMaxHp: 13, fightGoesOn: false, ballInPack: true })).toBeNull();
  });

  it('never promise a catch the odds do not give', () => {
    // "Weak enough!" was heard as a promise, and two balls broke free (the
    // usability test, 12 Dec 2026). Wherever the line is said, a Poke Ball on
    // the square's PIDGEY can still fail, so the line must say it can.
    const pidgey = getSpeciesById(FIRST_CATCH_SPECIES);
    expect(pidgey).toBeDefined();
    const maxHp = 13;
    for (let hp = 1; hp <= Math.floor(maxHp * CATCH_LESSON_SHARE); hp += 1) {
      expect(catchLessonMessage({ enemyHp: hp, enemyMaxHp: maxHp, fightGoesOn: true, ballInPack: true })).toBe(CATCH_LESSON_LINE);
      expect(getCatchChance(pidgey!.catchRate, hp, maxHp, null)).toBeLessThan(1);
    }
    expect(CATCH_LESSON_LINE).not.toMatch(/enough/i);
    expect(CATCH_LESSON_LINE).toMatch(/break free/);
  });

  it('never say "throw a BALL now" with no ball in the pack to throw', () => {
    // All three thrown at a bird still at full HP, and missed: nothing to throw now.
    expect(catchLessonMessage({ enemyHp: 8, enemyMaxHp: 13, fightGoesOn: true, ballInPack: false })).toBeNull();
  });
});

describe("the square's Pidgey, asked again", () => {
  it('is worked out once per map and landing, and is the same answer each time', () => {
    const map = getWorldMap('greystone-vale');
    const landing = RUN_INSERTIONS['greystone-vale'].position;
    const first = firstCatchFigures(map.entities, landing);
    expect(firstCatchFigures(map.entities, landing)).toBe(first);
    // Another landing is another question.
    expect(firstCatchFigures(map.entities, { x: 0, y: 0 })).not.toBe(first);
    // And other figures are another map, however alike.
    expect(firstCatchFigures([...map.entities], landing)).toEqual(first);
    expect(firstCatchFigures([...map.entities], landing)).not.toBe(first);
  });
});

// The captain, 8 Dec 2026: "After the first catch, the guide pops up
// congratulating you and takes you to the healer to get it healed. The healer
// says she needs her medicine bag and sets that mission, so the bag mission
// has context."
describe('JOY ringing in after the first catch', () => {
  it('is Oak taking the catch to her, then her want and why, each in its own voice', () => {
    expect(firstCatchCallsTheKeeperLines('Pidgey', JOY)).toEqual([
      { text: "OAK: Caught it! Let's get PIDGEY to JOY!", caller: 'prof-oak' },
      { text: "JOY: I can't heal without my MEDICINE BAG!", caller: 'nurse-joy' },
      { text: "JOY: TEAM PLANET took it! They're in MILLBROOK!", caller: 'nurse-joy', gives: true },
    ]);
  });

  it('gives the mission on her last word, and only there', () => {
    const lines = firstCatchCallsTheKeeperLines('Pidgey', JOY, { heal: 'OAK: POTION LINE' });
    expect(lines.filter((line) => line.gives).map((line) => line.text)).toEqual(["JOY: TEAM PLANET took it! They're in MILLBROOK!"]);
  });

  it("keeps Oak's Potion line, in his voice, after hers", () => {
    expect(firstCatchCallsTheKeeperLines('Pidgey', JOY, { heal: 'OAK: POTION LINE' }).at(-1)).toEqual({ text: 'OAK: POTION LINE', caller: 'prof-oak' });
  });

  it('names a nicknamed catch by its name, in capitals', () => {
    expect(firstCatchCallsTheKeeperLines('Biscuit', JOY)[0].text).toBe("OAK: Caught it! Let's get BISCUIT to JOY!");
  });
});

// The whole-jobs bug hunt, 12 Dec 2026 (F2): a ten-year-old threw all three
// balls at the PIDGEY at full HP and missed, heard "Out of BALLS! Just follow
// the compass.", and was sent for a MEDICINE BAG nobody had asked for.
describe('JOY ringing in after a first fight that caught nothing', () => {
  it('gives her bag, with her reason, when every ball is thrown and missed', () => {
    const lines = missedCatchCallsTheKeeperLines(JOY, true);
    expect(lines).toEqual([
      { text: 'OAK: Out of BALLS - but JOY needs help!', caller: 'prof-oak' },
      { text: "JOY: I can't heal without my MEDICINE BAG!", caller: 'nurse-joy' },
      { text: "JOY: TEAM PLANET took it! They're in MILLBROOK!", caller: 'nurse-joy', gives: true },
    ]);
  });

  it('gives it as well when no other PIDGEY is left to try', () => {
    const lines = missedCatchCallsTheKeeperLines(JOY, false);
    expect(lines[0]).toEqual({ text: 'OAK: No catch - but JOY needs help!', caller: 'prof-oak' });
    expect(lines.filter((line) => line.gives).map((line) => line.text)).toEqual(["JOY: TEAM PLANET took it! They're in MILLBROOK!"]);
  });

  it("says JOY's words exactly as she says them after a catch", () => {
    const hers = (lines: readonly { readonly caller: string; readonly text: string }[]) => lines.filter((line) => line.caller === 'nurse-joy');
    expect(hers(missedCatchCallsTheKeeperLines(JOY, true))).toEqual(hers(firstCatchCallsTheKeeperLines('Pidgey', JOY)));
  });

  it("keeps Oak's Potion line, in his voice, after hers", () => {
    expect(missedCatchCallsTheKeeperLines(JOY, true, { heal: 'OAK: POTION LINE' }).at(-1)).toEqual({ text: 'OAK: POTION LINE', caller: 'prof-oak' });
  });
});
