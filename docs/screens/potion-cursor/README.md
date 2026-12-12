# USE POTION ON keeps the cursor on the cards

The usability test of 12 Dec 2026: on USE POTION ON, Leo pressed Down from
PIDGEY's card. The cursor went into the pack's squares, and ENTER there picked
up a Great Ball. Three tries, and PIDGEY was left at 7/13. On a phone, Down
from PIDGEY went to TIDY, where OK packs the whole bag again.

Now, while the pack asks who gets an item, the arrows and the pad's cross walk
the Pokémon cards and nothing else, so Down then ENTER heals PIDGEY. The pack
beside the cards can still be pointed at and dragged from.

| | Before | After |
| --- | --- | --- |
| Laptop, 1280x720: Down from PIDGEY | ![](laptop-before.png) | ![](laptop-after.png) |
| Phone, 412x915: Down on the pad from PIDGEY | ![](phone-before.png) | ![](phone-after.png) |

Made with `tools/playtest/potionCursor.mjs` against the dev server
(`?testmode=pixels`), a CHARMANDER at full HP and a PIDGEY at 7/13:

    node tools/playtest/potionCursor.mjs http://localhost:<port>/ <out dir>
    node tools/playtest/potionCursor.mjs http://localhost:<port>/ <out dir> --device=portrait

The driver fails if any arrow takes the cursor off the cards, or if Down then
ENTER does not heal PIDGEY. The before pictures are the same driver with
`keepCursorIn` taken out of `BagScene.render`.
