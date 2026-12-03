# Home with the partner fainted, Oak walks the player to Joy's door

`tools/playtest/oakToJoysDoor.mjs` took these, on a test-mode build of each. It plays a new save's raid with the square already out of the cloud: the first walk to Joy at the shore is done, so she is back in her Center. The player goes out by the first open exit, and the partner (Charmander) comes home fainted, as Squirtle did from the second raid of the first-hour playtest on 2 Dec 2026.

- `before-1-blue-at-the-rail.png`, `before-2-left-at-the-rail.png`: `main` at `cd45ee23` (`--before`). BLUE has his say, and then nobody mentions Joy or the partner. The player is left at the rail, one press from the jump.
- `after-1-oak-at-the-rail.png`: this change. Oak says where they are going.
- `after-2-out-with-oak.png`: out of THE RAID ARENA behind Oak. Any bank of cloud that is due is watched lifting first, and the walk waits under it.
- `after-4-in-you-go.png`: at the Pokémon Center's door. The player, the partner at their heel and Oak stand in a line before it.
- `after-5-joy-greets.png`, `after-6-her-question.png`: inside, Joy speaks first and asks her usual question, so the heal is still the player's choice.

Run with `node tools/playtest/oakToJoysDoor.mjs <test-mode build url> <out dir> [--before]`.
