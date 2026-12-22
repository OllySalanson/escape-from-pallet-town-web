# One job at a time, and a FARFETCH'D that can be fought

A new player on a phone, 22 Dec 2026.

| | before | after |
| --- | --- | --- |
| FARFETCH'D stands alone at THE CROSSING. The player walks up and presses OK. | `laptop-farfetchd-before.png`: it says "Farf farf!", and that is all | `laptop-farfetchd-after.png`: it cries, and then it can be fought or caught |
| Mission 5's ribbon | `laptop-ribbon-before.png`: NED'S TACKLE BOX. "Who's NED?" | `laptop-ribbon-after.png`: ANGLER'S TACKLE BOX, the name on every box of his |
| OAK, as mission 5 is asked | `laptop-board-before-1.png`, `-2`, `-3`: three boxes about a second job | `laptop-board-after.png`: one line, and the job is explained at his board |
| OAK, going home after mission 3 | `laptop-goodbye-before.png`: "Back to my lab, then. Well done!" sounds like an order | `laptop-goodbye-after.png`: "I'm off back to my lab. Well done!" |

`portrait-` is a tall phone (390 by 844) and `small-` is a small one (320 by 568).

## How they were made

On GitHub's machines (`tools/playtest/filmOnline.mjs`), before and after, in a test-mode build:

- `node tools/playtest/standingFight.mjs <url>?testmode=pixels <out>` walks up to a standing Pokemon and presses SPACE.
- `node tools/playtest/oaksTour.mjs <url>?testmode=pixels <out> --mission=4` and `--mission=3` walk home with OAK.
