import { describe, expect, it, vi } from 'vitest';
import { ignorePressBegunElsewhere } from './pressBegan';

/** A screen's root, with a button's own handler hearing what gets past. */
function screen() {
  const root = new EventTarget();
  ignorePressBegunElsewhere(root as unknown as HTMLElement);
  const pressed = vi.fn();
  root.addEventListener('mousedown', pressed);
  root.addEventListener('click', pressed);
  const send = (type: string, detail = 1): Event => {
    const event = new CustomEvent(type, { detail, cancelable: true });
    root.dispatchEvent(event);
    return event;
  };
  return { send, pressed };
}

describe('a finger that opened a screen lifting over it', () => {
  it('presses nothing on it, and takes no cursor', () => {
    const { send, pressed } = screen();
    expect(send('mousedown').defaultPrevented).toBe(true);
    expect(send('click').defaultPrevented).toBe(true);
    expect(pressed).not.toHaveBeenCalled();
  });

  it('leaves every press that began on the screen alone', () => {
    const { send, pressed } = screen();
    send('pointerdown');
    expect(send('mousedown').defaultPrevented).toBe(false);
    expect(send('click').defaultPrevented).toBe(false);
    expect(pressed).toHaveBeenCalledTimes(2);
  });

  it('never stops a key, whose press has no pointer to have begun', () => {
    const { send, pressed } = screen();
    send('click', 0);
    expect(pressed).toHaveBeenCalledTimes(1);
  });
});
