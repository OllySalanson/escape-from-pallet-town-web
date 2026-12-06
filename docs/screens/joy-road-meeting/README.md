# Joy meets you on the road, and takes you in to her counter

The captain, 6 Dec 2026: "go and meet Joy on the road where she stands, and she says something like 'Oh great, thanks, you're getting the medicine bag - come with me', and then you all walk together into the Pokemon Center; you give the bag to her, she puts it on the table, then she heals your Squirtle (your partner) for you, and then she gives you the leftovers."

`src/game/scenes/BaseScene.ts` plays it (`joyLeadsYouIn`, `joyTakesHerBag`, `handJoyHerBag`, `joysMachine`, `oakMeetsYouAtJoysDoor`), `src/game/base/joysCounter.ts` is where things stand at her counter, `src/game/base/oakEscort.ts` has her words, and `docs/agents/harbour.md` has the note.

| | |
|---|---|
| `before-strip.png` | Before, on `main` at `b33b41243` (before Oak's lines at the rail were named): Oak asks JOY on the road ("SQUIRTLE's had quite a day"), she heals SQUIRTLE where she stands, the bag is handed over in words on the road, the breath, "My CENTER! Come and see me any time.", she walks home through her door alone, and Oak walks the player on. |
| `after-strip.png` | After, at 1280x720, left to right and top to bottom: she sees her bag ("Oh, thank you - my MEDICINE BAG!"), the breath, the flash, "Come with me!", the four of them walking to her door behind her, through it, the room with her at her counter, the bag going up to her, the bag set down on the counter's right hand (where it stays), the machine flashing with the ball on it, SQUIRTLE back out and "We've restored your POKéMON to full health.", and the LEFTOVERS. Every line Joy says carries her name, as every keeper's does; "You handed over" and "You received" are the game's narration, as FireRed's are. |
| `phone-strip.png` | The same on an emulated phone held upright (`--phone=portrait`), the game's part of the screen above the pad: her line, "Come with me!", the walk to her door, in through it, the bag handed over, set down, healed, and Oak at her door after. |
| `before-clip.webm`, `after-clip.webm`, `phone-clip.webm` | The whole of it as film, from Oak at the rail to Oak's "Now - the POLICEMAN wants a word" outside her door, one frame every 100ms of game time, played at that speed. Each box is held a reader's second and a half. |

## What "no gaps" was measured by

`gaps.json` from the driver below lists every still span after Oak names JOY: a run of frames in which no figure, camera, picture in the room or beat moved and no words were up. On the build here the longest is 0.4s, at 1280x720 and on the phone alike (the one beat before the machine runs); none is over half a second. The only dark frames are the doors' own fades, one 100ms frame each - out of the hall, into her Center and out of it - which every door in the game uses, as FireRed's do. Nobody teleports: Joy walks to her door ahead of them and goes in, Oak stands where he stopped and is there when they come out.

Two things the film found and this change fixes, beyond the scene itself:

- Joy's sheet took her bow for a facing, so she bowed whenever she turned right (here, setting the bag down). Her right is now her left mirrored, as FireRed flips it (`MIRRORED_RIGHT` in `scripts/cut-frlg-characters.mjs`, and `public/assets/ASSET_PROVENANCE.md`).
- The machine's flash was exactly 100ms, so a 100ms frame could step over it; it is 120ms now. The last ball waited twice before the machine ran; it waits once.

## How they were made

On test-mode builds made with `VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`, one of `main` and one of this branch, each served on a port of its own:

    node tools/playtest/joyHandover.mjs <this branch's build url> <dir>
    node tools/playtest/joyHandover.mjs <this branch's build url> <dir> --phone=portrait
    node tools/playtest/joyHandover.mjs <main's build url> <dir> --before

The strips are frames picked from `frames/` by the lines in `gaps.json`; the clips are those frames from Oak's "Let's get SQUIRTLE seen to" to two seconds into "Now - the POLICEMAN wants a word", encoded as VP9 at 640x360 (270x600 for the phone).
