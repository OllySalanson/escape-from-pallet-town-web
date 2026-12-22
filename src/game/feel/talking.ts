import { CHARACTER_DESIGNS, type CharacterDesignId } from '../world/characterDesigns';

/**
 * Whoever is speaking moves as they speak. OAK said the most important things in
 * the game standing as still as the lab's plant, and with two people in front of
 * you nothing but a name said which of them it was.
 *
 * A little hop as each line begins, a bigger one for something to be glad of,
 * and a nod to the words as they are written, so it stops when they do.
 *
 * It takes no time and nothing waits for it. With less motion asked for they
 * stand. Pure: `ui/TalkingFigure.ts` moves them. `TALKING` false is as it was.
 */
export const TALKING: boolean = true;

export const HOP_MS = 190;
const HOP_HIGH = 3;
const GLAD_HOP_HIGH = 5;

/** How far up off the ground they are, in whole pixels: `ms` into `line`, with `shown` of the box written and more to come if `writing`. */
export function talkLift(line: string, shown: string, writing: boolean, ms: number): number {
  if (ms > 0 && ms < HOP_MS) {
    return Math.round((line.includes('!') ? GLAD_HOP_HIGH : HOP_HIGH) * Math.sin((Math.PI * ms) / HOP_MS));
  }
  // Up on one word and down on the next: the words' own time, so no two lines nod alike.
  return writing && ms >= HOP_MS && (shown.match(/ /g)?.length ?? 0) % 2 === 1 ? 1 : 0;
}

const NAMES: Partial<Record<CharacterDesignId, string>> = { 'prof-oak': 'OAK', 'nurse-joy': 'JOY', 'lt-surge': 'LT. SURGE' };
const NAMED = new Map(
  (Object.keys(CHARACTER_DESIGNS) as CharacterDesignId[])
    .filter((id) => CHARACTER_DESIGNS[id].kind === 'named')
    .map((id) => [NAMES[id] ?? id.toUpperCase(), id]),
);

/** Told rather than said: what the game says about what just happened. */
const TOLD = /^\(|^You (received|handed|got|put|found|gave)\b|^[A-Z][A-Z .'’-]+ (hands|handed|put|received|gave|is holding)\b/;
const NAME = /^([A-Z][A-Z .'’-]*): /;

/**
 * Which of `about`, whoever the talk is with and nearest first, says this line,
 * or null for nobody here. Somebody known by name is only ever themselves: OAK
 * on the wireless moves nobody who happens to be stood there.
 */
export function speakerOf<Figure extends { readonly design: string }>(line: string, about: readonly Figure[]): Figure | null {
  if (TOLD.test(line)) {
    return null;
  }
  const known = NAMED.get(NAME.exec(line)?.[1] ?? '');
  return (known ? about.find(({ design }) => design === known) : about[0]) ?? null;
}
