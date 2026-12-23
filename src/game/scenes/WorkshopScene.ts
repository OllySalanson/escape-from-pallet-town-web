import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import type { PlacingAsk } from '../base/fixturePlacing';
import { paintWorkshopRoom, workshopRoom, type WorkshopRoom } from '../base/workshopRoomArt';
import { machinePress, workshopShown, type MachineShown, type WorkshopShown } from '../base/workshopShown';
import { keysCorner, type KeysCorner } from '../display/wholePhone';
import { recordAction } from '../feedback/actionLog';
import type { FeedbackDetail, ProvidesFeedbackContext } from '../feedback/feedbackContext';
import type { WorkshopVault } from '../hub/workshop';
import { touchPlay } from '../input/touchPlay';
import { getIdleFrame } from '../playerFrames';
import { withHisHammer } from '../ui/brockAtWork';
import { KitRoomStage, LOOK_MS } from '../ui/kitRoomStage';
import { pressesTheRail } from '../ui/kitRoomView';
import { machinePictures, type MachinePictures } from '../ui/machinePicture';
import { playJump, playRefusal } from '../ui/menuMotion';
import { MenuOverlay } from '../ui/MenuOverlay';
import { nearPicture } from '../ui/nearPicture';
import { isOverlayDismissKey } from '../ui/overlayKeyboard';
import { brockBeside, markAt, nearMachine, partsOnTheFloor, workshopFoot, workshopScreen } from '../ui/workshopScreen';
import { CHARACTER_DESIGN_SHEET_COLUMNS, characterDesignTextureKey } from '../world/characterDesigns';

export interface WorkshopSceneData {
  /** Only resume the harbour when this screen paused it. */
  readonly pausedBase: boolean;
  /** The save as it is now: another window of the game may have spent the parts since. */
  readonly game: () => WorkshopVault & { readonly built: readonly string[] };
  /** The player as they look with nothing on their back. */
  readonly you: string;
  /** The one it opens on, rather than the next he would build. */
  readonly build?: string;
  /** Nobody has seen his workshop on this save before: the one he means, and nothing else to choose from. */
  readonly firstTime?: boolean;
  /** Asked as the screen closes: out into the yard with it, to choose where it stands. */
  readonly places: (ask: PlacingAsk) => void;
}

const MACHINES = '[data-machine]';
const machineOf = (id: string): string => `[data-machine="${CSS.escape(id)}"]`;
/** Between two parts on the floor (`.part-tags`). */
const CHIP_GAP = 3;

/**
 * BROCK'S WORKSHOP, over his room: his slate with every machine on it, and the
 * one looked at between the player and him, filling with its colours as its
 * parts come in (the captain, 22 Dec 2026: "the room should be the picture").
 * `base/workshopShown.ts` is what is said, `base/workshopRoomArt.ts` the room
 * and `ui/workshopScreen.ts` what stands in it.
 *
 * It spends nothing: BUILD and MOVE go out into the yard, where the machine is
 * put down and paid for (`base/fixturePlacing.ts`).
 */
export class WorkshopScene extends Phaser.Scene implements ProvidesFeedbackContext {
  private overlay: MenuOverlay | undefined;
  private asked!: WorkshopSceneData;
  private pausedBase = false;
  private stage = new KitRoomStage();
  private room: WorkshopRoom | undefined;
  private roomFor = '';
  private shown!: WorkshopShown;
  /** The machine between the two of them. */
  private chosen = '';
  /** The one drawn there now, and how much of it: drawn again only when it is another. */
  private near = '';
  /** Where BROCK stands at it, from the middle of the room: the next one, he comes over from here. */
  private brockAt: number | undefined;

  public constructor() {
    super('workshop');
  }

