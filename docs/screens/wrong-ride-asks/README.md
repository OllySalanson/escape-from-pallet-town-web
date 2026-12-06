# A ride that can't carry the job in hand asks before it leaves

With THE CASE lifted ("You've got the case! Only one bike can carry it
home!"), stepping onto any other open ride used to leave at once. The job went
unpaid, and nothing said so until the result
(`docs/screens/job-unpaid-moment/`).

- `before.png`: the result of that raid. The player was never asked.
- `after-asked.png`: the same step now asks "This bike can't carry the case.
  Leave without it?" in the raid's own question box, the one a trainer's
  challenge and a jetty's sailing use, with NO lit because YES can't be taken
  back.
- `after-no.png`: NO keeps the raid going. The player is still on the bike and
  isn't asked again while they stand there. The compass (top right) still points
  to the case's own ride, and stepping back on asks again.

![Before](before.png)
![After: asked](after-asked.png)
![After: NO](after-no.png)

Made against a test-mode build at `?testmode=pixels`, 1200x768, in free play
after the mission ladder, with `raid.mjs --carry-on --stay` sent to the nearest
ride with the case in hand. A scratch copy answered NO first, pictured the raid
still going, stepped back on, and then answered YES: the result read "Only one
bike could carry the case home, so the job went unpaid."
