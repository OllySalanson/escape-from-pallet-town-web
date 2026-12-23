import type Phaser from 'phaser';
import { typedPlayerName } from '../console/playerName';
import type { ZoomRect } from '../display/screenCamera';
import { NameAsking } from '../names/nameAsking';
import { namePlateMarkup, plateLine, PLATE_LINE } from '../names/nameScreen';
import type { NameService } from '../names/nameService';
import { ROWS_OVER_THE_BOX, type ClearRows } from '../base/plateView';
import { MenuOverlay } from './MenuOverlay';
import { NAMING_SCREEN_ARMING_MS } from './NamingScreenOverlay';
import type { NameScreenEnd } from './PlayerNameOverlay';
import { speechBox } from './speechBox';

/** A menu's letters, in its own pixels (`.menu-overlay.pixel-ui`). */
const MENU_LETTERS = 12.5;
/** The least a button is across and down, in CSS pixels: a thumb's worth on the smallest phone. */
const THUMB = 48;
/** An iPhone goes in close on any line being typed in smaller than this, in CSS pixels. */
const TYPED_IN = 16;
/** Between the box and a phone's own keyboard, in CSS pixels. */
const OFF_THE_KEYBOARD = 4;

export interface NamePlateHost {
  readonly service: NameService | null;
  /** What the plate starts from: a name that turned out to be somebody else's, or nothing. */
  readonly value: string;
  /** The rows of the stage nothing covers now, in its own pixels; answers with where the plate is in the view of them. */
  readonly seenIn: (clear: ClearRows) => ZoomRect;
  /** What is typed so far. */
  readonly typed: (name: string) => void;
  /** Somebody else has it, or it cannot be had. */
  readonly refused: () => void;
}

/**
 * The player's name, typed on the plate over their own front door
 * (`feel/nameGoesUp.ts`). The letters are the harbour's to draw: this is the
 * line they are typed in, laid unseen over the plate, and a box as wide as the
 * one people speak in with LATER and OK. A tap anywhere is a tap on the line,
 * because that is the only thing that brings up a phone's own keyboard; the box
 * rides up on top of it, and the view is told what is left (`plateView.ts`). On
 * a phone on its side next to nothing is: there the box is taken away, and the
 * two buttons stand either side of the plate.
 *
 * Calls back once: a name that is theirs now, or put off till later.
 */
