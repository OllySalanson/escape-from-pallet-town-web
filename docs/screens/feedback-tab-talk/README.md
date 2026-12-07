# TAB from FEEDBACK's box lands on TALK

FEEDBACK's line under the box says "TAB takes you on to TALK and the buttons". TALK shares a window with the box, though, and TAB hops from window to window (`MenuOverlay.hopArea`). So TAB from the box went past TALK to **Picture of this moment**, then to SEND. TALK was reached only by arrowing back up to it, and `tools/playtest/feedbackShots.mjs` failed there on main ("TAB from the box lands on TALK"), along with everything after it.

Now TAB from the box is TALK, and Shift+TAB from TALK is the box again. Every other TAB hops as it does on every screen.

| | |
|-|-|
| `tab-from-the-box-1280x800.png` | one TAB from the box: main left, the cursor on the picture row; this change right, the cursor on TALK |

These came from `feedbackShots.mjs` with a screenshot added after its TAB, against a test-mode build (`VITE_EPTW_TEST_MODE=pixels`). The driver now passes end to end, from the title to a refused microphone.
