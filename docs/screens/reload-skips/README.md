# What a reload skipped, and what it added

The reload hunt of 3 Dec 2026 reloaded the page at every awkward moment of a raid and took the raid up again with CONTINUE. Four of the things it found are fixed here. The "before" pictures were played on `main` at 1a99b9e6f; the "after" pictures on this branch. Every reload is a real page reload of the AI player's tab, then CONTINUE.

## 1. A reload was a fight

A raid taken up always names the tile it stood on, and the world took that for the way back from a fight: the district's hunter heard a fight that never happened, and the grass round the player hid nobody for a minute.

| Before | After |
|---|---|
| ![](before-1a-tanglewood-standing.png) Standing still in TANGLEWOOD, AGATHA on her round at 240,146 | ![](after-1a-reedmere-standing.png) Standing still in REEDMERE, its keeper on her round at 79,227 |
| ![](before-1b-agatha-caught-after-reload.png) 12 s after the reload AGATHA has walked straight to the player | ![](after-1b-14s-after-reload.png) 14 s after the reload the keeper is still on her round, has never seen the player, and the grass keeps the real fight's time |

Only the record a fight writes as it ends (a catch, a getaway, a legend's one throw) settles a fight when it is taken up.

## 2. A guard caught just before the reload stood up again

| Before | After |
|---|---|
| ![](before-2a-gotcha.png) "Gotcha! WEEDLE was caught!", reload | ![](after-2a-gotcha.png) The same, on this branch |
| ![](before-2b-guard-back-after-reload.png) The Weedle in the team, and the same Weedle back on HIVE ROW | ![](after-2b-guard-gone-after-reload.png) The guard is gone, and its line is said: HIVE ROW and its GREAT BALL are open |

## 3. An evolution was put off a whole level

| Before | After |
|---|---|
| ![](before-3a-evolving.png) "What? CHARMANDER is evolving!", reload | ![](after-3a-already-won.png) "The fight was already won.", with the fallen Squirtle off the field |
| ![](before-3b-still-charmander.png) A Charmander until level 17 | ![](after-3b-evolving-again.png) The evolution is asked again |
| | ![](after-3c-evolved.png) Charmeleon |

## 4. Oak's Potion line was skipped

| Before | After |
|---|---|
| ![](before-4-no-potion-line.png) Taken up after "Got away safely!" at 4/18 HP: nothing | ![](after-4-potion-line.png) After "Back where you left off", Oak's Potion line |

## How they were made

`tools/playtest/ai-player/act start --persona=softlock-picker --rebuild --storage=<save>` with `EPTW_WINDOW=1280x800`, the page reloaded on its own tab through `tools/playtest/browser.mjs`'s `reattachPage` (`Page.reload`), then `act choose CONTINUE`. Set-up shortcuts, written by hand and nothing else: Charmander's experience one short of the next level for 3, and, for 2, Poké Balls added and taken back out of the pack between throws. Everything after was play.
