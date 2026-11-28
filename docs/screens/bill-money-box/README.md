# The money is a MONEY box in the top corner

At Bill's counter and in THE HARBOUR BOUTIQUE the Pokédollars held stand in
FireRed's MONEY box, as a Poké Mart puts it up over its counter: a white
window framed in FireRed's way (white, a line of ink, white), as deep as the
title strip lets it be, with MONEY and the amount. It replaces the small
white pill that stood there before. A buy rolls it down to what is left in
eight steps, and the box keeps one width while it rolls; the old pill grew and
shrank by a few pixels with each step.

Asked for by the captain on 28 Nov 2026 ("your Pokédollars should be displayed
in the top corner"). He picked the framed box over the pill: "bigger and easy
to see".

| | before (main) | after |
|---|---|---|
| Bill's Cottage, 1200x768 | ![](before-bill.png) | ![](after-bill.png) |
| Bill's Cottage, mid-roll after a Poké Ball | | ![](after-bill-rolling.png) ₽4000 to ₽3944 to ₽3910 |
| Bill's Cottage, 800x600 | ![](before-bill-800x600.png) | ![](after-bill-800x600-rolling.png) |
| THE HARBOUR BOUTIQUE | ![](before-boutique.png) | ![](after-boutique-bought.png) after a ₽90 hat |
| THE HARBOUR BOUTIQUE, 800x600 | | ![](after-boutique-800x600.png) |

Made with

    node tools/playtest/shopMoneyBuy.mjs <cdp port> <pixels build url> docs/screens/bill-small-counter/save-midgame-rich.json <out dir> --shop=bill
    node tools/playtest/shopMoneyBuy.mjs <cdp port> <pixels build url> docs/screens/bill-small-counter/save-midgame-rich.json <out dir> --shop=boutique
    # and each again with --window=800x600

against `VITE_EPTW_TEST_MODE=pixels` builds of `main` (bc562035 for the before pictures) and this
branch, served under `/escape-from-pallet-town-web/`. The 800x600 before
picture of Bill's is taken with the buy asked, so it shows the pill and the
question together.
