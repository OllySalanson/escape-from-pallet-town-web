import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { dayCareYard, paintDayCareYard, paintNearFence, type DayCareYard } from '../base/dayCareYardArt';
import type { Put } from '../base/roomGround';
import { dayCareRefusal } from '../hub/dayCare';
import { touchPlay } from '../input/touchPlay';
import { awayOnRaid } from '../run/raidInFlight';
import type { SaveManager } from '../save/SaveManager';
import { flyAcross, type Flight } from './bagFlight';
import { pickerEntries } from './boxPicker';
import { dayCareYardScreen, letIn, turnedRound, yardFoot, type YardOne } from './dayCareYard';
import { fromMouse } from './gridArranging';
import { KitRoomStage, LOOK_MS } from './kitRoomStage';
import { pressesTheRail } from './kitRoomView';
import { MenuDrag } from './menuDrag';
import { playRefusal, screensMove } from './menuMotion';
import { MenuOverlay } from './MenuOverlay';
import { isOverlayDismissKey } from './overlayKeyboard';
import { prefersReducedMotion } from './reducedMotion';
import { lawnPages, standOnLawn, type Lawn } from './teamLawn';

const ONES = '[data-mon]';
const MORE = '[data-lawn-page]';
const one = (id: string): string => `[data-mon="${CSS.escape(id)}"]`;

/** Turning to look at the fence and getting down for it, before they go. */
const TURN_MS = 180;
/** Up and over, higher than the fence and slower than a hop up on to the bench. */
const LEAP: Flight = { ms: 460, steps: 15, rise: 44 };
/** Long enough with his two for them all to be seen together, before the yard is back. */
const TOGETHER_MS = 1250;

/** What the harbour lends the screen. */
export interface DayCareHost {
  readonly saves: Pick<SaveManager, 'load' | 'leaveAtDayCare'>;
}

/**
 * THE DAY-CARE's yard on the page (`ui/dayCareYard.ts` is what is drawn), up
 * over the harbour once he has asked. Everybody at home is on the lawn; one
 * press and the one the cursor is on turns round, goes over the fence and
 * stands there with his two, and the screen shuts on that. The save is written
 * before they leave the ground (`SaveManager.leaveAtDayCare`), so shutting it
 * at any moment of it, or losing the page, loses nothing. `onClose` hears who
 * was left, if anybody was.
 */
export function openDayCare(scene: Phaser.Scene, host: DayCareHost, onClose: (left: string | undefined) => void): MenuOverlay {
  return new DayCarePage(scene, host, onClose).overlay;
}

class DayCarePage {
  public readonly overlay: MenuOverlay;
  private readonly scene: Phaser.Scene;
  private readonly host: DayCareHost;
  private readonly onClose: (left: string | undefined) => void;
  private readonly stage = new KitRoomStage();
  private readonly drag: MenuDrag;
  private everybody: readonly YardOne[] = [];
  private yard: DayCareYard | undefined;
  private yardFor = '';
  private lawn: Lawn = [];
  private page = 0;
  private chosen: string | undefined;
  /** The name of whoever has been left, from the moment they are, and whether they are in the pen yet. */
  private left: string | undefined;
  private inThePen = false;
  private closed = false;

  public constructor(scene: Phaser.Scene, host: DayCareHost, onClose: (left: string | undefined) => void) {
    this.scene = scene;
    this.host = host;
    this.onClose = onClose;
    this.reload();
    this.overlay = new MenuOverlay(scene, 'day-care pixel-ui', (event) => this.onKey(event));
    const { overlay } = this;
    const { root } = overlay;
    root.setAttribute('aria-label', 'The Day-Care');
    root.addEventListener('focusin', (event) => this.lookedAt(event.target));
    // A mouse looks by hovering and moves by dragging, as on TEAM: its press never takes the cursor.
    root.addEventListener('pointerdown', (event) => {
      const target = event.target as Element | null;
      if (target?.closest?.(`[data-hand-card], ${MORE}`) || (fromMouse(event) && target?.closest?.(ONES))) {
        event.preventDefault();
      }
    });
    root.addEventListener('click', (event) => this.click(event));
    overlay.stickyPreview = true;
    overlay.pointerRests = LOOK_MS;
    overlay.onPointed = (control) => {
      if (this.drag.dragging || this.left !== undefined) {
        return false;
      }
      this.lookedAt(control);
      return true;
    };
    overlay.onMeasure = () => {
      if (this.yard && this.left === undefined && this.yardAsked() !== this.yardFor) {
        this.render();
      }
    };
    this.drag = new MenuDrag({
      accepts: (source, target) => {
        const who = this.whoIs(source.id);
        return target.kind !== 'pen' || !who || this.left !== undefined ? null : who.refusal === undefined ? { ok: true } : { ok: false, why: who.refusal };
      },
      drop: (source) => this.leave(source.id),
      refuse: (source) => this.refuse(source.id),
      miss: () => audioManager.play('denied'),
    });
    this.drag.attach(root);
    this.render();
    this.stage.arrive(root, this.yard?.unit ?? 2, '.yard-little .px-portrait');
    overlay.layout();
    scene.events.once('shutdown', () => this.ends());
  }

