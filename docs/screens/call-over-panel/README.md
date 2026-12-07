# A call over a search panel goes unsaid

The phone hunt, 7 Dec 2026, mission 2 sideways on a narrow Android (740x308): MEOWTH'S HOARD's search panel opened over Mrs Osier, the basket seller, and her "Baskets! Good baskets!" was lifted clear of the panel and stood on its top edge, its tail on the panel and nobody under it to say it.

A call's bubble slides along beside its speaker clear of the player, the signs and the screen's sides, and stays theirs. Lifted over a caption it hangs off nobody and goes unsaid (`WorldScene.seatVillageBubble`); a lift over what is pinned on the screen now goes unsaid too, and the next caller has their turn.

![before and after](hoard-call-740x308.png)

Left, before: the bubble on the panel's edge, its speaker under the panel. Right, after: unsaid.

## How it was made

`tools/playtest/keyRaid.mjs --phone=narrow-landscape` against a `?testmode=pixels` build, with one line added after the hoard is searched: the basket seller's call is set going (`villageCall.saying`) and fifty frames are stepped, so both builds are asked the same thing through the real `advanceVillageCalls`. The before is main before the change; the after is with it.
