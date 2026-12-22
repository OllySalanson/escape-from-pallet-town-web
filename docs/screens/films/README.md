# The game's films

The story's few moments that stop being a map and become a picture (`docs/agents/films.md`). Each folder is one of them.

- `player/` - the film player, and the shot it was built on: TEAM PLANET's ship coming down out of its own cloud over the evening town, 22 Dec 2026. The moving picture is the whole of it; the stills are 0.7, 1.1, 1.6 and 2.6 seconds in, at a laptop's stage (400x240), a tall phone's (412x915, a stage of 360x464) and a short one's (375x667, 374x282).

Every picture here is drawn by the film itself, with no browser:

```
npx vite-node tools/film/frames.mts -- ship --loop=15 --zoom=2
npx vite-node tools/film/frames.mts -- ship --size=360x464 --at=700,1100,1580,2600
```

and `node tools/film/play.mjs <address> out/film --film=ship --at=2600` takes the same moments out of the running game.
