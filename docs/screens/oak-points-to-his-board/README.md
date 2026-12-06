# Oak points the player to his board, so THREE POSTS is dealt without visiting the lab

The board deals no THREE POSTS until Oak has said what his signposts are, and
he only said it at the cork board in his lab. A player who never walked in got
THE CASE and Potion or Poké Ball runs at the rim, every raid, for good.

- `before.png`: how every walk from the third mission on ended: "I'll be in my
  lab. Come and see me!" (pictured on the fourth walk, which still ends this
  way).
- `after-1.png` to `after-3.png`: the third walk's goodbye, the first with his
  lab out of the cloud. Oak says what his signposts are and where the job is
  pinned: "Oh, and my SIGNPOSTS are up all over the vale!", "Touch each one,
  then come home. That's THREE POSTS!", "That job's on my board in the lab.
  Come and see me!". The save hears it, so the rim deals THREE POSTS from then
  on, whether or not the lab is visited. Later walks end as before.

![Before](before.png)
![After 1](after-1.png)
![After 2](after-2.png)
![After 3](after-3.png)

Made by `tools/playtest/oaksTour.mjs <test-mode build> <dir> --mission=3` (and
`--mission=4` for the before), at `?testmode=pixels`, 1200x768. The driver
checks every line Oak says against its list.
