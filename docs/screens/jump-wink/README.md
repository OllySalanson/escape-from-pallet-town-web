# The pad's OK winks JUMP IN on the raid card

From the second raid on, the card at the rail opens with the highlight on LAND. By touch, the pad's big OK is SPACE, and SPACE on LAND is a bump: it never moves the landing or spends the raid, because it is the key mashed through Oak's words. The pad's arrows move the landing, so nothing on the pad reached JUMP IN, and the first jump had taught OK = jump. On an iPad a newcomer pressed OK and heard a bump.

Now SPACE where it cannot jump in (the LAND row, or with nothing highlighted) still bumps and still never jumps, and JUMP IN's gold ring (the one a highlighted button wears) winks twice in under half a second. The press shows where to tap without a word. SPACE on JOB, SKY or a button does what it did, and a finger on JUMP IN or ENTER twice still jumps.

## Pictures

The second raid's card, the pad's OK just tapped by finger. Before is `main` at e9ddf58dd, which differs from this branch's base only by #1809 and not on this card. After is this branch. Both are test-mode builds driven by `act` with a finger on the pad. The wink is real, set off by the tap, and for a still picture it was held at its first frame (60ms in, ring on) the moment it started. In play it winks on, off, on, off, then shows the plain button again.

| | Before | After |
| --- | --- | --- |
| iPad on its side, 1024x768 at 2x | ![](ipad-before.png) | ![](ipad-after.png) |
| Phone, 390x844 at 3x | ![](phone-before.png) | ![](phone-after.png) |

`close-up.png` is the iPad's button row at the screen's own pixels, before over after:

![](close-up.png)

The phone's before is the card as it opened. In that run the driver's measuring connection re-laid the page out and took the highlight off LAND before the OK frame, so that frame is not shown. The iPad run of the same build shows OK changing nothing on the card, LAND highlighted throughout.

## Checked by finger

On both builds and both devices: the card opens on LAND, and three taps of OK leave the card open, so it never jumps. On this branch each tap winks JUMP IN. A finger on JUMP IN jumps into the raid.
