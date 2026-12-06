# SAY's phrase window stands over the yard's chevron

FOSSIL AVENUE at 1280x720, in front of the RAID ARENA, with T (SAY) open. The
gold chevron that marks the Arena's door stood at depth 4.1 and the phrase
window at 4, so the chevron was drawn on top of NICE OUTFIT!. The window is at
5 now, still under dialogue, and `phrasePickerDepth.test.ts` names the
chevron's depth (`YARD_WAY_MARK_DEPTH`) among the things it stands over.

- `before.png` - before this change, at 1280x720: the chevron on NICE OUTFIT!.
- `after.png` - this change, at 800x600 on a new save home from mission 1: the
  window whole.
- `after-window-closed.png` - the same moment with the window closed: the
  chevron is up over the Arena's door, under where the window stood.

Made with `tools/playtest/ai-player/act` against `?testmode=pixels` builds
without and with the change.
