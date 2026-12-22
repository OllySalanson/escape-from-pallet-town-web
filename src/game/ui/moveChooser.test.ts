import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { learnRoom } from '../base/learnRoomArt';
import { Move } from '../pokemon/Move';
import { MOVE_CATALOGUE } from '../pokemon/moveCatalogue';
import { CHARMANDER, EMBER, GROWL, Pokemon, SCRATCH, TACKLE, WATER_GUN, type MoveBase } from '../pokemon';
import BAKED from './generated/orangeKidGlyphs.json';
import { moveChoiceMessage, moveChooserFoot, moveChooserMarkup, moveFacts, nextSpot, OPENS_ON, shownAt, spokenMove, type MoveChooserView, type MoveSpot } from './moveChooser';

const crowded = (): Pokemon => {
  const pokemon = new Pokemon(CHARMANDER, 7);
  pokemon.moves.push(new Move(TACKLE));
  return pokemon;
};
const asked = (more: Partial<MoveChooserView> = {}): MoveChooserView => ({ pokemon: crowded(), incoming: WATER_GUN, canDefer: false, ...more });
const ROOM = learnRoom({ width: 1280, height: 720, ratio: 1, world: 3, touch: false, head: 40 });
const deeds = (foot: string): string[] => [...foot.matchAll(/data-hand="(\w+)"/g)].map(([, deed]) => deed);
const words = (html: string): string => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

