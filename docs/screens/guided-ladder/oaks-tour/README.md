# Oak's tour after the first two missions

The feeling: *when a mission comes home, the player is walked to see the
harbour wake, and is handed the next thing to do by the person who wants it -
they feel looked after and pointed somewhere, and tell a friend "the old man
walks you round town and every time you bring something back a bit more of it
comes alive".*

## Mission 1: JOY'S MEDICINE BAG

Before (`main`): Oak walks the player to Joy, she heals the team and her square
wakes, and then Oak goes straight back to the rail. The POLICEMAN stands at the
next cloud's edge with a key in a thought bubble, and nobody says he is there.

![](before-mission-1.png)

After: Joy goes home, and Oak says "Now - the POLICEMAN wants a word. This
way!" and walks the player on to him. The POLICEMAN says what he wants in his
own two boxes, MISSION 2's ribbon comes down on the screen with a thump, and
Oak goes back to the rail.

![](after-mission-1.png)

![](after-mission-2-stamped.png)

## Mission 2: THE BOLTHOLE KEY

Before (`main`): home with the key, nobody says a word. The player walks out
of the hall alone, the house's cloud lifts as they come out, and they have to
find the POLICEMAN on their own to hand it over.

![](before-mission-2.png)

After: "You found the KEY! Come on!" at the rail; out behind Oak to the
POLICEMAN, who takes it, and the house wakes from where he stands; he walks
back to his beat, and Oak leads the player to the house's door. The key turns
and the door goes up into its frame (FireRed's three steps, the house's own
door panel); Oak says MISSION 3 himself, its ribbon is stamped, he sends them
in, and walks off to stand at his lab's cloud.

![](after-mission-2.png)

![](after-mission-3-stamped.png)

The door, up (4x):

![](after-the-door-up.png)

## How these were made

Test-mode builds (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`) of
`main` and of this change, each served with `vite preview`, and

    node tools/playtest/oaksTour.mjs <url> <out> --mission=1 [--before]
    node tools/playtest/oaksTour.mjs <url> <out> --mission=2 [--before]

The driver plays a raid, puts the mission's thing in the vault on the result
screen, and presses on into the hall. The strips are its `strip.png`, eight
pictures at half size; `after-the-door-up.png` is a 4x crop of its door frame.
