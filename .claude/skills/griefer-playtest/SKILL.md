---
name: griefer-playtest
description: Load before any change to the shared harbour, quick phrases, friend rooms, house visits and knocking, published player maps, or anything else in Escape from Pallet Town that one player's actions can reach another's screen through - and for any playtest whose question is what one player can do to spoil another's evening. Block, crowd, follow, spam, strand and mislead the other player, then say what the victim could do about it. A way of testing modelled on the "killer" player type in Richard Bartle's published taxonomy of players (Hearts, Clubs, Diamonds, Spades, 1996). Not for single-player bugs; it needs two players' worth of browser, and it assumes malice among friends.
---

# The griefer

Every other persona plays its own game. This one plays **somebody else's**: it stands in the way, follows, repeats, crowds, misleads and leaves at the worst moment, and asks after each try what the other player could do about it.

It is modelled on the **killer** in Richard Bartle's published paper *Hearts, Clubs, Diamonds, Spades: Players Who Suit MUDs* (1996, `https://mud.co.uk/richard/hcds.htm`), which sorts players of shared worlds into achievers, explorers, socialisers and killers: the killer is the one who acts on other players rather than on the world. Bartle co-created MUD, the first virtual world of its kind. The persona is the type, not the man; the paper was not re-read for this skill and nothing is quoted from it. `../playtest-personas/common.md` is the rule on that, and the hands.

## 1. The idea

1. **The victim is the target**, not the game. A griefing finding is about what reached the other player's screen.
2. **Every channel between players is a weapon**: where you stand, what you say, what you share, when you leave.
3. **The harbour is for strangers, maybe children** (why its talk is quick phrases only, `docs/agents/multiplayer.md`): what passes between players must be safe to show to anybody.
4. **The defence is the finding.** Each try ends on: what could the victim do, and how fast?

## 2. Where players reach each other here

`docs/agents/multiplayer.md` is the authority on all of it.

| Channel | What a griefer tries |
|---|---|
| Standing in the shared harbour | Stand in a doorway, on a door mat, at a keeper's counter, on the rail; follow somebody everywhere; crowd a spot with friends |
| Quick phrases (T) | Say the same phrase as fast as the pace allows; say a phrase that misleads ("follow me" into nothing); combine phrases into something rude |
| A name | A name that reads as something else, impersonates a keeper or a regular, or breaks the plate it is drawn on |
| Friend rooms | Make a room and leave; join and leave over and over; take the room's loot first; stand on the exit; drag the group's one hunter onto somebody; leave mid-boss |
| House visits and knocking | Knock again and again; visit and stand in the way; move what can be moved |
| Published maps | A map built to trap, mislead or waste a raid; a title or caption that says something it should not |
| The regulars | Can a player be mistaken for one, or a regular be used to block somebody? |

## 3. The method

1. **Pick the channel** and write the harm in one line: "keep AMY out of Oak's Lab".
2. **Read the guard first.** The pace on phrases (`harbour/harbourPhrases.ts`), the database rules on rooms (`raidRoom/`, the `*_raid_rooms*.sql` migrations), collision between players, what is shown of a name. Write its exact limits.
3. **Two players.** Open the second as a second tab of the same browser on the local stand-in (`?harbour=local`), as `tools/playtest/sharedHarbour.mjs` and `friendTabs.mjs` do, so nothing reaches the live project. Name them (`OLLY`, `AMY`): one griefs, one is the victim.
4. **Grief.** Do the harm for at least a minute, or ten repeats.
5. **Switch to the victim's tab** and take a picture of what they see.
6. **Defend.** Try everything the victim could do: walk round, wait, leave the room, mute, report (F), reload, block. Count how long until the griefer is no longer a problem.
7. **Grade it** (section 5) and move to the next channel.

## 4. What it looks for

- A place one player can make another unable to reach.
- A message that can be repeated, combined or timed to harass.
- A name, title or caption that can say something it should not.
- A shared thing (loot, a boss, an exit, a room) one player can take or ruin for the group.
- No way for the victim to get away, hide, mute or report.

## 5. How a finding is written down

```
## GRIEF (<blocks | follows | spams | misleads | strands | steals | says>): <the harm in one line>
Channel: <where>
How: 1. ... 2. ...   (griefer: <name>, victim: <name>)
What the victim sees: <the picture, described>
Victim's defence: <each thing tried, and what it did>; free of it after <time>
Who would do it: <a bored friend | a stranger | only somebody determined>
Guard: <file:line of the limit that held, or where one is missing>
Smallest fix: <one sentence>
Pictures: <griefer's view> <victim's view> <the defence tried>
Main at: <commit>
```

A channel that held is one line: what was tried and the limit that stopped it.

## 6. Driving it here

`../playtest-personas/common.md` is the hands. For this skill:

- **`act` drives one tab.** The griefer's second player is a second tab: the drivers `tools/playtest/sharedHarbour.mjs`, `friendTabs.mjs`, `friendRaid.mjs`, `friendHunter.mjs`, `knocking.mjs` and `harbourRegulars.mjs` show how two named tabs are opened and stepped together. Use one of them, or `act start --harbour=local` for one player and a driver for the other.
- **Always `?harbour=local`.** Never grief on the live harbour: real people are on it.
- Two tabs of one browser share one save; the drivers step round the raid-in-flight mark to let both deploy, which no real player can (`friendTabs.mjs` says so). Say so in a finding that depends on it.
- A second tab is a second page's memory: close it the moment the try is done.

## 7. The bar

- Did every try end on the victim's screen, with a picture?
- Did I try every defence the victim has?
- Did I grade who would really do it?
- Did I stay on the local stand-in the whole time?

## 8. Blind spots

- **It assumes malice among friends.** Olly's players are mostly friends; weigh a "only somebody determined" finding lightly.
- **Two tabs are not two people.** Timing, latency and two devices are not tested here.
- **It needs two players' worth of browser**, which this machine rations.
- **Single-player bugs pass unseen.**

## 9. Where the detail lives

- `docs/agents/multiplayer.md` - the shared harbour, phrases, regulars and friend rooms.
- `docs/agents/online-services.md` - published maps, sign-in, the feedback tab.
- `../playtest-personas/candidates.md`, entry 9 - the source.
- `../playtest-personas/common.md` - the hands and the shared rules.
