# A way in you landed by is yours from then on

Mission 2 lands a new friend at the STEPPING STONES (`Errand.landsAt`), over the
bridge beside the BOLTHOLE KEY. Landing there did not count as reaching it, so
once the key was home its light was gone from the pit, and every raid from
mission 3 on landed at MILL SQUARE - through mission 15 on the saves of the
mid-game look, 150 steps from PINE HOLLOW and 157 from THE KITCHEN GARDEN. A way
in landed by is now kept as one walked to is (`WorldScene.keepTheWayInLandedBy`),
quietly, and the rest of the vale's ways in are still found on foot. The
captain's pick of three, 10 Dec 2026.

| | before | after |
| --- | --- | --- |
| The pit at the rail for mission 3, a new game's | `pit-before.png`: MILL SQUARE alone | `pit-after.png`: MILL SQUARE 1/2, and the STEPPING STONES' light east of it |
| One press right on LAND | (nothing to move to) | `pit-after-stepping-stones.png`: STEPPING STONES 2/2 |

Whole 1280x720 screens. Made with a `?testmode=pixels` build of `main` and of
the branch: a new game played by `tools/playtest/firstRaid.mjs --catch --home
--again` to mission 2's landing in the AI player's browser, then the AI
player's `act` CONTINUEd the raid out by WESTWARD ROAD, followed Oak home to
the POLICEMAN, walked into THE RAID ARENA and stepped up to the rail. Read off
each side's save at the same moments: `reachedInsertions` stayed `[]` on main
and was `["greystone-vale-stepping-stones"]` on the branch from the landing on.
