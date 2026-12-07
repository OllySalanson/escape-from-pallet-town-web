# Keepers thank you in their own words

Eleven of the fourteen thank-yous opened on the thing just handed over, a box after "You handed over the ...": "My tackle!", "Our patterns!", "My can!", "My feed!", "The belt!", "Our COIN CASE!" and five more - and five of them went on to say nothing was missing. Six now thank you in their own words:

| Keeper | Was | Now |
|---|---|---|
| ANGLER | My tackle! Every lure still in it. | Back in business! The fish won't know what hit 'em. |
| SHOPKEEPER | Our patterns! Now we can sew again. | Now we can sew again! You've saved the shop. |
| GARDENER | My can! The library beds have been gasping for it. | The library beds have been gasping for this! |
| DAY-CARE MAN | My feed! The little ones will eat tonight. | The little ones will eat tonight, thanks to you. |
| RECEPTIONIST | The belt! Back on its hook, where it belongs. | Back on its hook, where it belongs! |
| ATTENDANT | Our COIN CASE! Not a coin missing, either. | Ha! The thief never even opened it. |

Five keep the exclamation (Joy's bag, BROCK's crate, the captain's log, the S.S. ANNE's bell, the girl's hat), and `errands.test.ts` holds it at no more than a third.

| Before | After |
|---|---|
| ![](before-angler.png) | ![](after-angler.png) |
| ![](before-shopkeeper.png) | ![](after-shopkeeper.png) |
| ![](before-gardener.png) | ![](after-gardener.png) |
| ![](before-day-care-man.png) | ![](after-day-care-man.png) |
| ![](before-receptionist.png) | ![](after-receptionist.png) |
| ![](before-attendant.png) | ![](after-attendant.png) |

Taken with `node tools/playtest/oaksTour.mjs <url> <dir> --mission=N` (missions 5, 7, 8, 10, 12 and 13) against `VITE_EPTW_TEST_MODE=pixels` builds of main this morning (before) and with this change (after).
