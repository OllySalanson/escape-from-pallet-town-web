# In a raid on a phone, the tray names what OK works on

Facing something SPACE works on in a raid (a cache, a lock, a lever, a ground find, a guard), the desktop's controls bar offers it: `SPACE MEOWTH'S HOARD` (`desktop-bar-1280x800.png`). The touch pad left SPACE to its OK button. OK pressed it, but nothing on a phone said what it would work on, so a phone's raid had no hint line at all.

Now the tray carries one more key while that line is there, named for the thing (MEOWTH'S HOARD). It presses OK, as the bar's key does. It is a plain button label, with no extra hint text, and it goes when the thing is no longer faced.

| | |
|-|-|
| `tray-360x740.png` | the tray at 360x740: main, this change at MEOWTH'S HOARD, and this change facing a guard (FIGHT MEOWTH Lv 3) |
| `sideways-844x390.png` | the same three at 844x390, top to bottom |
| `desktop-bar-1280x800.png` | the desktop bar at the same moment, unchanged |

A long name, such as a guard's FIGHT MEOWTH Lv 3, takes two lines on its key. Upright, it draws the tray's keys a size smaller while it is up, which is the tray's existing rule that its keys are one size. Sideways it shares the right tray with TEAM and MAP only.

These came from a short driver. It deploys a raid by `deploy.mjs`, pauses the loop, and sets `WorldScene.momentLine` to the line `hintHere()` gives at the hoard. Then it photographs the pad as `phone.mjs` emulates each phone, and reads the tray's keys.
