# One mouse rule on every menu

The captain's rule (28 Nov 2026), first built for THE CHEST (#1032): hovering
shows what a thing is in the bottom box; press, drag and release is the only
mouse way to move or give something; on release nothing stays picked up; a
click on its own moves nothing; the keyboard stays as it is. The menu audit of
the same day checked every other screen and found eight bugs (B1 to B8) on the
way. This folder shows each screen as it comes under the rule.

## The raid PACK's squares

- A mouse click on a piece no longer picks it up, and a right-click no longer
  opens the browser's own menu over the game (`GridArrangingHost.mouseDragOnly`,
  as THE CHEST has). A drag moves a piece; let go where nothing fits, or off the
  pack, it goes back where it was.
- **B1:** after a drag, the next click was eaten - the drop redrew the squares,
  so the browser sent no click, and the flag waiting for one ate the player's
  next real one. The flag now lasts no longer than the next press, which also
  covers touch, where a tap still picks a piece up.
- **B2:** with eight kinds carried, TIDY sat over the bottom row of squares:
  the squares' window could be shrunk by the list above it. It never is now.
- **B3:** with a disc's longer card up, the CARRIED list was shorter than one
  row of tiles and its MORE strip, so the counts were cut and the strip counted
  every kind as more. PARTNER now stands beside the squares, which are half the
  column wide, and the list always keeps a whole row above its strip.

| Before | After |
|---|---|
| ![before](pack-before-1280x800.png) | ![after](pack-after-1280x800.png) |

After, with the disc's card up, and after a drag: ![disc card](pack-after-disc-card-1280x800.png) ![dragged](pack-after-dragged-1280x800.png)

At 800x600 (the sheet layout, unchanged): ![800x600](pack-after-disc-card-800x600.png)

## The raid PACK's things, onto a Pokémon

Before, a click on a tile turned the list into USE ORAN BERRY ON and a second
click on a Pokémon used it - click, then click - and a drag did nothing,
because the Pokémon's card was not drawn until the first click (the audit's
picture, from `main`):

![before](use-before-click-then-click.png)

