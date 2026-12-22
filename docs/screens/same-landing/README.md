# The same landing, raid after raid

A veteran landed at THE HERON HIDE ten times in fourteen missions, 22 Dec 2026: the same shout, the same two things in
the same hiding place, and the same goodbye from OAK at home.

| | before | after |
| --- | --- | --- |
| the BURNER's WIFE, four landings running | `laptop-landing-5-before.png`: "Your dinner is cold!" every time | `laptop-landing-4.png` to `laptop-landing-7.png`: a new one each landing |
| THE HERON HIDE, searched | `laptop-hide-before.png`: two POKé BALLS, always | `laptop-hide-after.png`: one raid in six there is one small thing more under them |
| OAK, as he leaves the walk home | "I'm off back to my lab. Well done!" every time | `laptop-goodbye-1.png` to `laptop-goodbye-4.png`: four, in turn |

`portrait-` is a tall phone (412 by 915) and `small-` is a small one (375 by 667).

## How they were made

On GitHub's machines (`tools/playtest/filmOnline.mjs`), before and after, in a test-mode build, by
`node tools/playtest/sameLanding.mjs <url>?testmode=pixels <out>` and
`node tools/playtest/oaksTour.mjs <url>?testmode=pixels <out> --mission=5` (then 6, 7 and 8).
