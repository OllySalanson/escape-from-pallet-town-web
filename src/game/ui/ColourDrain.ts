import Phaser from 'phaser';
import type { PaintedCorner } from './RaidHud';

const COLOUR_DRAIN = 'ColourDrain';
/** The most circles of the picture that keep their colour: the player and three ways out. */
const KEPT_CIRCLES = 4;
/** The most papers beside the clock: its own, its words', BLUE's Pokémon's and what the compass is after. */
const KEPT_PAPERS = 4;

const FRAGMENT = `
#define SHADER_NAME COLOUR_DRAIN_FS
precision mediump float;
uniform sampler2D uMainSampler;
uniform float uGone;
uniform vec2 uSize;
uniform vec4 uPapers[${KEPT_PAPERS}];
uniform vec4 uThrough[${KEPT_PAPERS}];
uniform vec3 uDial;
uniform float uUnit;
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
  vec3 laid = vec3(0.0);
  for (int i = 0; i < ${KEPT_PAPERS}; i += 1) {
    vec2 edge = min(at - uPapers[i].xy, uPapers[i].zw - at);
    if (min(edge.x, edge.y) > 0.0 && max(edge.x, edge.y) > uUnit) {
      if (uThrough[i].a > 0.0) laid = uThrough[i].rgb; else kept = 1.0;
    }
  }
  vec2 cell = floor((at - uDial.xy) / uUnit);
  if (uDial.z > 0.0 && distance(cell, vec2(uDial.z)) <= uDial.z + 0.5) kept = 1.0;
  float grey = dot(colour.rgb - laid, vec3(0.299, 0.587, 0.114));
  gl_FragColor = vec4(mix(colour.rgb, laid + vec3(grey), uGone * (1.0 - kept)), colour.a);
}`;

/** On the screen, in game pixels. */
export interface KeptCircle {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

interface DrainPipeline extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
  gone: number;
  size: readonly [number, number];
  papers: number[];
  through: number[];
  dial: readonly [number, number, number];
  unit: number;
  kept: number[];
}

/** Made when it is first wanted, never as this file is read: there may be no WebGL to make it with. */
function drainPipelineClass(): new (game: Phaser.Game) => DrainPipeline {
  return class extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline implements DrainPipeline {
    public gone = 0;
    public size: readonly [number, number] = [1, 1];
    public papers: number[] = [];
    public through: number[] = [];
    public dial: readonly [number, number, number] = [0, 0, -1];
    public unit = 1;
    public kept: number[] = [];

    constructor(game: Phaser.Game) {
      super({ game, name: COLOUR_DRAIN, renderTarget: true, fragShader: FRAGMENT });
    }

    public onPreRender(): void {
      this.set1f('uGone', this.gone);
      this.set2f('uSize', this.size[0], this.size[1]);
      this.set4fv('uPapers', this.papers);
      this.set4fv('uThrough', this.through);
      this.set3f('uDial', this.dial[0], this.dial[1], this.dial[2]);
      this.set1f('uUnit', this.unit);
      this.set3fv('uKept', this.kept);
    }
  };
}

/**
 * Takes the colour out of everything a camera draws but a few circles, and the
 * clock and what stands with it, each to its own edge: one box round them all left
 * a bright piece of the map beside the compass (two new players, 22 Dec 2026).
 * `feel/lastSeconds.ts` says when, and how much. One pass over the
 * picture at the game's own size, and none at all while nothing is gone.
 */
export class ColourDrain {
  private pipeline: DrainPipeline | undefined;

  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  render(gone: number, kept: readonly KeptCircle[], corner: PaintedCorner | null): void {
    const camera = this.scene.cameras.main;
    const renderer = this.scene.game?.renderer;
    // The canvas renderer has no shaders: there the world keeps its colours.
    if (!renderer || !('pipelines' in renderer) || !renderer.pipelines) {
      return;
    }
    const { pipelines } = renderer;
    if (gone <= 0) {
      // Left on the camera with nothing to do. A new one draws nothing in its first
      // frame, so one taken off and put back was a frame of the whole valley in colour.
      if (this.pipeline) {
        this.pipeline.active = false;
      }
      return;
    }
    if (!this.pipeline) {
      if (!pipelines.postPipelineClasses.has(COLOUR_DRAIN)) {
        pipelines.addPostPipeline(COLOUR_DRAIN, drainPipelineClass());
      }
      camera.setPostPipeline(COLOUR_DRAIN);
      const found = camera.getPostPipeline(COLOUR_DRAIN) as DrainPipeline | DrainPipeline[];
      this.pipeline = Array.isArray(found) ? found[0] : found;
    }
    const { pipeline } = this;
    if (!pipeline) {
      return;
    }
    pipeline.active = true;
    pipeline.gone = gone;
    pipeline.size = [this.scene.scale.width, this.scene.scale.height];
    pipeline.papers = Array.from({ length: KEPT_PAPERS }, (_paper, index) => corner?.papers[index] ?? { x: 0, y: 0, width: 0, height: 0 }).flatMap(({ x, y, width, height }) => [x, y, x + width, y + height]);
    // A paper that is seen through is its own colour, that much of it, over ground that has lost its.
    pipeline.through = Array.from({ length: KEPT_PAPERS }, (_paper, index) => {
      const { fill, alpha } = corner?.papers[index]?.through ?? { fill: 0, alpha: 0 };
      return [(fill >> 16) & 0xff, (fill >> 8) & 0xff, fill & 0xff].map((ink) => (ink / 0xff) * alpha).concat(alpha);
    }).flat();
    pipeline.unit = corner?.unit ?? 1;
    // The dial is a circle of its own pixels: its middle one, and as far from it as half its size.
    pipeline.dial = corner?.dial ? [corner.dial.x, corner.dial.y, (corner.dial.width / corner.unit - 1) / 2] : [0, 0, -1];
    pipeline.kept = Array.from({ length: KEPT_CIRCLES }, (_circle, index) => kept[index] ?? { x: -9999, y: -9999, radius: 1 }).flatMap(({ x, y, radius }) => [x, y, radius]);
  }
}
