import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

/**
 * The two screens a raid opens over the world - the pack and the party - and
 * the one thing that is true of both: they are the same screens as the ones
 * at base. (O is no screen: Oak's wireless is drawn in the raid's own canvas,
 * `ui/OakWireless.ts`.)
 *
 * Two menu changes shipped the lobby side of that (#148, #149) and left these
 * in an older rounded language, so the captain opened the bag mid-raid
 * and found a different game. What is pinned here is the part a screenshot
 * cannot show: that they are built from the same parts, laid out by the same
 * rules, and have not grown a layer of their own.
 */
const read = (file: string): Promise<string> =>
  readFile(new URL(file, import.meta.url), 'utf8');

const RAID_SCREENS = ['BagScene', 'PartyScene'] as const;

describe('the screens a raid opens over the world', () => {
  it('are all pixel-ui, like every other screen the game has', async () => {
    for (const scene of RAID_SCREENS) {
      const source = await read(`./${scene}.ts`);
      // And on the wood floor, as the harbour's are (`docs/screens/wood-floor/`).
      expect(source).toMatch(/new MenuOverlay\(this, '[a-z- ]+ pixel-ui wood-floor'/);
      // Built from the shared parts rather than from markup of their own.
      expect(source).toContain('pixelScreen(');
      expect(source).toContain("from '../ui/pixelUi'");
      // The rounded language, by the names only it used.
      expect(source).not.toMatch(/menu-shell|entity-row|entity-list|empty-state|menu-header/);
    }
  });

  it('fill the width they have, with the cursor and help bar every list uses', async () => {
    // A collection takes as many columns as fit (`ui/columnLayout.ts`, the one
    // rule PR #149 taught the lobby): a list of rows says the narrowest a column
    // of it may be, and since the menu overhaul a collection of things is a
    // grid of them in fixed whole-pixel tracks - the party's six slots, the
    // pack's item tiles (`ui/monIcon.ts`, `docs/screens/menu-overhaul/`).
    const across: Record<(typeof RAID_SCREENS)[number], string> = {
      BagScene: 'pixelItemTile(',
      PartyScene: 'pixelPartySlot(',
    };
    for (const scene of RAID_SCREENS) {
      const source = await read(`./${scene}.ts`);
      expect(source).toContain(across[scene]);
      // The arrow keys move by where controls are, not round a ring of buttons.
      expect(source).toContain('moveCursor(event.key)');
    }
    const style = await read('../../style.css');
    expect(style).toMatch(/\.px-item-tiles \{[^}]*grid-template-columns: repeat\(auto-fill, calc\(var\(--u\) \* 36\)\)/);
    expect(style).toMatch(/\.px-party-slots \{[^}]*grid-template-columns: repeat\(auto-fill, calc\(var\(--u\) \* 106\)\)/);
  });

  it('leave the raid by the key that opened them, and by Escape', async () => {
    const keys: Record<(typeof RAID_SCREENS)[number], string> = {
      // Backspace is Escape on every overlay (`asOverlayEvent`), so none lists it.
      BagScene: "isOverlayDismissKey(event, 'b')",
      PartyScene: "isOverlayDismissKey(event, 'p')",
    };
    for (const scene of RAID_SCREENS) {
      expect(await read(`./${scene}.ts`)).toContain(keys[scene]);
    }
  });
});

describe('the pack', () => {
  it('shows every pocket at once, gear included', async () => {
    const source = await read('./BagScene.ts');
    // A tab strip is a layer between the player and the Potion at the moment
    // they have least time for one, and the pack is eighteen squares: all of
    // it fits on one screen.
    expect(source).not.toContain('data-category');
    // One grid, pocket after pocket in POCKETS' order: a band naming each pocket
    // took a row of the grid for two tiles, so the pocket is named in the pane.
    expect(source).toContain('POCKETS.flatMap((pocket) => this.bag.itemsInCategory(pocket)');
    for (const pocket of ['Medicine', 'PokeBall', 'Held', 'Misc']) {
      expect(source).toContain(`ItemCategory.${pocket}`);
    }
  });

  it('acts on the row, so using a Potion is four presses', async () => {
    const source = await read('./BagScene.ts');
    // The row is the act; the pane under it is what the thing is and the one
    // deed that is not the row's own. There is no USE button to reach first.
    expect(source).toContain('on(\'[data-item]\', (button) => this.pressItem(');
    expect(source).toContain('on(\'[data-target]\', (button) => this.giveTo(');
    expect(source).not.toContain('data-use');
  });

  it('lights the squares the cursor is over without rebuilding the screen', async () => {
    const source = await read('./BagScene.ts');
    // The cursor moves on every arrow key; a re-render there costs the player
    // a beat, and this screen is read under the clock.
    expect(source).toContain("addEventListener('focusin'");
    expect(source).toContain('markPack');
    // The square carries the same key its row does, so pointing at either
    // answers for the other - `ui/hoverDescribe.ts` owns that key.
    expect(await read('../ui/pixelUi.ts')).toContain("describeKey('item', placement.itemId)");
  });

  it('stands the partner over its name wherever the place beside the squares is too narrow for both abreast', async () => {
    // CHARMANDER ran into the card's frame at 1280x800 (the fresh-player playtest,
    // 2 Dec 2026), and on every phone, where the pack is a sheet (the phone hunt,
    // 7 Dec 2026). The card's own width decides, in its own text.
    const style = await read('../../style.css');
    expect(style).toMatch(/\.partner-place-window \.px-list \{\s*container: pack-partner \/ inline-size;/);
    expect(style).toMatch(/@container pack-partner \(width < 10em\) \{\s*:where\(\.pixel-ui\) \.px-row\.pack-partner \{\s*grid-template-columns: minmax\(0, 1fr\);\s*justify-items: center;/);
    expect(style).not.toContain("[data-layout='side']) .px-row.pack-partner");
    expect(await read('./BagScene.ts')).toContain('partner-place-window');
    expect(await read('./BagScene.ts')).toContain('pack-partner');
  });
});

describe('the raid party', () => {
  it('draws one Pokemon through the shared dossier', async () => {
    const party = await read('./PartyScene.ts');
    expect(party).toContain("from '../ui/pokemonDossier'");
    expect(party).toContain('pokemonDossier({');
    // And has no detail column, gear list or summary view of its own.
    expect(party).not.toMatch(/(?<![\w-])(party-detail|party-layout|party-list|detail-hero|stats-grid|move-list)(?![\w-])/);
  });

  it('can still set the order Pokemon are sent out in', async () => {
    const source = await read('./PartyScene.ts');
    // The canvas screen could and its DOM replacement quietly could not, while
    // its own footer still said `ENTER: MOVE`.
    expect(source).toContain('this.party.movePokemon(from, index)');
    // The first slot is the lead's, gold as FireRed's lead slot stands apart,
    // and the one picked up to move is red.
    expect(source).toContain('lead: index === 0');
    expect(source).toContain('holding: moving');
  });
});