  private ends(): void {
    this.closed = true;
    this.drag.forget();
    this.stage.takePhone(false);
  }

  /** Everybody at home, and why he would not take them, as the save stands. */
  private reload(): void {
    const game = this.host.saves.load();
    const away = game ? awayOnRaid(game) : new Set<string>();
    this.everybody = (game?.stash.listPokemon() ?? []).map(({ id, pokemon }) => {
      const refusal = dayCareRefusal(game!.stash, id, away);
      return { id, pokemon, away: away.has(id), ...(refusal === undefined ? {} : { refusal }) };
    });
  }

  private whoIs(id: string | null | undefined): YardOne | undefined {
    return this.everybody.find((each) => each.id === id);
  }

  // -- drawing it ----------------------------------------------------------------------------------------

  private yardAsked(): string {
    const { root } = this.overlay;
    return JSON.stringify([root.clientWidth || 1200, root.clientHeight || 720, globalThis.devicePixelRatio || 1, this.scene.scale?.zoom || 3, touchPlay()]);
  }

  private layOut(): DayCareYard {
    const asked = this.yardAsked();
    if (!this.yard || asked !== this.yardFor) {
      const [width, height, ratio, world, touch] = JSON.parse(asked) as [number, number, number, number, boolean];
      this.yard = dayCareYard({ width, height, ratio, world, touch, home: this.everybody.length });
      this.yardFor = asked;
      const game = this.host.saves.load();
      this.lawn = standOnLawn(game ? pickerEntries(game.stash) : [], this.yard.columns, this.turnsPage ? this.perPage : this.yard.places.length);
      this.page = Math.max(0, Math.floor(this.lawn.indexOf(this.chosen ?? null) / this.perPage));
    }
    return this.yard;
  }

  private get turnsPage(): boolean {
    return this.yard?.crowded ?? false;
  }

  private get perPage(): number {
    return Math.max(1, (this.yard?.places.length ?? 1) - (this.turnsPage ? 1 : 0));
  }

  private get openLawn(): Lawn {
    return this.lawn.slice(this.page * this.perPage, (this.page + 1) * this.perPage);
  }

  private render(): void {
    const { overlay } = this;
    const { root } = overlay;
    this.stage.takePhone(true);
    const yard = this.layOut();
    const pages = lawnPages(this.lawn, this.perPage);
    this.page = Math.min(this.page, pages - 1);
    const lawn = this.openLawn;
    overlay.redraw(dayCareYardScreen({ yard, touch: touchPlay(), lawn: lawn.map((id) => this.whoIs(id) ?? null), turnsPage: pages > 1 }));
    this.stage.stand(root, yard, this.yardFor, (into, over) => paintDayCareYard(into, { ...yard, ...over }));
    this.drawFence(yard);
    root.querySelector<HTMLButtonElement>('[data-close]')!.onclick = () => this.close();
    overlay.keepCursorIn?.(`${ONES}, ${MORE}`);
    if (!lawn.includes(this.chosen ?? null) || this.chosen === undefined) {
      const stood = lawn.flatMap((id) => this.whoIs(id) ?? []);
      this.chosen = (stood.find(({ refusal }) => refusal === undefined) ?? stood[0])?.id;
    }
    overlay.refocus(...(this.chosen === undefined ? [] : [one(this.chosen)]), ONES, '[data-close]');
    this.drag.refresh();
    this.showChosen();
  }

  private drawFence(yard: DayCareYard): void {
    const context = this.overlay.root.querySelector<HTMLCanvasElement>('.yard-fence')?.getContext('2d');
    if (context) {
      const put: Put = (x, y, [r, g, b]) => {
        context.fillStyle = `rgb(${r} ${g} ${b})`;
        context.fillRect(x, y, 1, 1);
      };
      paintNearFence(put, yard);
    }
  }

  private lookedAt(target: EventTarget | null): void {
    const id = target instanceof Element ? target.closest<HTMLElement>(ONES)?.dataset.mon : undefined;
    if (id !== undefined && this.left === undefined && id !== this.chosen) {
      this.chosen = id;
      this.showChosen();
    }
  }

  /** The gold corners round the chosen one, and the foot. */
  private showChosen(): void {
    const { root } = this.overlay;
    const chosen = this.whoIs(this.chosen);
    const foot = root.querySelector<HTMLElement>('[data-hand-card]');
    if (foot) {
      foot.innerHTML = yardFoot(chosen, touchPlay());
    }
    root.querySelectorAll('.is-looked-at').forEach((each) => each.classList.remove('is-looked-at'));
    const stood = chosen ? root.querySelector<HTMLElement>(one(chosen.id)) : null;
    stood?.classList.add('is-looked-at');
    const mark = root.querySelector<HTMLElement>('[data-mark]');
    if (mark) {
      mark.hidden = !stood;
      mark.style.cssText = stood?.style.cssText ?? '';
    }
  }

