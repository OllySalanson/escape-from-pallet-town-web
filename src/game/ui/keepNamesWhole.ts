/**
 * A line with every name kept on one line: the words of a capitalised name
 * ("2 Poké Balls", "your Raid Pack", "THE LOCKER") are joined by no-break
 * spaces, so a balanced wrap breaks between things and never inside one.
 * "They took Pidgey, 2 Potions, 2 Poké / Balls" read as a Poké and some Balls
 * (the first-missions hunt, 6 Dec 2026). Only what is drawn is changed: the
 * report's words, and every line a test pins, stay plain.
 */
export function keepNamesWhole(line: string): string {
  return line.replace(/(?<=(?:^|\s)[\dA-ZÀ-Þ₽][^\s,.]*) (?=[\dA-ZÀ-Þ])/gu, ' ');
}
