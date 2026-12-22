import type Phaser from 'phaser';
import { nicknameCharacters } from '../pokemon';
import { MenuOverlay } from './MenuOverlay';
import { type NamingView, namingCountLine, namingInTheBoxMarkup, namingScreenMarkup } from './namingScreen';

/**
 * Presses that reach the naming screen this soon after it opens are ignored. It
 * opens on the key that answered YES, and that key's repeat, landing in the
 * field, would otherwise submit an empty name nobody chose - the same reason
 * the move chooser waits (`MOVE_CHOOSER_ARMING_MS`).
 */
export const NAMING_SCREEN_ARMING_MS = 350;

/** A menu's letters, in its own pixels (`.menu-overlay.pixel-ui`). */
const MENU_LETTERS = 12.5;

/** Named where it stands, with the field it stands on in sight (`feel/hearsItsName.ts`). */
export interface NamedInTheBox {
  /** The box what is said is said in, in the scene's own pixels, as it is now: a phone may turn. */
  readonly box: () => { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
  /** And the size of the letters it is said in, in the same pixels: it is typed in the same hand. */
  readonly letters: () => number;
  /** A letter more, or one taken back. */
  readonly heard: (more: boolean) => void;
}

/**
 * Opens the naming screen over the scene and calls back once with what was
 * typed - untidied, for `Pokemon.giveNickname` to hold to the rules - or null
 * when the player chose no nickname. ENTER in the field and OK both give the
 * name; ESC and NO NICKNAME both leave it the species name.
 *
 * The field is the one control on the screen that owns its keys, so the
 * overlay reads none of a keystroke meant for the text (`overlayKeyboard.ts`):
 * its Escape and arrows are read on key *up*, as the stash's box name is.
 *
 * Given a box, it is that box and nothing else: no page is put over the scene.
 */
export function openNamingScreen(
  scene: Phaser.Scene,
  view: NamingView,
  onDone: (typed: string | null) => void,
  inTheBox?: NamedInTheBox,
): MenuOverlay {
  let settled = false;
  const openedAt = performance.now();
  const armed = (): boolean => performance.now() - openedAt >= NAMING_SCREEN_ARMING_MS;
  const settle = (typed: string | null): void => {
    if (settled || !armed()) {
      return;
    }
    settled = true;
    overlay.destroy();
    onDone(typed);
  };
  const overlay: MenuOverlay = new MenuOverlay(scene, inTheBox ? 'naming-over-the-field pixel-ui' : 'naming-menu pixel-ui wood-floor', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      settle(null);
      return;
    }
    if (overlay.moveCursor(event.key)) {
      event.preventDefault();
    }
  });
  overlay.root.setAttribute('aria-label', 'Give a nickname');
  overlay.root.innerHTML = inTheBox ? namingInTheBoxMarkup(view) : namingScreenMarkup(view);
  const form = overlay.root.querySelector<HTMLFormElement>('[data-naming-form]');
  if (form && inTheBox) {
    // Over the box as it is drawn, wherever the picture stands on the page.
    const lay = (): void => {
      const [canvas, page] = [scene.game.canvas.getBoundingClientRect(), overlay.root.getBoundingClientRect()];
      const pixel = canvas.width / scene.scale.width;
      const { x, y, width, height } = inTheBox.box();
      // A phone's box runs off both sides of the picture, and what is typed in it may not.
      const [left, right] = [Math.max(0, x), Math.min(scene.scale.width, x + width)];
      form.style.left = `${canvas.left - page.left + left * pixel}px`;
      form.style.top = `${canvas.top - page.top + y * pixel}px`;
      form.style.width = `${(right - left) * pixel}px`;
      form.style.height = `${height * pixel}px`;
      // To the nearest half, so a frame's edges are even.
      form.style.setProperty('--u', `${Math.max(1, Math.round((inTheBox.letters() * pixel * 2) / MENU_LETTERS) / 2)}px`);
    };
    lay();
    overlay.onMeasure = lay;
  }
  const field = overlay.root.querySelector<HTMLInputElement>('[data-naming-field]');
  const count = overlay.root.querySelector<HTMLElement>('[data-naming-count]');
  const typed = (): string => field?.value ?? '';
  if (form && field) {
    form.onsubmit = (event) => {
      event.preventDefault();
      settle(typed());
    };
    // Only what a nickname may hold is kept as it is typed, so the line never
    // shows a letter that would be taken out when it is given.
    let had = 0;
    field.addEventListener('input', () => {
      const kept = nicknameCharacters(field.value);
      if (kept.length !== had) {
        inTheBox?.heard(kept.length > had);
        had = kept.length;
      }
      if (kept !== field.value) {
        const caret = Math.max(0, (field.selectionStart ?? kept.length) - (field.value.length - kept.length));
        field.value = kept;
        field.setSelectionRange(caret, caret);
      }
      if (count) {
        count.textContent = namingCountLine(kept);
      }
    });
    field.onkeyup = (event) => {
      if (event.key === 'Escape') {
        settle(null);
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        overlay.moveCursor(event.key);
      }
    };
  }
  overlay.root.addEventListener('click', (event) => {
    const target = (event.target as Element).closest<HTMLElement>('button');
    if (target?.dataset.namingOk !== undefined) {
      settle(typed());
    } else if (target?.dataset.namingSkip !== undefined) {
      settle(null);
    }
  });
  overlay.focus('[data-naming-field]');
  return overlay;
}
