# Brock takes you into his workshop

The captain, 16 Dec 2026, playing: "We just did the Brock's mission and took
him his pack or whatever it is, and we didn't go in and see Brock after he
finished the mission and unlocked something. The whole purpose is for you to
learn about that thing. So, just like with the bolt hole, you should be taken
into Brock's pad."

**Before.** Home with BROCK'S CRATE, Oak walks the player to Brock on the old
forecourt. Brock takes the crate and gives TM39 there, his workshop wakes
behind him, he fades away, and Oak walks the player straight on to the ANGLER.
Nobody goes inside, so nothing shows what the workshop is for.

- `before-1-crate-taken-on-the-forecourt.png`: TM39 handed over outside.
- `before-2-oak-walks-straight-on.png`: "Down to the cove!", with the workshop
  awake and never entered.

**After.** Brock leads the player in the way Joy leads them into her Center
(the same walk-in, not a new one): "Come in. I'll show you.", and Oak waits
outside. Inside, the floor arrow is on the tile in front of his bench. When
the player steps onto it, the parts his next build takes hop out of his crate
one by one into the bay he has chalked for it. The chalk flashes as each part
lands and again when they are all in. Then his workshop screen opens on that
build, showing what it does in a raid and what it is built from. Back in the
room, the floor arrow is on his mat. Out of the door, Oak walks them on to the
ANGLER as before.

- `after-1-brock-says-come-in.png`
- `after-2-up-to-his-bench.png`: the floor arrow before his bench.
- `after-3-a-part-hops-to-its-bay.png`: a RADIO VALVE on its way from the crate
  to the RADIO MAST's chalked bay.
- `after-4-the-bay-flashes.png`: all four parts in, and the bay flashes.
- `after-5-his-screen-on-that-build.png`: his screen, opened on the RADIO MAST.
- `after-6-oak-waits-outside.png`: out of his door, Oak has waited.

Made by `node tools/playtest/oaksTour.mjs <test-mode build url> <dir>
--mission=4 --window=1280x720` against a `VITE_EPTW_TEST_MODE=pixels` build
served by `vite preview` (the before pictures from `main` at 11219bdfb).
