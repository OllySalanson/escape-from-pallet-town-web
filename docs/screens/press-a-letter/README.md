# A phone is never told to press a letter (non-gamer playtest, 3 Dec 2026)

This is finding 3 of the non-gamer playtest of 3 Dec 2026. On a phone, after
the first catch with a hurt partner, Oak said "BULBASAUR is worn out! **Press
B** for your pack". A phone has no B key. The only button with a B on it was
BACK, and BACK shut the line. The pack never opened, and the partner went into
the next fight hurt.

The touch pad already rewords a bracketed key ("[B] PACK" is "[PACK]") and
drops a screen's letter written as an aside ("YOUR THINGS (B at base)" is "YOUR
THINGS"). A letter in plain prose slipped through both. Five lines did this,
and each now names the button's own word with the letter as an aside:

| Line, on a keyboard | On the phone |
|---|---|
| OAK: BULBASAUR is worn out! Open your PACK (B) and give it a POTION before the next fight. | ... Open your PACK and give it ... |
| PIDGEY is on the next raid's team. Change it on YOUR TEAM (P). | ... Change it on YOUR TEAM. |
| PIDGEY will go on the next raid. See it on YOUR TEAM (P). | ... See it on YOUR TEAM. |
| Put it out in THE BOLTHOLE: DECORATE (H) in the house. | ... DECORATE in the house. |
| That was the last Potion. Point at what to drop next, then DROP ONE (X). | ... then DROP ONE. |

H, the house's DECORATE key, joins the letters whose aside the phone drops.
`touchWords.test.ts` scans every line in `src/game` so that no new one says
"press" followed by a letter.

| | Before | After |
|---|---|---|
| Desktop, 1280x800 | ![](before-desktop.png) | ![](after-desktop.png) |
| Phone (portrait) | ![](before-phone.png) | ![](after-phone.png) |

The phone before is the playtest's own `p19-press-b-phone`. The others come
from test-mode builds (`VITE_EPTW_TEST_MODE=1 npx vite build`) driven by
`tools/playtest/ai-player/act`, on desktop at 1280x800 and with
`EPTW_DEVICE=portrait` for the phone. The desktop before is on a build without
this change.

Each picture starts from the first-hour playtest's own save after its first
raid, with Bulbasaur set to 10 of 21 HP and the pack not yet opened. The run
jumps in, follows the compass and runs from the first wild fight, which brings
Oak's line.

The phone after picture misses the "OK" beside the ▼ that the before has. The
driver pressed keys to run from the fight and only tapped (back into touch
play) once the line was up. A phone that has only ever been tapped shows OK.
On desktop, B then opened the pack (`act` read `SCENES: bag`).
