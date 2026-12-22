# TEAM PLANET are scarecrows

Mission 8 sends you to GARDENER IVY's beans for the WATERING CAN. It is the first mission after your face goes up on the posters, so TEAM PLANET hide from you. There is nowhere to hide by a bean bed, so they are scarecrows. The birds are not scared of them at all.

![Two scarecrows with birds on them, whose eyes follow the player. The watering can is taken, and they hop away on their poles](whole.gif)

| | Before | After |
| --- | --- | --- |
| Laptop, 1280x720 | ![](laptop-before.png) | ![](laptop-after.png) |
| Phone, 412x915 | ![](phone-before.png) | ![](phone-after.png) |
| Small phone, 375x667 | ![](small-before.png) | ![](small-after.png) |

All of it:

![They lean on their poles, freeze with their arms out as the player comes, and hop away once the can is taken](going.png)

**THE BOSS's words fit on a small phone.** He speaks once in a raid, on mission 6. If BLUE had said his starter was coming, its face by the clock took the last of the room, and THE BOSS's words went off the top of the screen. Now they hang under the hole when there is no room over it.

| Before | After |
| --- | --- |
| ![His words are cut off by the top of the screen](boss-words-before.png) | ![His words are whole, under the hole](boss-words-after.png) |

**The box waits a second.** "You found the TACKLE BOX!" was typed over the big fish towing them away. While any of them is on the screen it now waits a second first.

| Before | After |
| --- | --- |
| ![A text box over the river as they are towed off](fish-box-before.png) | ![The same moment with nothing over it](fish-box-after.png) |

**Mission 6 always has them on it.** About one time in twenty the amber lies in a dead end or a lane two tiles wide, where a hole would block the way, and nobody was there. Now they are stood over it there, and run when they see you.

![TEAM PLANET over the amber at the end of a narrow lane, running off](lane.png)

## How these were made

A test-mode build of `main` and one of this change, walked with real keys a step at a time, on one seed so both lay the same raid:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/planetScarecrows.mjs <build url> <out> --seed=1 --level=18 [--phone=portrait|small]
    node tools/playtest/planetScarecrows.mjs <build url> <out> --seed=1 --level=18 --before

`--way=leave|reload|late` plays the other ways it can go, and `--live` lets it run at real speed. The two of them are drawn by `scripts/draw-planet-scarecrows.mjs`. THE BOSS is `planetHole.mjs --phone=small --ace --level=14 --seed=8`, the box is `planetFishing.mjs --way=leave --phone=small`, and the lane is `planetSighting.mjs --mission=6 --seed=578087`.
