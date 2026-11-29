import { describe, expect, it } from 'vitest';
import { bracketKeysLine, keycapMarkup, keyedPieces, keysLineMarkup } from './keycaps';

describe('one way of writing "press this key" (the cynic\'s row 9)', () => {
  it('reads a hint\'s bracketed keys as pieces', () => {
    expect(keyedPieces('[SPACE] FISH')).toEqual([{ key: 'SPACE' }, { words: ' FISH' }]);
    expect(keyedPieces('DROP ONE [X]')).toEqual([{ words: 'DROP ONE ' }, { key: 'X' }]);
    expect(keyedPieces('[ARROWS] CHOOSE   [SPACE] SAY')).toEqual([{ key: 'ARROWS' }, { words: ' CHOOSE   ' }, { key: 'SPACE' }, { words: ' SAY' }]);
    expect(keyedPieces('no keys here')).toEqual([{ words: 'no keys here' }]);
  });

  it('brackets the keys a keys line names, and only the keys', () => {
    expect(bracketKeysLine('ARROWS move · ENTER take or leave · Q E tab · ESC back')).toBe('[ARROWS] move · [ENTER] take or leave · [Q] [E] tab · [ESC] back');
    expect(bracketKeysLine('ARROWS move · PG DN read on · BKSP out · CTRL+Z undo')).toBe('[ARROWS] move · [PG DN] read on · [BKSP] out · [CTRL+Z] undo');
    // A word that is not a key stays a word.
    expect(bracketKeysLine('TYPE your name · ENTER OK · FIND a name · CLICK the map')).toBe('TYPE your name · [ENTER] OK · FIND a name · CLICK the map');
    expect(bracketKeysLine('LEFT/RIGHT a pocket')).toBe('[LEFT/RIGHT] a pocket');
  });

  it('draws them as keycaps in a DOM screen, the words left as they were', () => {
    expect(keycapMarkup('Full report [L]')).toBe('Full report <span class="px-keycap">L</span>');
    expect(keysLineMarkup('ENTER buy · ESC back')).toBe('<span class="px-keycap">ENTER</span> buy · <span class="px-keycap">ESC</span> back');
    expect(keycapMarkup('<b> & [X]')).toBe('&lt;b&gt; &amp; <span class="px-keycap">X</span>');
  });
});
