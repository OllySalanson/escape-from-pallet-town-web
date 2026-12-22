# A locked build's padlock stands beside NEEDS / LOCKER I

**The fault.** In Brock's workshop, a build that waits on another says so under its name: a padlock, then NEEDS LOCKER I. That is too long for one line on the card, so it breaks over two. Once it broke, the words kept the card's whole width and centred their two lines in it. The padlock was left at the card's left edge, a gap away from the words it belongs to, on LOCKER II's and HEALING II's cards alike. They are two of the seven cards a new friend sees the first time they open the workshop.

**The fix.** The words are a box of their own (`workshop-after-words`, in `HubScene`'s card), as wide as their widest line (`width: min-content` in `src/style.css`). The padlock stands beside that box, and the two are centred on the card together.

NEEDS LOCKER I breaks over two lines at every window size, from a phone to 2560x1080, so the box only changes where the padlock stands, never how many lines the card takes. In the small window the padlock already sits over its words; that is unchanged.

## Pictures

From test-mode `pixels` builds of the save after mission 14, in Brock's workshop with no parts:
- `locked-cards-1280x720.png`: LOCKER II, HEALING I and HEALING II at 1280x720, twice their size, `main` on top.
- `before-1280x720.png` and `after-1280x720.png`: the whole screens.
- `390x844.png`: on a 390x844 phone, `main` on the left. The padlock stands over its words there, before and after.

How they were made: from that save, the player walks to BROCK'S WORKSHOP's door, steps in and presses SPACE.

```bash
VITE_EPTW_TEST_MODE=pixels npx vite build --outDir <dir>/escape-from-pallet-town-web
EPTW_AI_BUILD=<dir> EPTW_WINDOW=1280x720 tools/playtest/ai-player/act start --persona=newcomer --save=<that save>
```
