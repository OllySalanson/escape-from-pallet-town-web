# A tap on a thing in a raid walks up to it

The phone hunt, 6 Dec 2026. THE RAID ARENA's hall already walks up to whatever it is tapped on, so a
player who never held a controller learns to tap there - and then in the raid a tap did nothing at
all. Now a tap on a piece of loot, a landmark, a person, a trainer or a lever walks up beside it, turns
to face it and does what OK does there. Bare ground still does nothing (the pad walks), and any key,
a box, a fight or the hunter calls the walk off where it stands.

| Before the tap (the parcel above, Millbrook) | After: walked up two, facing it, taken |
| --- | --- |
| ![](before-tap-360x740.png) | ![](after-tap-360x740.png) |

A tap on AUNTIE MAB, three tiles off: walked round beside her and talking.

![](tap-a-person-360x740.png)

Made at 360x740 against a `VITE_EPTW_TEST_MODE=pixels` build served by `vite preview`, with
`tools/playtest/raid.mjs --testmode --stepped --phone=narrow --missions=6 --raids=3` and a hook that
taps with `touchTap` from `tools/playtest/phone.mjs` once the raid is the player's (not committed).
Before the change the same tap left the player standing; nothing moved, so that picture is the first
one.
