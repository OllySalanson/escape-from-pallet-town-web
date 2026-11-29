import { audioManager } from '../audio/AudioManager';
import { MenuDrag } from './menuDrag';
import { putUpPixelStatus } from './pixelUi';

/**
 * The one mouse rule (the captain, 28 Nov 2026, `ui/menuDrag.ts`) for the
 * harbour games' "who plays" lists - Berry Picking, the Field-Move Course,
 * Pokémon Jump, the Derby and the Fishing Derby: a row is dragged onto the
 * line-up over the list to play (`pickerLineUp`), and one playing is dragged
 * back onto the list to sit out; a click on a row chooses nobody.
 *
 * The rows already say what this needs: `is-selected` on one playing, and on
 * one that cannot, `aria-disabled` and its own help line saying why - which is
 * what a drop onto the line-up is refused with.
 */
export interface PickerDragHost {
  /**
   * More than one plays, so one playing can be taken back out: dragged back
   * onto the list, its row is pressed again. A list of one is changed by
   * choosing another.
   */
  readonly many: boolean;
}

/**
 * A drop presses the row itself - `click()` from code is no mouse's, so it
 * reaches the row's own handler, the very one ENTER presses.
 */
export function pickerDrag(host: PickerDragHost): MenuDrag {
  return new MenuDrag({
    accepts: (source, target) => {
      if (source.kind !== 'player') {
        return null;
      }
      const playing = source.element.classList.contains('is-selected');
      if (target.kind === 'lineup') {
        if (playing) {
          return null;
        }
        return source.element.getAttribute('aria-disabled') === 'true'
          ? { ok: false, why: source.element.dataset.help }
          : { ok: true };
      }
      return target.kind === 'list' && playing && host.many ? { ok: true } : null;
    },
    drop: (source) => source.element.click(),
    // Said on the screen's own status line, without drawing it again.
    refuse: (source, _target, why) => {
      audioManager.play('denied');
      const root = source.element.closest<HTMLElement>('.pixel-ui');
      if (root && why) {
        putUpPixelStatus(root, why);
      }
    },
    miss: () => audioManager.play('denied'),
  });
}
