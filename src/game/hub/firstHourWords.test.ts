import { describe, expect, it } from 'vitest';
import {
  joyComeWithMe,
  joyHasHerBag,
  joyHealed,
  joyTakesThemForTheMachine,
  OAK_FOUND_THE_KEY,
  OAK_GOES_BACK,
  OAK_SENDS_YOU_IN,
  OAK_SHOWS_THE_KEY,
  OAK_TO_THE_DOOR,
  oakTakesYou,
  oakTakesYouOn,
} from '../base/oakEscort';
import { oakSeesTheChase } from '../base/replayReading';
import { oakOpeningLines } from '../base/starterTable';
import { catchLessonMessage, catchLessonOpening, trainerBeatenLine } from '../pokemon/battle/battleFlow';
import { fieldHealHint } from '../world/fieldHealHint';
import { FIRST_CATCH_LANDING_LINES, firstCatchCallsTheKeeperLines, missedCatchCallsTheKeeperLines } from '../world/firstCatch';
import { guardBeatenLine, guardChargeLines } from '../world/guards';
import { caughtLines, HUNTER_RIVALS } from '../world/hunters';
import { getErrand } from './errands';
import { FIRST_WORDS } from './firstWords';
import { KEEPER_GREETINGS } from './keeperGreetings';

/**
 * A word is what a reader reads: a dash or an ellipsis standing alone is not
 * one, and a speaker's name in front of the line is.
 */
const wordsIn = (box: string): number => box.split(/\s+/).filter((word) => /[A-Za-z0-9]/.test(word)).length;

const said = (speaker: string, line: string): string => `${speaker}: "${line}"`;

/**
 * George Fan's eight words on the screen at any one time (GDC 2012, "How I Got
 * My Mom to Play Through Plants vs. Zombies"), held to every box a new save
 * hears from the rail to THE BOLTHOLE's door. The tutorial rule-keeper pass of
 * 6 Dec 2026 counted 79 boxes there, 31 of them over eight
 * (`docs/screens/tutorial-rule-keeper-missions/`). The catch's own line is
 * held in `world/firstCatch.test.ts`.
 */
describe('the first two missions, eight words a box', () => {
  const joy = getErrand('medicine-bag')!;
  const key = getErrand('bolthole-key')!;
  const blue = HUNTER_RIVALS.find((rival) => rival.id === 'blue')!;
  const boxes: readonly string[] = [
    // Mission 1: the rail.
    ...oakOpeningLines('ABCDEFGHIJ'),
    ...FIRST_WORDS.lab.lines.map((line) => said('OAK', line)),
    // The first raid.
    ...FIRST_CATCH_LANDING_LINES,
    ...catchLessonOpening('Pidgey'),
    catchLessonMessage({ enemyHp: 8, enemyMaxHp: 13, fightGoesOn: true, ballInPack: true })!,
    // The catch made, JOY rings in and gives her bag.
    ...firstCatchCallsTheKeeperLines('Pidgey', { name: 'JOY', design: 'nurse-joy', thing: 'MEDICINE BAG', place: 'MILLBROOK' }).map((line) => line.text),
    // Or every ball missed, and JOY rings in all the same.
    ...missedCatchCallsTheKeeperLines({ name: 'JOY', design: 'nurse-joy', thing: 'MEDICINE BAG', place: 'MILLBROOK' }, true).map((line) => line.text),
    ...missedCatchCallsTheKeeperLines({ name: 'JOY', design: 'nurse-joy', thing: 'MEDICINE BAG', place: 'MILLBROOK' }, false).map((line) => line.text),
    fieldHealHint([{ name: 'Charmander', currentHp: 3, maxHp: 18 }], 'Potion', false)!,
    ...caughtLines(blue, false, 'squirtle'),
    trainerBeatenLine('BLUE', blue.defeat),
    // Home, and Joy.
    oakSeesTheChase({ chase: { points: [], times: [], by: 'blue', beaten: true } } as never)!,
    oakSeesTheChase({ chase: { points: [], times: [], by: 'blue' } } as never)!,
    oakTakesYou('CHARMANDER'),
    oakTakesYou(undefined),
    joyHasHerBag(),
    joyComeWithMe(),
    joyTakesThemForTheMachine('CHARMANDER'),
    joyTakesThemForTheMachine('your Pokémon'),
    joyHealed(true),
    said('JOY', joy.thanks[1]),
    said('JOY', joy.reward.use!),
    KEEPER_GREETINGS.stash,
    // Mission 2: the POLICEMAN, the hoard and home.
    oakTakesYouOn(key),
    ...key.asks.map((line) => said('POLICEMAN', line)),
    OAK_GOES_BACK,
    said('OAK', FIRST_WORDS.benchCatch.lines[0]),
    ...key.landing!,
    ...guardChargeLines({ species: 'meowth', guards: { poiId: 'hoard', key: 'hoard', name: 'Meowth’s Hoard' } } as never),
    guardBeatenLine('meowth', 'Meowth’s Hoard', 'the BOLTHOLE KEY'),
    OAK_FOUND_THE_KEY,
    OAK_SHOWS_THE_KEY,
    ...key.thanks.map((line) => said('POLICEMAN', line)),
    OAK_TO_THE_DOOR,
    OAK_SENDS_YOU_IN,
    said('OAK', getErrand('oaks-parcel')!.asks[0]),
  ];

  it.each(boxes)('%s', (box) => {
    expect(wordsIn(box)).toBeLessThanOrEqual(8);
  });
});
