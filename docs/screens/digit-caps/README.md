# A number key's cap is one width, whatever its digit

A cache's panel lists what is in it on numbered keys. The face draws 1
narrower than 2 to 9, and each cap was sized to its own letters, so in mission
2's MEOWTH'S HOARD "1 BOLTHOLE KEY" stood six screen pixels left of "2 WATER
CUSHION", "3 POKÉ BALL" and "4 ORAN BERRY" under it. A number key's cap is now
as wide as the widest digit, its digit in the middle, so every row's words
start at one place (`keyedLine.test.ts` pins it).

- `before.png` - before this change: MEOWTH'S HOARD, the 1 row's words left of the rest.
- `after.png` - this change: the VILLAGE PUMP's 1 in a cap as wide as any digit's.

Made with `tools/playtest/ai-player/act` (`EPTW_WINDOW=1280x720`) against
`?testmode=pixels` builds without and with the change.
