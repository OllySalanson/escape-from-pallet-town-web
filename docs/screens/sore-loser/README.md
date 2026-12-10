# The sore loser holds the CHAMPION BELT

Mission 12, THE CHAMPION BELT, on a 390x844 phone held upright, played by touch. THE BATTLE ARENA's RECEPTIONIST says a sore loser ran off with the belt and is hiding at THE GREY STONES.

| Before (main at ff54330e2) | After |
|---|---|
| ![the belt alone on the ground](before-belt-alone.png) | ![RUFUS standing on the belt's spot](after-rufus-stands.png) |
| The belt lies on the grass by the rocks, the compass on it, nobody near. | SORE LOSER RUFUS stands there with it. The hatched tiles in front of him are his look, as for any trainer. |

The rest of the after run:

| He sees you | He loses | Back on the map | Home |
|---|---|---|---|
| ![his line](after-rufus-says.png) | ![his losing line](after-rufus-beaten.png) | ![the hand-over](after-handover.png) | ![handed over](after-belt-home.png) |
| "This belt's MINE! The ref blinked, so that final doesn't count!" | "That one doesn't count either!" | `RUFUS: "Fine! Take the dumb belt. It pinches anyway."`, then "You got the CHAMPION BELT!" | The RECEPTIONIST takes it and gives the FOCUS BAND. |

Each raid seats the belt, and him, on a fresh tile of THE GREY STONES, so the two pictures are of the same corner on different raids.

## How they were made

`mission-12-save.json` is the save from the missions phone test, in the harbour after mission 11, with mission 12 in hand: BULBASAUR 6 on 15/21 HP, PIDGEY 3, EEVEE 6. Each build was a test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`, served by `vite preview`), opened at `?testmode=pixels` in Chromium emulating a 390x844 phone with touch, the save put in storage first.

Played by touch from CONTINUE: the pad's OK at the title, the d-pad up FOSSIL AVENUE to THE RAID ARENA's rail, OK to look down, a tap on JUMP IN. In the raid the walking was done by the playtest tools' path walker, toward the compass's tile. Every fight, menu and box was done by the pad: OK through lines, the d-pad and OK through FIGHT, ITEM and RUN, BACK out of a wrong choice, and PACK, a tap on the berry and OK for medicine outside a fight. The shots were taken as the game reached each moment.

The before run stops at the belt. The after run is the whole mission: to RUFUS, through the fight, out by MOOR GATE, home behind Oak to the RECEPTIONIST.
