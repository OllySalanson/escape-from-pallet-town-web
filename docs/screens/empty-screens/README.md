# An empty screen offers only what works

This is row 15 of the cynic's menu teardown (28 Nov 2026). Two screens offered keys that did nothing.
- **RAID WITH A FRIEND, before a name is chosen:** "ARROWS move · ENTER choose" over a screen with nothing to move to. Its header chip, "2 POKÉMON · 9 KINDS OF ITEM", had nothing to do with friends. Now its keys line says "ESC back", and the chip is gone.
- **KNOCK ON A DOOR, with nobody else housed:** "ENTER knock". Now it says "ESC back" while asking, in trouble or with nobody to knock on, and "ARROWS move · ENTER knock" only over a list of doors.

| before | after |
|---|---|
| ![](before-friend-1280x800.png) | ![](after-friend-1280x800.png) |

`tools/playtest/menusAudit.mjs` now fails any screen whose keys line names ENTER or "ARROWS move/choose" over a body with nothing to choose. "ARROWS read" is left alone: it scrolls a reading pane. On `main` it named RAID WITH A FRIEND; on this change it names no screen of the 23.
