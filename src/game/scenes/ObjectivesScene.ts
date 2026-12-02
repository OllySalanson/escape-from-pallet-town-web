import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { buildObjectiveGuide, type FieldNote, type ObjectiveGuideContext } from '../objectives/ObjectiveGuide';
import type { GridPosition } from '../movement/gridMovement';
import type { ActiveRunSession } from '../run/RunSession';
import type { WorldMapId } from '../worldMap';
import { MenuOverlay } from '../ui/MenuOverlay';
import { isOverlayDismissKey } from '../ui/overlayKeyboard';
import {
  COLUMN_MEASURES,
  pixelColumns,
  pixelFigure,
  pixelScreen,
  pixelTag,
  pixelWindow,
} from '../ui/pixelUi';
import { iconMarkup, objectiveIcon } from '../ui/icons';
import { COMPASS_INKS } from '../ui/RaidHud';
import { COMPASS_SIZE, compassPixels } from '../world/raidCompass';

export interface ObjectivesSceneData {
  readonly runSession: ActiveRunSession;
  readonly currentMapId: WorldMapId;
  readonly currentPosition: GridPosition;
  /** Where to head for a tile, on a map whose places are joined by doors (`areaRoutes.ts`). */
  readonly towards?: (target: GridPosition) => GridPosition;
  readonly activatedPoiIds: readonly string[];
  /** How many of an item the raid's pack holds now. */
  readonly carried?: (itemId: string) => number;
  /** The open exit the fewest steps away, measured on the world's own collision. */
  readonly nearestOpenExit?: { readonly label: string; readonly position: GridPosition };
  /** Walking steps from the player to a tile, undefined out of reach. */
  readonly stepsTo?: (target: GridPosition) => number | undefined;
  /** The trainers beaten this raid. */
  readonly defeatedTrainerIds?: readonly string[];
  /** Which of a job's stops the gold arrow is after (`ObjectiveGuideContext.nextStop`). */
  readonly nextStop?: ObjectiveGuideContext['nextStop'];
  /** Which gym is next and where its room is (`ObjectiveGuideContext.nextGym`). */
  readonly nextGym?: ObjectiveGuideContext['nextGym'];
  /** The stake the compass is after (`ObjectiveGuideContext.stake`). */
  readonly stake?: ObjectiveGuideContext['stake'];
  /** Whether the compass is after the next gym (`ObjectiveGuideContext.gymLeads`). */
  readonly gymLeads?: ObjectiveGuideContext['gymLeads'];
  /** What the radio says of the hunter (`ObjectiveGuideContext.hunter`). */
  readonly hunter?: ObjectiveGuideContext['hunter'];
  /** Who that hunter is (`ObjectiveGuideContext.hunterWho`). */
  readonly hunterWho?: ObjectiveGuideContext['hunterWho'];
  /** GIOVANNI, while he keeps a patch here (`ObjectiveGuideContext.hardHunter`). */
  readonly hardHunter?: ObjectiveGuideContext['hardHunter'];
  /** Whether the base has the radio mast (`ObjectiveGuideContext.mast`). */
  readonly mast?: ObjectiveGuideContext['mast'];
  /** The favours asked and not yet done (`ObjectiveGuideContext.favoursInHand`). */
  readonly favoursInHand?: ObjectiveGuideContext['favoursInHand'];
  /** Only resume WorldScene when this overlay paused it. */
  readonly pausedWorld: boolean;
}

/**
 * The raid field guide, in the game's own visual language.
 *
 * A scene-owned overlay lets the world remain fully paused while preserving its
 * active raid state for a clean resume.
 *
 * It used to be a third look again - a green terminal with its own header, its
 * own panels and its own footer - beside a rounded bag and a pixel-ui lobby.
 * It is two windows of rows now, like every other screen: what the contract
 * still wants, and what is out here. The second is Oak's field notes as cards
 * (`FieldNote`): one thing a card - a picture of it, its name, the raid
 * compass's own dial pointing at it and the steps - and what Oak says of it in
 * the pane under the list, for whichever card the cursor is on. Ten numbered
 * sentences was a wall a new player read past (fresh-player playtest, 2 Dec
 * 2026). Every row is a control the cursor can rest on even though none of
 * them does anything, because a pane with nothing focusable in it cannot be
 * scrolled with the arrow keys.
 */
export class ObjectivesScene extends Phaser.Scene {
  private menuOverlay!: MenuOverlay;
  private pausedWorld = false;

  public constructor() {
    super('objectives');
  }

  public init(data: ObjectivesSceneData): void {
    this.pausedWorld = data.pausedWorld;
    const guide = buildObjectiveGuide(data.runSession, {
      currentMapId: data.currentMapId,
      currentPosition: data.currentPosition,
      ...(data.towards ? { towards: data.towards } : {}),
      activatedPoiIds: new Set(data.activatedPoiIds),
      ...(data.carried ? { carried: data.carried } : {}),
      ...(data.nearestOpenExit ? { nearestOpenExit: data.nearestOpenExit } : {}),
      ...(data.stepsTo ? { stepsTo: data.stepsTo } : {}),
      ...(data.defeatedTrainerIds ? { defeatedTrainerIds: new Set(data.defeatedTrainerIds) } : {}),
      ...(data.nextStop ? { nextStop: data.nextStop } : {}),
      ...(data.nextGym ? { nextGym: data.nextGym } : {}),
      ...(data.stake ? { stake: data.stake } : {}),
      ...(data.gymLeads ? { gymLeads: data.gymLeads } : {}),
      ...(data.hunter ? { hunter: data.hunter } : {}),
      ...(data.hunterWho ? { hunterWho: data.hunterWho } : {}),
      ...(data.hardHunter ? { hardHunter: data.hardHunter } : {}),
      ...(data.mast === undefined ? {} : { mast: data.mast }),
      ...(data.favoursInHand ? { favoursInHand: data.favoursInHand } : {}),
    });
    this.createOverlay(guide);
  }

