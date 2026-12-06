# The Gym Guide's word on a first raid

The Gym Guide outside THE RAID ARENA has one line about the raid you've just come home from. After a first raid that got out, he said "You came back! First raid, and you came home!", one thing twice. Now it pairs with his line for a first raid the vale won:

| First raid | Before | After |
|---|---|---|
| got out | You came back! First raid, and you came home! | First raid, and you got out? You're a natural, champ! |
| lost | First raid, and the vale won? Next one's yours, champ! | (unchanged) |

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

The pictures were taken with `node tools/playtest/welcomeHome.mjs <url> <dir> home.json` (its `first-raid` case), where `home.json` came from `node tools/playtest/raid.mjs <url> --stepped --seed=7 --starter=Charmander --raids=2 --skip-contract --save-out=home.json`. The runs used `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after).
