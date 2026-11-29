# THE CHEST's card stays on what the mouse last rested on

The captain, 29 Nov 2026, on THE CHEST's POKéMON tab: hovering TO GIVE did not
say what the berries and the held item were for, and every time the mouse came
off a Pokémon the card went back to Squirtle, the keyboard cursor's.

Now a thing in TO GIVE answers in the card's place (its picture, name, kind and
the item's own description), and the card stays on the last thing hovered until
the mouse rests on another thing or a key moves the cursor. The help line still
goes back to the cursor's thing, because that is what ENTER presses. THE
CHEST's THINGS tab and YOUR TEAM keep the card the same way.

| picture | before | after |
|---|---|---|
| POKéMON, Geodude hovered, then the mouse moved off | `before-pokemon-2-mouse-off.png`: Charmander, the cursor's | `after-pokemon-2-mouse-off.png`: still Geodude |
| POKéMON, the Oran Berry in TO GIVE hovered | `before-pokemon-3-hovered-berry.png`: the cursor's Charmander, the berry only on the help line (which a status line covers) | `after-pokemon-3-hovered-berry.png`: the berry's own card |
| POKéMON, TM40 hovered, then the mouse moved off | `before-pokemon-6-mouse-off.png`: Charmander | `after-pokemon-6-mouse-off.png`: still the disc |
| THINGS, the Thunder Stone hovered, then the mouse moved off | `before-things-2-mouse-off.png`: the cursor's Poké Ball | `after-things-2-mouse-off.png`: still the stone |
| YOUR TEAM, Magikarp hovered, then the mouse moved off | `before-team-2-mouse-off.png`: Charmander | `after-team-2-mouse-off.png`: still Magikarp, the help line Charmander's |

Made with `tools/playtest/chestHoverShots.mjs` at `PIXEL_WINDOW` (1200x768)
against two `?testmode=pixels` builds served as `tools/playtest/README.md`
says: `before-*` from `main` at 02ffb5a3, `after-*` from this branch.
`tools/playtest/chestPokemon.mjs` is the check: it plays the same screens with
Chrome's own mouse and fails if a card snaps back, if a thing in TO GIVE shows
anything but its own card, or if hovering moves the cursor.