  public create(): void {
    // The DOM field guide is built during init so it is ready before the first
    // rendered frame after WorldScene pauses.
  }

  private createOverlay(guide: ReturnType<typeof buildObjectiveGuide>): void {
    this.menuOverlay = new MenuOverlay(this, 'objectives-menu pixel-ui wood-floor', (event) => {
      if (isOverlayDismissKey(event, 'o')) {
        event.preventDefault();
        this.close();
        return;
      }
      if (this.menuOverlay.moveCursor(event.key)) {
        event.preventDefault();
      }
    });
    this.menuOverlay.root.setAttribute('aria-label', 'Raid field guide');
    const done = guide.objectives.filter((objective) => objective.complete).length;
    const objectives = guide.objectives.length
      ? guide.objectives
          .map(
            (objective) =>
              // No `data-help`: the row is the whole sentence already, and the
              // help bar is two lines - a long note put in both places spilled
              // out of the bar it was written into.
              `<button class="px-row has-icon px-tall" aria-disabled="true">${objectiveIcon('Contract')}<span class="px-row-main"><span class="px-wrap">${escapeHtml(
                objective.description,
              )}</span><small class="px-wrap">Reward: ${escapeHtml(objective.reward)}</small></span>${
                objective.complete
                  ? pixelTag('Done', 'good', true)
                  : pixelTag(objective.progress, 'plain')
              }</button>`,
          )
          .join('')
      : '<p class="px-empty px-wrap">No job this raid.</p>';
    const notes = guide.notes.map((note, index) => fieldNoteRow(note, `note-${index}`)).join('');
    // What Oak says of each, in the pane under the list: the first shown, the
    // rest swapped in as the cursor reaches their card (`data-shows`).
    const says = guide.notes
      .map(
        (note, index) =>
          `<div class="px-detail field-note-says" data-shown-by="note-${index}"${index === 0 ? '' : ' hidden'}><span class="px-wrap">${escapeHtml(note.says.join(' '))}</span></div>`,
      )
      .join('');
    const body = `<main class="px-body raid-guide-layout">${pixelWindow(
      `<div class="px-list px-scroll" ${pixelColumns(COLUMN_MEASURES.brief)}>${objectives}</div>`,
      {
        heading: 'Job status',
        note: guide.objectives.length ? `${done} of ${guide.objectives.length} done` : 'nothing owed',
      },
    )}${pixelWindow(`<div class="px-list px-scroll field-notes" ${pixelColumns(COLUMN_MEASURES.brief)}>${notes}</div>${says}`, {
      heading: 'What to do next',
      note: guide.isFirstContract ? 'first run briefing' : 'field notes',
    })}</main>`;
    this.menuOverlay.root.innerHTML = pixelScreen({
      title: escapeHtml(guide.contractLabel),
      close: { attribute: 'data-close' },
      aside: 'Raid paused',
      body,
      hints: 'ARROWS read · ESC back',
    });
    this.menuOverlay.root.querySelector<HTMLButtonElement>('[data-close]')!.onclick = () => this.close();
    // On the first card, whose words are the ones shown: started on the job's
    // row, the pane under the cards spoke for a card the cursor was not on.
    this.menuOverlay.focus('.field-note', '.px-list button', '[data-close]');
  }

  private close(): void {
    if (!this.scene.isActive('objectives')) {
      return;
    }
    const resumeWorld = this.pausedWorld && this.scene.isPaused('world');
    this.pausedWorld = false;
    audioManager.play('menuClose');
    this.scene.stop();
    if (resumeWorld) {
      this.scene.resume('world');
    }
  }
}

/** One card of the field notes: the picture, the name, and which way and how far. */
function fieldNoteRow(note: FieldNote, id: string): string {
  const name = escapeHtml(note.name);
  const picture = note.figure
    ? pixelFigure(note.figure, name, FIGURE_ROWS)
    : note.icon
      ? iconMarkup(note.icon, name)
      : '<span class="item-icon" aria-hidden="true"></span>';
  const way = note.way
    ? `<span class="field-note-way">${compassDial(note.way.point, note.out === true)}${
        note.way.steps === undefined ? '' : `<span class="field-note-steps">${note.way.steps}</span>`
      }</span>`
    : '';
  return `<button class="px-row has-icon field-note${note.figure ? ' has-figure' : ''}${note.out ? ' is-out' : ''}" aria-disabled="true" data-shows="${id}">${picture}<span class="px-row-main"><span class="px-name px-wrap">${name}</span></span>${way}</button>`;
}

/** How much of a hunter or a leader the card draws: the head and shoulders, as the rim's hunters tile does. */
const FIGURE_ROWS = 16;

/**
 * The raid compass under the clock, as a picture in the notes: the same
 * pixels (`compassPixels`) and the same gold to a thing and green to a way
 * out, so a card's needle reads as the compass the player already follows.
 */
function compassDial(point: number | null, out: boolean): string {
  const inks = COMPASS_INKS[out ? 'out' : 'job'];
  const rects = compassPixels(point)
    .map((pixel) => `<rect x="${pixel.x}" y="${pixel.y}" width="1" height="1" fill="#${inks[pixel.ink].toString(16).padStart(6, '0')}"/>`)
    .join('');
  return `<svg class="field-note-dial" viewBox="0 0 ${COMPASS_SIZE} ${COMPASS_SIZE}" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
}

function escapeHtml(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}
