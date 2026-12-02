# The Wreck (2 Dec 2026)

Finding 4 of the Greystone Vale screen hunt of 2 Dec 2026: "The Wreck is not
wrecked." The cape's whole story is a liner run aground on the reef, but the
salvage stage moored a clean S.S. Anne, the caption THE WRECK hung over a meadow
in the wood, and The Forward Hold was the warehouse The Mill uses.

## She is on the reef, and broken

| Before | After |
|---|---|
| ![](before-salvage-stage.png) | ![](after-salvage-stage.png) |

![](the-wreck-at-five-times.png)

FireRed has no wreck to cut, so `scripts/cut-frlg-ship.mjs` paints one over the
liner Vermilion moors, in her own colours:

- her back is broken behind the bridge, with the sea in the gap;
- the bow is lifted on the reef and the stern has settled, with white water over it;
- her aft funnel has snapped off at the deck and lies in the sea off her stern
  (Master Pemberton's father is still looking for it);
- rust has run down from her portholes;
- there is a hole torn in her side, which the salvage stage goes in by.

She is a new building, `wrecked-liner`, ten tiles by four. The S.S. Anne at the
harbour stays whole.

## THE WRECK names the sea round her, not the wood

| Before | After |
|---|---|
| ![](before-cape-wood.png) | ![](after-cape-wood.png) |

A district's own name captions every tile none of its places name. The wood the
trail comes down through from the marsh was unnamed, so it read THE WRECK. It is
THE CAPE WOOD now, and the district's name is left for the open sea round the
reef, where she is.

## Her hold is below her decks

| Before | After |
|---|---|
| ![](before-forward-hold.png) | ![](after-forward-hold.png) |

The hold is a new room style, `ship`, cut from FireRed's own S.S. Anne
(`SSAnne_B1F_Corridor` and `SSAnne_Kitchen` in pret's disassembly). It has her
white wall with its brass rail, portholes set into it, her planked deck, and her
galley's steel drums among the cargo. The cause was in the map maker: any
building without a template of its own got the house, and the program had picked
the warehouse over that. A ship, the S.S. Anne or the wreck, now goes below decks
(`templateFor` in `maker/areas.ts`), and `areas.test.ts` holds it there.

## How these were made

`VITE_EPTW_TEST_MODE=pixels npx vite build`, served under the Pages subpath, and
driven in the WSL Chromium with `tools/playtest/deploy.mjs` from a save eight
raids in (`--raids=8 --level=30`), stepped frame by frame. The player stands
south of the salvage stage (287,248) and in the clearing below the piano
(287,202). The hold was taken by standing at the hole in her side (282,244) and
pressing up through it.
