import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import type { DeploymentFlow } from '../hub/deploymentFlow';
import type { WindowLight } from './homeClock';
import { goesInMs } from './overTheShoulder';
import { THE_BAG, rescueShown } from './rescueShown';
import { RescueView, type RescueTarget } from './rescueView';

/**
 * Stood at RESCUE, choosing who comes home whatever happens
 * (`rescueShown.ts`): what a key, a click or a finger does on it.
 *
 * LEFT and RIGHT go from one to the next, UP to whoever is on the cap and DOWN
 * to the bag; SPACE does the one thing there is to do with whoever is chosen. A
 * pointer does it straight on whoever it presses. It changes only the hall's own
 * loadout and asks for it to be written down (`keeps`).
 */

/** What the hall does for it. */
export interface RescueHall {
  readonly scene: Phaser.Scene;
  readonly flow: DeploymentFlow;
  you(): { readonly texture: string; readonly headTop: number };
  readonly touch: boolean;
  readonly still: boolean;
  /** How many raids this save has been on. */
  readonly raids: number;
  readonly sky: WindowLight;
  floorPicture(): HTMLCanvasElement | null;
  /** Writes down what has just been chosen. */
  keeps(): void;
  stepsAway(): void;
  team(): void;
  things(): void;
}

/** The keys pressed this frame. */
export interface RescuePresses {
  readonly left: boolean;
  readonly right: boolean;
  readonly up: boolean;
  readonly down: boolean;
  readonly press: boolean;
  readonly back: boolean;
  readonly team: boolean;
  readonly things: boolean;
}

export const NO_RESCUE_PRESSES: RescuePresses = {
  left: false,
  right: false,
  up: false,
  down: false,
  press: false,
  back: false,
  team: false,
  things: false,
};

export class AtRescue {
  private readonly hall: RescueHall;
  private readonly view: RescueView;

  public constructor(hall: RescueHall) {
    this.hall = hall;
    const { scene, still, raids, sky } = hall;
    this.view = new RescueView(
      {
        scene,
        you: () => hall.you(),
        get touch() {
          return hall.touch;
        },
        still,
        goesInMs: goesInMs(raids),
        floor: () => hall.floorPicture(),
        sky,
      },
      rescueShown(hall.flow),
    );
  }

  /** Something it shows has been changed elsewhere: who comes, or what is packed. */
  public refresh(): void {
    this.view.show(rescueShown(this.hall.flow));
  }

  public update(deltaMs: number, pressed: RescuePresses): void {
    this.view.update(deltaMs);
    if (this.leaving) {
      return;
    }
    if (pressed.back) {
      this.away();
    } else if (!this.view.ready) {
      return;
    } else if (pressed.team) {
      this.hall.team();
    } else if (pressed.things) {
      this.hall.things();
    } else if (pressed.press) {
      this.does(this.view.chosen);
    } else if (pressed.left !== pressed.right) {
      this.step(pressed.left ? -1 : 1);
    } else if (pressed.up !== pressed.down) {
      this.turnTo(pressed.up ? rescueShown(this.hall.flow).friends.find(({ rides }) => rides)?.id : THE_BAG);
    }
  }

  /** A click or a tap on it. */
  public press(x: number, y: number): void {
    const target = this.at(x, y);
    if (!target || !this.view.ready) {
      return;
    }
    switch (target.on) {
      case 'choice':
        this.view.choose(target.id);
        this.does(target.id);
        return;
      case 'press':
        this.does(this.view.chosen);
        return;
      case 'back':
        this.away();
        return;
      case 'team':
        this.hall.team();
        return;
      case 'things':
        this.hall.things();
    }
  }

  public at(x: number, y: number): RescueTarget | null {
    return this.leaving ? null : this.view.at(x, y);
  }

  private step(by: -1 | 1): void {
    const { across, chosen } = this.view;
    this.turnTo(across[(across.indexOf(chosen) + by + across.length) % across.length]);
  }

  private turnTo(id: string | undefined): void {
    if (id !== undefined && id !== this.view.chosen && this.view.across.includes(id)) {
      this.view.choose(id);
      audioManager.play('select');
    }
  }

  /** The one thing there is to do with this one. */
  private does(id: string): void {
    const { flow } = this.hall;
    this.view.pressed();
    const answer = id === THE_BAG ? flow.rescueBag() : flow.rescueFriend(id);
    if (answer === 'too-big') {
      // Heard when it lands on them, as it is seen (`RescueView`).
      this.view.tries(id);
      if (this.hall.still) {
        audioManager.play('denied');
      }
      return;
    }
    if (answer === 'no') {
      this.view.pleased(id);
      audioManager.play(id === THE_BAG ? 'select' : 'partnerAppear');
      return;
    }
    audioManager.play(answer === 'up' ? 'select' : 'cancel');
    this.hall.keeps();
    this.refresh();
  }

  private away(): void {
    audioManager.play('cancel');
    this.view.leave();
    this.hall.stepsAway();
  }

  public get leaving(): boolean {
    return this.view.goingOut;
  }

  /** Whether it has gone, and is only to be destroyed. */
  public get left(): boolean {
    return this.view.left;
  }

  /** Whether it hides the hall. */
  public get covers(): boolean {
    return this.view.covers;
  }

  public get goingIn(): { readonly zoom: number; readonly round: number } | null {
    return this.view.goingIn;
  }

  public describeForTest(): unknown {
    return this.view.describeForTest();
  }

  public destroy(): void {
    this.view.destroy();
  }
}
