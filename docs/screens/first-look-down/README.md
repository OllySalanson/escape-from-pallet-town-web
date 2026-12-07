# The first look down is the pit and one JUMP IN

A new game's first SPACE at THE RAID ARENA's rail used to open a sum about
losing things: three plates of SAFE, AT RISK and AT HOME over the pit, with
JUMP IN and NOT YET beside them and the cursor on NOT YET. The fresh-eyes
player of the first-session critic's round 1 (7 Dec 2026) owned nothing yet,
did not know how a raid is lost, pressed the SPACE they had just been taught,
and was bounced back to the hall: the moment they nearly closed the tab.

Now SPACE at the rail looks down into the pit, seen whole, with one JUMP IN in
the corner and nothing to read. The look is the confirm: one press never throws
a newcomer into the vale, and the second is the jump. JUMP IN takes no OK for
half a second (`RELEASE_ARMING_MS`), so a tap meant for Oak's last line still
never jumps, and BACK steps away from the rail. The SAFE / AT RISK / AT HOME
picture is first asked at the second jump, over the catch offered at the rail:
the first thing the player chose to bring.

| | before | after |
|---|---|---|
| 1280x720 | ![before](before-desktop.png) | ![after](after-desktop.png) |
| 390x844 phone | ![before](before-phone.png) | ![after](after-phone.png) |

## How they were made

A pixels test-mode build of each side (`VITE_EPTW_TEST_MODE=pixels npx vite
build --outDir <dir>/escape-from-pallet-town-web`), played with the AI player's
hands (`tools/playtest/ai-player/act`, `EPTW_AI_BUILD=<dir>`): NEW GAME, the
middle ball, YES, Oak's lines at the rail read through, then SPACE (on the
phone, `EPTW_DEVICE=iphone`, two taps on the pad's OK at 333,715). The phone's
pictures are the DPR 3 screenshots shrunk to 390x844. "Before" is main at
`7ed2eb13d`.

A stepped check of the same build pressed OK at the rail and again two frames
later (the look down stayed up, still asking), BACK (the rail's hint came
back), then OK, half a second and OK (the raid began).

The faint dark square at the phone's top left is the hall's lit way in showing
through the portal's 94% dark (`PORTAL_DIM`); it is in the "before" too.
