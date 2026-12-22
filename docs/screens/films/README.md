# The game's films

The story's few moments that stop being a map and become a picture (`docs/agents/films.md`). Each folder is one of them.

- `player/` - the film player, and the shot it was built on: TEAM PLANET's ship coming down out of its own cloud over the evening town, 22 Dec 2026. The moving picture is the whole of it; the stills are 0.7, 1.1, 1.6 and 2.6 seconds in, at a laptop's stage (400x240), a tall phone's (412x915, a stage of 360x464) and a short one's (375x667, 374x282).

- `robbery/` - THE ROBBERY, on NEW GAME: 13 seconds, from the title the player is looking at to the pit they are about to be stood over, 22 Dec 2026. The shot in `player/` is its second. `before.png` is what the press did until then, out of `../hall-through-cloud/`.

- `boss/` - THE BOSS, once, when OAK'S PARCEL is home and Oak's lab has woken: 6 seconds. The stills are 1.4, 1.9, 2.7, 3.9, 4.7 and 5.3 seconds in, 22 Dec 2026. `in-the-game.png` is the running game at 1280x720.

- `turn/` - THE TURN, once, when half of the ring is home: 7.9 seconds, 22 Dec 2026. The stills are 0.6, 2.7, 3.6, 4.6, 6.3 and 7.3 seconds in. `wall-before.png` and `wall-after.png` are the running game at 1280x720 on THE HARBOUR BOUTIQUE's step, and `read.png` one of the posters read; `phone-*` are the same at 412x915.

- `ending/` - THE ENDING, once, when the last thing is handed over: 22.5 seconds, 22 Dec 2026. The stills are 1.3, 4.7, 5.0, 6.8, 8.0, 11.5, 16.2, 18.5 and 20.3 seconds in. `title-before.png` and `title-after.png` are the running game's title at 1280x720 before the last thing is handed over and after the ending, `title-main.png` the same save's before any of this; `wall.png` is a poster read after it, and `phone-*` are the titles at 412x915.

- `home/` - A PIECE OF TOWN COME HOME, each of the fourteen times one is: 4.4 seconds, 22 Dec 2026. `whole.gif` and the stills (0.5, 1.3, 1.9, 2.5, 3.3 and 4.1 seconds in) are the POKéMON CENTER's, the first; `last.gif` is the last of them, PIKACHU's. What was there before it, and is there still for a player shown no film, is `../softer-cloud/breath-strip.png`. `in-the-game.png` is the running game at 1280x720, BILL'S COTTAGE coming home.

- `title/` - the title screen of a save that has not won it all back yet: TEAM PLANET's cloud over the town, and their ship with a chunk off its ring for every piece home, 22 Dec 2026. Not a film, so these are off the running game: `-before` is a save on the title until then, `-0` the same with nothing home, `-9` with nine of the fourteen, and `whole.gif` the cloud rolling in and the ship coming down as the title opens (four home).

- `sound/` - what five moments sounded like and what they sound like now, 22 Dec 2026: each a strip of the pictures with how loud it is under them, `before` and `now`. The jump is the running game's, filmed by `tools/playtest/feel/clip.mjs --moment=newGame`; the rest are films. `tools/film/listen.mts` made the sound of all of them, and says where there is none.

Every picture here but the title's is drawn by the film itself, with no browser:

```
npx vite-node tools/film/frames.mts -- robbery --loop=15 --zoom=2
npx vite-node tools/film/frames.mts -- robbery --size=360x464 --at=2300,4300,6700,9000,11200,12250
```

and `node tools/film/play.mjs <address> out/film --film=robbery --at=6700` takes the same moments out of the running game.
