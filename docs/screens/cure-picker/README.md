# Who the medicine is for

Olly, 3 Dec 2026, on his phone: "I just clicked on an antidote to use it when I
was in my pack, but it didn't tell me which Pokemon was poisoned."

The raid PACK's recipient list now draws every party slot as FireRed's party
menu does: a Pokémon that is not well wears its status mark where its level
stood (PSN on purple, BRN, PAR, SLP, FRZ, FNT, in the battle's own colours).
While an item is being given, the ones it would do nothing for stand back,
greyed, so the one it is for is seen before a word is read: the poisoned one
for an Antidote, the hurt one for a Potion. The cursor still opens on the one
it would help most. The same mark is on YOUR TEAM's slots.

| | Before | After |
|---|---|---|
| Antidote, desktop | ![](desktop-antidote-before.png) | ![](desktop-antidote.png) |
| Potion, desktop | ![](desktop-potion-before.png) | ![](desktop-potion.png) |
| Antidote, phone | ![](portrait-antidote-before.png) | ![](portrait-antidote.png) |
| Potion, phone | ![](portrait-potion-before.png) | ![](portrait-potion.png) |

Made with `tools/playtest/curePicker.mjs` against a `VITE_EPTW_TEST_MODE=pixels`
build served under its Pages path: once on `main` with `--before`, once on the
change, each at `--device=desktop` (1280x800) and `--device=portrait` (a phone).
The party is a hurt Charmander, a poisoned Pikachu and a well Geodude.
