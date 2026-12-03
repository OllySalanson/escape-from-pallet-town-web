# The way back to THE RAID ARENA

Finding 4 of the non-gamer playtest of 3 Dec 2026. Home from the first raid,
the escape screen said "Pick it at the RAID ARENA before you jump". Joy then
healed the team at the shore and Oak went back up the avenue. After that,
nothing in the harbour pointed back to the arena, and the tester found it by
guessing at the red carpet. At the rail the job was already chosen, so there
was nothing to "pick".

Two changes:

- The yard's gold chevron to the arena's door (`base/wayMark.ts`) used to go
  once the first raid began. Now it stays until three raids have begun
  (`showsTheWayToTheArena` in `hub/firstRaid.ts`). It is hidden while Oak or
  Joy are leading the player. The chevrons up the hall's runner are still for
  the first raid only.
- The NEXT JOB card says where the job waits, not that it needs picking:
  "It waits on the rail at the RAID ARENA".

| | Before | After |
|---|---|---|
| Harbour, desktop 1280x800 | ![](before-desktop.png) | ![](after-desktop.png) |
| Harbour, phone 412x915 upright | ![](before-phone.png) | ![](after-phone.png) |
| Escape screen, desktop | ![](card-before.png) | ![](card-after.png) |

How they were made: each is a `VITE_EPTW_TEST_MODE=pixels` build served by
`vite preview` and driven in the machine's headless Chromium (`fm-browser.sh`).
The phone was emulated with `tools/playtest/phone.mjs`'s `portrait` device.

- Harbour pictures: a fresh save deployed through `tools/playtest/deploy.mjs`.
  The save was then written as home from that raid with Joy's heal done (no
  raid in flight, the first bank of cloud lifted), the page reloaded, CONTINUE
  pressed, and the player walked 18 tiles down from the arena, to the square
  by Joy's Center.
- Escape-screen pictures: `tools/playtest/raid.mjs --stepped --pixels
  --window=1280x800 --seed=7 --shot=...`, a fresh save's first raid, out by
  the Westward Road.
