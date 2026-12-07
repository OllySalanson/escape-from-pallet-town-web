# A phrase bubble at the screen's edge stays on the screen

Somebody in the harbour saying a quick phrase gets a bubble over their head,
centred on them. When they stood at the screen's edge, the bubble ran past it
and was cut: on a phone's narrow screen, during mission 3's walk with Oak, a
regular at the left edge said "EE YOU AROUND!".

The raid's townsfolk had the same fault and were fixed on 5 Dec 2026: the
screen's two sides are walls a bubble is seated clear of (`offScreenSides` in
`base/speechBubble.ts`). It slides along inside the screen, its tail still over
the speaker. The harbour's figures (regulars, other players, a friend in a raid
room, all drawn by `base/harbourFigures.ts`) kept their bubbles only within the
map's width, which is the screen's edge only where the camera stops at the end
of the map. Now they seat them clear of the screen's sides too.

Measured at 360x740, another player on the last whole tile inside the screen's
right edge saying SEE YOU AROUND! (world pixels, screen 0 to 360 wide):

| | bubble | on the screen | tail over the speaker (344) |
| --- | --- | --- | --- |
| before | 296 to 392 | no: 32 pixels cut | yes |
| after | 264 to 360 | yes | yes |

`right-edge-360x740.png`: before, SEE YOU AROUN cut by the right edge; after,
the bubble whole, slid left, its tail on the speaker.

## How it was made

A test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`) served
locally. `tools/playtest/oaksTour.mjs --mission=3 --phone=narrow` played
mission 3's handover to its end, in the harbour by Oak's lab. A copy of the
driver then wrapped the scene's `harbourFigures.update` to add one more figure,
AMY, on the last whole tile inside the camera's right edge and saying SEE YOU
AROUND!. That runs through the same draw, camera and seating as every regular.
It stepped 800 ms of frames, took the picture, and read the figure's
`bubbleBox` against the camera's `worldView`. The fault was first seen
unprompted in the same tour's eighth picture, at the left edge. Before is the
PACK branch (#1645) on main at 02962a682, which does not touch the harbour.
