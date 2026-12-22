# Who hunts you: tapping too fast

A new phone player, 22 Dec 2026, tapped away one of OAK's boxes just as LORELEI saw them. The next tap ended
LORELEI's entrance in its first frame, and the game counted it as seen. "Did it glitch?"

**One tap, a seventh of a second into BRUNO's entrance.** Before, that was the whole of it, for good. Now it
is forgotten.

![Before on the left, after on the right](one-tap.gif)

| Before | After |
| --- | --- |
| ![](before-1280x720.png) | ![](after-1280x720.png) |

**Tapping OK all the way through, on a small phone,** at the same moment. A hunter's entrance, TEAM PLANET's
ship and a legendary bird landing take no tap for their first 0.6 seconds.

| Before | After |
| --- | --- |
| ![](before-375x667.png) | ![](after-375x667.png) |

| Seven taps a second | On the screen for | Counted as seen |
| --- | --- | --- |
| LORELEI, BRUNO and AGATHA, before | 0.15 seconds | yes, for good |
| after | 0.75 seconds | no: it is still to come |
| TEAM PLANET's ship, before | 0.15 seconds | yes |
| after | 0.75 seconds | no, until it is overhead |

## How they were made

On GitHub's machines, from the branch and from the commit before it: `clip.mjs --moment=hunterEyes` with
`WHO=bruno PRESS=780:Space`, and `--mash=150 --device=small` for the taps all the way through.
