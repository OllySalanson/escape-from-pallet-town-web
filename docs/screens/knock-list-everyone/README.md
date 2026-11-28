# Everybody named is on the knock list

The captain, 28 Nov 2026: a mate was walking about in the harbour and was not
on THE BOLTHOLE's knock list. Every player who comes into the game with a name
should be on it.

## Before

- When a player's name was **taken** (somebody else in Pallet Town already had
  it), the harbour heard 'taken' from the database, wrote it down on the device
  as if the house had been made, and treated the player as seen. Nobody else saw
  them, there was no house on anybody's knock list, and the garden sign showed
  them the list instead of asking for a name. So they stayed like that, and
  nothing on screen said so.
- CONTINUE with a name went straight into the harbour. A device with a name but
  no sign-in only ever watched, because the harbour never signs in mid-walk.
- YOUR NAME? was asked once, after the first raid. LATER meant never.
- The knock list is the database's: at home first, then by name, at most 200.

## After

- CONTINUE (and NEW GAME) on a device that has a name makes sure its house is
  written before the harbour loads, and signs in there if it has to. The title
  is a calm moment for the bot check. A device whose house is already written
  asks nothing.
- A taken name is given up and YOUR NAME? asks again right there, saying who has
  it, starting from the old name:

  ![YOUR NAME? at CONTINUE, saying somebody else is already called MATE](taken-at-continue.png)

- If the harbour hears 'taken' first (CONTINUE could not get an answer), the
  player only watches and is asked at the next calm moment, never mid-walk.
- Every raid home asks a player who still has no name. LATER only puts it off
  until the next one:

  ![YOUR NAME? in the Raid Arena's hall on the second raid home](asked-after-raid.png)

- The knock list always has everybody walking about the harbour on it, even if
  the 200 cap cut them off. The harbour only draws a player the database has a
  name for, so they do have a house. Houses never drop off for being idle; the
  hidden and blocked rules and the cap of 200 are unchanged.

  ![OLLY's knock list with MATE2 on it](knock-list.png)

## How these were made

`node tools/playtest/nameOnTheList.mjs <test-mode build url> <dir>`, two tabs
over the local stand-in (`?harbour=local`), at 1200x768, against a test-mode
build (`VITE_EPTW_TEST_MODE=1 npx vite build`, served under
`/escape-from-pallet-town-web/`). No name or knock reached the live project.
