import type { MissionTitle } from '../base/bankMissions';
import type { Pokemon } from '../pokemon';
import type { CharacterDesignId } from '../world/characterDesigns';

/**
 * A line the world says unasked, and what goes with it: whether it is
 * FireRed's obtained-an-item beat - put up to its jingle (`itemObtained`), with
 * the prompt held back until the jingle has played, as FireRed's text waits
 * out its fanfare, so a key pressed through the lines before it is not also
 * pressed past it - the face of whoever is on a call over Oak's wireless
 * (`ui/callerPlate.ts`), and a mission given, its ribbon stamped as the line
 * goes up (`base/missionStamp.ts`). Plain data, because a line cut off is
 * written down with the raid (`RaidCutOff`).
 */
export type WorldLine =
  | string
  | {
      readonly text: string;
      readonly obtained?: true;
      readonly caller?: CharacterDesignId;
      readonly gives?: MissionTitle & { readonly icon: string };
    };

/** What a world line says, whatever goes with it. */
export const wordsOf = (line: WorldLine): string => (typeof line === 'string' ? line : line.text);

/**
 * What the page going cut short, written down with the raid as it stands on the
 * map (`run/raidResume.ts`) and picked up where it stopped when the raid is
 * taken up again. A tab closed as Oak said "Caught it! Let's get PIDGEY to
 * JOY!" came back to a raid with nobody on the line: JOY never said why she
 * wanted her MEDICINE BAG, mission 1's ribbon never came down, and the compass
 * pointed at a first aid bag nobody had asked for (the veteran playtester of
 * 22 Dec 2026, finding 5).
 */
export interface RaidCutOff {
  /** The line being read when the page went, whole, and whatever was to follow it (`talkCutOff`). */
  readonly cutOff?: readonly WorldLine[];
  /** A Pokemon whose "Give a nickname to...?" was never answered. */
  readonly unnamed?: Pokemon;
}

/** Oak, as the box names him on his wireless. */
const ON_THE_WIRELESS = /^OAK: /;

/**
 * The lines still to be heard that are worth hearing again, out of those the
 * box had left: what came over Oak's wireless - his own and a keeper's he put
 * through - and the word the raid opened on (`briefing`), which a job may say
 * in nobody's voice. The line in the box is said again whole and what was read
 * before it is not. A find, a signpost or a townsperson's chat is left: the
 * thing is in the pack, and the signpost is still there to be read.
 */
export function talkCutOff(left: readonly string[], raised: readonly WorldLine[], briefing: readonly string[]): readonly WorldLine[] {
  return left
    .map((text) => raised.find((line) => wordsOf(line) === text) ?? text)
    .filter((line) => (typeof line !== 'string' && line.caller !== undefined) || ON_THE_WIRELESS.test(wordsOf(line)) || briefing.includes(wordsOf(line)));
}
