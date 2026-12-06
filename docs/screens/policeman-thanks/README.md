# The POLICEMAN reacts, and Oak sends you in

Mission 2 home, Oak walks you to the POLICEMAN with the BOLTHOLE KEY. The walk said three things twice:

| Oak | POLICEMAN, before | POLICEMAN, after |
|---|---|---|
| The BOLTHOLE KEY! Come on - let's give it back. | The BOLTHOLE KEY! The house is yours now. | Well I never - you found it! |
| (then) Well? Let's see it open! ... In you go - it's yours! | This was left on your step. Go on in! | And somebody left this on your step. |

"The BOLTHOLE KEY!", "yours" and "go in" are now each said once, by Oak.

| Before | After |
|---|---|
| ![](before-1.png) | ![](after-1.png) |
| ![](before-2.png) | ![](after-2.png) |

The pictures were taken with `node tools/playtest/oaksTour.mjs <url>?testmode=pixels <dir> --mission=2` against `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after); the after run passed every check.
