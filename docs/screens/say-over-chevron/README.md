# SAY's phrase window stands over the yard's chevron

FOSSIL AVENUE at 1280x720, in front of the RAID ARENA, with T (SAY) open. The
gold chevron that marks the Arena's door stood at depth 4.1 and the phrase
window at 4, so the chevron was drawn on top of NICE OUTFIT!. The window is at
5 now, still under dialogue, and `phrasePickerDepth.test.ts` names the
chevron's depth (`YARD_WAY_MARK_DEPTH`) among the things it stands over.

- `before.png` - before this change: the chevron on NICE OUTFIT!.
- `after.png` - this change: the window whole, the chevron under it.

Made with `tools/playtest/ai-player/act` (`EPTW_WINDOW=1280x720`) against
`?testmode=pixels` builds without and with the change.
