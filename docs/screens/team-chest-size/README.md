# YOUR TEAM's chest is one size, and every place on the stage takes a Pokémon

The captain, 29 Nov 2026, at the Raid Arena's bench: with all six of his Pokémon in the team, the IN THE CHEST strip went really small, and grew back when one was dragged home. With six out it was unclear where they were meant to go. And a Pokémon could only be dragged to the lead's place; places two to six could not be arranged.

**The chest.** Its rows were planned from the tiles in it, so an empty chest was one line of words and the stage grew over the rest. Now its rows are planned for everybody who could be in it - all kept but the one who must go (`data-room-for`, `chestListRows` in `src/game/ui/chestList.ts`) - so it is the same height whoever is going, and a FIND that hides tiles does not shrink it either. With everybody going its room is a ruled box that says one can be dragged back there, and it lights as a drop target while one is carried. In a small window (800x600) the card over the chest also grew a row for a Pokémon with three or four moves, which took that row from the chest; the card now keeps two rows of moves whatever it knows.

**The places.** Dragging a Pokémon onto any one standing puts it in that place and moves the others along (`DeploymentFlow.placeAt`, `teamDropDeed` in `src/game/ui/teamView.ts`). That works from the stage or from the chest. Onto the stage's open floor, a chest Pokémon still goes last. The lead is whoever stands first, and only moves when the player moves it. ENTER and L are unchanged.

## Six going: before and after

| window | before | after |
|---|---|---|
| 1280x800 (P in the yard) | ![](before-1280x800-six.png) | ![](after-1280x800-six.png) |
| 1280x800 (the Raid Arena's bench) | ![](before-bench-six.png) | ![](after-bench-six.png) |
| 1213x869 | ![](before-1213x869-six.png) | ![](after-1213x869-six.png) |
| 1920x1080 | ![](before-1920x1080-six.png) | ![](after-1920x1080-six.png) |
| 800x600 | ![](before-800x600-six.png) | ![](after-800x600-six.png) |
| 800x600, two going (Spearow's three moves) | ![](before-800x600-two.png) | ![](after-800x600-two.png) |

Measured height of the IN THE CHEST window, one to six going:

| window | before | after |
|---|---|---|
| 1280x800 and the bench | 162, 162, 162, 162, 162, **78** | 162 at every count |
| 1213x869 | 162, 162, 162, 162, 162, **78** | 162 at every count |
| 1920x1080 | 243, 243, 243, 243, 243, **117** | 243 at every count |
| 800x600 | 220, **192**, 220, 220, 220, 220 | 192 at every count |

## Dragging with a real mouse (after)

The fourth dragged onto the second place, both lit, the one under the pointer strongest:

![](drag-to-a-place.png)

One dragged back onto the empty chest's room:

![](drag-to-empty-chest.png)

One from the chest dragged onto the second place:

![](drag-chest-to-a-place.png)

Made with `tools/playtest/teamChest.mjs <test-mode build url> <out> --window=WxH [--hall] [--before] [--port=N]`, against test-mode builds of `main` (02ffb5a3, with `--before`) and of this change. It drives Chrome's own mouse input and fails a chest that changes height, an empty chest with no room, or a Pokémon that does not stand where it was let go.
