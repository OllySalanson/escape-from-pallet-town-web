# Joy's heal opens on YES when the partner is down

Both pictures are from the same save, after mission 14 at 1280x720: CHARMANDER (the partner) fainted, PIDGEY scratched, EEVEE fit. Each walks into the Pokémon Center and talks to Joy.

- `before-opens-on-not-now.png`: main. The question opens on NOT NOW, so OK says "Of course. I'll be right here." and CHARMANDER stays fainted.
- `after-opens-on-yes.png`: this branch. The question opens on YES, and OK heals all three for the 0:35 she names.

Made with `tools/playtest/ai-player/act` (`EPTW_WINDOW=1280x720`, `start --storage=` from the run's own storage).
