# The raid result talks to a newcomer

The captain, playing as a new player on 1 Dec 2026: "How can I make a decision
off of something that I don't know what it means?" The result screen at the
end of every raid, and its full report (L), spoke a raider's language:
EXTRACTED, Banked, rode out unprotected, 1 ENTRY, THE GAMBLE, SECURE SLOT,
"A wipe would have cost you". The report's own summary said THE LOCKER while
its heading said SECURE SLOT.

**The feeling:** home from the first raid, the player sees what they brought
home, what was at risk and what was safe, in words they already know.

| Before | After |
|---|---|
| ![before](before-result.png) | ![after](after-result.png) |
| ![before](before-report.png) | ![after](after-report.png) |

## Every line changed

| Where | Before | After |
|---|---|---|
| Top bar | EXTRACTED · WESTWARD ROAD | OUT BY WESTWARD ROAD |
| Summary | Banked Pidgey. | You brought home Pidgey. |
| Summary | 2 Poké Balls and your Raid pack rode out unprotected and came home. | 2 Poké Balls and your Raid pack: at risk, and home safe. |
| Summary | Nothing you took in was ever exposed. | Nothing you took in was at risk. |
| Summary | Nothing you took in was exposed but your Raid pack. | Only your Raid pack was at risk. |
| Summary, a job done | Job banked, plus Pidgey. / Job banked. | Job done, and you brought home Pidgey. / Job done. |
| Summary, nothing found | No new haul. | Nothing new. |
| Summary, the clock ran out | The extraction window closed on you. | Time ran out. |
| Left pane heading | BANKED · 1 ENTRY | BROUGHT HOME · 1 |
| Left pane, with a job done | (sub-heading) BROUGHT HOME | FOUND |
| A thing's tag | BANKED | HOME |
| A thing in the locker's tag | PROTECTED | SAFE |
| Under the pack | Your Raid pack came home, all 18 squares of it. | (gone: its row already says CAME HOME) |
| Right pane heading | THE GAMBLE | AT STAKE |
| Right pane | SECURE SLOT | THE LOCKER |
| Right pane | CARRIED AT RISK | AT RISK |
| Right pane, nothing at risk | Nothing was carried unprotected. | Nothing was at risk. |
| Right pane | A wipe would have cost you Pidgey, 2 Poké Balls and your Raid pack. It did not happen this time. | Had you gone down, you would have lost Pidgey, 2 Poké Balls and your Raid pack. |
| This raid | Supplies spent: 1× Poké Ball / No supplies spent | Used: 1× Poké Ball / Nothing used |
| This raid | Put down for room: | Put down to make room: |
| This raid | Left on the ground: ₽75 - you walked out past it | Left behind: ₽75 (the line is gone since 12 Dec 2026, `docs/screens/no-left-behind/`) |
| This raid, a late escape | Extracted after the raid enraged | Out after the clock ran out |
| Footer | Everything above is on YOUR TEAM, ready for your next raid. | What you brought home is on YOUR TEAM, ready for your next raid. |
| Footer, nothing new | Nothing new to bank, but your loadout is back at base and ready to redeploy. | Nothing new, and what you took is back at base for next time. |
| Footer, nothing new | Nothing new to bank. What is left of your loadout is back at base. | Nothing new. What is left of what you took is back at base. |
| Footer, only experience | No gear banked, but what your party learned is banked with them. | Nothing new to keep, but your team came home stronger. |

THE LOCKER stays: it is a real thing in THE RAID ARENA's hall, the one the
first jump's picture shows padlocked. NEXT JOB on the result is the missions
board's, left to the arena build.

## How it was made

`tools/playtest/firstRaid.mjs --shots --catch --window=1280x800` from a fresh
save, on a `VITE_EPTW_TEST_MODE=pixels` build of `main` (before) and of this
branch (after). The driver now presses L on the result and photographs the full
report, and prints every word on both.