  private turnPage(): void {
    this.page = (this.page + 1) % lawnPages(this.lawn, this.perPage);
    this.chosen = undefined;
    audioManager.play('select');
    this.render();
    this.overlay.focus(MORE);
  }

  // -- over the fence ------------------------------------------------------------------------------------

  private refuse(id: string): void {
    audioManager.play('denied');
    this.chosen = id;
    this.showChosen();
    playRefusal(this.overlay.root.querySelector<HTMLElement>(`${one(id)} > .px-portrait`));
  }

  /** Written down, and then seen: they turn round, go over, and his two are glad of them. */
  private leave(id: string | undefined): void {
    const who = this.whoIs(id);
    if (!who || this.left !== undefined) {
      return;
    }
    if (who.refusal !== undefined) {
      this.refuse(who.id);
      return;
    }
    const answer = this.host.saves.leaveAtDayCare(who.id);
    if ('refusal' in answer) {
      // The save has moved on in the other window: everybody as they are now, and this one's reason.
      this.reload();
      this.everybody = this.everybody.map((each) => (each.id === who.id ? { ...each, refusal: answer.refusal } : each));
      this.yardFor = '';
      this.render();
      this.refuse(who.id);
      return;
    }
    this.left = answer.name;
    const { root } = this.overlay;
    const { yard } = this;
    const { air } = this.stage;
    const stood = root.querySelector<HTMLElement>(one(who.id));
    const inside = root.querySelector<HTMLElement>('[data-let-in]');
    root.classList.add('has-left');
    root.querySelector<HTMLElement>('[data-mark]')?.setAttribute('hidden', '');
    const foot = root.querySelector<HTMLElement>('[data-hand-card]');
    if (foot) {
      // What they will come back as stays under them: there is nothing left to press.
      foot.innerHTML = yardFoot(who, touchPlay(), true);
    }
    if (inside && yard) {
      inside.innerHTML = letIn(yard, who.pokemon);
    }
    const landing = root.querySelector<HTMLElement>('[data-in-the-pen]');
    const portrait = stood?.querySelector<HTMLElement>('.px-portrait');
    const lands = (): void => {
      if (this.closed) {
        return;
      }
      this.inThePen = true;
      landing?.classList.remove('is-landing');
      landing?.classList.add('is-landed');
      root.classList.add('has-landed');
      audioManager.play('grassRustle');
      void audioManager.loadCries([who.pokemon.base.dexId]).then(() => audioManager.play('cry', { species: who.pokemon.base.dexId }));
      this.scene.time.delayedCall(TOGETHER_MS, () => this.close());
    };
    if (!portrait || !landing || !air || !screensMove() || prefersReducedMotion()) {
      stood?.classList.add('is-landing');
      lands();
      return;
    }
    // Round to look at the fence, and down on their haunches.
    portrait.outerHTML = turnedRound(who.pokemon);
    stood?.classList.add('is-going');
    audioManager.play('select');
    this.scene.time.delayedCall(TURN_MS, () => {
      const [from, to] = [stood?.querySelector('.px-portrait')?.getBoundingClientRect(), landing.querySelector('.px-portrait')?.getBoundingClientRect()];
      stood?.classList.add('is-landing');
      if (this.closed || !from || !to) {
        lands();
        return;
      }
      audioManager.play('ledgeHop');
      flyAcross(air, turnedRound(who.pokemon), from, to, yard?.unit ?? 2, lands, LEAP);
    });
  }

  private click(event: MouseEvent): void {
    const at = event.target instanceof Element ? event.target : undefined;
    const who = at?.closest<HTMLElement>(ONES);
    if (this.left !== undefined) {
      this.seenEnough();
    } else if (at?.closest('[data-hand]')) {
      this.leave(this.chosen);
    } else if (at?.closest(MORE)) {
      this.turnPage();
    } else if (who) {
      audioManager.play('select');
      who.focus();
    } else if (at?.closest('[data-pen]') && touchPlay()) {
      // A tap in the pen sends whoever is chosen there, as one on TEAM's bench does.
      this.leave(this.chosen);
    }
  }

  private onKey(event: KeyboardEvent): void {
    const { key } = event;
    if (this.left !== undefined) {
      event.preventDefault();
      if (!event.repeat) {
        this.seenEnough();
      }
      return;
    }
    if (isOverlayDismissKey(event)) {
      event.preventDefault();
      this.close();
      return;
    }
    if (pressesTheRail(key)) {
      return;
    }
    if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      const focused = typeof document === 'undefined' ? null : document.activeElement;
      if (focused instanceof HTMLElement && focused.matches(MORE)) {
        this.turnPage();
      } else {
        this.leave(this.chosen);
      }
      return;
    }
    if (this.overlay.moveCursor(key)) {
      event.preventDefault();
    }
  }

  /** A press once they are in the pen is the end of watching; one before it is only the last press, pressed twice. */
  private seenEnough(): void {
    if (this.inThePen) {
      this.close();
    }
  }

  private close(): void {
    if (this.closed) {
      return;
    }
    this.ends();
    if (this.left === undefined) {
      audioManager.play('menuClose');
    }
    this.overlay.destroy();
    this.onClose(this.left);
  }
}
