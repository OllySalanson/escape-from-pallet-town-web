# Touch: no keyboard keys on a phone, and a tray that is one size

The fresh-phone hunt (2 Dec 2026) played the game start to finish on an upright
phone and found letters a thumb cannot press drawn all over the menus, dead
keys left on the tray in a fight, and FAVOURS drawn at half the size of LOOK.

Every `before-` picture is the hunt's own. Every `after-` picture was taken in
the machine's headless Chromium (`fm-browser.sh`), emulating a 390x844 phone at
device pixel ratio 3 with real touch events, against a `?testmode=pixels` build.

| Finding | Before | After |
| --- | --- | --- |
| 5. YOUR THINGS drew `[B] THINGS [P] POKÉMON [Q] ALL [E]` and `[R] TURN` | `before-things-keys.png` | `after-things.png`: the words alone; OK stays OK |
| 5. MAP's `[Z] WHOLE` | `before-map-z-key.png` | `after-map.png` |
| 5. SETTINGS' `[N]`, `[ALT][OK]`, `[F]` | `before-settings.png` | `after-settings.png` |
| 5. PACK's `DROP ONE [X]`, read as a close box | `before-pack-drop-x.png` | `after-pack.png` |
| 15. OAK, LOOK, PACK, TEAM, MAP left dead on the tray in a fight | `before-battle-tray.png` | `after-battle-tray.png`: the tray is empty and the pad is the fight's |
| 16. FAVOURS at half LOOK's size | `before-favours-small.png` | `after-tray-one-size.png`: every key in a tray takes the largest size at which all their words fit |
| The phrase list said `[T] CLOSE` as a `[CLOSE]` button the pad does not have | - | `after-say-back.png`: `[BACK]` |

How: a DOM keycap goes through `touchKeycap` (`input/touchWords.ts`) as the
canvas's keys already did, and `ui/menuWords.ts` hides one the pad has no button
for. YOUR THINGS' own `.things-cap` is now one of those keycaps. A tray's keys are
fitted together (`trayFontSize` in `ui/touchPad.ts`).
