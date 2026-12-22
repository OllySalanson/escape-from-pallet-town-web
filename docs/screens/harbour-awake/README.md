# The harbour awake: the end of the mission ladder

The fourteenth mission came home and nothing marked it. Oak walked the player to
the COURSE KEEPER, the SUN HAT was handed over, the last piece of cloud woke like
every other piece, and Oak said what he had said after every walk since the
third:

![Before: the last mission ends on Oak's usual farewell](before-last-mission.png)

Now the harbour ends the way the vale's gyms do (`src/game/base/everyGymBeaten.ts`):
a small animation, never a sign. Every mission's thing - Joy's bag, the key, the
parcel and the rest, in the order they came - rises out of the player and hangs
over their head in two rows of seven. Five fireworks go up over the harbour, and
then Oak says it was the last of the cloud:

![After: the fourteen things over the player's head](after-last-mission-things-up.png)
![After: Oak, where his last walk ends](after-last-mission-oak.png)

A player who left Oak's last walk to go their own way sees the ending the first
time they are out in the yard after the last thing is handed over. There Oak
speaks on the radio (one who closed the game part way through his walk has him
beside them for it: `docs/screens/the-end-come-back-to/`):

![After: the yard, the gold firework](after-yard-gold-firework.png)
![After: Oak on the radio](after-yard-oak-on-the-radio.png)

It plays once per save. It is recorded as heard (`'harbourAwake'`) the moment it
starts, so a reload never plays it again.

## How these were made

All of these come from a test-mode build (`VITE_EPTW_TEST_MODE=1 npx vite build`,
served under `/escape-from-pallet-town-web/`) at `?testmode=pixels`, stepping a
paused loop:

- `node tools/playtest/oaksTour.mjs <url> <out> --mission=14` is Oak's last
  walk. It made the "before" picture, on the build before this change, and the
  two "last mission" pictures. With `--own-way` the player leaves the walk and
  hands the SUN HAT over themselves, and the driver checks that the ending
  follows the COURSE KEEPER's thanks.
- `node tools/playtest/harbourAwake.mjs <url> <out>` is the yard: a save with
  every mission handed over comes out of JOY's. It checks that the moment is
  recorded as heard, that keys do not walk the player off, that the player can
  walk once Oak's box is put away, and that it is never shown again.
