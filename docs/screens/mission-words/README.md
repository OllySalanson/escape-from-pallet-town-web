# A mission, said as a person says it and shown as a picture shows it

The captain, 1 Dec 2026, starting as a new player: "I got given the mission, but ... my mind wandered and I've forgotten what to do. I can see that I can press O for favours but I would also like just a one-liner if you speak to Oak again saying go and find the medicine bag in Millbrook and then looking at the favours board as well. I don't like the wording. It says in Millbrook, Greystone Vale, two squares of your pack. It's just not very human, is it?" `oakRemindsOf` in `src/game/hub/errands.ts` is Oak's line, `src/game/hub/favourList.ts` the list, and `docs/agents/world-mechanics.md` has the note.

| | |
|---|---|
| `before-oak-again.png` | Before, on `main` at `8a1f7882`: a new game with Joy's MEDICINE BAG in hand, Oak spoken to again at the rail: "Go on, over the rail! The vale won't wait for you." |
| `after-oak-again.png` | After: "Joy's MEDICINE BAG - last seen in MILLBROOK. Bring it home, would you?" One line, in his voice. |
| `before-favours.png` | Before: the favours list, O. "In MILLBROOK, Greystone Vale. 2 squares of your pack." over "Nurse Joy asked you for Medicine bag. It lies in MILLBROOK, Greystone Vale, laid there every raid until it comes home. Walk out with it and speak to Nurse Joy. Reward: Leftovers, to hold. Lost with the pack if you wipe." |
| `after-favours.png` | After: the bag, MILLBROOK on a red pin, and the two squares it takes as two little squares of the pack, in its own shape (one wide, two tall); under it, Joy's own words and what she pays. |

## How they were made

`node tools/playtest/missionWords.mjs <test-mode build url> <dir> --port=<cdp>` on a test-mode build (`VITE_EPTW_TEST_MODE=1 npx vite build`) of each, each on a cleared origin: `main`'s with `--before`, this branch's for the after (every check holds).
