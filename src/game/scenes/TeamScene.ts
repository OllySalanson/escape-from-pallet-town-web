import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { flowForGame } from '../base/arenaKit';
import { gardenPokemon, toggleGarden } from '../base/homeGarden';
import { paintTeamRoom, SEATS, teamRoom, type TeamRoom } from '../base/teamRoomArt';
import { recordAction } from '../feedback/actionLog';
import type { FeedbackDetail, ProvidesFeedbackContext } from '../feedback/feedbackContext';
import { MAX_RUN_PARTY, type DeploymentFlow } from '../hub/deploymentFlow';
import { touchPlay } from '../input/touchPlay';
import { getItemById } from '../items';
import { awayOnRaid, outOnRaidLine, PACKED_FOR_RAID_LINE } from '../run/raidInFlight';
import { SaveManager, spareAtBase, type RestoredGame } from '../save/SaveManager';
import type { StashedPokemon } from '../stash';
import { flyAcross } from '../ui/bagFlight';
import { pickerEntries } from '../ui/boxPicker';
import { fireRedCaps } from '../ui/fireRedCaps';
import { fromMouse } from '../ui/gridArranging';
import { itemIcon } from '../ui/icons';
import { KitRoomStage, LOOK_MS } from '../ui/kitRoomStage';
import { pressesTheRail } from '../ui/kitRoomView';
import { MenuDrag, type DragRef, type DropAnswer } from '../ui/menuDrag';
import { playRefusal, screensMove } from '../ui/menuMotion';
import { MenuOverlay } from '../ui/MenuOverlay';
import { isOverlayDismissKey } from '../ui/overlayKeyboard';
import { pixelPortrait, pixelScreen } from '../ui/pixelUi';
import { prefersReducedMotion } from '../ui/reducedMotion';
import { comesHome, lawnPages, leavesLawn, moreLawn, standOnLawn, type Lawn } from '../ui/teamLawn';
import { giveRefusal, inHandPicture, LAST_ONE_STAYS, palePicture, teamFoot, teamLook, teamScreen, type InHand, type TeamOne } from '../ui/teamView';

export interface TeamSceneData {
  /** Only resume the harbour when this screen paused it. */
  readonly pausedBase: boolean;
  /** The hall's own choices, while the player is in THE RAID ARENA: the team is the bench's. */
  readonly flow?: DeploymentFlow;
  /** Asked as the screen closes for BAG: B, or its board. */
  readonly openBag?: () => void;
  /** Asked as the screen closes for RESCUE, which is the hall's: its board hangs here only when it can be. */
  readonly openRescue?: () => void;
  /** RESCUE's board is there for the first time ever, and is hung up as the screen opens. */
  readonly rescueArrives?: boolean;
  /** Asked as the screen closes to change the only Pokémon for another first partner. */
  readonly openSwap?: () => void;
  /** Opened from THE CHEST in THE BOLTHOLE: who walks about its garden is chosen here too. */
  readonly chest?: boolean;
  /** Something out of the bag to give one of them (U there): in hand as the screen opens. */
  readonly give?: string;
}

const ONES = '[data-mon]';
const MORE = '[data-lawn-page]';
/** How long the ones left on the bench take to shuffle along it. */
const SHUFFLE_MS = 140;

const one = (id: string): string => `[data-mon="${CSS.escape(id)}"]`;

/**
 * TEAM, on P anywhere in the harbour, at the hall's bench and off BAG's and
 * RESCUE's boards: whoever is coming sat along the bench by the gate, and
 * everybody else on the lawn (Olly, 22 Dec 2026; `ui/teamView.ts` is what is on
 * it and `base/teamRoomArt.ts` the room). One press and somebody hops across.
 *
 * It writes `raidProgress.lastBench` (`SaveManager.chooseBench`), which the
 * hall's bench opens on, the moment it is changed, and in the hall it changes
 * the bench itself. What one of them holds is given and taken here
 * (`giveHeldAtHome`), and at THE CHEST who is out in the garden is chosen. Each
 * is a `SaveManager` method that loads first, and who is out on a raid in
 * another window is asked of the save as it stands.
 */
export class TeamScene extends Phaser.Scene implements ProvidesFeedbackContext {
  private overlay: MenuOverlay | undefined;
  private pausedBase = false;
  private hallFlow: DeploymentFlow | undefined;
  private toBag: (() => void) | undefined;
  private toRescue: (() => void) | undefined;
  private rescueArrives = false;
  private toSwap: (() => void) | undefined;
  private atHome = false;
  private game_: RestoredGame | undefined;
  private flow: DeploymentFlow | undefined;
  private readonly saveManager = new SaveManager();
  private drag: MenuDrag | undefined;
  /** The painted room, and the air over it. */
  private stage = new KitRoomStage();
  private room: TeamRoom | undefined;
  private roomFor = '';
  /** Who stands where at home, page after page, and the page that is open. */
  private lawn: Lawn = [];
  private page = 0;
  /** How many the lawn has been laid for: it grows when more go home than it was, and never shrinks under them. */
  private lawnFor = 0;
  /** Where on the lawn each of those on the bench went from. */
  private readonly wentFrom = new Map<string, number>();
  /** The one the foot answers for. */
  private chosen: string | undefined;
  private hand: InHand | undefined;
  /** Whether the chosen one is being looked at up close. */
  private looking = false;
  /** Something said of one of them in the foot, until the cursor goes to another. */
  private said: { readonly id: string; readonly line: string } | undefined;
  /** Those still in the air. */
  private readonly landing = new Set<string>();

