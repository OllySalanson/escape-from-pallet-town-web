import Phaser from 'phaser';

const COLOUR_DRAIN = 'ColourDrain';
/** The most circles of the picture that keep their colour: the player and three ways out. */
const KEPT_CIRCLES = 4;

const FRAGMENT = `
#define SHADER_NAME COLOUR_DRAIN_FS
precision mediump float;
uniform sampler2D uMainSampler;
uniform float uGone;
uniform vec2 uSize;
uniform vec4 uPlate;
uniform vec3 uKept[${KEPT_CIRCLES}];
varying vec2 outTexCoord;
void main() {
  vec4 colour = texture2D(uMainSampler, outTexCoord);
  vec2 at = floor(vec2(outTexCoord.x, 1.0 - outTexCoord.y) * uSize) + 0.5;
  float kept = 0.0;
  for (int i = 0; i < ${KEPT_CIRCLES}; i += 1) {
    kept = max(kept, 1.0 - smoothstep(uKept[i].z * 0.5, uKept[i].z, distance(at, uKept[i].xy) + 0.01));
  }
  kept = floor(kept * 4.0 + 0.5) / 4.0;
  if (at.x > uPlate.x && at.y > uPlate.y && at.x < uPlate.z && at.y < uPlate.w) kept = 1.0;
  float grey = dot(colour.rgb, vec3(0.299, 0.587, 0.114));
  gl_FragColor = vec4(mix(colour.rgb, vec3(grey), uGone * (1.0 - kept)), colour.a);
}`;

/** On the screen, in game pixels. */
export interface KeptCircle {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

export interface KeptPlate {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

interface DrainPipeline extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
  gone: number;
  size: readonly [number, number];
  plate: readonly [number, number, number, number];
  kept: number[];
}

/** Made when it is first wanted, never as this file is read: there may be no WebGL to make it with. */
function drainPipelineClass(): new (game: Phaser.Game) => DrainPipeline {
  return class extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline implements DrainPipeline {
    public gone = 0;
    public size: readonly [number, number] = [1, 1];
    public plate: readonly [number, number, number, number] = [0, 0, 0, 0];
    public kept: number[] = [];

    constructor(game: Phaser.Game) {
      super({ game, name: COLOUR_DRAIN, renderTarget: true, fragShader: FRAGMENT });
    }

    public onPreRender(): void {
      this.set1f('uGone', this.gone);
      this.set2f('uSize', this.size[0], this.size[1]);
      this.set4f('uPlate', this.plate[0], this.plate[1], this.plate[2], this.plate[3]);
      this.set3fv('uKept', this.kept);
    }
  };
}

/**
 * Takes the colour out of everything a camera draws but a few circles and a
 * plate (`feel/lastSeconds.ts` says when, and how much). One pass over the
 * picture at the game's own size, and none at all while nothing is gone.
 */
export class ColourDrain {
  private on = false;

  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  render(gone: number, kept: readonly KeptCircle[], plate: KeptPlate | null): void {
    const camera = this.scene.cameras.main;
    const renderer = this.scene.game?.renderer;
    // The canvas renderer has no shaders: there the world keeps its colours.
    if (!renderer || !('pipelines' in renderer) || !renderer.pipelines) {
      return;
    }
    const { pipelines } = renderer;
    if (gone <= 0) {
      if (this.on) {
        camera.removePostPipeline(COLOUR_DRAIN);
        this.on = false;
      }
      return;
    }
    if (!this.on) {
      if (!pipelines.postPipelineClasses.has(COLOUR_DRAIN)) {
        pipelines.addPostPipeline(COLOUR_DRAIN, drainPipelineClass());
      }
      camera.setPostPipeline(COLOUR_DRAIN);
      this.on = true;
    }
    const found = camera.getPostPipeline(COLOUR_DRAIN) as DrainPipeline | DrainPipeline[];
    const pipeline = Array.isArray(found) ? found[0] : found;
    if (!pipeline) {
      return;
    }
    pipeline.gone = gone;
    pipeline.size = [this.scene.scale.width, this.scene.scale.height];
    pipeline.plate = plate ? [plate.x, plate.y, plate.x + plate.width, plate.y + plate.height] : [0, 0, 0, 0];
    pipeline.kept = Array.from({ length: KEPT_CIRCLES }, (_circle, index) => kept[index] ?? { x: -9999, y: -9999, radius: 1 }).flatMap(({ x, y, radius }) => [x, y, radius]);
  }
}
