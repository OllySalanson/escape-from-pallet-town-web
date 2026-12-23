import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { heardBetween, pouredMs, TICKET, ticketsAt, type Pouring } from '../feel/ticketsPour';
import { prefersReducedMotion } from './reducedMotion';

const EDGE = 0x986808;
const GOLD = 0xf8d040;
const LIGHT = 0xfff0a0;
const SHADE = 0xd8a020;

/**
 * Draws the tickets running out from under a result card (`feel/ticketsPour.ts`)
 * for as long as the card is up: the one drawing given back is one of the
 * card's parts, and taken down with them it stops. `landed` is told how many are
 * down each time that changes.
 */
export function pourTickets(scene: Phaser.Scene, pour: Pouring, depth: number, landed: (count: number) => void): Phaser.GameObjects.Graphics {
  const strip = scene.add.graphics().setScrollFactor(0).setDepth(depth);
  const done = pouredMs(pour);
  let ms = prefersReducedMotion() ? done : 0;
  let down = -1;
  const draw = (): void => {
    const now = ticketsAt(pour, ms);
    strip.clear();
    for (const { x, y, height, lies } of now.tickets) {
      const left = x - TICKET.width / 2;
      strip.fillStyle(EDGE, 1).fillRect(left, y, TICKET.width, height);
      strip.fillStyle(lies ? SHADE : GOLD, 1).fillRect(left + 1, y + (lies ? 1 : 0), TICKET.width - 2, height - 1);
      if (lies) {
        strip.fillStyle(GOLD, 1).fillRect(left + 1, y, TICKET.width - 2, 1);
      } else if (height > 5) {
        // A light along the top, a star in the middle, and the bite out of each end.
        strip.fillStyle(LIGHT, 1).fillRect(left + 2, y + 1, TICKET.width - 4, 1);
        strip.fillStyle(EDGE, 1).fillRect(x - 1, y + 3, 2, 4).fillRect(x - 2, y + 4, 4, 2);
        strip.fillRect(left + 1, y + 4, 1, 2).fillRect(left + TICKET.width - 2, y + 4, 1, 2);
      }
    }
    if (now.landed !== down) {
      down = now.landed;
      landed(down);
    }
  };
  const run = (_time: number, deltaMs: number): void => {
    if (ms >= done) {
      return;
    }
    const was = ms;
    ms = Math.min(done, ms + deltaMs);
    const heard = heardBetween(pour, was, ms);
    if (heard) {
      audioManager.play(heard);
    }
    draw();
  };
  draw();
  scene.events.on('update', run);
  strip.once('destroy', () => scene.events.off('update', run));
  return strip;
}
