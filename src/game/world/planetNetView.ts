import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import type { GridPosition } from '../movement/gridMovement';
import { TILE_SIZE } from '../worldMap';
import { FIGURE_BAND, WATCH_SHADING_DEPTH, atRow } from './depths';
import { middleOf, netHops } from './planetBell';
import { IN_THE_AIR } from './planetLaunchView';
import {
  NET_FRAMES,
  NET_GOES_AT_MS,
  NET_LANDS_AT_MS,
  NET_LIFTS_AT_MS,
  PLANET_NET_CELL,
  PLANET_NET_TEXTURE,
  netLifted,
  netLyingOn,
  netOver,
  netThrown,
  struggle,
} from './planetNet';

/** Slung over the pair of them; seen, and so thrown; let go of, when they run for it; beaten, and off them; or lying where it was dropped. */
type Doing = 'slung' | 'thrown' | 'dropped' | 'beaten' | 'lying';
const DROPS_MS = 260;
/** On the ground: under what lies there to be picked up, and under everybody. */
const ON_THE_GROUND = WATCH_SHADING_DEPTH + 0.05;

export interface PlanetNetOptions {
  readonly stands: readonly [GridPosition, GridPosition];
  /** The two of them as the raid stands them, shaken about while they are in it. */
  readonly people: () => readonly (Phaser.GameObjects.Sprite | undefined)[];
  /** Where it is dropped, or has been. */
  readonly landsOn: GridPosition;
  /** Beaten, what it goes over: the bell, if it is still there (`planetBell.ts`). */
  readonly hooks?: GridPosition;
  readonly doing: 'slung' | 'beaten' | 'lying';
  readonly still: boolean;
}

/** TEAM PLANET's net, as the raid draws it (`planetNet.ts`): theirs, then on them, and then gone with them, or on the ground for the rest of the raid if they had to run. */
export class PlanetNetView {
  private readonly scene: Phaser.Scene;
  private readonly options: PlanetNetOptions;
  private readonly net: Phaser.GameObjects.Sprite;
  private readonly poles: Phaser.GameObjects.Sprite;
  private doing: Doing;
  private ms = 0;

  public constructor(scene: Phaser.Scene, options: PlanetNetOptions) {
    this.scene = scene;
    this.options = options;
    this.doing = options.doing;
    const { x, y } = netOver(options.stands);
    this.poles = scene.add.sprite(x, y, PLANET_NET_TEXTURE, NET_FRAMES.poles).setOrigin(0, 0);
    this.net = scene.add.sprite(x, y, PLANET_NET_TEXTURE, NET_FRAMES.slung).setOrigin(0, 0);
    this.draw();
  }

  public get sprites(): readonly Phaser.GameObjects.Sprite[] {
    return this.doing === 'lying' ? [] : [this.net].filter((sprite) => sprite.visible);
  }

  /** They have seen the player, or been spoken to: up it goes. */
  public throwIt(): void {
    if (this.doing === 'slung') {
      this.doing = 'thrown';
      this.ms = 0;
    }
  }

  /** They have been robbed from behind: it is left where they stood. */
  public drop(): void {
    this.doing = 'dropped';
    this.ms = 0;
  }

  public update(deltaMs: number): void {
    if (this.doing === 'lying' || this.doing === 'slung') {
      return;
    }
    const before = this.ms;
    this.ms += deltaMs;
    const passes = (at: number): boolean => before < at && this.ms >= at;
    if (this.doing === 'thrown') {
      if (passes(NET_GOES_AT_MS)) {
        audioManager.play('ledgeHop');
      }
      if (passes(NET_LANDS_AT_MS)) {
        audioManager.play('landThud');
      }
    } else if (this.doing === 'dropped' && passes(DROPS_MS)) {
      audioManager.play('landThud');
      this.doing = 'lying';
    }
    this.draw();
  }

  private draw(): void {
    const { stands, landsOn, still } = this.options;
    const { doing, ms } = this;
    const over = netOver(stands);
    const row = atRow(FIGURE_BAND, Math.max(stands[0].y, stands[1].y)) + 0.0004;
    this.poles.setVisible(doing === 'slung' || doing === 'thrown' || (doing === 'beaten' && ms < NET_LIFTS_AT_MS)).setDepth(row);
    if (doing === 'lying') {
      const at = netLyingOn(landsOn);
      this.net.setVisible(true).setFrame(NET_FRAMES.spread).setPosition(at.x, at.y).setDepth(ON_THE_GROUND);
    } else if (doing === 'slung') {
      this.net.setDepth(row - 0.0001);
    } else if (doing === 'thrown') {
      this.drawThrown(over, row);
    } else if (doing === 'dropped') {
      const at = netLyingOn(landsOn);
      const share = still ? 1 : Math.min(1, ms / DROPS_MS) ** 2;
      this.net.setFrame(NET_FRAMES.spread).setPosition(at.x, Math.round(over.y + (at.y - over.y) * share)).setDepth(ON_THE_GROUND);
    } else {
      this.drawBeaten(over, row);
    }
  }

  private drawThrown(over: { readonly x: number; readonly y: number }, row: number): void {
    const { ms } = this;
    const up = this.options.still ? undefined : netThrown(ms);
    if (ms < NET_GOES_AT_MS || (up === undefined && ms < NET_LANDS_AT_MS)) {
      return;
    }
    if (up !== undefined) {
      this.net.setFrame(NET_FRAMES.spread).setPosition(over.x, over.y - up).setDepth(IN_THE_AIR);
      return;
    }
    this.drawOnThem(over, row, ms - NET_LANDS_AT_MS);
  }

  /** Down on them, and whichever way it bulges they have gone. */
  private drawOnThem(over: { readonly x: number; readonly y: number }, row: number, since: number): void {
    const { stands, people, still } = this.options;
    const way = still ? 0 : struggle(since);
    this.net.setVisible(true).setFrame(NET_FRAMES.down[way]).setPosition(over.x, over.y).setDepth(row + 0.0001);
    people().forEach((person, who) => person?.setX(stands[who].x * TILE_SIZE + (still ? 0 : way === 0 ? -1 : 1)));
  }

  private drawBeaten(over: { readonly x: number; readonly y: number }, row: number): void {
    const { ms } = this;
    const { hooks, still } = this.options;
    if (ms < NET_LIFTS_AT_MS) {
      this.drawOnThem(over, row, ms);
      return;
    }
    const half = PLANET_NET_CELL / 2;
    const lifted = netLifted(ms);
    const at = still
      ? undefined
      : hooks
        ? netHops(ms, { x: over.x + half, y: over.y + half }, middleOf(hooks))
        : lifted === undefined
          ? undefined
          : { x: over.x + half, y: over.y + half - lifted };
    this.net.setVisible(at !== undefined).setFrame(NET_FRAMES.spread).setDepth(IN_THE_AIR);
    if (at) {
      this.net.setPosition(at.x - half, at.y - half);
    }
  }

  public destroy(): void {
    this.net.destroy();
    this.poles.destroy();
  }
}
