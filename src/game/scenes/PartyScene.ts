import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { Bag, HOLDABLE_ITEM_DEFINITIONS, getHeldItem, type ItemDefinition } from '../items';
import type { Pokemon, PokemonParty } from '../pokemon';
import { MenuOverlay } from '../ui/MenuOverlay';
import { dockSidePanel, type SidePanelView } from '../ui/sidePanel';
import { isOverlayDismissKey } from '../ui/overlayKeyboard';
import { MAX_RUN_PARTY } from '../hub/deploymentFlow';
import { pixelEmptyPartySlot, pixelPartySlot } from '../ui/monIcon';
import { pokemonDossier } from '../ui/pokemonDossier';
import { CLOCK_STOPPED, escapeAttribute, pixelScreen, pixelWindow } from '../ui/pixelUi';
import { fromMouse } from '../ui/gridArranging';
import { itemIcon } from '../ui/icons';
import { dragSource, dropTarget, MenuDrag, type DragRef, type DropAnswer } from '../ui/menuDrag';

interface PartySceneData {
  party: PokemonParty;
  /**
   * The raid's own pack. Gear is given and taken here rather than only at base,
   * because a piece found halfway through a raid is no use to the fight it was
   * found for if it has to be carried home first - and because taking it back
   * off a Pokemon before the run for an exit is the other half of the same
   * decision.
   */
  bag?: Bag;
  /** The world beside the panel, told what the panel covers. */
  view?: SidePanelView;
}

/**
 * The raid party, in the game's own visual language.
 *
 * FireRed's party menu: six slots two abreast, the lead's in gold, an empty
 * one a dim Poké Ball, each icon flapping at its health's pace with what it
 * holds on its corner (`ui/monIcon.ts`, the slot YOUR TEAM uses), and
 * everything else about the one under the cursor - portrait, types, condition,
 * experience, stats, moves and what can be done to it - is the dossier under
 * the list (`ui/pokemonDossier.ts`, shared with the lobby so the two cannot
 * drift). What used to be a fixed detail column half the screen wide, with a
 * Gear list of its own inside it, is the one pane every other list here uses.
 *
 * The order of the party is the order Pokemon are sent out in, so it is a
 * decision this screen has to be able to make: Enter picks one up and the next
 * Enter puts it in the slot the cursor is on.
 *
 * To a mouse it is the one rule every menu keeps (the captain, 28 Nov 2026,
 * `ui/menuDrag.ts`): a slot is dragged onto another to swap them, a piece from
 * the GEAR strip onto a Pokémon to give it, and what one holds - its TAKE chip
 * - back onto the strip; a click on any of them does nothing.
 */
/** Said when the pack had to re-seat itself to take a piece of gear back. */
const PACK_RESEATED = 'Your pack re-packed itself to fit it.';

export class PartyScene extends Phaser.Scene {
  private party!: PokemonParty;
  private bag = new Bag();
  /** The member picked up for a swap, by its position when it was picked up. */
  private movingIndex?: number;
  private status?: string;
  private view?: SidePanelView;
  private menuOverlay?: MenuOverlay;
  private dragValue: MenuDrag | undefined;

  private get drag(): MenuDrag {
    this.dragValue ??= new MenuDrag({
      accepts: (source, target) => this.dropAnswer(source, target),
      drop: (source, target) => this.dropOn(source, target),
      refuse: (_source, _target, why) => {
        audioManager.play('denied');
        this.status = why;
        this.render(this.cursorNow());
      },
      miss: () => audioManager.play('denied'),
    });
    return this.dragValue;
  }

  public constructor() {
    super('party');
  }

  public init(data: PartySceneData): void {
    this.party = data.party;
    // Phaser reuses this scene, so a pack from an earlier raid would otherwise
    // still be the one this screen gives out of.
    this.bag = data.bag ?? new Bag();
    this.view = data.view;
    this.movingIndex = undefined;
    this.status = undefined;
  }