  public init(data: WorkshopSceneData): void {
    this.overlay = undefined;
    this.asked = data;
    this.pausedBase = data.pausedBase;
    this.stage = new KitRoomStage();
    this.room = undefined;
    this.roomFor = '';
    this.near = '';
    this.brockAt = undefined;
    this.readTheSave();
    this.chosen = this.machine(data.build ?? '')?.id ?? this.shown.next;
    const covered = (): void => this.stage.takePhone(false);
    const uncovered = (): void => this.stage.takePhone(true, true);
    this.events.on(Phaser.Scenes.Events.PAUSE, covered);
    this.events.on(Phaser.Scenes.Events.RESUME, uncovered);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.PAUSE, covered);
      this.events.off(Phaser.Scenes.Events.RESUME, uncovered);
      this.overlay?.destroy();
      this.overlay = undefined;
      this.stage.takePhone(false);
    });
    recordAction('Opened BROCK’S WORKSHOP');
  }

  public create(): void {
    this.overlay = new MenuOverlay(this, 'workshop-menu pixel-ui wood-floor', (event) => this.onKey(event));
    const { root } = this.overlay;
    root.setAttribute('aria-label', 'Brock’s Workshop');
    root.addEventListener('focusin', (event) => this.lookedAt(event.target));
    this.overlay.stickyPreview = true;
    this.overlay.pointerRests = LOOK_MS;
    this.overlay.onPointed = (control) => {
      this.lookedAt(control);
      return true;
    };
    // A window drawn wider, or a phone turned over, lays the room out again.
    this.overlay.onMeasure = () => {
      if (this.room && this.roomAsked() !== this.roomFor) {
        this.render();
      }
    };
    this.render();
    this.stage.arrive(root, this.room?.unit ?? 2, '.works-floor .part-tag');
  }

  public feedbackContext(): readonly FeedbackDetail[] {
    return [
      { label: 'Screen', value: 'Brock’s Workshop' },
      { label: 'Looking at', value: this.machine(this.chosen)?.name ?? 'nothing' },
    ];
  }

  /** For a playtest driver: the one on the floor, and how each of them is. */
  public describeForTest(): unknown {
    return { chosen: this.chosen, machines: this.shown.machines.map(({ id, state, share }) => ({ id, state, share })) };
  }

  private machine(id: string): MachineShown | undefined {
    return this.shown.machines.find((each) => each.id === id);
  }

  private readTheSave(): void {
    const { built, ...vault } = this.asked.game();
    this.shown = workshopShown(vault, built);
  }

  private pictures(id: string): MachinePictures {
    return machinePictures(id, (key) => (this.textures.exists(key) ? (this.textures.get(key).getSourceImage() as CanvasImageSource) : undefined));
  }

  // -- drawing it ----------------------------------------------------------------------------------------

  /** The one there is to see, the first time: his slate is clean but for it. */
  private only(): string | null {
    return this.asked.firstTime ? this.chosen : null;
  }

  private roomAsked(): string {
    const root = this.overlay?.root;
    return JSON.stringify([root?.clientWidth || 1200, root?.clientHeight || 720, globalThis.devicePixelRatio || 1, this.scale?.zoom || 3, touchPlay(), keysCorner(), this.only()]);
  }

  private layOutRoom(): WorkshopRoom {
    const asked = this.roomAsked();
    if (!this.room || asked !== this.roomFor) {
      const [width, height, ratio, world, touch, keys, only] = JSON.parse(asked) as [number, number, number, number, boolean, KeysCorner | null, string | null];
      // With one on it the slate need be no taller than that, and a small phone draws the whole room bigger.
      const machines = this.shown.machines.filter(({ id }) => only === null || id === only).map(({ id }) => ({ id, width: this.pictures(id).width, height: this.pictures(id).height }));
      this.room = workshopRoom({ width, height, ratio, world, touch, machines, keys });
      this.roomFor = asked;
    }
    return this.room;
  }

  private render(): void {
    const { overlay, asked, shown } = this;
    if (!overlay) {
      return;
    }
    const { root } = overlay;
    const only = this.only();
    // OK and BACK stay: a newcomer is brought here with nothing pressed on a screen like it.
    this.stage.takePhone(true, true);
    const room = this.layOutRoom();
    overlay.redraw(
      workshopScreen({
        room,
        shown,
        touch: touchPlay(),
        ...(only === null ? {} : { only }),
        you: nearPicture(this, asked.you, getIdleFrame('right')),
        pictures: (id) => this.pictures(id),
      }),
    );
    this.stage.stand(root, room, this.roomFor, (into) => paintWorkshopRoom(into, room));
    overlay.keepCursorIn?.(MACHINES);
    this.on('[data-close]', () => this.close());
    this.on(MACHINES, (button) => this.pressed(button));
    this.on('[data-near]', () => this.act());
    root.querySelector<HTMLElement>('[data-hand-card]')?.addEventListener('click', (event) => {
      if ((event.target as Element | null)?.closest('[data-hand]')) {
        this.act();
      }
    });
    overlay.refocus(machineOf(this.chosen), MACHINES, '[data-close]');
    this.near = '';
    this.showChosen();
  }

  private on(selector: string, act: (button: HTMLElement) => void): void {
    this.overlay?.root.querySelectorAll<HTMLElement>(selector).forEach((button) => {
      button.onclick = (event) => {
        event.stopPropagation();
        act(button);
      };
    });
  }

  /** The cursor, a finger or a mouse at rest is on one of them: it is the one on the floor. */
  private lookedAt(target: EventTarget | null): void {
    const id = target instanceof Element ? target.closest<HTMLElement>(MACHINES)?.dataset.machine : undefined;
    if (id !== undefined && id !== this.chosen) {
      this.chosen = id;
      this.showChosen();
    }
  }

  /** The chosen one on the floor with BROCK knocking its colours up it, its parts at its foot, the corners round it on the slate, and what it does. */
  private showChosen(): void {
    const { room } = this;
    const root = this.overlay?.root;
    const machine = this.machine(this.chosen);
    const near = root?.querySelector<HTMLElement>('[data-near]');
    const foot = root?.querySelector<HTMLElement>('[data-hand-card]');
    const parts = root?.querySelector<HTMLElement>('[data-parts]');
    if (!root || !room || !machine || !near || !foot || !parts) {
      return;
    }
    const pictures = this.pictures(machine.id);
    if (this.near !== machine.id) {
      this.near = machine.id;
      const brock = nearPicture(this, characterDesignTextureKey('brock'), getIdleFrame('left', CHARACTER_DESIGN_SHEET_COLUMNS), { called: 'hammer', by: withHisHammer });
      near.innerHTML = nearMachine({ machine, room, pictures, brock, ...(this.brockAt === undefined ? {} : { from: this.brockAt }) });
      this.brockAt = brockBeside(room, pictures);
    }
    parts.innerHTML = partsOnTheFloor(machine);
    this.toWholePixels(parts, room);
    foot.innerHTML = workshopFoot(machine, touchPlay());
    root.querySelectorAll('.is-looked-at').forEach((each) => each.classList.remove('is-looked-at'));
    root.querySelector(machineOf(machine.id))?.classList.add('is-looked-at');
    const hung = room.hung.find(({ id }) => id === machine.id);
    const mark = root.querySelector<HTMLElement>('[data-mark]');
    if (mark && hung) {
      mark.style.cssText = markAt(hung, pictures);
    }
  }

  /** Words are as wide as they are: each chip is made a whole number of the room's pixels, and the row of them starts on one. */
  private toWholePixels(parts: HTMLElement, { unit, width }: WorkshopRoom): void {
    const chips = [...parts.querySelectorAll<HTMLElement>('.part-tag')];
    const wide = chips.map((chip) => Math.ceil((chip.getBoundingClientRect?.().width ?? 0) / unit - 0.01));
    chips.forEach((chip, index) => {
      if (wide[index] > 0) {
        chip.style.width = `${wide[index] * unit}px`;
      }
    });
    const row = wide.reduce((sum, each) => sum + each, 0) + CHIP_GAP * (chips.length - 1);
    parts.style.paddingLeft = (width - row) % 2 === 0 ? '' : `${unit}px`;
  }

  // -- what a press does ----------------------------------------------------------------------------------

  /** BUILD or MOVE: out into the yard with it. Short of a part, or of another machine, that is what jumps, and the button shakes. */
  private act(): void {
    this.readTheSave();
    const machine = this.machine(this.chosen);
    if (!machine) {
      return;
    }
    const { goes } = machinePress(machine);
    if (goes) {
      recordAction(`${goes === 'build' ? 'Took' : 'Went to move'} ${machine.name} out into the yard`);
      audioManager.play('confirm');
      this.asked.places({ upgradeId: machine.id, mode: goes });
      this.leave();
      return;
    }
    audioManager.play('denied');
    this.showChosen();
    const root = this.overlay?.root;
    const first = this.shown.machines.find(({ name }) => name === machine.after);
    playRefusal(root?.querySelector<HTMLElement>('[data-hand-card] [data-hand]'));
    const why =
      machine.state === 'short'
        ? [...(root?.querySelectorAll<HTMLElement>('.works-floor .part-tag.is-short') ?? [])]
        : [root?.querySelector<HTMLElement>(first ? `${machineOf(first.id)} > img` : '.works-machine')];
    why.forEach((each) => playJump(each));
  }

  /** A finger's tap on one of them, or a click: it chooses it, and the foot has the button for it. */
  private pressed(button: HTMLElement): void {
    audioManager.play('select');
    button.focus();
    this.lookedAt(button);
  }

  private onKey(event: KeyboardEvent): void {
    if (isOverlayDismissKey(event)) {
      event.preventDefault();
      this.close();
    } else if (pressesTheRail(event.key)) {
      return;
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!event.repeat) {
        this.act();
      }
    } else if (this.overlay?.moveCursor(event.key)) {
      event.preventDefault();
    }
  }

  private close(): void {
    audioManager.play('menuClose');
    this.leave();
  }

  private leave(): void {
    const resumeBase = this.pausedBase && this.scene.isPaused('base');
    this.pausedBase = false;
    this.scene.stop();
    if (resumeBase) {
      this.scene.resume('base');
    }
  }
}
