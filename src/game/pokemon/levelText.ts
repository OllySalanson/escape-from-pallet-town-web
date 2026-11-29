/**
 * A Pokémon's level, written one way everywhere: "Lv 8", FireRed's own word
 * with a space before the number so a level is never read as a digit ("Lv8"
 * read as "8" beside an 8 in a name). It was LV8 on YOUR TEAM's card, Lv8 on
 * THE CHEST's tiles, Lv 5 in the dossier under them and a bare 16 on a box's
 * tile - four ways on one screen (the cynic's menu teardown, 28 Nov 2026,
 * row 10). A capitals heading keeps it as written (`.px-level` and the level
 * classes in the stylesheet are never uppercased).
 */
export function levelText(level: number): string {
  return `Lv ${level}`;
}
