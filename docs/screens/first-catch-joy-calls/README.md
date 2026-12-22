# After the first catch, JOY rings in and gives her bag

The captain, 8 Dec 2026, three asks about the first hour:

1. "After the first catch, the guide pops up congratulating you and takes you to the healer to get
   it healed. The healer says she needs her medicine bag and sets that mission, so the bag mission
   has context."
2. "If you don't complete your mission within a minute, the guide's message telling you where to
   get out should also remind you to follow the compass."
3. "After you speak to the policeman and he sets his mission, the guide should take you back to the
   rail ready to jump in; you should not have to walk there yourself."

## 1. The first catch, and JOY's mission

On `main` Oak gave the bag at the rail before the first jump, for a nurse nobody had met. He named
it again after the catch. JOY first spoke of it when she thanked the player at home.

| Before: the rail | After: the rail |
|---|---|
| ![](before-rail-mission-line.png) | ![](after-rail-one-line.png) |

| Before: after the catch | After: Oak takes it to JOY |
|---|---|
| ![](before-after-the-catch.png) | ![](after-1-oak-takes-it-to-joy.png) |

| After: the plate dips, comes back with JOY and rings | After: her last word stamps MISSION 1 |
|---|---|
| ![](after-2-joy-rings-in.png) | ![](after-3-mission-stamped.png) |

Oak's face stands up out of the dialogue box on a small plate (`ui/callerPlate.ts`). The plate is
drawn just under the box, so it rises out of it and never covers a word. When he puts the player
through, the plate dips into the box and comes back up with JOY's face on it, and rings with Oak's
own ring. Her second line stamps the ribbon, as the harbour stamps a mission a keeper gives
(`base/missionStamp.ts`). The compass is already gold on the bag. Every box is eight words or fewer.

## 2. A minute left without the bag

| Before | After |
|---|---|
| ![](before-minute.png) | ![](after-minute.png) |

![After: the compass on the ride, green](after-minute-compass.png)

The compass has just turned green to the ride, with its spin and flash. Oak now says to follow it.
A player already standing on the ride is not told to. From that moment the compass stays on the
ride even for a save that still owes the catch (since 22 Dec 2026 from the moment the ride is
called, a minute left or not: `WorldScene.catchComesNext`).

## 3. The POLICEMAN, then back to the rail (already on `main`, #1802)

| His ribbon | "To the rail!" | Up the runner behind Oak | At the rail, the jump theirs |
|---|---|---|---|
| ![](rail-1-policeman-ribbon.png) | ![](rail-2-to-the-rail.png) | ![](rail-3-up-the-runner.png) | ![](rail-4-at-the-rail.png) |

Nothing changed here. `oaksTour.mjs --mission=1` on this branch's build passed every check: Oak
led them up FOSSIL AVENUE, in through THE RAID ARENA's door and up the runner, and stood at his
place at the rail. Nothing was under way there, and the jump was theirs.

## How these were made

All of them were taken at 1280x720 on `VITE_EPTW_TEST_MODE=pixels` builds (`npx vite build --base=/`),
served by `vite preview`. "Before" is `main` at 2afedc56b; "after" is this change.

- The rail and the catch: `node tools/playtest/firstRaid.mjs <url> <dir> --shots --catch --window=1280x720`.
  It now pictures Oak's line to JOY (`oak-takes-it-to-joy`) and each of hers (`joy-on-the-line`).
- The minute: the same command with `--late` (new). Once the catch is read through, it runs the
  raid's clock on to a minute left with the bag still lying out there.
- The rail: `node tools/playtest/oaksTour.mjs <url> <dir> --mission=1 --window=1280x720`.

`firstRaid.mjs --catch --live` on a plain build at real speed played the same lines in the same order.
