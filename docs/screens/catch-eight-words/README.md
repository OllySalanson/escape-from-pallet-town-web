# The catch, eight words a box

The tutorial rule-keeper pass (`docs/screens/tutorial-rule-keeper-missions/`, rule 5) held every box of missions 1 and 2 to George Fan's eight words. The straight path was cut in its own change. These are the first catch's boxes, including those a newcomer meets only off the straight path: a missed catch, no ball left, or walking to the way out before the catch.

| When | Before | After |
|---|---|---|
| Caught, on a mission | OAK: Caught it! Now find JOY's MEDICINE BAG - follow the compass. (10) | OAK: Caught it! Now find JOY's MEDICINE BAG! (8) |
| Caught, no mission | OAK: Caught it! Get PIDGEY out by WESTWARD ROAD. (9) | OAK: Got PIDGEY! Out by WESTWARD ROAD! (7) |
| At the way out, before the catch | OAK: Not without JOY's MEDICINE BAG! Catch the PIDGEY first - then the compass points to it. (16) | OAK: Not yet! Catch the PIDGEY first! (7) |
| At the way out, after it | OAK: Not without JOY's MEDICINE BAG! The ride comes once it's in your pack. (14) | OAK: No ride without JOY's MEDICINE BAG! (7) |
| The PIDGEY fainted | OAK: Knocked out, it's gone. There's another PIDGEY on the square. Gentler this time! (14) | OAK: It fainted! Another PIDGEY's close - go gently! (8) |
| No ball left | OAK: No BALLS left, so no catch this time. Follow the compass! (12) | OAK: Out of BALLS! Just follow the compass. (7) |

Words are counted as a reader reads them: the speaker's name counts, and a dash alone does not. `src/game/world/firstCatch.test.ts` holds all of them to eight.

What the cuts leave to the screen: the compass, taught at the landing, turns to the MEDICINE BAG as the catch is made (its icon is under the clock in the picture), so the box no longer names it.

| Before | After |
|---|---|
| ![before](before-catch.png) | ![after](after-catch.png) |

Before is `docs/screens/catch-one-thing/after-catch.png` (#1520). After is from a test-mode pixels build at 800x600 with `tools/playtest/ai-player/act`: a new game, the first raid, the PIDGEY weakened and caught.
