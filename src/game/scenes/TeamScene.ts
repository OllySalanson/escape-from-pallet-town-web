import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { flowForGame } from '../base/arenaKit';
import { recordAction } from '../feedback/actionLog';
import type { FeedbackDetail, ProvidesFeedbackContext } from '../feedback/feedbackContext';
import type { DeploymentFlow } from '../hub/deploymentFlow';
import { SaveManager, type RestoredGame } from '../save/SaveManager';
import { MenuOverlay } from '../ui/MenuOverlay';
import { MenuDrag, type DragRef, type DropAnswer } from '../ui/menuDrag';
import { faintedRefusal, MAX_RUN_PARTY } from '../hub/deploymentFlow';
import { isOverlayDismissKey } from '../ui/overlayKeyboard';
import { pixelScreen } from '../ui/pixelUi';
import type { SidePanelView } from '../ui/sidePanel';
import { pickerEntries, wirePickerFind } from '../ui/boxPicker';
import { fitTeamStage } from '../ui/teamStage';
import { fitChestList } from '../ui/chestList';
import { LAST_ONE_STAYS, placeLine, teamDropDeed, TEAM_HINTS, TEAM_HINTS_NO_LEAD, teamBody, teamPill, teamRowHelp } from '../ui/teamView';

export interface TeamSceneData {
  /** Only resume the harbour when this screen paused it. */
  readonly pausedBase: boolean;
  /** The hall's own choices, while the player is in THE RAID ARENA: the team is the bench's. */
  readonly flow?: DeploymentFlow;
  /** The harbour beside the panel, told what the panel covers. */
  readonly view?: SidePanelView;
}

/**
 * YOUR TEAM, on P anywhere in the harbour (`ui/teamView.ts` says what and why):
 * the next raid's team, picked from every box, in a side panel over the paused
 * harbour - YOUR THINGS's shape.
 *
 * It writes one thing, `raidProgress.lastBench`, through
 * `SaveManager.chooseBench`, which is the list the Raid Arena's bench opens on
 * (`base/arenaKit.ts`), so the bench holds who was chosen in the yard. In the
 * hall it changes the bench itself as well, so nothing the hall shows disagrees.
 *
 * To a mouse it keeps the one rule every menu keeps (the captain, 28 Nov 2026,
 * `ui/menuDrag.ts`): a Pokémon in the chest is dragged onto the stage to go -
 * onto a place on it to stand in that place, onto its floor to stand last -
 * one on the stage back onto the chest to stay home, and onto another's place
 * to stand there, the others moved along (the captain, 29 Nov 2026: only the
 * lead's place could be reached); a click moves nobody. ENTER and L are as
 * they were.
 */
export class TeamScene extends Phaser.Scene implements ProvidesFeedbackContext {
  private overlay: MenuOverlay | undefined;
  private pausedBase = false;
  private hallFlow: DeploymentFlow | undefined;
  private view: SidePanelView | undefined;
  private game_: RestoredGame | undefined;
  private flow: DeploymentFlow | undefined;
  private status: string | undefined;
  /** What the find field held, so a redraw after a press keeps the list narrowed. */
  private find = '';
  private readonly saveManager = new SaveManager();
  private drag: MenuDrag | undefined;

  public constructor() {
    super('team');
  }

