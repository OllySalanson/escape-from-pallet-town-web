# YOUR NAME? waits for BLUE

Home from a new game's first raid, the pit plays the raid back, Oak names the red
trail, and BLUE climbs out of the pit to read the walk like homework before he
vaults back over the fence. A save with no name is then asked for one
(`BaseScene.askTheNameOnceHome`), before Oak walks the player to JOY.

The question waited for the replay, the crowd's look and any open box, but not
for BLUE. His climb and his look down at the pit say nothing, so in that quiet
YOUR NAME? came up over him. He stood waiting under it, and once it was put off,
his "MILLBROOK. Predictable." read as his answer to the name screen.

| Before | |
|---|---|
| ![YOUR NAME? up while BLUE stands at the rail, his line not yet said](before-name-over-blue.png) | ![After LATER, BLUE's line comes as if in answer to the name](before-blue-answers-the-name.png) |

| After | |
|---|---|
| ![BLUE reads the raid first](after-blue-reads-the-raid.png) | ![BLUE gone back over the fence, then YOUR NAME?](after-then-the-name.png) |

## How these were made

The "before" pictures come from the first-hour real-speed pass on 9 Dec 2026: a
plain build of main at `6f54f233a` (`npx vite build --base=/`, served by
`vite preview`), played by `tools/playtest/firstRaid.mjs <url> <dir> --catch --home --live --shots`
at 1200x768. Only a plain build asks the name, because test mode has no names
service.

The "after" pictures are the same walk with the fix, on a test-mode build
(`VITE_EPTW_TEST_MODE=1 npx vite build --base=/`) at
`?testmode=pixels&harbour=local`. The local harbour stand-in gives test mode a
names service, so the question is asked there too, on stepped frames:
`firstRaid.mjs "<url>?testmode=pixels&harbour=local" <dir> --catch --home --shots`.
`src/game/scenes/nameOnceHome.test.ts` holds the order.
