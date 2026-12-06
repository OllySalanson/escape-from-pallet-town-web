import { describe, expect, it } from 'vitest';
import { RUN_INSERTIONS } from '../run/runGeneration';
import { getWorldMap } from '../worldMap';
import { catchLessonMessage, catchLessonOpening } from '../pokemon/battle/battleFlow';
import {
  afterAMissedCatch,
  catchSendsTheHunter,
  FIRST_CATCH_AGAIN_LINE,
  FIRST_CATCH_LEVEL,
  FIRST_CATCH_NO_BALL_LINE,
  firstCatchCaughtForMissionLines,
  firstCatchCaughtLines,
  firstCatchFigures,
  FIRST_CATCH_LANDING_LINES,
  offersTheFirstCatch,
  owesTheFirstCatch,
  rideHeldLine,
} from './firstCatch';
import { TEACHING_ENCOUNTER } from './teachingEncounter';
import { stepDistances } from './mapStructure';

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
    expect(FIRST_CATCH_LANDING_LINES[0]).not.toMatch(/ENRAGED|pack|hunter/);
    const lines = firstCatchCaughtLines('Pidgey', 'Westward Road');
    // No squares: a newcomer has never opened the pack (1 Dec 2026).
    // One box, read with the clock running (the menus hunt, 2 Dec 2026).
    expect(lines).toEqual(['OAK: Caught it! Get PIDGEY out by WESTWARD ROAD. Quick, a hunter heard that!']);
    expect(lines.join(' ')).not.toMatch(/square/i);
    // Hurt, the Potion comes straight after: the hunter is next.
    expect(firstCatchCaughtLines('Pidgey', 'Westward Road', { heal: 'POTION LINE', hunterComes: true })[1]).toBe('POTION LINE');
    expect(lines.join(' ')).toContain('WESTWARD ROAD');
    expect(lines.join(' ')).toContain('hunter');
  });

  // The missions first-hour playtest, 6 Dec 2026: BLUE came at forty seconds,
  // before the PIDGEY, and was beaten; the catch then said a hunter heard it.
  it('says no hunter heard the catch when the one hunter has already come', () => {
    const after = { heal: 'POTION LINE', hunterComes: false };
    expect(firstCatchCaughtLines('Pidgey', 'Westward Road', after)).toEqual(['OAK: Caught it! Get PIDGEY out by WESTWARD ROAD.', 'POTION LINE']);
    expect(firstCatchCaughtForMissionLines("JOY's MEDICINE BAG", after)).toEqual([
      "OAK: Caught it! Now find JOY's MEDICINE BAG - follow the compass.",
      'POTION LINE',
    ]);
    expect(firstCatchCaughtForMissionLines("JOY's MEDICINE BAG", { hunterComes: true })).toEqual([
      "OAK: Caught it! Now find JOY's MEDICINE BAG - follow the compass. Quick, a hunter heard that!",
    ]);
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

  it('is taught the catch on any raid, with no staged chase and no hunter said to have heard it', () => {
    expect(offersTheFirstCatch({ catchLesson: true })).toBe(true);
    expect(offersTheFirstCatch({ stagedChase: true })).toBe(true);
    expect(offersTheFirstCatch({})).toBe(false);
    expect(offersTheFirstCatch(undefined)).toBe(false);
    expect(catchSendsTheHunter({ catchLesson: true } as { stagedChase?: boolean }, undefined)).toBe(false);
    expect(catchSendsTheHunter({ stagedChase: true }, undefined)).toBe(true);
    expect(catchSendsTheHunter({ stagedChase: true }, true)).toBe(false);
  });
});

// The missions first-hour playtest, 6 Dec 2026: walked past the PIDGEY to
// WESTWARD ROAD, a newcomer was refused for a bag nobody had mentioned, with
// the compass still on the PIDGEY.
describe('a ride held for the mission, before the catch', () => {
  it('says the catch comes first, and that the compass shows the thing after it', () => {
    const line = rideHeldLine("JOY's MEDICINE BAG", true);
    expect(line).toBe("OAK: Not without JOY's MEDICINE BAG! Catch the PIDGEY first - then the compass points to it.");
    // One box, no longer than the line it stands in for by much.
    expect(line.length).toBeLessThanOrEqual(100);
  });

  it('says what it always said once the catch is made or done with', () => {
    expect(rideHeldLine("JOY's MEDICINE BAG", false)).toBe("OAK: Not without JOY's MEDICINE BAG! The ride comes once it's in your pack.");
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

  it('says so in one line that fits the box', () => {
    expect(FIRST_CATCH_NO_BALL_LINE.length).toBeLessThanOrEqual(FIRST_CATCH_AGAIN_LINE.length);
    expect(FIRST_CATCH_NO_BALL_LINE).toMatch(/^OAK: /);
  });
});

describe("the catch lesson's words", () => {
  it('say how a catch is made on the way in', () => {
    expect(catchLessonOpening('Pidgey')).toEqual(['Wild PIDGEY appeared!', 'OAK: Wear it down with FIGHT, then throw a BALL!']);
  });

  it('say "throw a BALL now" once one blow has landed, while it is still up', () => {
    expect(catchLessonMessage({ enemyHp: 13, enemyMaxHp: 13, fightGoesOn: true, ballInPack: true })).toBeNull();
    expect(catchLessonMessage({ enemyHp: 9, enemyMaxHp: 13, fightGoesOn: true, ballInPack: true })).toBeNull();
    // One Scratch from full, 5 to 7 HP: 13 to 8 at the least.
    expect(catchLessonMessage({ enemyHp: 8, enemyMaxHp: 13, fightGoesOn: true, ballInPack: true })).toBe("OAK: It's weak! Throw a BALL now, before it faints!");
    expect(catchLessonMessage({ enemyHp: 0, enemyMaxHp: 13, fightGoesOn: false, ballInPack: true })).toBeNull();
    expect(catchLessonMessage({ enemyHp: 3, enemyMaxHp: 13, fightGoesOn: false, ballInPack: true })).toBeNull();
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
