import { describe, expect, it } from 'vitest';
import { missionTitle } from '../base/bankMissions';
import { favourRoom, type FavourRoomAsk } from '../base/favourRoomArt';
import { ERRANDS, errandPlace, errandThing, type Errand } from '../hub/errands';
import type { FavourEntry, FavourStanding } from '../hub/favourList';
import { itemNameFor } from '../items';
import { favourFoot, favourRoomMarkup, isAsking, spokenFavour } from './favourRoom';
import { figureStyle, turnedTo, type FigureSheet } from './roomFigures';
import { fireRedCaps } from './fireRedCaps';
import { itemIcon } from './icons';

const STANDINGS: readonly FavourStanding[] = ['home', 'in-hand', 'ask', 'ask-later', 'done'];
const by = (id: string): Errand => ERRANDS.find((errand) => errand.id === id)!;
const entry = (errand: Errand, standing: FavourStanding): FavourEntry => ({ errand, standing, reward: errand.reward });
const EVERY = ERRANDS.flatMap((errand) => STANDINGS.map((standing) => entry(errand, standing)));
/** What a foot says, without its markup or what is only said aloud. */
const words = (markup: string): string => markup.replace(/<span class="px-sr[^>]*>.*?<\/span>/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const lineOf = (markup: string): string => /<p class="kit-does">(.*?)<\/p>/s.exec(markup)![1];
const nameOf = (markup: string): string => /<p class="kit-name">(.*?)<\/p>/s.exec(markup)![1];

const SHEET: FigureSheet = { url: 'you.png', columns: 4, width: 16, height: 32, sheetHeight: 128, frame: (facing) => ['down', 'right', 'up', 'left'].indexOf(facing) * 4 };
const LAPTOP: FavourRoomAsk = { width: 1280, height: 720, ratio: 1, world: 3, touch: false, asking: 0, helped: 0 };
const page = (entries: readonly FavourEntry[], looked?: string, partner: FigureSheet | undefined = SHEET): string => {
  const asking = entries.filter(({ standing }) => isAsking(standing)).length;
  return favourRoomMarkup(favourRoom({ ...LAPTOP, asking, helped: entries.length - asking }), entries, looked, { you: SHEET, partner }, false);
};
const buttonOf = (markup: string, id: string): string => new RegExp(`<button[^>]*data-favour="${id}".*?</button>`, 's').exec(markup)![0];

describe('what FAVOURS says of whoever is looked at', () => {
  it('shows where a thing lies on a pin and what it takes of the pack as squares, and says neither', () => {
    // The captain, 1 Dec 2026: "In Millbrook, Greystone Vale, two squares of your pack ... It's just not very human, is it?"
    for (const errand of ERRANDS) {
      const line = lineOf(favourFoot(entry(errand, 'in-hand')));
      expect(line, errand.id).toContain(`<span class="px-pin">${fireRedCaps(errandPlace(errand))}</span>`);
      expect(line, errand.id).toContain('class="px-footprint"');
      expect(words(line), errand.id).not.toMatch(/Greystone Vale|square|pack/i);
    }
  });

  it('says you have a thing once you do, and where whoever wants it is', () => {
    const line = lineOf(favourFoot(entry(by('medicine-bag'), 'home')));
    expect(words(line)).toBe('You have it! POKéMON CENTER');
  });

  it('never names a favour nobody has asked yet: whoever wants it says what it is', () => {
    for (const { errand, standing } of EVERY.filter((one) => one.standing.startsWith('ask'))) {
      for (const said of [favourFoot(entry(errand, standing)), spokenFavour(entry(errand, standing)), page([entry(errand, standing)], errand.id)]) {
        expect(said, errand.id).not.toContain(errandThing(errand));
        expect(said, errand.id).not.toContain(itemIcon(errand.itemId));
      }
      expect(words(nameOf(favourFoot(entry(errand, standing)))), errand.id).toBe(fireRedCaps(errand.name));
    }
    expect(words(lineOf(favourFoot(entry(by('ships-log'), 'ask'))))).toBe('Wants a word. THE LONG PIER');
    expect(words(lineOf(favourFoot(entry(by('ships-log'), 'ask-later'))))).toBe('After your next raid. THE LONG PIER');
  });

  // The captain, 4 Dec 2026: a mission is Oak's red ribbon wherever it appears.
  it('names a mission on the red ribbon with its number, and any other thing in capitals', () => {
    for (const { errand, standing } of EVERY.filter((one) => !one.standing.startsWith('ask'))) {
      const name = nameOf(favourFoot(entry(errand, standing)));
      const mission = missionTitle(errand);
      expect(name.includes('mission-ribbon'), errand.id).toBe(mission !== undefined);
      if (mission) {
        expect(name, errand.id).toContain(`<span class="mission-ribbon-coin" aria-hidden="true">${mission.number}</span>`);
      } else {
        expect(words(name), errand.id).toBe(fireRedCaps(errandThing(errand)));
      }
    }
  });

  it('says whose a thing is once: JOY’S MEDICINE BAG is not for JOY as well', () => {
    expect(words(lineOf(favourFoot(entry(by('medicine-bag'), 'in-hand'))))).not.toContain('JOY');
    expect(words(lineOf(favourFoot(entry(by('bolthole-key'), 'in-hand'))))).toMatch(/^THE POLICEMAN /);
  });

  it('says of somebody helped only that they have it back', () => {
    expect(words(lineOf(favourFoot(entry(by('medicine-bag'), 'done'))))).toBe('JOY has it back.');
    expect(words(lineOf(favourFoot(entry(by('bolthole-key'), 'done'))))).toBe('THE POLICEMAN has it back.');
  });

  it('shows what each of them gives as its picture and its name, a Pokémon and a house too', () => {
    const gives = (id: string, standing: FavourStanding = 'in-hand'): string => /<div class="favour-gives">.*<\/div>/s.exec(favourFoot(entry(by(id), standing)))![0];
    expect(words(gives('oaks-parcel'))).toBe('GIVES YOU 5 POKé BALLS');
    expect(words(gives('oaks-parcel', 'done'))).toBe('GAVE YOU 5 POKé BALLS');
    expect(words(gives('old-amber'))).toBe('GIVES YOU EEVEE');
    expect(words(gives('coin-case'))).toBe('GIVES YOU ₽1500');
    expect(words(gives('bolthole-key'))).toBe('GIVES YOU THE BOLTHOLE');
    expect(words(gives('library-book'))).toBe('GIVES YOU ₽200 + MOON STONE');
    for (const errand of ERRANDS) {
      // One each, however much they press on you: there is a row for one in the foot.
      expect(gives(errand.id).match(/<span>/g), errand.id).toHaveLength(1);
      for (const { itemId, quantity } of errand.id === 'bolthole-key' ? [] : errand.reward.items.filter((item) => item.itemId !== 'money')) {
        expect(words(gives(errand.id)), errand.id).toContain(fireRedCaps(itemNameFor(itemId, quantity)));
      }
    }
  });

  it('has nobody to speak of on a new save, and says so', () => {
    expect(words(favourFoot(undefined))).toBe('FAVOURS Nobody has a favour to ask yet.');
  });
});

describe('who comes up round you', () => {
  const everybody = STANDINGS.map((standing, at) => entry(ERRANDS[at], standing));
  const idOf = (standing: FavourStanding): string => everybody.find((one) => one.standing === standing)!.errand.id;
  const markup = page(everybody, idOf('home'));

  it('has what each of them lost over their head, and what they were brought in the hands of the rest', () => {
    for (const { errand, standing } of everybody) {
      const button = buttonOf(markup, errand.id);
      expect(button).toContain(`is-${standing}`);
      expect(button.includes('favour-thought'), standing).toBe(['home', 'in-hand', 'ask-later'].includes(standing));
      expect(button.includes('favour-mark'), standing).toBe(standing === 'ask');
      expect(button.includes('favour-held'), standing).toBe(standing === 'done');
      expect(button).toContain(`${errand.speaker}.png`);
    }
    expect(markup.match(/is-looked-at/g)).toHaveLength(1);
  });

  it('says each of them aloud, by name, to somebody who cannot see them', () => {
    expect(new Set(EVERY.map(spokenFavour)).size).toBe(EVERY.length);
    expect(spokenFavour(entry(by('bolthole-key'), 'in-hand'))).toBe('The Policeman is waiting for THE BOLTHOLE KEY');
    expect(spokenFavour(entry(by('medicine-bag'), 'done'))).toBe("Joy has JOY'S MEDICINE BAG back");
  });

  it('has you in the middle with nobody at your heel when they are in their ball', () => {
    const { width } = favourRoom(LAPTOP);
    const alone = favourRoomMarkup(favourRoom(LAPTOP), [], undefined, { you: SHEET }, false);
    expect(alone).toContain(`--x:${width / 2};`);
    expect(alone).not.toContain('kit-partner');
    expect(markup).toContain('kit-partner');
    // No red sign over it, and one X.
    expect(markup).not.toContain('kit-sign');
    expect(markup.match(/data-close/g)).toHaveLength(1);
  });

  it('turns you to whoever is looked at, and stands a figure in the frame that faces that way', () => {
    const you = { x: 100, y: 100 };
    expect(turnedTo(you, { x: 104, y: 60 })).toBe('up');
    expect(turnedTo(you, { x: 20, y: 80 })).toBe('left');
    expect(turnedTo(you, { x: 180, y: 80 })).toBe('right');
    expect(turnedTo(you, { x: 80, y: 20 })).toBe('up');
    expect(figureStyle(SHEET, 'left')).toContain('--col:0;--row:3');
  });
});
