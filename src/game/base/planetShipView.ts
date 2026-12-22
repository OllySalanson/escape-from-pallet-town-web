import type Phaser from 'phaser';
import { iconTextureKey } from '../ui/icons';
import { followerTextureKey, partnerFrame } from './partner';
import { PIKACHU_TAKEN, PLANET_SHIP, PLANET_SHIP_TEXTURE, PLANET_THINGS_TEXTURE, RIDING, RING_STARTS_MS, stillTaken, thingOnRing } from './planetHeist';

/** How far round the ring has turned: one ship, wherever it is drawn, so the hall drawn afresh or seen over a shoulder has it turn on. */
let ringMs = RING_STARTS_MS;

/**
 * TEAM PLANET's ship with the town's things going round its ring, those that
 * are not home yet (`planetHeist.ts`): down in the pit (`planetHeistView.ts`),
 * and out over the vale as a new game's first jump is about to go after it
 * (`overTheShoulderView.ts`).
 */
export class PlanetShipView {
  public readonly container: Phaser.GameObjects.Container;
  private readonly still: boolean;
  private readonly hull: Phaser.GameObjects.Image;
  private readonly ring: { readonly back: Phaser.GameObjects.Image; readonly front: Phaser.GameObjects.Image };
  /** The town's things still on the ring, each at its place round it, as its icon - PIKACHU as he walks - and as the small picture of it far off. */
  private readonly things: readonly { readonly place: number; readonly near: Phaser.GameObjects.Image; readonly far: Phaser.GameObjects.Image }[];

  public constructor(scene: Phaser.Scene, still: boolean, missionsHome: number) {
    this.still = still;
    cutShip(scene);
    const image = (texture: string, frame?: string | number): Phaser.GameObjects.Image => scene.add.image(0, 0, texture, frame).setOrigin(0.5, 0.5);
    this.ring = { back: image(PLANET_SHIP_TEXTURE, 'near.back'), front: image(PLANET_SHIP_TEXTURE, 'near.front') };
    this.hull = image(PLANET_SHIP_TEXTURE, 'near.hull');
    this.things = RIDING.flatMap((thing) =>
      stillTaken(thing, missionsHome)
        ? [
            {
              place: thing.place,
              near: thing.name === PIKACHU_TAKEN.species ? image(followerTextureKey(PIKACHU_TAKEN.species), partnerFrame('down', 0)) : image(iconTextureKey(thing.name)),
              far: image(PLANET_THINGS_TEXTURE, thing.name),
            },
          ]
        : [],
    );
    this.container = scene.add.container(0, 0, [this.ring.back, this.hull, this.ring.front, ...this.things.flatMap(({ near, far }) => [near, far])]);
  }

  /** The ring goes round for a frame, on the ship as near as it is. */
  public turn(deltaMs: number, size: 'near' | 'far'): void {
    ringMs += this.still ? 0 : deltaMs;
    this.ring.back.setFrame(`${size}.back`);
    this.hull.setFrame(`${size}.hull`);
    this.ring.front.setFrame(`${size}.front`);
    this.things.forEach((thing) => {
      const at = thingOnRing(thing.place, ringMs, size);
      for (const each of ['near', 'far'] as const) {
        thing[each].setVisible(each === size);
      }
      const shown = thing[size].setPosition(at.x, at.y);
      if (at.front) {
        this.container.bringToTop(shown);
      } else {
        this.container.sendToBack(shown);
        this.container.sendToBack(this.ring.back);
      }
    });
  }

  /** How long the ring has been going round: what the ship bobs by. */
  public get turnedMs(): number {
    return ringMs;
  }

  public destroy(): void {
    this.container.destroy();
  }
}

/** Names the ship's frames on its sheet, and the small things' on theirs, once a texture. */
function cutShip({ textures }: Phaser.Scene): void {
  const name = (texture: string, frame: string, cut: { readonly x: number; readonly y: number; readonly width: number; readonly height: number }): void => {
    const sheet = textures.get(texture);
    if (!sheet.has(frame)) {
      sheet.add(frame, 0, cut.x, cut.y, cut.width, cut.height);
    }
  };
  for (const size of ['near', 'far'] as const) {
    for (const part of ['back', 'hull', 'front'] as const) {
      name(PLANET_SHIP_TEXTURE, `${size}.${part}`, PLANET_SHIP[size][part]);
    }
  }
  for (const { name: thing, small } of RIDING) {
    name(PLANET_THINGS_TEXTURE, thing, small);
  }
}
