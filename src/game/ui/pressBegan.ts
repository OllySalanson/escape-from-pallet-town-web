/**
 * A press is this screen's only when it began on it.
 *
 * The phone's pad opens a screen as the finger goes down, and a screen that
 * takes the whole phone is then drawn under that finger. When it lifts, the
 * browser calls it a press on whatever lies there now: BAG opened with a thing
 * chosen the player had not touched, and with PUT IN BAG there it would have
 * packed one (BAG's phone film, 22 Dec 2026). So until a finger or a button has
 * gone down on the screen itself, a press on it is nobody's. A key's press has
 * no pointer (`detail` is 0) and is always meant.
 */
export function ignorePressBegunElsewhere(root: HTMLElement): void {
  let began = false;
  root.addEventListener('pointerdown', () => { began = true; }, true);
  const refuse = (event: MouseEvent): void => {
    if (!began && event.detail > 0) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  };
  root.addEventListener('mousedown', refuse, true);
  root.addEventListener('click', refuse, true);
}
