# `--missions=N` hands the first N missions over

A mission-5 raid started by a driver with `--missions=4`, landing on Mill Square. Look at the chip beside the compass, top right.

- `before.png`: the chip shows JOY'S MEDICINE BAG. The save had the cloud lifted four times but no record of missions 1 to 4. So the game gave missions 1 to 5 as all in hand, laid all five things, and the compass followed the first one.
- `after.png`: the chip shows NED'S TACKLE BOX, the only mission in hand.

Both pictures were made with:

    node tools/playtest/raid.mjs <test-mode pixels build> --stepped --pixels --window=pixel --missions=4 --raids=6 --team=pidgey:8 --grab=tackle-box --shot=<dir>/end.png --shot-dialogs --level=12

Each is that run's `end-world.png`.
