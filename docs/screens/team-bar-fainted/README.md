# The team on the controls bar, home from a raid with some fainted

The captain, 1 Dec 2026, home with the Soul Badge: the TEAM tile on the controls
bar showed one Pokémon where a whole team had gone down, and showed them all
again only once Nurse Joy had healed them.

At base the bar showed the next raid's team, and a fainted Pokémon cannot go on
a raid, so it was left off. Now the bar shows the whole team
(`teamOnTheBar` in `src/game/base/arenaKit.ts`): a fainted one keeps its place,
stands still and grey rather than at a healthy one's pace, over an empty bar.

| | |
|---|---|
| Before (main at d416a908) | ![before](before-bar.png) |
| After | ![after](after-bar.png) |

Whole windows: [before-desktop.png](before-desktop.png), [after-desktop.png](after-desktop.png).
On a phone the touch pad stands in for the bar, and its TEAM button is a word
with no pictures, so there was nothing there to go missing ([after-phone.png](after-phone.png)).

Made with `tools/playtest/barFainted.mts` against a `VITE_EPTW_TEST_MODE=pixels`
build served under its Pages path: a new save takes SQUIRTLE, then PIDGEY and
PIKACHU are added, the three recorded as the team at the door and SQUIRTLE and
PIDGEY fainted, as a raid would leave them, and the harbour yard is photographed
at 1280x800 and as a phone.

    npx vite-node tools/playtest/barFainted.mts -- <build url>?testmode=pixels <out dir> --devices=desktop,portrait