export function openNamePlate(scene: Phaser.Scene, host: NamePlateHost, onDone: (end: NameScreenEnd) => void): MenuOverlay {
  let settled = false;
  const openedAt = performance.now();
  const armed = (): boolean => performance.now() - openedAt >= NAMING_SCREEN_ARMING_MS;
  const keyboard = window.visualViewport;

  const settle = (end: NameScreenEnd): void => {
    if (settled || !armed()) {
      return;
    }
    settled = true;
    asking.stop();
    letGo();
    overlay.destroy();
    onDone(end);
  };
  const say = (text: string): void => {
    if (line) {
      line.textContent = text;
      // Beside the plate there is no room to say what goes without saying.
      box?.classList.toggle('is-told', text !== PLATE_LINE);
    }
  };
  const asking = new NameAsking({
    service: host.service,
    heard: (_typed, answer) => {
      if (answer === 'taken') {
        say(plateLine('taken'));
        host.refused();
      }
    },
    claiming: () => say('...'),
    refused: (why) => {
      say(plateLine(why));
      host.refused();
      field?.focus();
    },
    named: (name) => settle({ name }),
  });

  const overlay: MenuOverlay = new MenuOverlay(scene, 'naming-over-the-field naming-over-the-door pixel-ui', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      settle('later');
    } else if (overlay.moveCursor(event.key)) {
      event.preventDefault();
    }
  });
  overlay.root.setAttribute('aria-label', 'Your name');
  overlay.root.innerHTML = namePlateMarkup(host.value);
  const form = overlay.root.querySelector<HTMLFormElement>('[data-name-form]');
  const field = overlay.root.querySelector<HTMLInputElement>('[data-name-field]');
  const box = overlay.root.querySelector<HTMLElement>('[data-plate-box]');
  const line = overlay.root.querySelector<HTMLElement>('[data-name-line]');

  const lay = (): void => {
    if (!form || !field || !box || !overlay.root.isConnected) {
      return;
    }
    const [canvas, page] = [scene.game.canvas.getBoundingClientRect(), overlay.root.getBoundingClientRect()];
    // Over all of the picture, which on a phone is more than the menus' room: a tap anywhere on it is a tap on the line.
    Object.assign(form.style, { left: `${canvas.left - page.left}px`, top: `${canvas.top - page.top}px`, width: `${canvas.width}px`, height: `${canvas.height}px` });
    const pixel = canvas.width / scene.scale.width;
    const speech = speechBox(scene.scale);
    // What is typed is said in the hand people speak in, and to the nearest half, so a frame's edges are even.
    const unit = Math.max(1, Math.round((parseInt(speech.fontSize, 10) * pixel * 2) / MENU_LETTERS) / 2);
    form.style.setProperty('--u', `${unit}px`);
    form.style.setProperty('--thumb', `${THUMB}px`);
    field.style.fontSize = `${Math.max(TYPED_IN, unit * MENU_LETTERS)}px`;
    const stand = (beside: boolean): void => {
      box.classList.toggle('px-window', !beside);
      box.classList.toggle('is-beside', beside);
      box.style.left = beside ? '0' : `${Math.max(0, speech.x) * pixel}px`;
      box.style.width = `${beside ? canvas.width : Math.min(speech.width, scene.scale.width) * pixel}px`;
    };
    stand(false);
    const seen = keyboard ? { top: keyboard.offsetTop, bottom: keyboard.offsetTop + keyboard.height } : { top: canvas.top, bottom: canvas.bottom };
    const [first, last] = [Math.max(canvas.top, seen.top), Math.min(canvas.bottom, seen.bottom)];
    const foot = Math.min(canvas.top + (speech.y + speech.height) * pixel, seen.bottom - OFF_THE_KEYBOARD);
    const beside = (foot - box.offsetHeight - first) / pixel < ROWS_OVER_THE_BOX;
    let clear: ClearRows;
    if (beside) {
      stand(true);
      box.style.top = `${(first + last - box.offsetHeight) / 2 - canvas.top}px`;
      const widest = Math.max(...[...box.querySelectorAll('button')].map((button) => button.offsetWidth));
      clear = { top: (first - canvas.top) / pixel, bottom: (last - canvas.top) / pixel, across: (canvas.width - 2 * (widest + unit * MENU_LETTERS)) / pixel };
    } else {
      const top = foot - box.offsetHeight;
      box.style.top = `${top - canvas.top}px`;
      clear = { top: (first - canvas.top) / pixel, bottom: Math.max(0, (top - canvas.top) / pixel) };
    }
    const plate = host.seenIn(clear);
    field.style.left = `${plate.x * pixel}px`;
    field.style.top = `${plate.y * pixel}px`;
    field.style.width = `${plate.width * pixel}px`;
    field.style.height = `${plate.height * pixel}px`;
  };
  const letGo = (): void => {
    keyboard?.removeEventListener('resize', lay);
    keyboard?.removeEventListener('scroll', lay);
  };
  keyboard?.addEventListener('resize', lay);
  keyboard?.addEventListener('scroll', lay);
  scene.events.once('shutdown', letGo);

  // It is typed at its end and nowhere else: the plate has no place to show a caret in the middle of a name.
  const toTheEnd = (): void => field?.setSelectionRange(field.value.length, field.value.length);
  if (form && field) {
    form.onsubmit = (event) => {
      event.preventDefault();
      if (!settled && armed()) {
        asking.submit(field.value);
      }
    };
    field.addEventListener('input', () => {
      const kept = typedPlayerName(field.value);
      if (kept !== field.value) {
        field.value = kept;
      }
      toTheEnd();
      say(PLATE_LINE);
      host.typed(kept);
      asking.typed(kept);
    });
    field.onfocus = toTheEnd;
    field.onkeyup = (event) => {
      if (event.key === 'Escape') {
        settle('later');
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        overlay.moveCursor(event.key);
      } else {
        toTheEnd();
      }
    };
  }
  overlay.root.addEventListener('click', (event) => {
    const button = (event.target as Element).closest<HTMLElement>('button');
    if (button?.dataset.nameAway !== undefined) {
      settle('later');
    } else if (!button) {
      field?.focus();
    }
  });
  overlay.onMeasure = lay;
  overlay.focus('[data-name-field]');
  toTheEnd();
  lay();
  asking.typed(host.value);
  return overlay;
}
