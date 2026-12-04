# Oak's red ribbon: a mission looks like a mission

The captain, 4 Dec 2026, of the guided-missions plan: "I really like Oak's Red
Ribbon." Before, a mission's name was set in the same plain capitals as
everything else: BROCK'S CRATE on the cork board looked like the job beside it, and
Joy's bag came home as one more thing in the chest.

**The feeling:** when a mission's thing comes home, the player sees the red
ribbon they were given it on, stamped HOME, and knows they did the thing
somebody at base was waiting for.

Now a mission's name is only ever written on a crimson banner with forked
tails and a gold trim, and nothing else is. One look, two sizes:

- **Full** - MISSION 1 in gold over the name: a cork board slip (sealed in red
  wax rather than pinned), and the result stage, under the deed, at twice the
  game pixel, stamped HOME as the screen answers.
- **Compact** - the number in a gold coin before the name: a row in a list
  (the favours list, the result's MISSION row).
- **On Oak's wireless** the ribbon is painted on the canvas and heads the top
  line, in place of the thing's picture and pin (the picture is on its key
  below, and the ribbon is mark enough), so even the longest name, MAUD'S
  LIBRARY BOOK, leaves room to say how far.

A job stays plain paper and a favour that is not a mission stays blue paper,
in plain ink.

| | Before | After |
|---|---|---|
| Cork board | ![before](before-board.png) | ![after](after-board.png) |
| Favours list | ![before](before-favours.png) | ![after](after-favours.png) |
| Oak's wireless | ![before](before-wireless.png) | ![after](after-wireless.png) |
| Result stage | ![before](before-stage.png) | ![after](after-stage.png) |
| Result, full report | ![before](before-result.png) | ![after](after-result.png) |

At 1280x720, and on an upright phone:

| Cork board, 1280x720 | Result stage, 1280x720 | Cork board, phone | Favours, phone | Wireless, phone |
|---|---|---|---|---|
| ![](after-board-720.png) | ![](after-stage-720.png) | ![](after-board-phone.png) | ![](after-favours-phone.png) | ![](after-wireless-phone.png) |

Close up, at 4x: the full ribbon on the board, and the canvas one on the wireless.

![the full ribbon, 4x](after-board-close.png)
![the wireless ribbon, 2x](after-wireless-close.png)

## Directions not taken

From the plan's three: **a gilded place-sign** (FireRed's place-name plank,
gilded) already means "where you are"; **Oak's telegram** ("OAK'S ORDERS: ...
STOP.") is wordy and pale on the vale's grass. The captain picked the ribbon.

## How these were made

A test-mode build of each side (`VITE_EPTW_TEST_MODE=pixels`, `--base=/`),
served with `vite preview`, one headless Chromium at a time:

```
node tools/playtest/corkBoard.mjs <url> <dir> --raids=4 --told=stakes --errands=brocks-crate,ships-log --heard=board-long-shadow [--window=1280x720 | --phone=portrait]
node tools/playtest/oakWireless.mjs <url> <dir> --raids=4 --at=3 --errands=library-book,brocks-crate [--phone=portrait]
node tools/playtest/resultShots.mjs <url> <dir> [--window=1280x720] [--before]
```

The before pictures are `main` before the harbour's cloud became fourteen
pieces (#1194), which numbered the missions afresh and made Oak's parcel one;
the after pictures are this branch on top of it, so the board's slips differ.
The favours list was opened with O in Oak's lab on a save with Joy's bag
handed over, Ned's tackle box, Brock's crate (home), Oak's parcel, the
Bolthole key and the Ship's Log (a favour, not a mission) in hand.
`resultShots.mjs` now also plays a first raid home with Joy's bag and fails a
HOME stamp that is not down or that covers the name.
