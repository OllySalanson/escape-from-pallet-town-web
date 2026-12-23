# The night on the tree tops, with no WebGL (23 Dec 2026)

The judge of the first ten minutes saw it on 22 Dec: MILLBROOK at night, and the
top half of every tree in bright daylight with a pale box beside it. That film's
browser had no WebGL. A player's has none either where graphics acceleration is
off, or the browser does not trust the graphics card.

| | Before | After |
|---|---|---|
| Laptop | `laptop-before.png` | `laptop-after.png` |
| Phone | `portrait-before.png` | `portrait-after.png` |
| Small phone | `small-before.png` | `small-after.png` |

`laptop-webgl.png` is the same place in a browser that has WebGL, before this
change: what the others are held to.

Made on GitHub's machines with `tools/playtest/filmOnline.mjs --before`, from
`tools/playtest/feel/moments/nightTops.mjs` through `feel/clip.mjs`, in a browser
started with `--disable-3d-apis`. The driver reads every tree top off the picture
and fails if one is in daylight. `everyTop.mjs` beside it goes round the whole
map, once with WebGL and once without, and `--compare` holds the two to the same
colours tile by tile.
