# The edge arrow keeps its distance from a plate

Home from mission 10, on Oak's walk to the DAY-CARE MAN, the way mark is off the
foot of the screen, so it is the dialogue box's small red arrow at the edge. It
slides along the edge off whatever is read there - a sign, a caption, the keys
line's plate - and it slid to one pixel off the plate's black outline, where it
read as the plate's own arrow rather than the way to go. It now keeps four
pixels of ground between (`KEEP_OFF_GAP` in `src/game/base/wayMark.ts`).

| before | after |
| --- | --- |
| `before.png`, `before-close.png` | `after.png`, `after-close.png` |

Whole 1280x720 screens, and the plate's left end at 4x. Made with a
`?testmode=pixels` build of each side and the AI player's `act`: CONTINUE from a
save with the DAY-CARE MAN's FEED SACK asked for, mission 10 played to home,
and Oak's walk from THE RAID ARENA's door shot as it starts.
