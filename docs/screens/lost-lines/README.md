# Each keeper takes a loss in their own way

When a mission's thing goes down with a raid, its keeper hears about it next time you speak to them. Six of them opened the same way ("My parcel never made it home?", "My crate never made it home?", "The key never made it home?", "The book never came home?", "The sack never made it?"), and three comforted you with the same thought (the thing was lost, but you came back).

| Keeper | Before | After |
|---|---|---|
| Oak | My parcel never made it home? Well, you did, and that matters more. | My parcel, lost? Never mind. I'd sooner have you home than a parcel. |
| Oak | The Mart will send another. It will be in MILLBROOK again. | ... It'll be in MILLBROOK again. |
| Brock | My crate never made it home? You came back. That's what counts. | Lost it? Don't worry about the crate. You're in one piece. |
| Bill | There is more amber where that came from. | There's more amber where that came from. |
| Captain Hale | Lost to the sea twice over? Ah, well. You came back. | Lost to the sea twice over? Ah, well. The sea keeps what it likes. |
| Policeman | The key never made it home? Never mind - you did. | Lost the key? Well, I've seen worse on this beat. |
| Shopkeeper | The book never came home? We'll manage. | Our book, lost again? Oh, we'll manage. |
| Day-Care Man | The sack never made it? We'll make do. | No sack? The little ones can graze a day longer. |

Joy's line is left to the worker who owns her scenes.

| Before | After |
|---|---|
| ![](before-oaks-parcel-2.png) | ![](after-oaks-parcel-2.png) |
| ![](before-brocks-crate-2.png) | ![](after-brocks-crate-2.png) |
| ![](before-old-amber-5.png) | ![](after-old-amber-5.png) |

The pictures were taken with a one-off copy of `tools/playtest/errands.mjs`, not committed. For each of Oak, Brock and Bill it writes the mission's thing into the save as found and lost, walks into that keeper's room, speaks to them, closes the screen their greeting opens (the loss is said after it), and photographs every box. The runs used `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after).
