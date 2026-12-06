# A job carried out by the wrong ride, on the result's opening moment

Free play after the mission ladder, on one newcomer save played through every
mission on main. THE CASE is the job on the rail. The raid finds the blue case
("You've got the case! Only one bike can carry it home!"), then leaves by the
nearest ride, MOOR GATE, which is not that bike.

![The case lifted](the-case-lifted.png)

- `before.png`: the moment says "HOME SAFE / Nothing found this time." to a
  player who carried the case all the way out, and offers NEXT JOB: THE CASE
  again with no reason given. Only the full report, one key away, said "Job
  unpaid: MOOR GATE is not ..." (`docs/screens/wrong-gate/`).
- `after.png`: the moment leads with "Only one bike could carry the case home,
  so the job went unpaid." It uses the words the raid used when the case was
  lifted, and the ride the player could see, never two gates' names.

![Before](before.png)
![After](after.png)

## How these were made

Made against a test-mode build (`VITE_EPTW_TEST_MODE=1 npx vite build`, served
under `/escape-from-pallet-town-web/`) at `?testmode=pixels`, 1200x768, with one
save carried from mission 1 through mission 14 and into free play:
`raid.mjs --attach=<port> --stay --carry-on`, with the walk home driven from the
result (`tools/playtest/README.md`). The raid driver leaves by the open exit
nearest on foot, which is what a newcomer does here.
