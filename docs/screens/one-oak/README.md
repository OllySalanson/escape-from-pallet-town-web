# One PROF. OAK on the walk to Joy's door

**The fault.** While OAK'S PARCEL (mission 3) is the mission in hand, Oak stands at his lab's cloud with the parcel in a thought bubble. Home from a lost raid with the partner fainted, Oak meets the player at the rail and walks them to the Pokémon Center's door (`BaseScene.walkToJoysDoor`) - and the Oak at his cloud stayed where he was. Two PROF. OAKs, three tiles apart, both on screen as he said "In you go". Oak's tour and his wait at THE BOLTHOLE's door already put the one at his cloud away ("there is one of him"); this walk did not.

**The fix.** `oakLeavesHisShore()` puts Oak at his cloud away while he is beside the player, for the tour and now for the walk to Joy's door, and `placeShoreKeeper` knows the walk too, so anything that draws the keeper again mid-walk keeps him away. The player goes in through the door, and coming back out Oak is at his cloud again, once. Nobody else at a cloud's edge is touched: Brock, waiting with his crate from mission 4, stays where he stands.

## Pictures

1280x720, test-mode `pixels` builds, played by the AI playtester's hands (`tools/playtest/ai-player/act`) from the real save after Oak's mission-2 tour with CHARMANDER at 1 HP: jumped, walked into the Drovers' Fold's grass on HIGH MOOR, used GROWL until CHARMANDER fainted, pressed home, and stepped off the rim.

- `before-after.png` - left: `main` at 0172636a1, Oak beside the player at Joy's door and Oak at his lab's cloud with the parcel; right: this change, one Oak.
- `after-back-out.png` - this change, out of the Center healed: Oak back at his cloud with the parcel, and nobody else.

```bash
VITE_EPTW_TEST_MODE=pixels npx vite build --outDir <dir>/escape-from-pallet-town-web
EPTW_AI_BUILD=<dir> EPTW_WINDOW=1280x720 tools/playtest/ai-player/act start --persona=newcomer --save=<save after mission 2, partner at 1 HP>
```