  public init(data: TeamSceneData): void {
    this.overlay = undefined;
    this.pausedBase = data.pausedBase;
    this.hallFlow = data.flow;
    this.view = data.view;
    this.status = undefined;
    this.find = '';
    this.game_ = this.saveManager.load() ?? this.game_;
    if (this.hallFlow && this.game_) {
      this.hallFlow.rebase(this.game_.stash);
    }
    this.flow = this.hallFlow ?? (this.game_ ? flowForGame(this.game_) : undefined);
    // Nobody on the bench is somebody on it, as the hall has it on the way in
    // (`BaseScene.openTheHall`), so the team shown here is the one the hall would stand.
    this.flow?.packSomebodyIfBenchEmpty();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.overlay?.destroy();
      this.overlay = undefined;
      this.view?.covers(0);
    });
    recordAction('Opened your team');
  }

  public create(): void {
    // The whole screen, over the paused harbour: the team stands on the
    // battle field's grass, big, as it does in a fight (the round-3 look).
    this.overlay = new MenuOverlay(this, 'team-menu pixel-ui wood-floor', (event) => this.onKey(event));
    this.overlay.root.setAttribute('aria-label', 'Your team');
    // The card stays on the last Pokémon the mouse rested on once it moves off,
    // as THE CHEST's does, until it rests on another or a key moves the cursor.
    this.overlay.stickyPreview = true;
    // Where each one stands, and how big, is only known once the stage is measured.
    const root = this.overlay.root;
    // The chest's list first: its whole rows are what the stage is left with.
    this.overlay.onMeasure = (unit) => {
      fitChestList(root, unit);
      fitTeamStage(root, unit);
    };
    // The help line names L only where L would put somebody in front.
    this.overlay.root.addEventListener('focusin', () => this.teachLeadWhereItWorks());
    this.drag?.forget();
    this.drag = new MenuDrag({
      accepts: (source, target) => this.dropAnswer(source, target),
      drop: (source, target) => this.dropOn(source, target),
      refuse: (_source, _target, why) => {
        audioManager.play('denied');
        this.status = why;
        this.render(this.cursorNow());
      },
      miss: () => audioManager.play('denied'),
    });
    this.drag.attach(this.overlay.root);
    this.render();
  }

  /** `TEAM_HINTS` with L, or without it on the lead already and off any Pokémon (`TEAM_HINTS_NO_LEAD`). */
  private teachLeadWhereItWorks(): void {
    const line = this.overlay?.root.querySelector<HTMLElement>('[data-help-default]');
    if (!line) {
      return;
    }
    const under = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>('[data-member]')?.dataset.member;
    const leads = under !== undefined && this.flow?.party[0]?.id !== under;
    line.dataset.helpDefault = leads ? TEAM_HINTS : TEAM_HINTS_NO_LEAD;
  }

  public update(_time: number, deltaMs: number): void {
    this.view?.frame(deltaMs);
  }

  public feedbackContext(): readonly FeedbackDetail[] {
    return [
      { label: 'Screen', value: 'Your team' },
      { label: 'Team', value: (this.flow?.party ?? []).map((stored) => stored.pokemon.name).join(', ') || 'nobody' },
    ];
  }

  /** Who is going, by stash id, the lead first: what a drop is weighed against, and a playtest driver reads. */
  public get teamIds(): readonly string[] {
    return (this.flow?.party ?? []).map((stored) => stored.id);
  }

  private render(prefer: readonly string[] = []): void {
    const overlay = this.overlay;
    if (!overlay) {
      return;
    }
    const status = this.status;
    this.status = undefined;
    const game = this.game_;
    const flow = this.flow;
    const body =
      game && flow
        ? teamBody({
            entries: pickerEntries(game.stash),
            team: flow.party.map((stored) => stored.id),
            partnerId: game.stash.partner()?.id,
          })
        : '<main class="px-body"><p class="px-empty">There is no saved game.</p></main>';
    overlay.redraw(
      pixelScreen({
        title: 'Your team',
        ...(game && flow
          ? { aside: teamPill({ entries: pickerEntries(game.stash), team: flow.party.map((stored) => stored.id), partnerId: game.stash.partner()?.id }) }
          : {}),
        close: { attribute: 'data-close' },
        body,
        hints: TEAM_HINTS,
        ...(status ? { status } : {}),
      }),
    );
    overlay.root.querySelectorAll<HTMLButtonElement>('[data-close]').forEach((button) => {
      button.onclick = () => this.close();
    });
    overlay.root.querySelectorAll<HTMLButtonElement>('[data-member]').forEach((button) => {
      button.onclick = () => this.toggle(button.dataset.member!);
    });
    const apply = wirePickerFind(overlay.root, (key) => overlay.moveCursor(key), this.find);
    overlay.root.querySelector<HTMLInputElement>('[data-picker-find]')?.addEventListener('input', (event) => {
      this.find = (event.target as HTMLInputElement).value;
    });
    apply(this.find);
    overlay.refocus(...prefer, '[data-cursor-start]:not([hidden])', '[data-member]:not([hidden])', '[data-close]');
    this.drag?.refresh();
  }

  /** What the stage, a place on it or the chest says to one dragged over: lit, or greyed with why (`teamDropDeed` is what it would do). */
  private dropAnswer(source: DragRef, target: DragRef): DropAnswer | null {
    const flow = this.flow;
    const stored = this.game_?.stash.listPokemon().find((each) => each.id === source.id);
    if (!flow || !stored || !teamDropDeed(this.teamIds, source, target)) {
      return null;
    }
    if (source.kind === 'box') {
      if (stored.pokemon.isFainted) {
        return { ok: false, why: faintedRefusal(stored.pokemon.name) };
      }
      return flow.party.length >= MAX_RUN_PARTY ? { ok: false, why: 'The team is full.' } : { ok: true };
    }
    if (target.kind === 'chest') {
      return flow.party.length === 1 ? { ok: false, why: LAST_ONE_STAYS } : { ok: true };
    }
    return { ok: true };
  }

  /**
   * Let go where it is taken, with the cursor left where it was: onto a place
   * on the stage, it stands in that place; onto the stage's floor or the
   * chest, what ENTER does.
   */
  private dropOn(source: DragRef, target: DragRef): void {
    const cursor = this.cursorNow();
    const deed = teamDropDeed(this.teamIds, source, target);
    if (deed === 'toggle') {
      this.toggle(source.id);
    } else if (deed) {
      this.place(source.id, deed.place);
    }
    this.overlay?.refocus(...cursor);
  }

  /** The Pokémon the cursor is on, as a selector a redraw can find again. */
  private cursorNow(): string[] {
    const id = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>('[data-member]')?.dataset.member;
    return id === undefined ? [] : [`[data-member="${CSS.escape(id)}"]`];
  }

  private onKey(event: KeyboardEvent): void {
    // The P that opened it, still held, repeats: it must not close it again.
    if (event.repeat && event.key.toLowerCase() === 'p') {
      event.preventDefault();
      return;
    }
    if (isOverlayDismissKey(event, 'p')) {
      event.preventDefault();
      this.close();
      return;
    }
    // L puts the one under the cursor in front - never while a name is being typed into FIND.
    const typing = event.target instanceof HTMLInputElement;
    const under = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>('[data-member]')?.dataset.member;
    if (!typing && !event.repeat && event.key.toLowerCase() === 'l' && under) {
      event.preventDefault();
      this.lead(under);
      return;
    }
    if (this.overlay?.moveCursor(event.key)) {
      event.preventDefault();
    }
  }

  /** L on a slot: that one leads, written as the next raid's bench in its new order. */
  private lead(pokemonId: string): void {
    this.place(pokemonId, 0);
  }

  /**
   * One stood at `index` in the team (0 leads), the others moved along, and
   * written as the next raid's bench in its new order: L, and a drop onto a
   * place on the stage. One from the chest is taken onto the team first.
   */
  private place(pokemonId: string, index: number): void {
    const game = this.game_;
    const flow = this.flow;
    if (!game || !flow) {
      return;
    }
    const before = flow.party.map((stored) => stored.id);
    const entry = pickerEntries(game.stash).find((one) => one.id === pokemonId);
    const was = before.indexOf(pokemonId);
    if (!entry || was === index) {
      return;
    }
    const refusal = (was < 0 ? flow.togglePokemon(pokemonId) : undefined) ?? flow.placeAt(pokemonId, index);
    if (refusal) {
      audioManager.play('denied');
      this.status = refusal;
      this.render([`[data-member="${pokemonId}"]`]);
      return;
    }
    if (!this.saveManager.chooseBench(flow.party.map((stored) => stored.id))) {
      // Not written: the team goes back as it was, so the panel never shows an order the save does not hold.
      if (was < 0) {
        flow.togglePokemon(pokemonId);
      } else {
        flow.placeAt(pokemonId, was);
      }
      audioManager.play('denied');
      this.status = 'The team could not be saved.';
      this.render([`[data-member="${pokemonId}"]`]);
      return;
    }
    this.game_ = this.saveManager.load() ?? game;
    audioManager.play('select');
    recordAction(index === 0 ? `Put ${entry.pokemon.name} in front` : `${was < 0 ? 'Took' : 'Moved'} ${entry.pokemon.name} to place ${index + 1}`);
    this.status = placeLine(entry.pokemon.name, index);
    this.render([`[data-member="${pokemonId}"]`]);
  }

  /** ENTER on a row: in or out of the team, written as the next raid's bench. */
  private toggle(pokemonId: string): void {
    const game = this.game_;
    const flow = this.flow;
    if (!game || !flow) {
      return;
    }
    const entry = pickerEntries(game.stash).find((one) => one.id === pokemonId);
    if (!entry) {
      return;
    }
    const wasIn = flow.includesPokemon(pokemonId);
    const refusal = wasIn && flow.party.length === 1 ? LAST_ONE_STAYS : flow.togglePokemon(pokemonId);
    if (refusal) {
      audioManager.play('denied');
      this.status = refusal;
      this.render([`[data-member="${pokemonId}"]`]);
      return;
    }
    const team = flow.party.map((stored) => stored.id);
    if (!this.saveManager.chooseBench(team)) {
      // Not written: put the team back as it was, so the panel never shows a team the save does not hold.
      flow.togglePokemon(pokemonId);
      audioManager.play('denied');
      this.status = 'The team could not be saved.';
      this.render([`[data-member="${pokemonId}"]`]);
      return;
    }
    this.game_ = this.saveManager.load() ?? game;
    audioManager.play(wasIn ? 'cancel' : 'select');
    recordAction(`${wasIn ? 'Left out' : 'Took'} ${entry.pokemon.name}`);
    this.status = teamRowHelp(entry, !wasIn, false, team.length);
    this.render([`[data-member="${pokemonId}"]`]);
  }

  private close(): void {
    this.drag?.forget();
    audioManager.play('menuClose');
    const resumeBase = this.pausedBase && this.scene.isPaused('base');
    this.pausedBase = false;
    this.scene.stop();
    if (resumeBase) {
      this.scene.resume('base');
    }
  }
}
