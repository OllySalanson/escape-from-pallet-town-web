# The next mission is jumped in for, never held by Oak

The result screen at 1280x720, home from mission 1 on a new save. The NEXT
MISSION plate drew THE BOLTHOLE KEY on Oak's ribbon and under it "For the
POLICEMAN. Oak has it at the RAID ARENA." Under the ribbon, "it" read as the
key: as if Oak had it, when it is in a MEOWTH's hoard out in the vale. Now it
says "For the POLICEMAN. Jump in at the RAID ARENA.", on one line as before.

- `before.png` - before this change, in play.
- `after.png` - the same screen with the new line set into the plate in the
  page (the line is `nextStepCard`'s, pinned in `nextStep.test.ts`), to show it
  stays on one line and the stage keeps its layout.

Made with `tools/playtest/ai-player/act` (`EPTW_WINDOW=1280x720`) against a
`?testmode=pixels` build. At 800x600 the plate shows only the ribbon (the
result screen's tightest step drops this line).
