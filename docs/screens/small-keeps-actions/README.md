# A small window drops decoration, never what the screen is used by

The cynic's row 30: at 800x600 screens quietly dropped things.

- **THE CHEST's POKéMON card keeps its buttons**: ENTER NEXT RAID and G GARDEN
  stand under its moves, where the card had left a third of itself empty. Its
  picture and its bars still go, and so does NEXT LV in a window this shallow,
  since there is no row for it.
- **THE HARBOUR BOUTIQUE keeps the mirror's figure.** The glass takes the height
  left under the slot cards, and the figure in it is drawn twice size there
  rather than four times (four showed only its face). Its scale is now the
  stylesheet's (`.bq-glass .look-figure`), where it was written on the figure.
  Its shadow and what you have on now still go.
- **Brock's cards still drop their pictures at 800x600.** Those are decoration,
  and the card's name, price and lock stay, which is the trade this row asks for.

| | Before | After |
| --- | --- | --- |
| THE CHEST, POKéMON | ![](chest-pokemon-800x600-before.png) | ![](chest-pokemon-800x600-after.png) |
| THE HARBOUR BOUTIQUE | ![](boutique-800x600-before.png) | ![](boutique-800x600-after.png) |

The Boutique at 1280x800, unchanged: ![](boutique-1280x800-after.png)

The befores are the cynic's own shots. The afters were made with
`node tools/playtest/menusAudit.mjs <test-mode build> <out> --window=<size> --only=chest-pokemon,boutique-shop`.
That audit now fails a chest card with no buttons, and a mirror whose figure is
gone or cut by its glass (DROPPED). Both fail on the old build.
