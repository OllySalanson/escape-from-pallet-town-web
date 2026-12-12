# The first jump shows what a raid can cost

Five fresh players tried the first hour on 12 Dec 2026. Jo, Pat and Nia jumped
into their first raid without knowing a raid could cost them anything: the first
look down was the pit, the landing's name and JUMP IN, and the SAFE / AT RISK /
AT HOME strip waited for the second jump. Leo, who saw it there, called it the
clearest thing in the hour. The captain's pick from that report: show the strip
at the first jump, pictures only, no button, gone when JUMP IN is pressed.

**The feeling:** at the rail, before the first fall, the player sees their
partner and the Potions behind a padlock, the pack and its balls in red, and two
balls at home - and jumps knowing which of them the vale could take.

| | Before | After |
|---|---|---|
| 1280x720 | ![before](before-1280x720.png) | ![after](after-1280x720.png) |
| Phone, upright | ![before](before-phone.png) | ![after](after-phone.png) |

- Still one answer, JUMP IN, with no NOT YET for a pressed SPACE to land on, and
  still no press taken for its first moment (`RELEASE_ARMING_MS`).
- The strip is the second jump's own picture (`BaseScene.kitPicture`), so the
  first and second jumps now look the same; it goes with the box on JUMP IN
  ([landed](after-jumped-1280x720.png)).
- The portal opens in the room the box leaves above it, as it already did for a
  question with a picture.

Made with `tools/playtest/firstRaid.mjs --shots`, `--window=1280x720` and
`--phone=portrait --dpr=1`, against a `VITE_EPTW_TEST_MODE=pixels` build of
`main` (before) and of this change (after), the picture `10-looking-down.png`.
