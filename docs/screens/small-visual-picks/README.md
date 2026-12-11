# The 10 Dec playtest's small visual picks (fault 8)

Three things the playtest saw. Each was looked at pixel by pixel first.

## The title clipped by YOUR NAME? - confirmed, fixed

On CONTINUE a save with no name is asked YOUR NAME? over the title. The
screen's strip across the top (PALLET TOWN > YOUR NAME) cut the top off the
title's ESCAPE FROM, and the pop-up, centred, stood over GRAB THE LOOT. BEAT
THE CLOCK. LEGIT. (`name-before.png`).

Over the title the strip is now left off - the pop-up's own heading says YOUR
NAME? - with its room kept so nothing else moves, and the pop-up stands at the
foot of the screen, over the keys line, with the title whole above it
(`name-after.png` at 1280x800, `name-after-800x600.png`). The same screen at
THE RAID ARENA and THE BOLTHOLE is unchanged.

Made in the machine's headless Chromium against the dev server at
`?testmode=pixels&harbour=local` (a local name service, so CONTINUE asks), with
a stored save that has no player name, SPACE on CONTINUE.

## The night bubble over a figure - confirmed, fixed

`bubble-playtest-zoom.png` is the playtest's `d6-resumed.png` three times over:
Ada's call, "Pip! Wait for me!", its tail on her, is drawn over the townsperson
standing up and to her left - only their feet show under it. A village call's
bubble kept clear of the player, the signs, the names and what is pinned on the
screen, but not of anybody else.

It now keeps clear of every other figure in sight - the townsfolk, the
trainers and the partner (`WorldScene.othersAbout`) - sliding along while its
tail stays on its speaker, and going unsaid where it could only be lifted over
somebody, as one lifted over a name already does. `rareSecrets.test.ts` pins it
with the Heron Man and a neighbour standing where his bubble was seated; it
fails without the change.

## BLUE over the player - not confirmed

`blue-playtest-zoom.png` is the playtest's `d9-after-oak.png` five times over.
BLUE stands on the tile above the player, who faces him. At pixel level it is
the player who is drawn over BLUE - the player's hair and back cover BLUE's
shirt and legs, and BLUE's head and shoulders show above - which is the right
way round for a figure one tile north, as FireRed draws it. Nothing changed.
