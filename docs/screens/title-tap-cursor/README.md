# A tapped title button's question starts with its cursor

On the title, a press on a button that asks a second question - EXPLORE, or
NEW GAME over a save - draws the question with its cursor on the answer that
changes nothing (BACK, KEEP IT). With a finger, the question came up with the
cursor on no answer at all, and the line under it still spoke for the button
that asked.

Phaser hands out a finger's press before its over (`InputPlugin.update`,
TOUCH_START: down, then over), because a finger has no hover. The press asked
the question; the over that followed came from the row just pressed, and the
title took it as aim and pointed the cursor back at that row - EXPLORE, or NEW
GAME - which the question does not have. A mouse is already over a button
before it clicks, so it never met this.

Now an over is aim only when the pointer moved there (`aimedThere` in
`src/game/input/pointerAim.ts`), the test the battle panel already made for
the same reason. A mouse moved over a row still points the cursor at it.

| tapped by a finger (360x740) | cursor before | cursor after |
| --- | --- | --- |
| EXPLORE, first time | EXPLORE (not in the question) | BACK |
| NEW GAME, with a save | NEW GAME (not in the question) | KEEP IT |

`explore-tapped-360x740.png`: A SANDBOX, NOT THE GAME after a tap on EXPLORE.
Before, neither answer is lit and the line says EXPLORE's NO STAKES. After,
BACK is lit and the line is the question's keys.

## How it was made

A test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`) served
locally, opened as `narrow` from `tools/playtest/phone.mjs` on a fresh
browser. The button was found among the title's texts, tapped with `touchTap`,
and the title's `choice`, `menu.question` and `promptText` read two seconds
later. For NEW GAME with a save, a game was started first and the page loaded
again. A `desktop` run moved the mouse over MAKE A MAP and EXPLORE
(`Input.dispatchMouseEvent`), clicked EXPLORE, and moved over EXPLORE IT; the
cursor followed each move. Before is main at 8ba33d13d with #1635's touch pad
change, which does not touch the title.
