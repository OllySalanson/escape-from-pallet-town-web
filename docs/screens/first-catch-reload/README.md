# The first catch, its page gone before the world came back

A new save's first raid starts with a catch. The softlock hunt of 3 Dec 2026 closed the tab while the ball wobbled ("1..."), with BLUE already beaten. On CONTINUE the Pidgey was in the team, but the compass still said CATCH THE PIDGEY. It pointed at the square's other Pidgey, which is held back once a catch is made, so it led to an empty tile and said HERE there. It stayed that way until 0:30 was left, and then BLUE's last-stand team came at 0:00.

The catch was only ever settled on the way back from its fight. A raid taken up after a reload comes back into the world by its own branch, so that step never ran. Now it runs on that branch too. It was without a word until 22 Dec 2026, when the captain settled that a line of Oak's cut off is said again: `docs/screens/cut-off-line/`.

| | Before | After |
|---|---|---|
| Desktop, 1280x800 | ![](desktop-before.png) | ![](desktop-after.png) |
| The compass, desktop | ![](compass-desktop-before.png) gold, CATCH THE PIDGEY: HERE | ![](compass-desktop-after.png) green, OUT: WEST · OR ₽75: SOUTH |
| Phone, iPhone 390x844 | ![](phone-before.png) | ![](phone-after.png) |
| The compass, phone | ![](compass-phone-before.png) | ![](compass-phone-after.png) |

The beam over the player in every picture is the pit's "on air" beam: the catch is a prize lifted, and it is meant to be there.

## How they were made

All four were made with the AI player (`tools/playtest/ai-player/act`) in the WSL Chromium, one browser at a time, from a save kept at the moment of the throw (`blue-first-then-catch-throw.storage.json` in the softlock hunt's evidence).

```bash
EPTW_WINDOW=1280x800 act start --persona=softlock-picker --rebuild --storage=<save>   # or EPTW_DEVICE=iphone
act choose CONTINUE
act next; act walk 90 157            # the tile the old compass led to
act shot <name>                      # on the phone, `act tap 354 309` first so the touch pad shows
```

- Desktop before: the hunt's own picture on `main` at `70e89d74f`, at 3:30 left.
- Phone before: this branch with the one settling call switched off and rebuilt.
- Both after pictures: this branch.

The compass crops are the same pictures cut and scaled with ffmpeg (`crop=230:150:1010:5,scale=460:300:flags=neighbor` on desktop, `crop=100:60:290:58,scale=400:240:flags=neighbor` on the phone).

The milder save (`catch-reload-compass-stuck.storage.json`, with BLUE not yet come) was played too. After CONTINUE the compass pointed out, and BLUE still came a few steps later, as he does after Oak's line.