Now the tile is dragged. The list of who it is for opens as the tile is lifted
(`MenuDrag`'s `start`), so there is somewhere to let it go. The Pokémon it would
work on are lit, the one under the pointer strongest, and one it would do
nothing for is greyed (`fieldItemRefusal`: Pikachu and Eevee at full health,
here). Let go on Bulbasaur, the berry is eaten, exactly as ENTER on its card
does it. Let go on a greyed one, it is kept and the pack says why. Let go on
nothing, the pack is back as it was. A click on a tile opens nothing. The
Bicycle, a Repel and the flute stay plain buttons, because nothing goes onto
a Pokémon.

![carried](use-berry-carried-1280x800.png) ![eaten](use-berry-eaten-1280x800.png) ![refused](use-refused-1280x800.png)

A disc dragged onto a pupil only chooses it and asks, because reading it cannot
be undone. TEACH is still the deed:

![disc](use-disc-asks-1280x800.png)

At 800x600: ![800x600](use-berry-carried-800x600.png)

## The raid PARTY

Before, a click picked a slot up (pink) and a second click swapped it, GIVE and
TAKE gave on one click, and the keys line was cut to "ESC leave it wh..." (B6;
the audit's picture, from `main`):

![before](party-before-picked-up-by-click.png)

Now a slot is dragged onto another to swap them, and let go on itself or off
the six it is put back, with nothing left pink. The pack's gear stands in a
GEAR strip under the six: a piece is dragged onto a Pokémon to give it (what it
held goes back into the pack, as GIVE does), and a Pokémon already holding that
piece is greyed and says so. The TAKE chip on a Pokémon's card is dragged back
onto the strip to take what it holds. A mouse click on a slot, GIVE or TAKE does
nothing. ENTER on each works as it did. The strip is not a cursor stop, because
the keyboard gives and takes with the card's own chips, but pointing at a piece
still says what it is. The keys line now reads "ESC put back".

![swapped](party-swapped-1280x800.png) ![given](party-gear-given-1280x800.png) ![refused](party-refused-1280x800.png)

## Decorating THE BOLTHOLE

Before, a press picked a piece up and the release was ignored, so the pot plant
followed the pointer until a second click put it down. The controls bar put
all four of decorating's keys after TEAM, and PUT AWAY ran under FULL SCREEN
(B5; the audit's picture, from `main`):

![before](decorate-before-still-held.png)

Now a press on a piece arms nothing, and dragging it off its tile picks it up.
The release puts it down. Where the floor will not take it, or off the game, it
goes back where it stood, and the panel keeps the reason. A click alone does
nothing. A piece taken out of the box with Q or E is put down by the next
release. A right click still turns a piece, and the wheel still walks the box.
The bar splits decorating's keys round TEAM, and its fit check now notices one
side's tiles running past their half.

![bar](decorate-after-controls-bar.png) ![refused](decorate-after-refused-drop.png)

`tools/playtest/decorate.mjs` plays it: its stale wait for a `[H] DECORATE`
hint off the mat, which the quiet overworld (#1033) took away, is gone (B8).

## YOUR TEAM

Before, one click on a Pokémon took it or left it at once, a double-click did
both, and the mouse could not set the lead at all (the audit's picture, from
`main`):

![before](team-before-one-click.png)

Now a Pokémon in the chest is dragged onto the stage to go, and one on the
stage is dragged back onto the chest to stay home. A click moves nobody.
Dragged onto the one in front, it leads, which gives the mouse the lead for
the first time. (Since 29 Nov 2026 every place takes one, not only the
lead's: `docs/screens/team-chest-size/`.) One that cannot go is greyed with why: fainted, the team
full, or the last one going. ENTER and L are as they were. With four going,
each stands on its own platform with its plate (B4, fixed by #1040's layout).

![carried](team-carried-1280x800.png) ![four](team-four-1280x800.png)

## The Battle Arena counter

Before, one click toggled a Pokémon or a rental, and a swap after a win was
their card, then yours (the audit's picture, from `main`):

![before](arena-before.png)

Now, in a class or the cup, a row is dragged into YOUR SIDE to bring it and
back into IN YOUR BOXES to leave it out. One the rules refuse is greyed with
their own reason. In the rentals, one of today's six is dragged onto YOUR THREE
to borrow it (a fourth is refused), and one of the three is dragged from its
slot back onto the rail to give it back. After a win, one of theirs dragged
onto one of yours makes the swap, as their card then yours does by key. A
click moves nobody. The class list's keys line was cut ("type in FI...") and
now reads whole.

A list that scrolls scrolls under a carried thing held near its top or bottom
(`MenuDrag`), so at 800x600 a card on the rail reaches YOUR THREE above the
fold.

![class](arena-carried-1280x800.png) ![rentals](arena-rentals-1280x800.png) ![edge](arena-edge-scroll-800x600.png)

## The harbour games' "who plays" lists

Berry Picking, the Field-Move Course, Pokémon Jump, the Derby and the Fishing
Derby choose who plays from a list under a line-up. Before, one click on a row
toggled it. Now a row is dragged onto the line-up to play. Where more than one
plays, one playing is dragged back onto the list to sit out. One that cannot
play is greyed over the line-up and refused with its own row's reason. A click
on a row changes nobody. `ui/pickerDrag.ts` is the one wiring for all five: it
reads `is-selected` and `aria-disabled` off the rows and presses the row's own
handler on a drop, which is the one ENTER presses.

![jump](games-jump-1280x800.png)

## Searching a cache

Before, a cache's search had no mouse at all: number keys took a piece, and
SPACE took everything. Now a piece's row is dragged out of the panel onto the
controls bar's PACK tile, which is lit while one is carried, and the drop takes
it exactly as its number key does. Let go anywhere else, it stays in the cache.
A click on a row takes nothing, and the keys are as they were.

![search](search-carried-1280x800.png)

## THE DAY-CARE and THE TRADER

Before, one click on a Day-Care tile left that Pokémon with him at once, with
no second ask - the only one-click hand-over in the game - and a click on a
Trader tile armed his TRADE? question (the audit's pictures, from `main`):

![before](daycare-before-one-click.png) ![before](trader-before-click-armed.png)

Now a Pokémon is dragged onto him. Over the pen, or the Trader's lawn, the
place is framed green when he would take it and greyed when he would not.
Let go on the pen, the Pokémon is left with him, as ENTER does it, because
leaving is undone at his gate. Let go on the Trader, it only asks the existing
TRADE? question, with the cursor on KEEP IT, because a trade cannot be undone.
One he will not take is refused with his own reason ("He has no trade for a
SQUIRTLE.", "Your Rattata has fainted!..."). A click on a tile does nothing,
and the card's ENTER LEAVE and ENTER TRADE keys are the keyboard's. While a
Pokémon is carried, the pen and the card stay on that Pokémon
(`MENU_DRAGGING`), not on whoever the pointer crosses.

![day-care carried](daycare-carried-1280x800.png) ![day-care refused](daycare-refused-1280x800.png)

![trader carried](trader-carried-1280x800.png) ![trader asks](trader-asks-1280x800.png)

At 800x600: ![800x600](daycare-carried-800x600.png)

## Learn a move

Before, a click on a known move marked it and a click on FORGET forgot it
(the audit's picture, from `main`):

![before](moves-before.png)

Now the NEW move's card is dragged onto the move it would replace. That marks
it and shows the existing "FORGET X?" bar, and never forgets on release,
because forgetting cannot be undone. Let go on no move, nothing is marked. A
click on a move marks nothing. FORGET, DO NOT LEARN and DECIDE LATER are
buttons and still click, and ENTER is as it was.

![marked](moves-marked-1280x800.png)

## Brock's builds, in the yard

Before, choosing where a build stands was keys only, and the controls bar
offered the yard's LOOK, FAVOURS and the rest, dead (the audit's picture):

![before](yard-before-keys-only.png)

Now the gold-ringed build is dragged onto another of its places. Its places
are often a screen apart, so held at the view's edge the yard scrolls under it,
and every place it could go is ringed faintly. Let go on a place, it stands
there. Let go on none, it goes back. The drag only chooses: nothing is built
or moved until BUILD IT or PUT IT, a tile on the controls bar now, or ENTER.
The bar's `<` and `>` PLACE tiles step between places for a mouse too.

![scrolled](yard-scrolled-1280x800.png) ![dragged](yard-dragged-1280x800.png)

## Bill's card (B7) and the Prize Window

Buying stays a click on the card and a click on BUY, as the captain has not yet
ruled on it (the audit's Decision 1). Two things the audit found there:

- **B7:** Bill's card in his 140-pixel column ran its POTION ₽120 EACH strip
  and its ₽4000 ▸ ₽3880 line past its frame (the audit's picture, from
  `main`). The card is now as wide as its column. Where the money line does not
  fit, the arrow and the new sum go under the old one together
  (`.shop-roll-to`), never the arrow alone.
- **The Prize Window's double-click:** the audit read it as unguarded, but its
  `buy` has refused a confirm within `RELEASE_ARMING_MS` of asking since #493.
  `menuDrag.mjs --screens=prizes` now proves it: a real double-click on a prize,
  then a click straight onto BUY, spends no ticket.

![before](bill-before-card-cut.png) ![after](bill-after-1280x800.png)

At 800x600: ![800x600](bill-after-800x600.png)

## How these were made

A test-mode build (`VITE_EPTW_TEST_MODE=1 npx vite build`), served under
`/escape-from-pallet-town-web/`, played by

    node tools/playtest/menuDrag.mjs <build url> <out dir> --window=1280x800 --screens=team,arena,games,daycare,trader,moves,yard,bill,prizes,pack,use,party,search

which deploys Bulbasaur (hurt), Pikachu and Eevee with seven kinds and a disc
packed, opens the pack and plays it with Chrome's own mouse (press, eight moves
held, release). It passed at 1280x800, 1366x768 and 800x600. The before picture is
the same driver on `main` at `277705e2`, where it failed the TIDY, list-room
and click checks.
