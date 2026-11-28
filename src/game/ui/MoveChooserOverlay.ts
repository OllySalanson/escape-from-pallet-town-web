import type Phaser from 'phaser';
import { fromMouse } from './gridArranging';
import { MenuDrag } from './menuDrag';
import { MenuOverlay } from './MenuOverlay';
import { type MoveChoice, type MoveChooserView, moveChooserMarkup } from './moveChooser';
import { fitSidePanel } from './sidePanel';

/**
 * Presses that reach the chooser this soon after it opens are ignored. It opens
 * on the key that dismissed the last line of dialogue, and a Space is *released*
 * onto whichever button holds focus by then - which would forget a move nobody
 * chose.
 */
export const MOVE_CHOOSER_ARMING_MS = 350;

/**
 * Opens the move chooser over the scene and calls back once with the choice.
 * Picking a move to forget marks it and asks; only the bar's FORGET button
 * forgets. Escape answers the safe way - un-marks a marked move, otherwise
 * "later" where that is on offer and "do not learn" where it is not - never a
 * forget. Keyboard ownership is `MenuOverlay`'s; the pointer only previews, so
 * a mouse on its way to the button cannot move the mark or the cursor.
 *
 * To a mouse it keeps the one rule every menu keeps (the captain, 28 Nov 2026,
 * `ui/menuDrag.ts`): the NEW move is dragged onto the move it would replace,
 * which marks it and asks - never a forget on release - and a click on a move
 * marks nothing. FORGET, DO NOT LEARN and DECIDE LATER are buttons and click.
 */
export function openMoveChooser(
  scene: Phaser.Scene,
  view: MoveChooserView,
  onChoice: (choice: MoveChoice) => void,
): MenuOverlay {
  let settled = false;
  let chosen: number | null = null;
  const openedAt = performance.now();
  const armed = (): boolean => performance.now() - openedAt >= MOVE_CHOOSER_ARMING_MS;
  const settle = (choice: MoveChoice): void => {
    if (settled || !armed()) {
      return;
    }
    settled = true;
    drag.forget();
    overlay.destroy();
    onChoice(choice);
  };
  const render = (focus: string): void => {
    overlay.root.innerHTML = moveChooserMarkup(view, chosen);
    overlay.focus(focus, '[data-forget]', '[data-decline]');
  };
  // Marking a move keeps the cursor on it: FORGET is a reach of its own. It
  // used to jump to FORGET, so a press that marked and a press after it
  // forgot a move nobody meant to (the overnight critic's Oddish lost its
  // only attack mashing SPACE through a level-up, 25 Nov 2026).
  const mark = (index: number | null): void => {
    const was = chosen;
    chosen = index;
    render(`[data-forget="${index ?? was ?? 0}"]`);
  };
  const overlay: MenuOverlay = new MenuOverlay(scene, `move-chooser-menu${view.beside ? ' side-panel' : ''} pixel-ui wood-floor`, (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      if (chosen !== null) {
        mark(null);
        return;
      }
      settle(view.canDefer ? { kind: 'later' } : { kind: 'decline' });
      return;
    }
    if (overlay.moveCursor(event.key)) {
      event.preventDefault();
    }
  });
  overlay.root.setAttribute('aria-label', 'Learn a move');
  if (view.beside) {
    overlay.onMeasure = () => fitSidePanel(overlay.root);
  }
  overlay.root.addEventListener('click', (event) => {
    const target = (event.target as Element).closest<HTMLElement>('button');
    if (!target) {
      return;
    }
    if (target.dataset.forget !== undefined) {
      // The same press that opened the chooser must not mark a move either;
      // and a mouse marks one by dragging the new move onto it.
      if (armed() && !fromMouse(event)) {
        mark(Number(target.dataset.forget));
      }
    } else if (target.dataset.forgetConfirm !== undefined && chosen !== null) {
      settle({ kind: 'forget', index: chosen });
    } else if (target.dataset.decline !== undefined) {
      settle({ kind: 'decline' });
    } else if (target.dataset.later !== undefined) {
      settle({ kind: 'later' });
    }
  });
  const drag = new MenuDrag({
    accepts: (source, target) => (source.kind === 'move' && target.kind === 'move' ? { ok: true } : null),
    drop: (_source, target) => {
      if (armed()) {
        mark(Number(target.id));
      }
    },
    // Let go on no move: nothing is marked.
    miss: () => {
      if (chosen !== null) {
        mark(null);
      }
    },
  });
  drag.attach(overlay.root);
  // Start on the answer that changes nothing - DECIDE LATER where it is on
  // offer, DO NOT LEARN where it is not - so SPACE pressed on through the lines
  // of a fight can never forget a move: forgetting is two deliberate reaches,
  // to a move and then to FORGET (`tools/playtest/chooserMash.mjs`).
  render(view.canDefer ? '[data-later]' : '[data-decline]');
  return overlay;
}
