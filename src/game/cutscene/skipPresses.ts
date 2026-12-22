import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { FEEDBACK_KEY, MUTE_KEY } from '../input/keyBindings';

/**
 * The one way out of anything that plays by itself: any key, or a tap. Asked by
 * THE RAID ARENA's trailer and by every film, so the two can never disagree
 * about what a press is.
 *
 * A held key is the one that got the player here. F is the FEEDBACK key on every
 * screen and N the sound, so those two do what they always do and it plays on.
 */
export function isSkipKey(event: Pick<KeyboardEvent, 'key' | 'repeat'>): boolean {
  return !event.repeat && ![FEEDBACK_KEY, MUTE_KEY].includes(event.key.toUpperCase());
}

/** Calls `skip` on every press that means it, until the scene shuts down. */
export function onSkipPress(scene: Phaser.Scene, skip: () => void): void {
  const onKey = (event: KeyboardEvent) => {
    if (isSkipKey(event)) {
      skip();
    } else if (!event.repeat && event.key.toUpperCase() === MUTE_KEY) {
      audioManager.toggleMute();
    }
  };
  scene.input.keyboard?.on('keydown', onKey);
  scene.input.on('pointerdown', skip);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.input.keyboard?.off('keydown', onKey);
    scene.input.off('pointerdown', skip);
  });
}
