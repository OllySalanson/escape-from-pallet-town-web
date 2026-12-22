# The result's next-mission slip breaks between sentences

A raid that gets out with a mission given and not yet home ends on a slip off
Oak's cork board: NEXT MISSION, the mission's ribbon, and where it is - "For
the POLICEMAN. Jump in at the RAID ARENA." The line is evened out over two
lines (`text-wrap: balance`), and on a phone that broke it mid-sentence: "For
the POLICEMAN. Jump / in at the RAID ARENA." (the first session's look,
8 Dec 2026).

Now the line is set a sentence at a time (`whereSentences` in
`src/game/hub/nextStep.ts`, each sentence an inline block in
`ExtractionScene.nextCardMarkup`), so it breaks between its sentences before
it breaks one: "For the POLICEMAN. / Jump in at the RAID ARENA." A sentence
too long for a line of its own still wraps inside itself, evened out the same
way, and a line that fits on one line stays on one. The legends' lines
("ZAPDOS sleeps in the TURBINE HALL ... at Lv 50. Your best is Lv 30. Grow
into it ...") are set the same way.

## Pictures

- `before-after-slip.png` - the slip at the phone's own pixels (an iPhone,
  390x844 at 3x), before on the left.
- `before-after-phone.png` - the whole result stage at half size.

The stage's backdrop is plain wood because the result was opened straight
over a fresh raid rather than at the end of one, so no place stood behind
it; the slip is the same either way.

## How they were made

On a test-mode pixels build of this branch, on the iPhone in
`tools/playtest/phone.mjs`, with reduced motion asked for so the stage
stands as it ends: a save on mission 2 (`deploy()` from
`tools/playtest/deploy.mjs` with `missions: 1, raids: 1, level: 7, errands:
['bolthole-key'], owned: [16]`, as `keyRaid.mjs` seeds it), then
`scene.start('extraction', { report })` with a raid that got out with a
little loot. The after is the page as built; the before is the same page
with `.moment-next-sentence { display: inline }`, which lays the line out as
`main` does, as one run of text. Joined with `ffmpeg`.
