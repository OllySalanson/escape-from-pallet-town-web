/**
 * A name in the capitals FireRed writes in, with its one exception: the accent
 * stays small, so POKé BALL and POKéMON read the same wherever the canvas says
 * them. A plain `toUpperCase` made it POKÉ BALL - in the battle's ball list
 * beside POKéMON on the command grid, and in a raid's "You found 2 POKÉ BALLS!"
 * a few boxes before "Threw a POKé BALL at PIDGEY!" (the first-missions hunt,
 * 6 Dec 2026).
 */
export const fireRedCaps = (text: string): string => text.toUpperCase().replace(/É/g, 'é');

/**
 * What a key does, as the button that does it is lettered: a keys line says it
 * in small letters after the key's cap, "[C] toss a coin", and a button is in
 * capitals, TOSS A COIN. Anything with a capital in it already is a name.
 */
export const onAButton = (words: string): string => (words === words.toLowerCase() ? fireRedCaps(words) : words);