  public create(): void {
    this.menuOverlay = new MenuOverlay(this, 'party-menu side-panel pixel-ui wood-floor', (event) => this.handleKey(event));
    this.menuOverlay.root.setAttribute('aria-label', 'Raid party');
    dockSidePanel(this, this.menuOverlay, this.view);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.view?.covers(0));
    this.dragValue?.forget();
    this.drag.attach(this.menuOverlay.root);
    this.render();
  }

  public update(_time: number, deltaMs: number): void {
    this.view?.frame(deltaMs);
  }

  private handleKey(event: KeyboardEvent): void {
    // P is what opened this, so P is what the player will press to leave it.
    if (isOverlayDismissKey(event, 'p')) {
      event.preventDefault();
      if (this.movingIndex !== undefined) {
        audioManager.play('cancel');
        this.movingIndex = undefined;
        this.render();
      } else {
        this.close();
      }
      return;
    }
    if (this.menuOverlay?.moveCursor(event.key)) {
      event.preventDefault();
    }
  }

  private render(prefer: readonly string[] = []): void {
    const root = this.menuOverlay!.root;
    const status = this.status;
    this.status = undefined;
    root.innerHTML = pixelScreen({
      // YOUR TEAM, as the P key that opens it says TEAM and the harbour's own
      // P screen is YOUR TEAM: titled PARTY, the raid's was the one screen that
      // called the team something else (the AI-stank hunt, 9 Dec 2026).
      title: 'Your team',
      close: { attribute: 'data-close' },
      aside: CLOCK_STOPPED,
      body: this.body(),
      // A lone Pokemon has nobody to swap with, so the screen does not offer
      // to pick it up only to refuse when ENTER is pressed.
      hints:
        this.movingIndex !== undefined
          ? 'ARROWS move · ENTER put it here · ESC put back'
          : this.canReorder()
            ? 'ARROWS move · ENTER pick up · ESC back'
            : 'ARROWS move · ESC back',
      status,
    });
    const on = (selector: string, handler: (button: HTMLButtonElement) => void): void => {
      root.querySelectorAll<HTMLButtonElement>(selector).forEach((button) => {
        button.onclick = () => handler(button);
      });
    };
    on('[data-close]', () => this.close());
    on('[data-member]', (button) => this.pressMember(Number(button.dataset.member)));
    // GIVE is the keyboard's: a mouse drags the piece from the GEAR strip.
    root.querySelectorAll<HTMLButtonElement>('[data-gear-give]').forEach((button) => {
      button.onclick = (event) => {
        if (!fromMouse(event)) {
          this.giveGear(button.dataset.gearGive!, Number(button.dataset.gearMember));
        }
      };
    });
    on('[data-gear-take]', (button) => this.takeGear(Number(button.dataset.gearTake)));
    this.menuOverlay!.refocus(...prefer, '[data-member]', '[data-close]');
  }

  private body(): string {
    const slots = Array.from({ length: MAX_RUN_PARTY }, (_, index) => {
      const pokemon = this.party.pokemon[index];
      return pokemon ? this.memberSlot(pokemon, index) : pixelEmptyPartySlot();
    }).join('');
    const details = this.party.pokemon
      .map((pokemon, index) => this.memberDossier(pokemon, index))
      .join('');
    // FireRed's party: six slots, the lead's in gold, an empty one a dim Poké
    // Ball, each icon flapping at its health's pace with what it holds on its
    // corner (`pixelPartySlot`, the same slot as YOUR TEAM's). The dossier under
    // them answers for the one under the cursor.
    return `<main class="px-body raid-party-layout">${pixelWindow(
      `${this.party.pokemon.length > 0 ? `<div class="px-party-slots">${slots}</div>` : '<p class="px-empty">Nobody is deployed.</p>'}${this.gearStrip()}${details}`,
      { className: 'raid-roster', heading: 'Deployed', note: this.partyLabel() },
    )}</main>`;
  }

  /**
   * The pack's gear, as pieces a mouse drags onto a Pokémon, and the place
   * what one holds is dragged back to. Not a cursor stop: the keyboard gives
   * and takes with the dossier's own chips, so this is pictures only. Drawn
   * only when there is gear to give or take.
   */
  private gearStrip(): string {
    const offers = HOLDABLE_ITEM_DEFINITIONS.filter((item) => this.bag.count(item.id) > 0);
    const holding = this.party.pokemon.some((pokemon) => pokemon.heldItemId);
    if (offers.length === 0 && !holding) {
      return '';
    }
    const pieces = offers
      .map(
        (item) =>
          `<span class="px-window px-chip gear-piece" ${dragSource('gear', item.id)} data-help="${escapeAttribute(
            `${item.displayName}: ${item.description}`,
          )}">${itemIcon(item.id)}<small>×${this.bag.count(item.id)}</small></span>`,
      )
      .join('');
    return `<div class="party-gear" ${dropTarget('pack', 'gear')} data-help="${escapeAttribute(
      'Gear in your pack.',
    )}"><small class="px-label">Gear</small>${pieces || '<small class="px-note">None in the pack</small>'}</div>`;
  }

  /** One of the six: who, how they are, what they hold, and whether they lead or are in hand. */
  private memberSlot(pokemon: Pokemon, index: number): string {
    const moving = this.movingIndex === index;
    const name = escapeAttribute(pokemon.name);
    const help =
      this.movingIndex === undefined
        ? this.canReorder()
          ? index === 0
            ? `${name} goes out first. ENTER picks it up to move it.`
            : `ENTER picks ${name} up to move it.`
          : `${name} is the only one with you, so it goes out first.`
        : moving
          ? `Put ${name} back where it was.`
          : `Swap ${name} with the one you're holding.`;
    const spoken = `${pokemon.name}, level ${pokemon.level}${index === 0 ? ', leads' : ''}${moving ? ', in hand' : ''}`;
    return pixelPartySlot(pokemon, {
      lead: index === 0,
      holding: moving,
      attributes: `data-member="${index}" ${dragSource('member', index)} ${dropTarget('member', index)} data-shows="member-${index}" aria-label="${escapeAttribute(spoken)}" data-help="${escapeAttribute(help)}"`,
    });
  }

  private memberDossier(pokemon: Pokemon, index: number): string {
    const held = getHeldItem(pokemon.heldItemId);
    return pokemonDossier({
      pokemon,
      id: `member-${index}`,
      first: index === 0,
      holding: held ? `Holding ${held.displayName}` : 'Holding nothing',
      deeds: { label: 'Gear', chips: (shows) => this.gearChips(pokemon, index, shows) },
    });
  }

  /**
   * The gear pocket for one Pokemon: what it is carrying, and what the pack
   * could give it instead.
   *
   * One slot, so a give is always a swap - the piece already held goes back into
   * the pack in the same action, and there is never a moment where the player
   * owns two of something or none of it.
   */
  private gearChips(pokemon: Pokemon, index: number, shows: string): string {
    const held = getHeldItem(pokemon.heldItemId);
    const offers = HOLDABLE_ITEM_DEFINITIONS.filter(
      (item) => this.bag.count(item.id) > 0 && item.id !== pokemon.heldItemId,
    );
    const take = held
      ? `<button class="px-window px-chip" data-gear-take="${index}" ${shows} ${dragSource('held', index)} data-help="${escapeAttribute(
          `${held.displayName}: ${held.description} Press to take it back into the pack.`,
        )}">Take ${held.displayName}</button>`
      : '';
    const give = offers
      .map(
        (item: ItemDefinition) =>
          `<button class="px-window px-chip" data-gear-give="${item.id}" data-gear-member="${index}" ${shows} data-help="${escapeAttribute(
            `${item.displayName}: ${item.description} Lost with ${pokemon.name} on a wipe.`,
          )}">Give ${item.displayName} ×${this.bag.count(item.id)}</button>`,
      )
      .join('');
    // Only what the pane above has not said: "Holding nothing" is over it already
    // (`memberDossier`), and it said so twice (the AI-stank hunt, 9 Dec 2026).
    return `${take}${give}${take || give ? '' : '<span class="px-note">No gear in the pack.</span>'}`;
  }

  /** Picks a member up, or puts the one being held into this slot. */
  private pressMember(index: number): void {
    if (this.movingIndex === undefined) {
      if (!this.canReorder()) {
        audioManager.play('denied');
        this.status = "There's nobody to swap with.";
        this.render();
        return;
      }
      this.movingIndex = index;
      audioManager.play('select');
      this.render();
      return;
    }
    const from = this.movingIndex;
    const led = this.party.pokemon[0];
    this.movingIndex = undefined;
    if (from === index || !this.party.movePokemon(from, index)) {
      audioManager.play('cancel');
      this.render([`[data-member="${from}"]`]);
      return;
    }
    audioManager.play('confirm');
    // Only the lead is worth a line: it is the one thing the order decides that
    // the list does not already show, and it is decided by a move made three
    // rows away from the row that changed.
    const leads = this.party.pokemon[0];
    this.status = leads && leads !== led ? `${leads.name} goes out first now.` : undefined;
    this.render([`[data-member="${index}"]`]);
  }

  /**
   * Puts a piece from the pack on a Pokemon. Whatever it was holding comes back
   * into the pack, so the swap is refused, with nothing changed, when the pack
   * has no room for it even with the given piece out.
   */
  private giveGear(itemId: string, index: number): void {
    const pokemon = this.party.pokemon[index];
    if (!pokemon || this.bag.count(itemId) <= 0 || !this.bag.remove(itemId, 1)) {
      return;
    }
    const holding = pokemon.heldItemId;
    const back = holding ? this.bag.takeFind(holding, 1) : 'seated';
    if (back === 'refused') {
      this.bag.add(itemId, 1);
      this.refuseForRoom(pokemon, holding!);
      return;
    }
    pokemon.giveHeldItem(itemId);
    audioManager.play('select');
    this.status = back === 'reseated' ? PACK_RESEATED : undefined;
    this.render();
  }

  /**
   * Takes a Pokemon's gear back into the pack, or leaves it where it is when
   * the pack has no room: gear comes off a boss once per save, and the pack
   * refusing it used to destroy it.
   */
  private takeGear(index: number): void {
    const pokemon = this.party.pokemon[index];
    const holding = pokemon?.heldItemId;
    if (!pokemon || !holding) {
      return;
    }
    const taken = this.bag.takeFind(holding, 1);
    if (taken === 'refused') {
      this.refuseForRoom(pokemon, holding);
      return;
    }
    pokemon.takeHeldItem();
    audioManager.play('cancel');
    this.status = taken === 'reseated' ? PACK_RESEATED : undefined;
    this.render();
  }

  /** The pack had no room for a piece coming off a Pokemon, so it stays on. */
  private refuseForRoom(pokemon: Pokemon, itemId: string): void {
    audioManager.play('denied');
    this.status = `No room in the pack for ${getHeldItem(itemId)?.displayName ?? itemId}. ${pokemon.name} keeps holding it - make room in your PACK first.`;
    this.render();
  }

  /** Whether there is anyone to swap places with. */
  private canReorder(): boolean {
    return this.party.pokemon.length >= 2;
  }

  private partyLabel(): string {
    const standing = this.party.pokemon.filter((pokemon) => !pokemon.isFainted).length;
    return `${standing} of ${this.party.pokemon.length} standing`;
  }

  // --- the mouse's drag (`ui/menuDrag.ts`) -------------------------------------

  /** What a slot or the GEAR strip says to the thing held over it. */
  private dropAnswer(source: DragRef, target: DragRef): DropAnswer | null {
    if (target.kind === 'member') {
      const pokemon = this.party.pokemon[Number(target.id)];
      if (!pokemon) {
        return null;
      }
      if (source.kind === 'member') {
        // Its own slot is where it came from: let go there, it is put back.
        return source.id === target.id ? null : { ok: true };
      }
      if (source.kind === 'gear') {
        const item = HOLDABLE_ITEM_DEFINITIONS.find((each) => each.id === source.id);
        return pokemon.heldItemId === source.id
          ? { ok: false, why: `${pokemon.name} is already holding ${item?.displayName ?? source.id}.` }
          : { ok: true };
      }
      return null;
    }
    if (target.kind === 'pack' && source.kind === 'held') {
      return this.party.pokemon[Number(source.id)]?.heldItemId ? { ok: true } : null;
    }
    return null;
  }

  /** Let go where it is taken: what ENTER on the same thing does. */
  private dropOn(source: DragRef, target: DragRef): void {
    const cursor = this.cursorNow();
    if (source.kind === 'member' && target.kind === 'member') {
      this.swap(Number(source.id), Number(target.id), cursor);
    } else if (source.kind === 'gear' && target.kind === 'member') {
      this.giveGear(source.id, Number(target.id));
      this.menuOverlay?.refocus(...cursor);
    } else if (source.kind === 'held' && target.kind === 'pack') {
      this.takeGear(Number(source.id));
      this.menuOverlay?.refocus(...cursor);
    }
  }

  /** Two slots trade places, the cursor left where it was - a mouse's drag chooses nothing. */
  private swap(from: number, to: number, cursor: readonly string[]): void {
    const led = this.party.pokemon[0];
    if (!this.party.movePokemon(from, to)) {
      audioManager.play('denied');
      return;
    }
    audioManager.play('confirm');
    const leads = this.party.pokemon[0];
    this.status = leads && leads !== led ? `${leads.name} goes out first now.` : undefined;
    this.render(cursor);
  }

  /** The control the cursor is on, as a selector a redraw can find again. */
  private cursorNow(): string[] {
    const active = document.activeElement;
    const member = active instanceof HTMLElement ? active.closest<HTMLElement>('[data-member]')?.dataset.member : undefined;
    return member === undefined ? [] : [`[data-member="${member}"]`];
  }

  private close(): void {
    this.dragValue?.forget();
    audioManager.play('menuClose');
    this.scene.stop();
    this.scene.resume('world');
  }
}
