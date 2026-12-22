import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { RaidOutlook, cycleChoice } from '../hub/raidOutlook';
import { requireInsertion, type RunInsertionId } from '../run/runGeneration';
import type { WorldMapId } from '../worldMap';
import type { ArenaDiveView } from './arenaDiveView';
import type { ArenaKit } from './arenaKit';
import { edgeShown, edgeWays, type EdgeFloor } from './edgeShown';
import { goesInMs, pressJumps, type EdgeRow } from './overTheShoulder';
import { OverTheShoulderView, type EdgeTarget } from './overTheShoulderView';

/**
 * Stood at the pit's edge about to jump: the view over the player's shoulder
 * (`overTheShoulderView.ts`), and what a key, a click or a finger does on it.
 *
 * Left and Right change whatever has the gold arrows, which is the way in until
 * UP goes on to what the raid is for and then to its sky; DOWN comes back, and
 * off the last of them steps away, as BACK does. SPACE jumps, from anywhere on
 * it, but never as one of a run of presses (`pressJumps`). A pointer presses the
 * things themselves. It changes only the hall's own choices (`ArenaKit`) and
 * starts nothing itself: the hall is asked to.
 */

/** What the hall does for it. */
export interface EdgeHall {
  readonly scene: Phaser.Scene;
  readonly kit: ArenaKit;
  /** How the player is drawn, and the row of their frame their head starts at. */
  you(): { readonly texture: string; readonly headTop: number };
  /** Whether they stand on the runner, in the gate, rather than along the rail. */
  readonly onTheCarpet: boolean;
  /** Whether it is being played by finger now. */
  readonly touch: boolean;
  readonly still: boolean;
  /** How many raids this save has been on. */
  readonly raids: number;
  /** Lays this map at the bottom of the pit: a way in may be on somebody's own map. */
  lay(mapId: WorldMapId): void;
  floor(): EdgeFloor;
  floorPicture(): HTMLCanvasElement | null;
  /** Over the edge, with what is chosen. */
  jumps(): void;
  stepsAway(): void;
  team(): void;
  things(): void;
}

/** The keys pressed this frame. */
export interface EdgePresses {
  readonly left: boolean;
  readonly right: boolean;
  readonly up: boolean;
  readonly down: boolean;
  readonly jump: boolean;
  readonly back: boolean;
  readonly team: boolean;
  readonly things: boolean;
}

export class AtTheEdge {
  private readonly hall: EdgeHall;
  private readonly view: OverTheShoulderView;
  /** Since the last press of a key or a finger that jumps: a view that opens by itself is opened by none. */
  private sincePressMs = 0;

  public constructor(hall: EdgeHall) {
    this.hall = hall;
    const { scene, onTheCarpet, still, raids } = hall;
    this.view = new OverTheShoulderView(
      {
        scene,
        you: () => hall.you(),
        onTheCarpet,
        get touch() {
          return hall.touch;
        },
        still,
        goesInMs: goesInMs(raids),
        floor: () => hall.floorPicture(),
      },
      edgeShown(hall.kit, hall.floor()),
    );
  }

  /** Something it shows has been changed elsewhere: who comes, or what is packed. */
  public refresh(): void {
    this.view.show(edgeShown(this.hall.kit, this.hall.floor()));
  }

  public update(deltaMs: number, pressed: EdgePresses): void {
    this.sincePressMs += deltaMs;
    this.view.update(deltaMs);
    if (this.leaving) {
      return;
    }
    if (pressed.back) {
      this.away();
    } else if (pressed.team) {
      this.hall.team();
    } else if (pressed.things) {
      this.hall.things();
    } else if (pressed.jump) {
      this.pressJump();
    } else if (pressed.left !== pressed.right) {
      this.step(this.view.row, pressed.left ? -1 : 1);
    } else if (pressed.up !== pressed.down) {
      this.turnTo(pressed.up ? 1 : -1);
    }
  }

  /** A click or a tap on it. */
  public press(x: number, y: number): void {
    if (this.leaving) {
      return;
    }
    const target = this.view.at(x, y);
    if (!target || (target.on === 'team' && !pressJumps(this.view.readyMs, this.sincePressMs))) {
      // A finger mashing where JUMP is about to be drawn has pressed, as a key has, and it opens nobody's list either.
      this.sincePressMs = 0;
      return;
    }
    switch (target.on) {
      case 'jump':
        this.pressJump();
        return;
      case 'back':
        this.away();
        return;
      case 'team':
        this.hall.team();
        return;
      case 'light':
        this.land(target.id as RunInsertionId);
        return;
      default:
        this.view.choose(target.on);
        this.step(target.on, target.by);
    }
  }

  /** What a pointer is resting on, if it does anything. */
  public at(x: number, y: number): EdgeTarget | null {
    return this.leaving ? null : this.view.at(x, y);
  }

  private pressJump(): void {
    const since = this.sincePressMs;
    this.sincePressMs = 0;
    if (!pressJumps(this.view.readyMs, since)) {
      return;
    }
    this.view.pressed();
    this.hall.jumps();
  }

  private turnTo(by: -1 | 1): void {
    const { rows, row } = this.view;
    const next = rows[rows.indexOf(row) + by];
    if (next) {
      this.view.choose(next);
      audioManager.play('select');
    } else if (by < 0) {
      this.away();
    }
  }

  private step(row: EdgeRow, by: -1 | 1): void {
    const { kit } = this.hall;
    const outlook = new RaidOutlook(kit.game, kit.picks);
    if (row === 'place') {
      const ways = edgeWays(kit).map(({ id }) => id);
      if (ways.length > 1) {
        this.land(cycleChoice(ways, kit.flow.insertionId, by));
      }
      return;
    }
    if (!this.view.rows.includes(row)) {
      return;
    }
    kit.picks = row === 'goal' ? outlook.aimStepped(kit.flow.insertionId, by) : outlook.skyStepped(by);
    audioManager.play('select');
    this.refresh();
  }

  private land(id: RunInsertionId): void {
    const { kit } = this.hall;
    kit.flow.chooseInsertion(id);
    this.hall.lay(requireInsertion(id).mapId);
    audioManager.play('select');
    this.refresh();
  }

  /** Not yet: back out to the hall. */
  private away(): void {
    audioManager.play('cancel');
    this.putDown();
    this.hall.stepsAway();
  }

  /** The view goes back to the hall's own, with nothing said of it. */
  public putDown(): void {
    this.view.leave();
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

  /** A frame of the jump from it, until everybody is over. */
  public leap(elapsedMs: number, deltaMs: number, dive: ArenaDiveView): void {
    this.view.leap(elapsedMs, deltaMs, dive);
  }

  public describeForTest(): unknown {
    return this.view.describeForTest();
  }

  public destroy(): void {
    this.view.destroy();
  }
}
