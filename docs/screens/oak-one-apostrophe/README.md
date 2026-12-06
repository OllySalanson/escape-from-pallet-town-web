# Oak's apostrophes are all the same mark

In the hall, Oak's lines just after you choose a partner drew their apostrophes two ways. "A raid's simple" used the straight mark, and the very next box, "That’s GREYSTONE VALE down there", used the curly one. The dialogue font draws the curly mark as a slanted tick. Most of the game's lines use the straight one, so Oak's hall line and his lines at the rail and the starter table do now too: "Don't go away yet!", "The vale won't wait for you.", "They're all fainted!", "My lab's still under the cloud! I'll wait here...", "That's one of PROFESSOR OAK's last Pokémon."

| The line before it | Before | After |
|---|---|---|
| ![](the-line-before.png) | ![](before.png) | ![](after.png) |

The pictures are the hall's dialogue boxes from `node tools/playtest/firstRaid.mjs <url> <dir> --shots`, which plays mission 1 as a newcomer would. They ran on `VITE_EPTW_TEST_MODE=pixels` builds without this change (the first two) and with it (after).

Errand and contract lines later in the game mix the two marks as well, sometimes in one sentence ("It's at THE HERMIT’S GLADE."). Those belong to the later-missions work and are left for it.