describe('four moves and a fifth', () => {
  it('is whoever is learning it with five moves round them, and says nothing but their names and the foot', () => {
    const view = asked();
    const markup = moveChooserMarkup(ROOM, view, OPENS_ON, false);
    expect(markup.match(/data-forget="/g)).toHaveLength(4);
    expect(markup.match(/data-incoming/g)).toHaveLength(1);
    expect(markup).toContain('pokemon/front/4.png');
    const said = words(markup.slice(0, markup.indexOf('<section')).replace(/<span aria-hidden="true">.<\/span>/, ''));
    expect(said).toBe(['WATER GUN', ...view.pokemon.moves.map((move) => move.base.name.toUpperCase())].sort((a, b) => said.indexOf(a) - said.indexOf(b)).join(' '));
    // No page of paper, no heading and no way out but the big button.
    expect(markup).not.toMatch(/px-window|px-title|kit-sign|kit-close|px-row/);
  });

  it('opens on the new one, where ENTER is no answer and ESC is the no', () => {
    expect(OPENS_ON).toEqual({ pointed: 'new', swapped: null });
    const foot = moveChooserFoot(asked(), OPENS_ON, false);
    expect(words(foot)).toContain('WATER GUN');
    expect(foot).toContain('px-type-water');
    expect(words(foot)).toContain(`POWER ${WATER_GUN.power}`);
    expect(deeds(foot)).toEqual(['decline']);
    // Small, and by the one key nobody hurries through a fight's lines on.
    expect(foot).toContain('is-quiet');
    expect(foot).toContain('<kbd class="kit-cap">ESC</kbd>');
    expect(foot).not.toContain('ENTER');
  });

  it('takes the arrows to every one of them and back, wherever they hang', () => {
    const KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
    const back: Readonly<Record<string, string>> = { ArrowUp: 'ArrowDown', ArrowDown: 'ArrowUp', ArrowLeft: 'ArrowRight', ArrowRight: 'ArrowLeft' };
    for (const tall of [false, true]) {
      const seen = new Set<MoveSpot>(['new']);
      for (const from of seen) {
        KEYS.forEach((key) => {
          const to = nextSpot(from, key, tall);
          if (to !== undefined) {
            seen.add(to);
            // The way it came is a way back to somewhere, never a wall.
            expect(nextSpot(to, back[key], tall), `${from} ${key} ${to}`).toBeDefined();
          }
        });
      }
      expect(seen.size).toBe(5);
    }
  });

  it('leaves it for later at base, where nobody is mid-fight, with a no beside it', () => {
    expect(deeds(moveChooserFoot(asked({ canDefer: true }), OPENS_ON, false))).toEqual(['later', 'decline']);
  });

  it('offers to change an old one for the new one, and says what that one does', () => {
    const view = asked();
    view.pokemon.moves.forEach(({ base }, index) => {
      const foot = moveChooserFoot(view, { pointed: index, swapped: null }, false);
      expect(words(foot)).toContain(base.name.toUpperCase());
      expect(foot).toContain(base.description);
      expect(deeds(foot)).toEqual(['swap']);
    });
  });

  it('puts the new one where the old one was, and that one over their head, before anything is lost', () => {
    const view = asked();
    const old = view.pokemon.moves[1].base;
    expect(shownAt(view, 1, 1)).toEqual({ move: WATER_GUN, isNew: true, leaves: false });
    expect(shownAt(view, 1, 'new')).toEqual({ move: old, isNew: false, leaves: true });
    expect(shownAt(view, 1, 0)).toEqual({ move: view.pokemon.moves[0].base, isNew: false, leaves: false });
    expect(view.pokemon.moves[1].base).toBe(old);
    const foot = moveChooserFoot(view, { pointed: 1, swapped: 1 }, false);
    expect(words(foot)).toContain(`${old.name.toUpperCase()}`);
    expect(words(foot)).toContain('CHARMANDER forgets it for good.');
    expect(deeds(foot)).toEqual(['forget', 'back']);
  });

  it('says a disc is spent just before it is, and only of one that is', () => {
    const foot = (spendsSource: boolean) => words(moveChooserFoot(asked({ source: 'TM03 Water Gun', spendsSource }), { pointed: 0, swapped: 0 }, false));
    expect(foot(true)).toContain('TM03 WATER GUN is used up.');
    expect(foot(false)).not.toContain('TM03');
  });

  it('tells one who cannot see it which is new and which is going', () => {
    const view = asked();
    expect(spokenMove(shownAt(view, null, 'new'))).toBe('Water Gun, new');
    expect(spokenMove(shownAt(view, 0, 'new'))).toBe(`${view.pokemon.moves[0].base.name}, to be forgotten`);
  });

  it('says nothing of keys to a finger', () => {
    expect(moveChooserFoot(asked(), { pointed: 0, swapped: 0 }, true)).not.toContain('kit-cap');
  });

  it('draws no typed arrows or ticks, which the face does not have', () => {
    for (const state of [OPENS_ON, { pointed: 2, swapped: null }, { pointed: 2, swapped: 2 }]) {
      expect(moveChooserMarkup(ROOM, asked({ canDefer: true }), state, false)).not.toMatch(/[→←↑↓▶✓✔]/);
    }
  });

  it('says the loss out loud', () => {
    expect(moveChoiceMessage('Charmander', WATER_GUN, SCRATCH)).toBe('CHARMANDER forgot SCRATCH and learned WATER GUN!');
    expect(moveChoiceMessage('Charmander', WATER_GUN, null)).toBe('CHARMANDER did not learn WATER GUN.');
  });

  it('prints a status move without a made-up power', () => {
    expect(moveFacts(GROWL)).toContain('NO DAMAGE');
    expect(moveFacts(EMBER)).toContain(`POWER ${EMBER.power}`);
    expect(moveFacts(TACKLE, 3)).toContain(`PP 3/${TACKLE.pp}`);
    expect(words(moveChooserFoot(asked({ incoming: GROWL }), OPENS_ON, false))).not.toMatch(/POWER|ACCURACY/);
  });
});

describe('the words along its foot', () => {
  // The game's own letters, cut at twice the size a page sets them.
  const LETTERS = BAKED.glyphs['25|fill|0'] as unknown as Readonly<Record<string, readonly number[]>>;
  const wide = (text: string): number => [...text].reduce((sum, letter) => sum + (LETTERS[letter]?.[5] ?? 12) / 2, 0);
  const lines = (text: string, room: number): number => {
    let [rows, at] = [1, 0];
    for (const word of text.split(' ')) {
      const next = at + (at ? wide(' ') : 0) + wide(word);
      [rows, at] = at && next > room ? [rows + 1, wide(word)] : [rows, next];
    }
    return rows;
  };
  const does = (move: MoveBase): string => words(/<p class="kit-does">(.*)<\/p>/.exec(moveChooserFoot(asked({ incoming: move }), OPENS_ON, false))?.[1] ?? '');

  it('are never cut off, whichever move it is: two lines beside the buttons, three over them on a small phone', () => {
    const over = Object.values(MOVE_CATALOGUE).flatMap((move) => [
      ...(lines(does(move), 238 - 14) > 2 ? [`${move.name} beside: ${does(move)}`] : []),
      ...(lines(does(move), 187 - 10 - 10) > 3 ? [`${move.name} over: ${does(move)}`] : []),
    ]);
    expect(over).toEqual([]);
  });

  it('leave each name its own place round them', () => {
    expect(Math.max(...Object.values(MOVE_CATALOGUE).map((move) => wide(move.name.toUpperCase())))).toBeLessThanOrEqual(72);
  });
});

describe('under a mashed key', () => {
  // The overnight critic, 25 Nov 2026 (problem 45): SPACE pressed on through a
  // level-up marked the first move and then pressed FORGET, and an Oddish lost
  // its only attack. `tools/playtest/chooserMash.mjs` plays it in a browser.
  it('acts on no press until a hand has rested, and forgets by the button or the key and never by a tap on a move', () => {
    const source = readFileSync(new URL('./MoveChooserOverlay.ts', import.meta.url), 'utf8');
    expect(source).toContain("const rested = now - (deed === 'later' || deed === 'decline' ? this.openedAt : this.pressedAt) >= MOVE_CHOOSER_ARMING_MS;");
    expect(source).toContain("this.view.canDefer ? 'later' : 'show';");
    expect(source).toContain("this.deed(this.state.swapped !== null ? 'back' : this.bigButton());");
  });
});
