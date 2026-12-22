import type Phaser from 'phaser';
import type { GridPosition } from '../movement/gridMovement';
import { audioManager } from '../audio/AudioManager';
import { FLOOR_FURNITURE_DEPTH } from '../world/depths';
import { GATE_BOX, GATE_FRAMES, GATE_PASSABLE, gateSwing, gateTint, gateWantsOpen, isGateTile, paintGateLeaves } from './railGate';

const GATE_TEXTURE = 'arena-rail-gate';

/** THE RAID ARENA's gate on the screen: its two leaves, over the pit and behind its posts (`railGate.ts`). */
export class RailGateView {
  private readonly image: Phaser.GameObjects.Image;
  private readonly still: boolean;
  private swing: number;
  private wantsOpen = false;
  /** How far it has come up into the hall's light from standing behind the balls of a new game: 1 is all the way. */
  private waking: number;

  /**
   * `shut` is a new game with its partner still to choose, or chosen this moment: it opens on them. `waits` is
   * somebody still to be seen before the next raid (`firstChapter.ts`). Anybody else already at the rail - home
   * from a raid, CONTINUE - finds it open.
   */
  public constructor(scene: Phaser.Scene, still: boolean, player: GridPosition, shut: boolean, waits: boolean) {
    this.still = still;
    this.wantsOpen = !shut && !waits && gateWantsOpen(player);
    this.swing = this.wantsOpen ? 1 : 0;
    this.waking = shut ? 0 : 1;
    if (!scene.textures.exists(GATE_TEXTURE)) {
      paintFrames(scene);
    }
    this.image = scene.add.image(GATE_BOX.left, GATE_BOX.top, GATE_TEXTURE, this.frame).setOrigin(0, 0).setDepth(FLOOR_FURNITURE_DEPTH);
  }

  private get frame(): number {
    return Math.round(this.swing * (GATE_FRAMES - 1));
  }

  /** Whether the shut gate is in the way on this tile. */
  public blocks(tile: GridPosition): boolean {
    return isGateTile(tile) && this.swing < GATE_PASSABLE;
  }

  /** `choosing` is a new game with its partner still to choose, and `waits` somebody still to be seen: the two times the gate stays shut. `stone` is the hall stone's light. */
  public update(deltaMs: number, player: GridPosition, choosing: boolean, waits: boolean, stone: number): void {
    const wanted = !choosing && !waits && gateWantsOpen(player);
    if (wanted && !this.wantsOpen && this.swing < 0.5) {
      audioManager.play('arenaDoors');
    }
    this.wantsOpen = wanted;
    this.swing = gateSwing(this.swing, wanted, this.still ? Number.POSITIVE_INFINITY : deltaMs);
    this.waking = choosing ? 0 : gateSwing(this.waking, true, this.still ? Number.POSITIVE_INFINITY : deltaMs);
    this.image.setFrame(this.frame).setTint(gateTint(stone, this.waking));
  }

  public destroy(): void {
    this.image.destroy();
  }
}

/** Every step of the swing, side by side on one sheet. */
function paintFrames(scene: Phaser.Scene): void {
  const { width, height } = GATE_BOX;
  const canvas = scene.textures.createCanvas(GATE_TEXTURE, width * GATE_FRAMES, height);
  if (!canvas) {
    return;
  }
  for (let frame = 0; frame < GATE_FRAMES; frame += 1) {
    const pixels = canvas.context.createImageData(width, height);
    paintGateLeaves(
      (x, y, ink) => {
        if (x >= 0 && y >= 0 && x < width && y < height) {
          pixels.data.set([ink[0], ink[1], ink[2], 255], (y * width + x) * 4);
        }
      },
      frame / (GATE_FRAMES - 1),
    );
    canvas.context.putImageData(pixels, frame * width, 0);
    canvas.add(frame, 0, frame * width, 0, width, height);
  }
  canvas.refresh();
}