  public constructor() {
    super('team');
  }

  public init(data: TeamSceneData): void {
    this.overlay = undefined;
    this.pausedBase = data.pausedBase;
    this.hallFlow = data.flow;
    this.toBag = data.openBag;
    this.toRescue = data.openRescue;
    this.rescueArrives = data.rescueArrives === true;
    this.toSwap = data.openSwap;
    this.atHome = data.chest === true;
    this.stage = new KitRoomStage();
    this.room = undefined;
    this.roomFor = '';
    this.lawn = [];
    this.page = 0;
    this.lawnFor = 0;
    this.wentFrom.clear();
    this.hand = data.give && getItemById(data.give) ? { kind: 'gift', itemId: data.give } : undefined;
    this.looking = false;
    this.said = undefined;
    this.landing.clear();
    this.reload();
    const covered = (): void => this.stage.takePhone(false);
    const uncovered = (): void => this.stage.takePhone(true);
    this.events.on(Phaser.Scenes.Events.PAUSE, covered);
    this.events.on(Phaser.Scenes.Events.RESUME, uncovered);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.PAUSE, covered);
      this.events.off(Phaser.Scenes.Events.RESUME, uncovered);
      this.drag?.forget();
      this.overlay?.destroy();
      this.overlay = undefined;
      this.stage.takePhone(false);
    });
    recordAction('Opened your team');
  }

  public create(): void {
    this.overlay = new MenuOverlay(this, 'team-menu pixel-ui wood-floor', (event) => this.onKey(event));
    const { root } = this.overlay;
    root.setAttribute('aria-label', 'Team');
    root.addEventListener('focusin', (event) => this.lookedAt(event.target));
    // A mouse looks by hovering and moves by dragging (the captain, 28 Nov
    // 2026): its press never takes the cursor.
    root.addEventListener('pointerdown', (event) => {
      const target = event.target as Element | null;
      if (target?.closest?.('[data-hand-card], [data-lawn-page], [data-look]') || (fromMouse(event) && target?.closest?.(ONES))) {
        event.preventDefault();
      }
    });
    this.overlay.stickyPreview = true;
    this.overlay.pointerRests = LOOK_MS;
    this.overlay.onPointed = (control) => {
      if (this.drag?.dragging || this.looking) {
        return false;
      }
      this.lookedAt(control);
      return true;
    };
    // A window drawn wider, or a phone turned over, lays the room out again.
    this.overlay.onMeasure = () => {
      if (this.room && this.roomAsked() !== this.roomFor) {
        this.render();
      }
    };
    this.drag?.forget();
    this.drag = new MenuDrag({
      accepts: (source, target) => this.dropAnswer(source, target),
      drop: (source, target) => this.dropOn(source, target),
      refuse: (source, _target, why) => this.refuse(source.id, why),
      miss: () => audioManager.play('denied'),
    });
    this.drag.attach(root);
    this.render();
    this.stage.arrive(root, this.room?.unit ?? 2, '.team-one.is-coming .px-portrait');
  }

  public feedbackContext(): readonly FeedbackDetail[] {
    return [
      { label: 'Screen', value: 'Team' },
      { label: 'Team', value: (this.flow?.party ?? []).map((stored) => stored.pokemon.name).join(', ') || 'nobody' },
    ];
  }

  /** For a playtest driver: who is going, the first to fight first, and who is in the garden, by stash id. */
  public get teamIds(): readonly string[] {
    return (this.flow?.party ?? []).map((stored) => stored.id);
  }

  public get gardenIds(): readonly string[] {
    return this.game_ ? gardenPokemon(this.game_).map((stored) => stored.id) : [];
  }

  /** The save read again, and the team the hall or the bench would stand. */
  private reload(): void {
    this.game_ = this.saveManager.load() ?? this.game_;
    if (this.hallFlow && this.game_) {
      this.hallFlow.rebase(this.game_.stash);
    }
    this.flow = this.hallFlow ?? (this.game_ ? flowForGame(this.game_) : undefined);
    // Nobody on the bench is somebody on it, as the hall has it on the way in.
    this.flow?.packSomebodyIfBenchEmpty();
  }

  private stored(id: string | undefined): StashedPokemon | undefined {
    return this.game_?.stash.listPokemon().find((each) => each.id === id);
  }

  private nameOf(id: string): string {
    return this.stored(id)?.pokemon.name ?? 'That Pokémon';
  }

  /** One of them as the screen stands them. */
  private asOne(id: string | null | undefined): TeamOne | undefined {
    const stored = this.stored(id ?? undefined);
    const game = this.game_;
    if (!stored || !game) {
      return undefined;
    }
    const coming = this.teamIds.includes(stored.id);
    return {
      id: stored.id,
      pokemon: stored.pokemon,
      safe: coming && (this.flow?.partnerOnRaid?.id === stored.id || this.flow?.securesPokemon(stored.id) === true),
      away: awayOnRaid(game).has(stored.id),
      garden: this.atHome && this.gardenIds.includes(stored.id),
    };
  }

  // -- the room they are all in --------------------------------------------------------------------------

  private roomAsked(): string {
    const root = this.overlay?.root;
    return JSON.stringify([
      root?.clientWidth || 1200,
      root?.clientHeight || 720,
      globalThis.devicePixelRatio || 1,
      this.scale?.zoom || 3,
      touchPlay(),
      this.mostAtHome,
      this.lawnFor,
    ]);
  }

  /** The room for the screen it is on, and everybody at home stood on its lawn. */
  private layOutRoom(): TeamRoom {
    // Room for everybody at home and one more, so the next to stay home finds a place without anybody moving up.
    this.lawnFor = Math.max(this.lawnFor, Math.min(this.mostAtHome, this.mostAtHome - this.teamIds.length + 2));
    const asked = this.roomAsked();
    if (!this.room || asked !== this.roomFor) {
      const [width, height, ratio, world, touch, others, home] = JSON.parse(asked) as [number, number, number, number, boolean, number, number];
      const before = this.room;
      this.room = teamRoom({ width, height, ratio, world, touch, others, home });
      this.roomFor = asked;
      if (before && before.unit === this.room.unit && before.width === this.room.width && before.places.length <= this.room.places.length) {
        // The same lawn, or one with another row in front: nobody is stood anywhere new.
        this.lawn = moreLawn(this.lawn, this.perPage);
        return this.room;
      }
      this.page = 0;
      this.wentFrom.clear();
      const coming = new Set(this.teamIds);
      const staying = this.game_ ? pickerEntries(this.game_.stash).filter(({ id }) => !coming.has(id)) : [];
      this.lawn = standOnLawn(staying, this.room.columns, this.turnsPage ? this.perPage : this.room.places.length);
    }
    return this.room;
  }

  /** Everybody but the one who always goes. */
  private get mostAtHome(): number {
    return Math.max(0, (this.game_?.stash.listPokemon().length ?? 1) - 1);
  }

  /** Whether there could be more at home than the lawn has places for, so its last place is the arrow. */
  private get turnsPage(): boolean {
    return this.room?.crowded ?? false;
  }

  private get perPage(): number {
    return Math.max(1, (this.room?.places.length ?? 1) - (this.turnsPage ? 1 : 0));
  }

  private get pages(): number {
    return lawnPages(this.lawn, this.perPage);
  }

  private get openLawn(): Lawn {
    return this.lawn.slice(this.page * this.perPage, (this.page + 1) * this.perPage);
  }

  private turnPage(): void {
    this.page = (this.page + 1) % this.pages;
    audioManager.play('select');
    this.render();
    this.overlay?.focus(MORE);
  }

  /** The lawn after somebody came or went: whoever is on the bench is off it, and whoever is not stands on it. */
  private settleLawn(): void {
    const coming = new Set(this.teamIds);
    for (const [at, id] of this.lawn.entries()) {
      if (id !== null && coming.has(id)) {
        this.wentFrom.set(id, at);
        this.lawn = leavesLawn(this.lawn, id);
      }
    }
    const from = this.page * this.perPage;
    for (const { id } of this.game_?.stash.listPokemon() ?? []) {
      if (!coming.has(id) && !this.lawn.includes(id)) {
        this.lawn = comesHome(this.lawn, id, this.wentFrom.get(id), from, from + this.perPage);
        this.wentFrom.delete(id);
      }
    }
  }

  // -- drawing it ----------------------------------------------------------------------------------------

  private render(): void {
    const { overlay, flow } = this;
    if (!overlay) {
      return;
    }
    const { root } = overlay;
    if (!flow || !this.game_) {
      this.stage.leave(root);
      overlay.root.innerHTML = pixelScreen({ title: 'Team', close: { attribute: 'data-close' }, body: '<main class="px-body"><p class="px-empty">There is no saved game.</p></main>', hints: 'ESC back' });
      this.on('[data-close]', () => this.close());
      overlay.refocus('[data-close]');
      return;
    }
    this.stage.takePhone(true);
    const room = this.layOutRoom();
    this.page = Math.min(this.page, this.pages - 1);
    const lawn = this.openLawn;
    overlay.redraw(
      teamScreen({
        room,
        touch: touchPlay(),
        bench: this.teamIds.flatMap((id) => this.asOne(id) ?? []),
        lawn: lawn.map((id) => this.asOne(id) ?? null),
        turnsPage: this.pages > 1,
        bag: this.toBag !== undefined,
        rescue: this.toRescue !== undefined,
        ...(this.hand ? { hand: this.hand } : {}),
      }),
    );
    this.stage.stand(root, room, this.roomFor, (into) => paintTeamRoom(into, room));
    if (this.rescueArrives) {
      this.stage.hangUp(root, room.unit, '[data-rescue-open]', () => audioManager.play('doorShuts'));
    }
    this.landing.forEach((id) => root.querySelector(one(id))?.classList.add('is-landing'));
    // Somebody in hand goes in for one of those on the bench, so the keys go nowhere else.
    overlay.keepCursorIn?.(this.hand?.kind === 'one' ? `.is-coming${ONES}` : this.hand ? ONES : `${ONES}, ${MORE}`);
    this.on('[data-close]', () => (this.looking ? this.lookAway() : this.close()));
    this.on('[data-bag-open]', () => this.goTo(this.toBag));
    this.on('[data-rescue-open]', () => this.goTo(this.toRescue));
    this.on(MORE, () => this.turnPage());
    this.on(ONES, (button) => this.pressed(button));
    this.on('[data-seat]', () => this.moveChosen(true));
    this.on('[data-lawn]', () => this.moveChosen(false));
    root.querySelector<HTMLElement>('[data-hand-card]')?.addEventListener('click', (event) => {
      const button = (event.target as Element | null)?.closest<HTMLElement>('[data-hand]');
      if (button) {
        this.does(button.dataset.hand);
      }
    });
    if (!this.stored(this.chosen) || (!this.teamIds.includes(this.chosen!) && !lawn.includes(this.chosen!))) {
      // The next to come along where there is room for them, and nothing is held up for one of the bench.
      this.chosen = (this.hand ? undefined : this.nextToCome(0)) ?? this.teamIds[0] ?? lawn.find((id) => id !== null) ?? undefined;
    }
    overlay.refocus(...(this.chosen ? [one(this.chosen)] : []), ONES, '[data-close]');
    this.drag?.refresh();
    this.showChosen();
    this.showLook();
  }

  /** The next of those at home who could come along, from a place on the open lawn and round again; nobody when the bench is full. */
  private nextToCome(from: number): string | undefined {
    const lawn = this.openLawn;
    return this.teamIds.length >= MAX_RUN_PARTY ? undefined : (lawn.map((_, at) => lawn[(from + at) % lawn.length]).find((id) => this.couldCome(id)) ?? undefined);
  }

  private couldCome(id: string | null | undefined): boolean {
    const who = this.asOne(id);
    return who !== undefined && !who.away && !who.pokemon.isFainted && !this.teamIds.includes(who.id);
  }

  private on(selector: string, act: (button: HTMLElement) => void): void {
    this.overlay?.root.querySelectorAll<HTMLElement>(selector).forEach((button) => {
      button.onclick = (event) => {
        event.stopPropagation();
        act(button);
      };
    });
  }

  /** The cursor, a finger or the mouse is on one of them: the foot is theirs. */
  private lookedAt(target: EventTarget | null): void {
    const id = target instanceof Element ? target.closest<HTMLElement>(ONES)?.dataset.mon : undefined;
    if (id === undefined || this.looking) {
      return;
    }
    if (id !== this.said?.id) {
      this.said = undefined;
    }
    this.chosen = id;
    this.showChosen();
  }

  /** The gold corners round the chosen one, with whatever is held up over them, and the foot. */
  private showChosen(): void {
    const root = this.overlay?.root;
    const foot = root?.querySelector<HTMLElement>('[data-hand-card]');
    if (!root || !foot) {
      return;
    }
    const chosen = this.asOne(this.chosen);
    const seat = chosen ? this.teamIds.indexOf(chosen.id) : -1;
    foot.innerHTML = teamFoot(chosen, {
      seat: seat < 0 ? null : seat,
      coming: this.teamIds.length,
      touch: touchPlay(),
      gardens: this.atHome,
      ...(this.hand ? { hand: this.hand } : {}),
      ...(this.said && this.said.id === chosen?.id ? { said: this.said.line } : {}),
    });
    root.querySelectorAll('.team-pale').forEach((each) => each.remove());
    if (chosen && !this.hand && this.couldCome(chosen.id)) {
      root.querySelector(`[data-seat="${this.teamIds.length}"]`)?.insertAdjacentHTML('beforeend', palePicture(chosen));
    }
    root.querySelectorAll('.is-looked-at').forEach((each) => each.classList.remove('is-looked-at'));
    const stood = chosen ? root.querySelector<HTMLElement>(one(chosen.id)) : null;
    const mark = root.querySelector<HTMLElement>('[data-mark]');
    stood?.classList.add('is-looked-at');
    if (mark) {
      mark.hidden = !stood;
      mark.style.cssText = stood?.style.cssText ?? '';
      const held = this.hand?.kind === 'one' && this.hand.id === chosen?.id ? undefined : this.hand;
      mark.innerHTML = inHandPicture(held, (id) => this.asOne(id));
    }
  }

  // -- them moving ----------------------------------------------------------------------------------------

  /** Where each of them is drawn now. */
  private whereTheyStand(): ReadonlyMap<string, { readonly box: DOMRect; readonly coming: boolean }> {
    const stood = new Map<string, { readonly box: DOMRect; readonly coming: boolean }>();
    this.overlay?.root.querySelectorAll<HTMLElement>(ONES).forEach((each) => {
      const box = each.querySelector('.px-portrait')?.getBoundingClientRect?.();
      if (box && each.dataset.mon !== undefined) {
        stood.set(each.dataset.mon, { box, coming: each.classList.contains('is-coming') });
      }
    });
    return stood;
  }

  /**
   * Draws them where they are now: whoever changed sides hops across, and
   * whoever moved along the bench shuffles along it. Whoever is said to come
   * along says so as they land.
   */
  private moveThem(calls?: string): void {
    const before = this.whereTheyStand();
    this.settleLawn();
    const coming = new Set(this.teamIds);
    const hopping = [...before].filter(([id, { coming: was }]) => was !== coming.has(id)).map(([id]) => id);
    const { air } = this.stage;
    if (air) {
      hopping.forEach((id) => this.landing.add(id));
    }
    this.overlay?.forgetLook?.();
    this.render();
    const after = this.whereTheyStand();
    const unit = this.room?.unit ?? 2;
    for (const [id, { box }] of after) {
      const was = before.get(id);
      if (!was) {
        continue;
      }
      if (hopping.includes(id)) {
        this.hop(id, was.box, box, id === calls);
      } else if (screensMove() && !prefersReducedMotion() && Math.abs(was.box.left - box.left) + Math.abs(was.box.top - box.top) > unit) {
        this.overlay?.root
          .querySelector<HTMLElement>(`${one(id)} > .px-portrait`)
          ?.animate?.([{ translate: `${was.box.left - box.left}px ${was.box.top - box.top}px` }, { translate: '0 0' }], { duration: SHUFFLE_MS, easing: 'steps(6, end)' });
      }
    }
    // Somebody who stood on a page that is not open has nowhere to be seen landing.
    hopping.filter((id) => !after.has(id)).forEach((id) => this.landing.delete(id));
  }

  private hop(id: string, from: DOMRect, to: DOMRect, calls: boolean): void {
    const pokemon = this.stored(id)?.pokemon;
    const { air } = this.stage;
    const land = (): void => {
      this.landing.delete(id);
      const stood = this.overlay?.root.querySelector<HTMLElement>(one(id));
      stood?.classList.remove('is-landing');
      stood?.classList.add('is-landed');
      if (calls && pokemon) {
        this.cry(pokemon.base.dexId);
      }
    };
    if (!air || !pokemon) {
      land();
      return;
    }
    flyAcross(air, pixelPortrait(pokemon.base.dexId, pokemon.name, pokemon.shiny), from, to, this.room?.unit ?? 2, land);
  }

  private cry(species: number): void {
    void audioManager.loadCries([species]).then(() => audioManager.play('cry', { species }));
  }

  /** The bench as it stands, written as the next raid's; false, and the bench as it was, when it could not be. */
  private keepsTeam(before: readonly string[]): boolean {
    const { flow } = this;
    if (!flow) {
      return false;
    }
    if (this.saveManager.chooseBench(this.teamIds)) {
      this.reload();
      return true;
    }
    this.teamIds.filter((id) => !before.includes(id)).forEach((id) => flow.togglePokemon(id));
    before.forEach((id, index) => {
      if (!flow.includesPokemon(id)) {
        flow.togglePokemon(id);
      }
      flow.placeAt(id, index);
    });
    return false;
  }

  /**
   * Changes who is coming, or in what order, unless the one it is about is out
   * on a raid in another window: asked of the save as it stands, because a raid
   * begun there is not on this screen's own copy.
   */
  private changeTeam(id: string, change: (flow: DeploymentFlow) => string | undefined): boolean {
    const { flow } = this;
    const game = this.saveManager.load();
    if (!flow || !game) {
      return false;
    }
    if (awayOnRaid(game).has(id)) {
      this.reload();
      this.refuse(id, outOnRaidLine(this.nameOf(id)));
      return false;
    }
    const before = this.teamIds;
    const refusal = change(flow) ?? (this.keepsTeam(before) ? undefined : 'The team could not be saved.');
    if (refusal !== undefined) {
      this.refuse(id, refusal);
      return false;
    }
    return true;
  }

  /** Onto the bench: at `index` when that is where they were let go, or after everybody else. */
  private comeAlong(id: string, index?: number): void {
    const { flow } = this;
    const pokemon = this.stored(id)?.pokemon;
    if (!flow || !pokemon) {
      return;
    }
    if (flow.party.length >= MAX_RUN_PARTY && !pokemon.isFainted) {
      if (index === undefined) {
        this.takeInHand(id);
      } else {
        this.swap(id, this.teamIds[index]);
      }
      return;
    }
    if (this.changeTeam(id, (bench) => bench.togglePokemon(id) ?? (index === undefined ? undefined : bench.placeAt(id, index)))) {
      recordAction(`Took ${pokemon.name}`);
      // The cursor goes on to the next of them, or follows the last one up.
      this.chosen = (index === undefined ? this.nextToCome(this.openLawn.indexOf(id)) : undefined) ?? id;
      audioManager.play('ledgeHop');
      this.moveThem(id);
    }
  }

  private stayHome(id: string): void {
    // One out on a raid in another window is told so, whoever else there is.
    const now = this.saveManager.load();
    if (this.teamIds.length === 1 && !(now && awayOnRaid(now).has(id))) {
      this.refuse(id, LAST_ONE_STAYS);
      return;
    }
    if (this.changeTeam(id, (bench) => bench.togglePokemon(id))) {
      recordAction(`Left out ${this.nameOf(id)}`);
      this.chosen = id;
      audioManager.play('ledgeHop');
      this.moveThem();
    }
  }

  /** One of the bench stood at `index` of it, the others moved along; the first goes in to fight first. */
  private stand(id: string, index: number): void {
    if (this.teamIds.indexOf(id) === Math.min(index, this.teamIds.length - 1)) {
      return;
    }
    if (this.changeTeam(id, (bench) => bench.placeAt(id, index))) {
      recordAction(index === 0 ? `Put ${this.nameOf(id)} in front` : `Moved ${this.nameOf(id)} to place ${index + 1}`);
      this.chosen = id;
      audioManager.play('select');
      this.moveThem();
    }
  }

  /** One from the lawn in for one of the bench, in that one's place. */
  private swap(incoming: string, outgoing: string | undefined): void {
    this.hand = undefined;
    if (outgoing === undefined) {
      this.render();
      return;
    }
    if (this.changeTeam(incoming, (bench) => bench.swapPokemon(incoming, outgoing))) {
      recordAction(`Swapped ${this.nameOf(incoming)} in for ${this.nameOf(outgoing)}`);
      this.chosen = incoming;
      audioManager.play('ledgeHop');
      this.moveThem(incoming);
    }
  }

  /** The bench is full: they are held up over whoever they would go in for, from the last of it. */
  private takeInHand(id: string): void {
    this.hand = { kind: 'one', id };
    this.said = undefined;
    audioManager.play('menuOpen');
    this.chosen = this.teamIds[this.teamIds.length - 1];
    this.overlay?.forgetLook?.();
    this.render();
    this.overlay?.focus(one(this.chosen));
  }

  /** What is in hand put back: a thing goes back in the bag, which is where it came from. */
  private putDown(): void {
    const { hand } = this;
    this.hand = undefined;
    if (hand?.kind === 'gift' && this.toBag) {
      this.goTo(this.toBag);
      return;
    }
    audioManager.play('cancel');
    this.chosen = hand?.kind === 'one' ? hand.id : this.chosen;
    this.render();
    if (this.chosen) {
      this.overlay?.focus(one(this.chosen));
    }
  }

  // -- what they hold, and the garden ---------------------------------------------------------------------

  /** Why a thing cannot change hands while a raid is out in another window, or undefined. */
  private heldByRaid(itemId: string, id: string): string | undefined {
    const game = this.saveManager.load() ?? this.game_;
    if (!game) {
      return undefined;
    }
    if (awayOnRaid(game).has(id)) {
      return outOnRaidLine(this.nameOf(id));
    }
    return game.stash.itemCount(itemId) > 0 && spareAtBase(game, itemId) < 1 ? PACKED_FOR_RAID_LINE : undefined;
  }

  private give(itemId: string, id: string): void {
    const item = getItemById(itemId);
    const to = this.asOne(id);
    if (!item || !to) {
      return;
    }
    if (giveRefusal(itemId, to) !== null) {
      this.refuse(id);
      return;
    }
    if (!this.saveManager.giveHeldAtHome(id, itemId)) {
      this.refuse(id, this.heldByRaid(itemId, id) ?? `${to.pokemon.name.toUpperCase()} could not take it.`);
      return;
    }
    this.hand = undefined;
    this.chosen = id;
    this.reload();
    recordAction(`Gave ${to.pokemon.name} the ${item.displayName}`);
    const from = this.overlay?.root.querySelector('.team-hand')?.getBoundingClientRect?.();
    this.render();
    const land = (): void => {
      audioManager.play('partnerHappy');
      this.overlay?.root.querySelector(one(id))?.classList.add('is-landed');
    };
    const held = this.overlay?.root.querySelector(`${one(id)} .team-holds`)?.getBoundingClientRect?.();
    if (from && held && this.stage.air) {
      flyAcross(this.stage.air, itemIcon(itemId), from, held, this.room?.unit ?? 2, land);
    } else {
      land();
    }
  }

  private takeBack(id: string): void {
    const held = this.stored(id)?.pokemon.heldItemId;
    const item = held ? getItemById(held) : undefined;
    if (!item) {
      return;
    }
    if (!this.saveManager.takeHeldAtHome(id)) {
      this.looking = false;
      this.refuse(id, this.heldByRaid(item.id, id) ?? 'There is nothing to take.');
      return;
    }
    this.reload();
    audioManager.play('haulDrop');
    recordAction(`Took the ${item.displayName} back off ${this.nameOf(id)}`);
    this.said = { id, line: `${fireRedCaps(item.displayName)} is back in the chest.` };
    this.render();
  }

  /** Out to the garden by the house, or in from it. */
  private toggleGarden(id: string): void {
    const game = this.saveManager.load() ?? this.game_;
    if (!game || this.teamIds.includes(id)) {
      return;
    }
    const answer = toggleGarden(game, id);
    if ('refused' in answer) {
      this.refuse(id, answer.refused);
      return;
    }
    if (!this.saveManager.chooseGarden(answer.garden)) {
      this.refuse(id, 'The garden could not be saved.');
      return;
    }
    this.reload();
    audioManager.play(answer.out ? 'select' : 'cancel');
    recordAction(answer.out ? `Put ${this.nameOf(id)} out in the garden` : `Brought ${this.nameOf(id)} in`);
    this.render();
    this.overlay?.root.querySelector(one(id))?.classList.add('is-landed');
  }

  // -- a closer look --------------------------------------------------------------------------------------

  private showLook(): void {
    const root = this.overlay?.root;
    const room = root?.querySelector('.kit-room');
    root?.querySelector('[data-look]')?.remove();
    const looked = this.looking ? this.asOne(this.chosen) : undefined;
    if (!room || !looked) {
      this.looking = false;
      return;
    }
    const alone = this.game_?.stash.canSwapStarter() === true && this.toSwap !== undefined;
    room.insertAdjacentHTML('beforeend', teamLook(looked, { touch: touchPlay(), swappable: alone, big: this.room !== undefined && (!this.room.stackedFoot || this.room.height >= 390) }));
    this.on('[data-look-deed]', (button) => this.doesUpClose(button.dataset.lookDeed));
    this.on('[data-look]', () => this.lookAway());
    this.on('.team-look-card', () => undefined);
    this.overlay?.remeasure?.();
  }

  private lookCloser(): void {
    this.looking = true;
    audioManager.play('menuOpen');
    this.showLook();
  }

  private lookAway(): void {
    this.looking = false;
    audioManager.play('cancel');
    this.showLook();
    if (this.chosen) {
      this.overlay?.focus(one(this.chosen));
    }
  }

  private doesUpClose(deed: string | undefined): void {
    if (deed === 'take' && this.chosen) {
      this.takeBack(this.chosen);
    } else if (deed === 'swap') {
      this.goTo(this.toSwap);
    }
  }

  /** On to the next of them, still up close, as FireRed's own summary turns. */
  private lookAlong(by: 1 | -1): void {
    const all = [...this.teamIds, ...this.openLawn.filter((id): id is string => id !== null)];
    const at = this.chosen === undefined ? -1 : all.indexOf(this.chosen);
    if (all.length < 2 || at < 0) {
      return;
    }
    this.chosen = all[(at + by + all.length) % all.length];
    this.said = undefined;
    audioManager.play('select');
    this.showChosen();
    this.showLook();
  }

  // -- what a press does ----------------------------------------------------------------------------------

  /** What a button along the foot does: the same as its key. */
  private does(deed: string | undefined): void {
    const id = this.chosen;
    if (deed === 'back') {
      this.putDown();
      return;
    }
    if (id === undefined) {
      return;
    }
    if (deed === 'act') {
      this.act(id);
    } else if (deed === 'look') {
      this.lookCloser();
    } else if (deed === 'first' && this.teamIds.includes(id)) {
      this.stand(id, 0);
    } else if (deed === 'garden' && this.atHome) {
      this.toggleGarden(id);
    }
  }

  /** The one press there is for them. */
  private act(id: string): void {
    const { hand } = this;
    const coming = this.teamIds.includes(id);
    if (hand?.kind === 'gift') {
      this.give(hand.itemId, id);
    } else if (hand && id === hand.id) {
      this.putDown();
    } else if (hand && coming) {
      this.swap(hand.id, id);
    } else if (coming) {
      this.stayHome(id);
    } else {
      this.comeAlong(id);
    }
  }

  /**
   * A finger's tap on one of them, or a click: it chooses them, and the foot
   * has the button for it. With something held up, whoever is pressed is who it
   * is for.
   */
  private pressed(button: HTMLElement): void {
    const id = button.dataset.mon;
    if (id === undefined) {
      return;
    }
    const { hand } = this;
    if (hand && (hand.kind === 'gift' || this.teamIds.includes(id) || id === hand.id)) {
      this.act(id);
      return;
    }
    audioManager.play('select');
    button.focus();
  }

  /** A tap on an empty place: whoever is chosen goes there, if it is the other side. */
  private moveChosen(toBench: boolean): void {
    const id = this.chosen;
    if (this.hand || id === undefined || !touchPlay() || this.teamIds.includes(id) === toBench) {
      return;
    }
    this.act(id);
  }

  /** It will not: they shake their head, and the foot says why when there is more to it than their picture. */
  private refuse(id: string, line?: string): void {
    audioManager.play('denied');
    this.said = line === undefined ? undefined : { id, line };
    this.chosen = id;
    // The cursor goes to them: dragged by a mouse, it was still on somebody else, and going back there took the reason away (23 Dec 2026).
    this.overlay?.forgetLook?.();
    this.render();
    this.overlay?.focus(one(id));
    playRefusal(this.overlay?.root.querySelector<HTMLElement>(`${one(id)} > .px-portrait`));
  }

  /** What a place on the bench or the lawn says to one dragged over it. */
  private dropAnswer(source: DragRef, target: DragRef): DropAnswer | null {
    const stored = this.stored(source.id);
    if (!stored) {
      return null;
    }
    const coming = this.teamIds.includes(source.id);
    if (target.kind === 'lawn') {
      return !coming ? null : this.teamIds.length === 1 ? { ok: false, why: LAST_ONE_STAYS } : { ok: true };
    }
    if (target.kind !== 'seat' || this.teamIds[Number(target.id)] === source.id) {
      return null;
    }
    return { ok: true };
  }

  private dropOn(source: DragRef, target: DragRef): void {
    if (target.kind === 'lawn') {
      this.stayHome(source.id);
    } else if (this.teamIds.includes(source.id)) {
      this.stand(source.id, Number(target.id));
    } else {
      this.comeAlong(source.id, Math.min(Number(target.id), SEATS - 1));
    }
  }

  private onKey(event: KeyboardEvent): void {
    const key = event.key.toLowerCase();
    // The P that opened it, still held, repeats: it must not close it again.
    if (event.repeat && (key === 'p' || key === 'b' || key === 'e')) {
      event.preventDefault();
      return;
    }
    if (this.looking) {
      event.preventDefault();
      if (key === 'arrowright' || key === 'arrowdown' || key === 'arrowleft' || key === 'arrowup') {
        this.lookAlong(key === 'arrowright' || key === 'arrowdown' ? 1 : -1);
      } else if (key === 't' || key === 'c') {
        const deed = key === 't' ? 'take' : 'swap';
        if (this.overlay?.root.querySelector(`[data-look-deed="${deed}"]`)) {
          this.doesUpClose(deed);
        }
      } else if (key === 'e' || key === 'enter' || key === ' ' || isOverlayDismissKey(event, 'p')) {
        this.lookAway();
      }
      return;
    }
    if (isOverlayDismissKey(event, 'p')) {
      event.preventDefault();
      if (this.hand) {
        this.putDown();
      } else {
        this.close();
      }
      return;
    }
    if (key === 'b' && this.toBag) {
      event.preventDefault();
      this.goTo(this.toBag);
      return;
    }
    if (key === 'h' && this.toRescue) {
      event.preventDefault();
      this.goTo(this.toRescue);
      return;
    }
    if (pressesTheRail(event.key)) {
      return;
    }
    const focused = typeof document === 'undefined' ? null : document.activeElement;
    if ((key === 'enter' || key === ' ') && focused instanceof HTMLElement && focused.matches(MORE)) {
      event.preventDefault();
      this.turnPage();
      return;
    }
    const deed = { enter: 'act', ' ': 'act', l: 'first', e: 'look', g: 'garden' }[key];
    if (deed !== undefined && !(this.hand && deed !== 'act')) {
      event.preventDefault();
      this.does(deed);
      return;
    }
    if (this.overlay?.moveCursor(event.key)) {
      event.preventDefault();
    }
  }

  /** On to another of the three, or to change partner: this screen closes and the harbour opens it. */
  private goTo(there: (() => void) | undefined): void {
    if (there) {
      there();
      this.close();
    }
  }

  private close(): void {
    audioManager.play('menuClose');
    const resumeBase = this.pausedBase && this.scene.isPaused('base');
    this.pausedBase = false;
    this.scene.stop();
    if (resumeBase) {
      this.scene.resume('base');
    }
  }
}
