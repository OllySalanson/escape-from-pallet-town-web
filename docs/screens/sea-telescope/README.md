# THE POINT's coin telescope, looked through

The owner, 27 Nov 2026: by the telescope, press the interact key and the camera "goes from being bird's eye and zooms down, spins round, goes behind the player's head, and then zooms in with a telescope view", with Pokémon off in the distance - any that would be in the ocean - to look at by zooming in and moving the telescope with the arrow keys, "a way of getting them in your Pokédex as seen but not captured".

Then, 28 Nov 2026, after trying it: "there's only two Krabbies and two horsies ... it needs to change throughout the day what's on there and at night time. And is there a Pokemon that you might sometimes be able to see flying in the background", and "I don't like how the Pokemons land on the side and just have a yellow box around them".

## Before (28 Nov round)

`before/`: the glass as it first shipped (#1029). The sea came from 8 kinds, and only 5 near and 2 far were out on a look, so two of one kind and two of another was common (`5-the-glass.png`). Day and dusk had the same company, and night had the same company in dark inks (`night-glass.png`). Nothing flew. A kind that was seen flew into a tray down the glass's left and got a plain gold box if it was new (`7-seen-far.png`), and the zoom was three brass pips.

## After (28 Nov round)

One folder an hour, each played by the driver at that hour of the browser's own clock: `morning/` (8am), `day/` (1pm), `evening/` (7pm), `night/` (11pm).

- `5-the-glass.png`: the whole sea at 1x as the glass opens. Each hour has its own company (`SEA_LIFE`) and its own sky: a pale sun just up over the far hills in the morning, clouds by day, the sun going down orange in the evening, and the moon and stars at night, each laying its road of light across the water. A look now has 12 near and 4 far, every kind of the hour once before any is out twice, and none more than twice.
- `6-holding-near.png`, `7-stamping-near.png`, `7-seen-near.png`: a near kind held at 4x, the moment it is seen (the red burst round the sights, its card popping up out of them at twice its size), and the card stamped into the logbook.
- `7-seen-far.png`: a far kind seen too.
- `7-seen-sky.png`: something flying across the sky, held at 4x and seen (Spearow or Fearow by day, Pidgey and Pidgeotto in the morning, Zubat at night). Two crossings every two minutes, so most of a look the sky is empty.
- `day/telescope.png` (animated): the whole thing, SPACE to the first stamp and ESC back out.

Round the glass is the menus' look now (white paper, ink, the Poké Ball's red). At the left is the logbook page, with a sunk well for every kind out on this look. A seen kind's card arcs down into the next empty well and is stamped in with a jolt of the page and a ring of ink. If the kind was new to the Pokédex, a red Poké Ball bounces onto the well's corner. At the right is a brass dial whose needle swings to 1, 2 or 4 as the glass zooms, and under it a medallion of the hour's own sky and sun or moon. Nothing round the glass uses words except the keys line, which is now paper and ink as well.

The pictures from the first round (`1-` to `4-`, `night-behind.png` and `clip.png`) still stand for the swoop and the shot behind the player, which this round left as they were.

## How they were made

`node tools/playtest/seaTelescope.mjs <test-mode build url>?testmode=pixels <dir> --clock=morning|day|evening|night [--clip]` against a test-mode build (`tools/playtest/README.md`, "Memory"), driven through a browser the machine's watchdog can see (`--port=`). The driver steers the glass with the arrow keys onto a near kind, a far kind and then a flyer, waiting for one if the sky is empty. It fails unless the glass says it is the hour asked for, each kind is met and not owned in the save, and the harbour's camera comes back exactly as it was. The sea is rolled fresh every look, so the kinds in the pictures will be different each time.
