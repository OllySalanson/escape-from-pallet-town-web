# YOUR NAME? stands alone over the title

The cynic's row 23.

- **The title's buttons and hint are hidden while YOUR NAME? is up.** A strip
  of NEW GAME showed under its panel, and the title's hint named keys the panel
  had taken. They come back as the panel goes (`TitleScene.menuShown`), and a
  redraw while it is up keeps them hidden.
- **It asks a new player plainly**: "Pick a name: it goes on your door, over
  your head in the harbour and on every Pallet Town board, and nobody else can
  have it." It said "Names have started again, one each", which means nothing
  to a brand-new player, who is asked at their first CONTINUE. A player whose
  name turned out to be somebody else's keeps their own lead, which says so.

| | Before | After |
| --- | --- | --- |
| 1280x800 | ![](1280x800-before.png) | ![](1280x800-after.png) |

800x600: ![](800x600-after.png)

The before is the cynic's own shot. The afters were made with
`node tools/playtest/names.mjs <test-mode build> <out> --window=<size> --port=<CDP port>`.
That driver now fails when anything of the title's menu shows under YOUR NAME?
(26 objects on the old build), or when it says names have started again. It
also now starts from clean storage when it attaches to a browser that kept the
last run's save.
