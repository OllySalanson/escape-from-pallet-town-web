# The vale's rooms, each dressed as what it is (2 Dec 2026)

Finding 9 of the Greystone Vale screen hunt of 2 Dec 2026: "Many homes are one
room." Counted over the whole vale, it was worse than the hunt saw:

- 30 rooms were one FireRed kitchen, including a bothy, a shop, a toll house, a
  rest house, an office and a club;
- 11 were one shed, including both bird hides and the Property Office;
- 7 were one inn.

## Before

![](before-1.png)
![](before-2.png)
![](before-3.png)

## After

![](after.png)

Each kind of place has its own look, in FireRed's own rooms
(`tools/mapcraft/worlds/greystoneVale/insides.ts`):

| Kind | Look | Rooms |
|---|---|---|
| Home | kitchen, parlour or bedroom (FireRed's house) | 15 homes, five to a layout |
| Shop | FireRed's Mart: counter, racks, fridges | Mrs Gantry's Shop |
| Office | Oak's lab: computers, shelves, a table | The Harbour Office, The Property Office |
| Records | Oak's lab: shelves the length of it | The Map Room, The Revenue House |
| Post | FireRed's gatehouse: windows, palms, a table | The Toll House, The Warden's Post |
| Club | Bill's cottage: desk, books, his PC | The Bug Club, The Union Hall |
| Rest house | Bill's cottage with a row of beds | The Rest House |
| Bothy | one bed, the drovers' boxes, a desk | The Drovers' Bothy |
| Hide | windows the length of it, chairs at them | The Heron Hide, Tess's Hide |
| Store | crates to the roof (shed or house-sized) | eight stores, lofts and barns |
| Workshop | the workbench and stool (unchanged) | four sheds |
| Shelter | bunks, a sofa and the telephone | The Storm Shelter |
| Inn | dining room, taproom with a bar, canteen or snug | seven inns, The Kettle Room |

Every look keeps clear the tiles its rooms' people, finds and Pokémon stand on.
The world build holds each room to its checks.
`tools/mapcraft/worlds/greystoneVale/roomLooks.test.ts` fails any look shared by
more than five rooms. On `main` that test fails with 30, 11 and 7. Now the most
any look has is five, all of one kind.

## How these were made

The "before" pictures are the hunt's own contact sheets. The "after" pictures come
from `VITE_EPTW_TEST_MODE=pixels npx vite build`, served under the Pages subpath
and driven in the WSL Chromium with `tools/playtest/deploy.mjs` from a save eight
raids in (`--raids=8 --level=30`). The player stood at each room's door (the
street end of its link in `greystoneVale.json`) and pressed up to go in. The
eight pictures are put together half size.
