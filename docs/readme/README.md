# The front page's pictures

Everything here is shown on the repository's front page ([README.md](../../README.md)), and all of it is
the game: its own screens filmed as they run, its own films, and one picture put together from its own
parts. Nothing is drawn by hand, so all of it can be made again when the game changes. **A picture of a
screen that no longer looks like that comes off the page, or is made again, in the change that changed it.**

GitHub shows a README in a column 838 pixels wide on a desktop, and a browser blurs pixel art it makes
bigger itself, so every picture is saved at the size it is shown: two pixels to one of the game's at 800
wide, or one to one at 400.

| File | What it is | Made by |
|---|---|---|
| `banner.png` | TEAM PLANET's ship over the evening with the harbour's own houses stood round its ring, and whoever is going after it on the hill | `tools/readme/art.mts` |
| `social-preview.png` | The same picture for a thumbnail: fewer of the game's pixels, each of them four, 1280x640. GitHub shows it when a link to the repository is shared, and has no API for it, so it is uploaded by hand under Settings, General, Social preview. The same bytes are `public/stolen-town.png`, which the game's own link shows (`index.html`'s `og:image`). A chat app keeps a picture by its address, so a new picture there wants a new name | `tools/readme/art.mts` |
| `trailer.webp` | Eighteen seconds of the game with its story in five lines of the title's letters. The cuts are the list at the top of the program | `tools/readme/trailer.mts` |
| `battle.png`, `harbour.png` | A fight, and a piece of the town coming back out of the cloud: a picture each out of two more filmed moments | `tools/readme/trailer.mts` |

## Making them again

The banner and the shared picture take a second and need nothing:

```bash
npx vite-node tools/readme/art.mts
```

The trailer is cut from shots of the running game, filmed on GitHub's machines from a pushed branch
([tools/playtest](../../tools/playtest/README.md), 'Filmed on GitHub's machine'), and from the story's own
films, which it draws itself. It wants `ffmpeg`:

```bash
node tools/playtest/filmOnline.mjs tools/readme/trailerShots.sh "$SCRATCH/shots"
npx vite-node tools/readme/trailer.mts -- "$SCRATCH/shots/after" --strip="$SCRATCH/strip.png"   # look at it first
npx vite-node tools/readme/trailer.mts -- "$SCRATCH/shots/after" --write
```

Keep the trailer under three megabytes, or a phone waits for it. What costs is a screen that scrolls: every
pixel of it is new in every picture.
