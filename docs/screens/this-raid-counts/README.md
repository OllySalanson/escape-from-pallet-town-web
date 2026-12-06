# THIS RAID counts things as the report does

At the foot of a raid's full report, THIS RAID listed what the raid cost as a stock list: **Used: 1× Poké Ball · Put down to make room: 1× Parts Crate · 1 trainer beaten**. The report above it already counts in sentences ("a Lamp Oil", "3 Potions"), so THIS RAID now uses the same words (`describeGroup`): **Used: a Poké Ball**, **Put down to make room: a Parts Crate**, and "a Poké Ball and 2 Potions" for more than one kind. Money stays a sum, ₽32.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both pictures are the full report at the end of `node tools/playtest/firstRaid.mjs <url> <dir> --shots --catch`, which plays mission 1 as a newcomer would. They ran on `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after). The two runs went differently: the before run put a crate down for room, and the after run left a TM behind. So the facts beside "Used:" differ, and only the counting is the change.
